
import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

/**
 * ============================================================
 * GET /api/conversations?userId=1
 *
 * Lấy danh sách conversation của user.
 * Không phụ thuộc trạng thái Connection.
 * ============================================================
 */
router.get("/", async (req, res) => {
  try {
    const userId = Number(req.query.userId);

    if (!Number.isInteger(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    const conversations =
      await prisma.conversation.findMany({
        where: {
          members: {
            some: {
              userId,
            },
          },
        },

        orderBy: {
          updatedAt: "desc",
        },

        include: {
          members: {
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

          messages: {
            orderBy: {
              createdAt: "desc",
            },
            take: 1,
            include: {
              sender: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          },
        },
      });

    const data = await Promise.all(
      conversations.map(async (conversation) => {
        const otherMembers =
          conversation.members.filter(
            (member) =>
              member.userId !== userId
          );

        const lastMessage =
          conversation.messages[0];

        const displayName =
          conversation.isGroup
            ? conversation.name ||
              "Nhóm trò chuyện"
            : otherMembers[0]?.user.fullName ||
              "Cuộc trò chuyện";

        const unread =
          await getUnreadCount(
            conversation.id,
            userId
          );

        return {
          id: conversation.id,
          name: displayName,
          isGroup: conversation.isGroup,

          members:
            conversation.members.map(
              (member) => member.user
            ),

          lastMessage: lastMessage
            ? {
                id: lastMessage.id,
                content:
                  lastMessage.content,
                senderId:
                  lastMessage.senderId,
                senderName:
                  lastMessage.sender
                    .fullName,
                isRead:
                  lastMessage.isRead,
                createdAt:
                  lastMessage.createdAt,
              }
            : null,

          unread,

          createdAt:
            conversation.createdAt,

          updatedAt:
            conversation.updatedAt,
        };
      })
    );

    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error(
      "GET /api/conversations error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể lấy danh sách cuộc trò chuyện.",
    });
  }
});


/**
 * ============================================================
 * Đếm tin nhắn chưa đọc
 * ============================================================
 */
async function getUnreadCount(
  conversationId: number,
  userId: number
): Promise<number> {
  return prisma.message.count({
    where: {
      conversationId,

      senderId: {
        not: userId,
      },

      isRead: false,
    },
  });
}


/**
 * ============================================================
 * GET /api/conversations/:id?userId=1
 *
 * Lấy thông tin conversation.
 *
 * Chỉ thành viên conversation mới được truy cập.
 * Không kiểm tra Connection.
 * ============================================================
 */
router.get("/:id", async (req, res) => {
  try {
    const conversationId =
      Number(req.params.id);

    const userId =
      Number(req.query.userId);

    if (!Number.isInteger(conversationId)) {
      return res.status(400).json({
        success: false,
        message:
          "ID cuộc trò chuyện không hợp lệ.",
      });
    }

    if (!Number.isInteger(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    const conversation =
      await prisma.conversation.findUnique({
        where: {
          id: conversationId,
        },

        include: {
          members: {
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
        },
      });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message:
          "Cuộc trò chuyện không tồn tại.",
      });
    }

    const isMember =
      conversation.members.some(
        (member) =>
          member.userId === userId
      );

    if (!isMember) {
      return res.status(403).json({
        success: false,
        message:
          "Bạn không phải thành viên của cuộc trò chuyện.",
      });
    }

    const otherMembers =
      conversation.members.filter(
        (member) =>
          member.userId !== userId
      );

    const displayName =
      conversation.isGroup
        ? conversation.name ||
          "Nhóm trò chuyện"
        : otherMembers[0]?.user.fullName ||
          "Cuộc trò chuyện";

    return res.json({
      success: true,

      data: {
        id: conversation.id,

        name: displayName,

        isGroup:
          conversation.isGroup,

        members:
          conversation.members.map(
            (member) => member.user
          ),

        createdAt:
          conversation.createdAt,

        updatedAt:
          conversation.updatedAt,
      },
    });
  } catch (error) {
    console.error(
      "GET /api/conversations/:id error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể lấy thông tin cuộc trò chuyện.",
    });
  }
});


/**
 * ============================================================
 * POST /api/conversations
 *
 * Tạo hoặc lấy conversation cá nhân.
 *
 * Body:
 * {
 *   userId: 1,
 *   receiverId: 2
 * }
 *
 * Đặc điểm:
 * - Không yêu cầu hai người phải là bạn bè.
 * - Nếu conversation đã tồn tại → dùng lại.
 * - Không tạo conversation mới nếu đã có.
 * - Conversation tồn tại độc lập với Connection.
 * ============================================================
 */
router.post("/", async (req, res) => {
  try {
    const userId =
      Number(req.body.userId);

    const receiverId =
      Number(req.body.receiverId);

    if (
      !Number.isInteger(userId) ||
      !Number.isInteger(receiverId)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "userId hoặc receiverId không hợp lệ.",
      });
    }

    if (userId === receiverId) {
      return res.status(400).json({
        success: false,
        message:
          "Không thể tạo cuộc trò chuyện với chính mình.",
      });
    }

    /**
     * Kiểm tra cả hai user tồn tại.
     */
    const users =
      await prisma.user.findMany({
        where: {
          id: {
            in: [
              userId,
              receiverId,
            ],
          },
        },

        select: {
          id: true,
          fullName: true,
        },
      });

    if (users.length !== 2) {
      return res.status(404).json({
        success: false,
        message:
          "Một trong hai người dùng không tồn tại.",
      });
    }

    /**
     * Tìm tất cả conversation cá nhân
     * có chứa cả hai user.
     */
    const conversations =
      await prisma.conversation.findMany({
        where: {
          isGroup: false,

          members: {
            some: {
              userId,
            },
          },
        },

        include: {
          members: true,
        },
      });

    /**
     * Tìm conversation có đúng 2 thành viên:
     *
     * userId
     * receiverId
     */
    const existingConversation =
      conversations.find(
        (conversation) => {
          if (
            conversation.members.length !==
            2
          ) {
            return false;
          }

          const memberIds =
            conversation.members.map(
              (member) =>
                member.userId
            );

          return (
            memberIds.includes(
              userId
            ) &&
            memberIds.includes(
              receiverId
            )
          );
        }
      );

    /**
     * Nếu đã tồn tại → trả conversation cũ.
     *
     * Không tạo conversation mới.
     */
    if (existingConversation) {
      return res.json({
        success: true,

        message:
          "Cuộc trò chuyện đã tồn tại.",

        data: existingConversation,
      });
    }

    /**
     * Nếu chưa có → tạo mới.
     */
    const conversation =
      await prisma.conversation.create({
        data: {
          isGroup: false,
          updatedAt: new Date(),

          members: {
            create: [
              {
                userId,
              },
              {
                userId: receiverId,
              },
            ],
          },
        },

        include: {
          members: {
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
        },
      });

    return res.status(201).json({
      success: true,

      message:
        "Đã tạo cuộc trò chuyện.",

      data: conversation,
    });
  } catch (error) {
    console.error(
      "POST /api/conversations error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể tạo cuộc trò chuyện.",
    });
  }
});


