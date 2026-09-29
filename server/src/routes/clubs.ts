import { Router } from "express";

import { prisma } from "../lib/prisma.js";
import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";

const router = Router();

router.use(authenticateToken);

function getUserId(req: any) {
  return (req as AuthenticatedRequest).userId;
}

function parseClubId(value: string) {
  const id = Number(value);

  return Number.isInteger(id) && id > 0
    ? id
    : null;
}

// ============================================================
// GET /api/clubs
// ============================================================

router.get("/", async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    const search = String(req.query.search || "").trim();
    const rawCategory = String(req.query.category || "")
      .trim()
      .toUpperCase();

    const allowedCategories = new Set([
      "ACADEMIC",
      "SPORT",
      "ART",
      "VOLUNTEER",
      "OTHER",
    ]);

    const category = allowedCategories.has(rawCategory)
      ? rawCategory
      : null;

    const clubs = await prisma.club.findMany({
      where: {
        ...(category
          ? {
              category: category as any,
            }
          : {}),

        ...(search
          ? {
              OR: [
                {
                  name: {
                    contains: search,
                  },
                },
                {
                  shortName: {
                    contains: search,
                  },
                },
                {
                  description: {
                    contains: search,
                  },
                },
              ],
            }
          : {}),
      },

      orderBy: [
        {
          isFeatured: "desc",
        },
        {
          name: "asc",
        },
      ],

      include: {
        _count: {
          select: {
            members: true,
            posts: true,
          },
        },

        members: {
          where: {
            userId,
          },
          select: {
            role: true,
          },
          take: 1,
        },

        conversation: {
          select: {
            id: true,
          },
        },
      },
    });

    const data = clubs.map((club) => ({
      id: club.id,
      name: club.name,
      shortName: club.shortName,
      description: club.description,
      about: club.about,
      category: club.category,
      icon: club.icon,
      color: club.color,
      backgroundColor: club.backgroundColor,
      foundedYear: club.foundedYear,
      meetingSchedule: club.meetingSchedule,
      contact: club.contact,
      featured: club.isFeatured,

      members: club._count.members,
      posts: club._count.posts,

      joined: club.members.length > 0,
      memberRole: club.members[0]?.role ?? null,

      conversationId: club.conversation?.id ?? null,

      createdAt: club.createdAt,
      updatedAt: club.updatedAt,
    }));

    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error("GET /api/clubs ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách câu lạc bộ.",
    });
  }
});


// ============================================================
// POST /api/clubs
// Sinh viên tự tạo CLB và trở thành OWNER.
// Đồng thời tạo group chat và thêm chủ nhiệm vào nhóm.
// ============================================================

