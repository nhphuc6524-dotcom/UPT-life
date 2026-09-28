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

    const myMembership = club.members.find(
      (member) => member.userId === userId,
    );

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