/**
 * ============================================================
 * PUT /api/conversations/:id/read
 *
 * Đánh dấu tin nhắn của người khác
 * là đã đọc.
 *
 * Body:
 * {
 *   userId: 1
 * }
 * ============================================================
 */
router.put(
  "/:id/read",
  async (req, res) => {
    try {
      const conversationId =
        Number(req.params.id);

      const userId =
        Number(req.body.userId);

      if (
        !Number.isInteger(
          conversationId
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID cuộc trò chuyện không hợp lệ.",
        });
      }

      if (
        !Number.isInteger(userId)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "userId không hợp lệ.",
        });
      }

      /**
       * Kiểm tra membership.
       */
      const member =
        await prisma.conversationMember.findUnique(
          {
            where: {
              conversationId_userId: {
                conversationId,
                userId,
              },
            },
          }
        );

      if (!member) {
        return res.status(403).json({
          success: false,
          message:
            "Bạn không phải thành viên của cuộc trò chuyện.",
        });
      }

      /**
       * Đánh dấu tin nhắn người khác
       * là đã đọc.
       */
      const result =
        await prisma.message.updateMany({
          where: {
            conversationId,

            senderId: {
              not: userId,
            },

            isRead: false,
          },

          data: {
            isRead: true,
          },
        });

      return res.json({
        success: true,

        message:
          "Đã đánh dấu tin nhắn là đã đọc.",

        count: result.count,
      });
    } catch (error) {
      console.error(
        "PUT /api/conversations/:id/read error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể đánh dấu tin nhắn đã đọc.",
      });
    }
  }
);


export default router;