router.post("/", async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    const name = String(req.body.name || "").trim();
    const shortName = String(req.body.shortName || "").trim();
    const description = String(req.body.description || "").trim();
    const about = String(req.body.about || "").trim();
    const meetingSchedule = String(
      req.body.meetingSchedule || "",
    ).trim();
    const contact = String(req.body.contact || "").trim();

    const rawCategory = String(req.body.category || "")
      .trim()
      .toUpperCase();

    const allowedCategories = new Set([
      "ACADEMIC",
      "SPORT",
      "ART",
      "VOLUNTEER",
      "OTHER",
    ]);

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập tên câu lạc bộ.",
      });
    }

    if (name.length < 3 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Tên CLB phải từ 3 đến 100 ký tự.",
      });
    }

    if (!shortName) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập tên viết tắt của CLB.",
      });
    }

    if (shortName.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Tên viết tắt không được vượt quá 50 ký tự.",
      });
    }

    if (!description) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập mô tả câu lạc bộ.",
      });
    }

    if (description.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Mô tả CLB không được vượt quá 500 ký tự.",
      });
    }

    if (!allowedCategories.has(rawCategory)) {
      return res.status(400).json({
        success: false,
        message: "Danh mục câu lạc bộ không hợp lệ.",
      });
    }

    const existingClub = await prisma.club.findFirst({
      where: {
        name,
      },
      select: {
        id: true,
      },
    });

    if (existingClub) {
      return res.status(409).json({
        success: false,
        message: "Tên câu lạc bộ này đã tồn tại.",
      });
    }

    const appearanceByCategory: Record<
      string,
      {
        icon: string;
        color: string;
        backgroundColor: string;
      }
    > = {
      ACADEMIC: {
        icon: "school-outline",
        color: "#2563EB",
        backgroundColor: "#EFF6FF",
      },
      SPORT: {
        icon: "football-outline",
        color: "#16A34A",
        backgroundColor: "#F0FDF4",
      },
      ART: {
        icon: "color-palette-outline",
        color: "#DB2777",
        backgroundColor: "#FDF2F8",
      },
      VOLUNTEER: {
        icon: "heart-outline",
        color: "#EA580C",
        backgroundColor: "#FFF7ED",
      },
      OTHER: {
        icon: "people-outline",
        color: "#64748B",
        backgroundColor: "#F8FAFC",
      },
    };

    const appearance =
      appearanceByCategory[rawCategory] ||
      appearanceByCategory.OTHER;

    const created = await prisma.$transaction(async (tx) => {
      const club = await tx.club.create({
        data: {
          name,
          shortName,
          description,
          about: about || null,
          category: rawCategory as any,
          icon: appearance.icon,
          color: appearance.color,
          backgroundColor: appearance.backgroundColor,
          meetingSchedule: meetingSchedule || null,
          contact: contact || null,
          isFeatured: false,
        },
      });

      const membership = await tx.clubMember.create({
        data: {
          clubId: club.id,
          userId,
          role: "OWNER",
        },
      });

      const conversation = await tx.conversation.create({
        data: {
          name: club.name,
          isGroup: true,
          clubId: club.id,
          updatedAt: new Date(),
        },
      });

      await tx.conversationMember.create({
        data: {
          conversationId: conversation.id,
          userId,
          isOwner: true,
          isAdmin: true,
        },
      });

      return {
        club,
        membership,
        conversation,
      };
    });

    return res.status(201).json({
      success: true,
      message:
        "Tạo câu lạc bộ thành công. Bạn hiện là chủ nhiệm CLB.",
      data: {
        id: created.club.id,
        name: created.club.name,
        shortName: created.club.shortName,
        description: created.club.description,
        about: created.club.about,
        category: created.club.category,
        icon: created.club.icon,
        color: created.club.color,
        backgroundColor: created.club.backgroundColor,
        foundedYear: created.club.foundedYear,
        meetingSchedule: created.club.meetingSchedule,
        contact: created.club.contact,
        featured: created.club.isFeatured,

        members: 1,
        posts: 0,

        joined: true,
        memberRole: created.membership.role,

        conversationId: created.conversation.id,

        createdAt: created.club.createdAt,
        updatedAt: created.club.updatedAt,
      },
    });
  } catch (error) {
    console.error("POST /api/clubs ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể tạo câu lạc bộ.",
    });
  }
});

// ============================================================
// GET /api/clubs/:id/posts
// ============================================================

router.get("/:id/posts", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const club = await prisma.club.findUnique({
      where: {
        id: clubId,
      },
      select: {
        id: true,
      },
    });

    if (!club) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy câu lạc bộ.",
      });
    }

    const posts = await prisma.post.findMany({
      where: {
        clubId,
        isAnonymous: false,
      },

      orderBy: {
        createdAt: "desc",
      },

      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            major: true,
            className: true,
            avatarUrl: true,
            isOnline: true,
          },
        },

        images: {
          select: {
            id: true,
            imageUrl: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        },

        likes: {
          where: {
            userId,
          },
          select: {
            id: true,
          },
        },

        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      count: posts.length,
      data: posts.map((post) => ({
        id: post.id,
        content: post.content,
        privacy: post.privacy,
        isAnonymous: false,
        confessionNumber: null,
        clubId: post.clubId,
        author: post.author,
        images: post.images,
        likes: post._count.likes,
        comments: post._count.comments,
        liked: post.likes.length > 0,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      })),
    });
  } catch (error) {
    console.error("GET /api/clubs/:id/posts ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy bài viết của câu lạc bộ.",
    });
  }
});

// ============================================================
// POST /api/clubs/:id/posts
// OWNER / ADMIN đăng bài chính thức của CLB
// ============================================================

router.post("/:id/posts", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);
    const content = String(req.body.content || "").trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        message: "Nội dung bài viết không được để trống.",
      });
    }

    if (content.length > 2000) {
      return res.status(400).json({
        success: false,
        message:
          "Nội dung bài viết không được vượt quá 2000 ký tự.",
      });
    }

    const membership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Bạn chưa tham gia câu lạc bộ này.",
      });
    }

    if (
      membership.role !== "OWNER" &&
      membership.role !== "ADMIN"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Chỉ chủ nhiệm hoặc quản trị viên CLB mới được đăng bài.",
      });
    }

    const post = await prisma.post.create({
      data: {
        content,
        privacy: "PUBLIC",
        authorId: userId,
        clubId,
        isAnonymous: false,
        confessionNumber: null,
        updatedAt: new Date(),
      },

      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            major: true,
            className: true,
            avatarUrl: true,
            isOnline: true,
          },
        },

        images: {
          select: {
            id: true,
            imageUrl: true,
            createdAt: true,
          },
        },

        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Đã đăng bài lên câu lạc bộ.",
      data: {
        id: post.id,
        content: post.content,
        privacy: post.privacy,
        isAnonymous: false,
        confessionNumber: null,
        clubId: post.clubId,
        author: post.author,
        images: post.images,
        likes: post._count.likes,
        comments: post._count.comments,
        liked: false,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      },
    });
  } catch (error) {
    console.error("POST /api/clubs/:id/posts ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể đăng bài lên câu lạc bộ.",
    });
  }
});

// ============================================================
// GET /api/clubs/:id/chat
// ============================================================

router.get("/:id/chat", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const membership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message:
          "Bạn phải tham gia CLB trước khi vào nhóm chat.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        clubId,
      },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "CLB chưa có nhóm chat.",
      });
    }

    return res.json({
      success: true,
      data: {
        conversationId: conversation.id,
        name: conversation.name,
        avatarUrl: conversation.avatarUrl,
      },
    });
  } catch (error) {
    console.error("GET /api/clubs/:id/chat ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể mở nhóm chat của câu lạc bộ.",
    });
  }
});

// ============================================================
// POST /api/clubs/:id/join
// Tham gia CLB + tự động thêm vào nhóm chat.
// CLB chưa có thành viên: người đầu tiên trở thành OWNER.
// ============================================================

router.post("/:id/join", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const club = await prisma.club.findUnique({
      where: {
        id: clubId,
      },
      include: {
        conversation: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!club) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy câu lạc bộ.",
      });
    }

    const existing = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
    });

    if (existing) {
      return res.json({
        success: true,
        message: "Bạn đã là thành viên của câu lạc bộ.",
        data: {
          joined: true,
          role: existing.role,
          conversationId: club.conversation?.id ?? null,
        },
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const memberCount = await tx.clubMember.count({
        where: {
          clubId,
        },
      });

      const role =
        memberCount === 0
          ? "OWNER"
          : "MEMBER";

      const membership = await tx.clubMember.create({
        data: {
          clubId,
          userId,
          role,
        },
      });

      let conversation = club.conversation;

      if (!conversation) {
        conversation = await tx.conversation.create({
          data: {
            name: club.name,
            isGroup: true,
            clubId,
            updatedAt: new Date(),
          },
          select: {
            id: true,
          },
        });
      }

      await tx.conversationMember.upsert({
        where: {
          conversationId_userId: {
            conversationId: conversation.id,
            userId,
          },
        },

        create: {
          conversationId: conversation.id,
          userId,
          isOwner: role === "OWNER",

          // Người vừa tham gia chỉ có thể là OWNER hoặc MEMBER.
          // Quyền ADMIN được bổ nhiệm sau bởi OWNER.
          isAdmin: false,
        },

        update: {
          isOwner: role === "OWNER",
          isAdmin: false,
        },
      });

      return {
        membership,
        conversationId: conversation.id,
      };
    });

    return res.status(201).json({
      success: true,
      message: "Tham gia câu lạc bộ thành công.",
      data: {
        joined: true,
        role: result.membership.role,
        conversationId: result.conversationId,
      },
    });
  } catch (error) {
    console.error("POST /api/clubs/:id/join ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể tham gia câu lạc bộ.",
    });
  }
});

// ============================================================
// DELETE /api/clubs/:id/leave
// ============================================================

router.delete("/:id/leave", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const membership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
    });

    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "Bạn chưa tham gia câu lạc bộ này.",
      });
    }

    if (membership.role === "OWNER") {
      return res.status(400).json({
        success: false,
        message:
          "Chủ nhiệm CLB không thể rời CLB. Hãy chuyển quyền chủ nhiệm trước.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        clubId,
      },
      select: {
        id: true,
      },
    });

    await prisma.$transaction(async (tx) => {
      await tx.clubMember.delete({
        where: {
          clubId_userId: {
            clubId,
            userId,
          },
        },
      });

      if (conversation) {
        await tx.conversationMember.deleteMany({
          where: {
            conversationId: conversation.id,
            userId,
          },
        });
      }
    });

    return res.json({
      success: true,
      message: "Bạn đã rời câu lạc bộ.",
      data: {
        joined: false,
      },
    });
  } catch (error) {
    console.error("DELETE /api/clubs/:id/leave ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể rời câu lạc bộ.",
    });
  }
});

// ============================================================
// PATCH /api/clubs/:id/members/:memberUserId/role
// OWNER bổ nhiệm / gỡ ADMIN + đồng bộ quyền nhóm chat.
// ============================================================

router.patch("/:id/members/:memberUserId/role", async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const clubId = parseClubId(req.params.id);
    const memberUserId = Number(req.params.memberUserId);
    const role = String(req.body.role || "").trim().toUpperCase();

    if (!currentUserId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (
      !clubId ||
      !Number.isInteger(memberUserId) ||
      memberUserId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "ID không hợp lệ.",
      });
    }

    if (role !== "ADMIN" && role !== "MEMBER") {
      return res.status(400).json({
        success: false,
        message: "Quyền thành viên không hợp lệ.",
      });
    }

    const owner = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId: currentUserId,
        },
      },
    });

    if (!owner || owner.role !== "OWNER") {
      return res.status(403).json({
        success: false,
        message:
          "Chỉ chủ nhiệm CLB mới được thay đổi quyền thành viên.",
      });
    }

    const target = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId: memberUserId,
        },
      },
    });

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thành viên.",
      });
    }

    if (target.role === "OWNER") {
      return res.status(400).json({
        success: false,
        message:
          "Không thể thay đổi quyền chủ nhiệm bằng chức năng này.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        clubId,
      },
      select: {
        id: true,
      },
    });

    const updated = await prisma.$transaction(async (tx) => {
      const membership = await tx.clubMember.update({
        where: {
          clubId_userId: {
            clubId,
            userId: memberUserId,
          },
        },
        data: {
          role: role as any,
        },
      });

      if (conversation) {
        await tx.conversationMember.updateMany({
          where: {
            conversationId: conversation.id,
            userId: memberUserId,
          },
          data: {
            isAdmin: role === "ADMIN",
          },
        });
      }

      return membership;
    });

    return res.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    console.error(
      "PATCH /api/clubs/:id/members/:memberUserId/role ERROR:",
      error,
    );

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật quyền thành viên.",
    });
  }
});


// ============================================================
// GET /api/clubs/:id/members
// Thành viên CLB có thể xem danh sách đầy đủ.
// OWNER / ADMIN dùng danh sách này để quản lý thành viên.
// ============================================================

router.get("/:id/members", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const myMembership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });

    if (!myMembership) {
      return res.status(403).json({
        success: false,
        message:
          "Bạn cần tham gia CLB trước khi xem danh sách thành viên.",
      });
    }

    const members = await prisma.clubMember.findMany({
      where: {
        clubId,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            major: true,
            className: true,
            avatarUrl: true,
            isOnline: true,
          },
        },
      },
      orderBy: {
        joinedAt: "asc",
      },
    });

    const rolePriority: Record<string, number> = {
      OWNER: 0,
      ADMIN: 1,
      MEMBER: 2,
    };

    members.sort(
      (a, b) =>
        (rolePriority[a.role] ?? 99) -
          (rolePriority[b.role] ?? 99) ||
        a.joinedAt.getTime() - b.joinedAt.getTime(),
    );

    return res.json({
      success: true,
      data: members.map((member) => ({
        id: member.user.id,
        fullName: member.user.fullName,
        studentId: member.user.studentId,
        major: member.user.major,
        className: member.user.className,
        avatarUrl: member.user.avatarUrl,
        isOnline: member.user.isOnline,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
    });
  } catch (error) {
    console.error(
      "GET /api/clubs/:id/members ERROR:",
      error,
    );

    return res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách thành viên CLB.",
    });
  }
});

// ============================================================
// PATCH /api/clubs/:id
// OWNER / ADMIN có thể chỉnh sửa thông tin CLB.
// ============================================================

router.patch("/:id", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const myMembership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });

    if (
      !myMembership ||
      !["OWNER", "ADMIN"].includes(myMembership.role)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Chỉ chủ nhiệm hoặc quản trị viên mới được chỉnh sửa CLB.",
      });
    }

    const currentClub = await prisma.club.findUnique({
      where: {
        id: clubId,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!currentClub) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy câu lạc bộ.",
      });
    }

    const name =
      req.body.name !== undefined
        ? String(req.body.name).trim()
        : undefined;

    const shortName =
      req.body.shortName !== undefined
        ? String(req.body.shortName).trim()
        : undefined;

    const description =
      req.body.description !== undefined
        ? String(req.body.description).trim()
        : undefined;

    const about =
      req.body.about !== undefined
        ? String(req.body.about).trim()
        : undefined;

    const meetingSchedule =
      req.body.meetingSchedule !== undefined
        ? String(req.body.meetingSchedule).trim()
        : undefined;

    const contact =
      req.body.contact !== undefined
        ? String(req.body.contact).trim()
        : undefined;

    const rawCategory =
      req.body.category !== undefined
        ? String(req.body.category).trim().toUpperCase()
        : undefined;

    const allowedCategories = new Set([
      "ACADEMIC",
      "SPORT",
      "ART",
      "VOLUNTEER",
      "OTHER",
    ]);

    if (name !== undefined) {
      if (name.length < 3 || name.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Tên CLB phải từ 3 đến 100 ký tự.",
        });
      }

      const duplicate = await prisma.club.findFirst({
        where: {
          name,
          NOT: {
            id: clubId,
          },
        },
        select: {
          id: true,
        },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Tên câu lạc bộ này đã tồn tại.",
        });
      }
    }

    if (
      shortName !== undefined &&
      (!shortName || shortName.length > 50)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Tên viết tắt phải có nội dung và không vượt quá 50 ký tự.",
      });
    }

    if (
      description !== undefined &&
      (!description || description.length > 500)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Mô tả phải có nội dung và không vượt quá 500 ký tự.",
      });
    }

    if (
      rawCategory !== undefined &&
      !allowedCategories.has(rawCategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "Danh mục câu lạc bộ không hợp lệ.",
      });
    }

    const appearanceByCategory: Record<
      string,
      {
        icon: string;
        color: string;
        backgroundColor: string;
      }
    > = {
      ACADEMIC: {
        icon: "school-outline",
        color: "#2563EB",
        backgroundColor: "#EFF6FF",
      },
      SPORT: {
        icon: "football-outline",
        color: "#16A34A",
        backgroundColor: "#F0FDF4",
      },
      ART: {
        icon: "color-palette-outline",
        color: "#DB2777",
        backgroundColor: "#FDF2F8",
      },
      VOLUNTEER: {
        icon: "heart-outline",
        color: "#EA580C",
        backgroundColor: "#FFF7ED",
      },
      OTHER: {
        icon: "people-outline",
        color: "#64748B",
        backgroundColor: "#F8FAFC",
      },
    };

    const categoryAppearance =
      rawCategory !== undefined
        ? appearanceByCategory[rawCategory]
        : null;

    const data: any = {};

    if (name !== undefined) data.name = name;
    if (shortName !== undefined) data.shortName = shortName;
    if (description !== undefined) data.description = description;
    if (about !== undefined) data.about = about || null;

    if (meetingSchedule !== undefined) {
      data.meetingSchedule = meetingSchedule || null;
    }

    if (contact !== undefined) {
      data.contact = contact || null;
    }

    if (rawCategory !== undefined) {
      data.category = rawCategory as any;
      data.icon = categoryAppearance?.icon;
      data.color = categoryAppearance?.color;
      data.backgroundColor =
        categoryAppearance?.backgroundColor;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const club = await tx.club.update({
        where: {
          id: clubId,
        },
        data,
      });

      if (name !== undefined && name !== currentClub.name) {
        await tx.conversation.updateMany({
          where: {
            clubId,
          },
          data: {
            name,
          },
        });
      }

      return club;
    });

    return res.json({
      success: true,
      message: "Đã cập nhật thông tin câu lạc bộ.",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/clubs/:id ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật câu lạc bộ.",
    });
  }
});

// ============================================================
// PATCH /api/clubs/:id/transfer-owner
// OWNER chuyển quyền chủ nhiệm cho một thành viên khác.
// Chủ nhiệm cũ tự động trở thành ADMIN.
// ============================================================

router.patch("/:id/transfer-owner", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);
    const newOwnerUserId = Number(req.body.userId);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    if (
      !Number.isInteger(newOwnerUserId) ||
      newOwnerUserId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Thành viên nhận quyền không hợp lệ.",
      });
    }

    if (newOwnerUserId === userId) {
      return res.status(400).json({
        success: false,
        message: "Bạn đang là chủ nhiệm của CLB.",
      });
    }

    const ownerMembership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
    });

    if (
      !ownerMembership ||
      ownerMembership.role !== "OWNER"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Chỉ chủ nhiệm hiện tại mới được chuyển quyền.",
      });
    }

    const targetMembership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId: newOwnerUserId,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    if (!targetMembership) {
      return res.status(404).json({
        success: false,
        message:
          "Người nhận quyền phải là thành viên của CLB.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        clubId,
      },
      select: {
        id: true,
      },
    });

    await prisma.$transaction(async (tx) => {
      await tx.clubMember.update({
        where: {
          clubId_userId: {
            clubId,
            userId,
          },
        },
        data: {
          role: "ADMIN",
        },
      });

      await tx.clubMember.update({
        where: {
          clubId_userId: {
            clubId,
            userId: newOwnerUserId,
          },
        },
        data: {
          role: "OWNER",
        },
      });

      if (conversation) {
        await tx.conversationMember.updateMany({
          where: {
            conversationId: conversation.id,
            userId,
          },
          data: {
            isOwner: false,
            isAdmin: true,
          },
        });

        await tx.conversationMember.updateMany({
          where: {
            conversationId: conversation.id,
            userId: newOwnerUserId,
          },
          data: {
            isOwner: true,
            isAdmin: true,
          },
        });
      }
    });

    return res.json({
      success: true,
      message: `Đã chuyển quyền chủ nhiệm cho ${targetMembership.user.fullName}.`,
      data: {
        previousOwnerRole: "ADMIN",
        newOwnerUserId,
        newOwnerName: targetMembership.user.fullName,
      },
    });
  } catch (error) {
    console.error(
      "PATCH /api/clubs/:id/transfer-owner ERROR:",
      error,
    );

    return res.status(500).json({
      success: false,
      message: "Không thể chuyển quyền chủ nhiệm.",
    });
  }
});

// ============================================================
// DELETE /api/clubs/:id/members/:memberUserId
// OWNER xóa một thành viên khỏi CLB và group chat.
// ============================================================

router.delete("/:id/members/:memberUserId", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);
    const memberUserId = Number(req.params.memberUserId);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    if (
      !Number.isInteger(memberUserId) ||
      memberUserId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Thành viên không hợp lệ.",
      });
    }

    const owner = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });

    if (!owner || owner.role !== "OWNER") {
      return res.status(403).json({
        success: false,
        message:
          "Chỉ chủ nhiệm CLB mới được xóa thành viên.",
      });
    }

    if (memberUserId === userId) {
      return res.status(400).json({
        success: false,
        message:
          "Chủ nhiệm không thể tự xóa mình khỏi CLB. Hãy chuyển quyền hoặc xóa CLB.",
      });
    }

    const target = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId: memberUserId,
        },
      },
      include: {
        user: {
          select: {
            fullName: true,
          },
        },
      },
    });

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thành viên.",
      });
    }

    if (target.role === "OWNER") {
      return res.status(400).json({
        success: false,
        message: "Không thể xóa chủ nhiệm hiện tại.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        clubId,
      },
      select: {
        id: true,
      },
    });

    await prisma.$transaction(async (tx) => {
      await tx.clubMember.delete({
        where: {
          clubId_userId: {
            clubId,
            userId: memberUserId,
          },
        },
      });

      if (conversation) {
        await tx.conversationMember.deleteMany({
          where: {
            conversationId: conversation.id,
            userId: memberUserId,
          },
        });
      }
    });

    return res.json({
      success: true,
      message: `Đã xóa ${target.user.fullName} khỏi CLB.`,
      data: {
        userId: memberUserId,
      },
    });
  } catch (error) {
    console.error(
      "DELETE /api/clubs/:id/members/:memberUserId ERROR:",
      error,
    );

    return res.status(500).json({
      success: false,
      message: "Không thể xóa thành viên khỏi CLB.",
    });
  }
});

// ============================================================
// DELETE /api/clubs/:id
// OWNER tự xóa CLB.
// Quan hệ onDelete: Cascade sẽ dọn ClubMember, Post và Conversation.
// ============================================================

router.delete("/:id", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const owner = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });

    if (!owner || owner.role !== "OWNER") {
      return res.status(403).json({
        success: false,
        message: "Chỉ chủ nhiệm CLB mới được xóa CLB.",
      });
    }

    const club = await prisma.club.findUnique({
      where: {
        id: clubId,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!club) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy câu lạc bộ.",
      });
    }

    await prisma.club.delete({
      where: {
        id: clubId,
      },
    });

    return res.json({
      success: true,
      message: `Đã xóa câu lạc bộ ${club.name}.`,
      data: {
        id: club.id,
      },
    });
  } catch (error) {
    console.error("DELETE /api/clubs/:id ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể xóa câu lạc bộ.",
    });
  }
});

// ============================================================
// GET /api/clubs/:id
// ============================================================

router.get("/:id", async (req, res) => {
  try {
    const userId = getUserId(req);
    const clubId = parseClubId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    if (!clubId) {
      return res.status(400).json({
        success: false,
        message: "ID câu lạc bộ không hợp lệ.",
      });
    }

    const club = await prisma.club.findUnique({
      where: {
        id: clubId,
      },

      include: {
        _count: {
          select: {
            members: true,
            posts: true,
          },
        },

        members: {
          orderBy: {
            joinedAt: "asc",
          },

          take: 30,

          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
                major: true,
                className: true,
                avatarUrl: true,
                isOnline: true,
              },
            },
          },
        },

        conversation: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (!club) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy câu lạc bộ.",
      });
    }

    const myMembership = await prisma.clubMember.findUnique({
      where: {
        clubId_userId: {
          clubId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });

    return res.json({
      success: true,
      data: {
        id: club.id,
        name: club.name,
        shortName: club.shortName,
        description: club.description,
        about: club.about,
        category: club.category,
        icon: club.icon,
        color: club.color,
        backgroundColor: club.backgroundColor,
        foundedYear: club.foundedYear,
        meetingSchedule: club.meetingSchedule,
        contact: club.contact,
        featured: club.isFeatured,

        members: club._count.members,
        posts: club._count.posts,

        joined: Boolean(myMembership),
        memberRole: myMembership?.role ?? null,

        conversationId: club.conversation?.id ?? null,

        membersPreview: club.members.map((member) => ({
          id: member.user.id,
          fullName: member.user.fullName,
          studentId: member.user.studentId,
          major: member.user.major,
          className: member.user.className,
          avatarUrl: member.user.avatarUrl,
          isOnline: member.user.isOnline,
          role: member.role,
          joinedAt: member.joinedAt,
        })),

        createdAt: club.createdAt,
        updatedAt: club.updatedAt,
      },
    });
  } catch (error) {
    console.error("GET /api/clubs/:id ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy thông tin câu lạc bộ.",
    });
  }
});

export default router;
