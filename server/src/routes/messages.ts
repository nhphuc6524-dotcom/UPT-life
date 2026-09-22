import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { createNotification } from "../lib/notifications.js";
const router = Router();

/**
 * GET /api/conversations/:conversationId/messages?userId=1
 *
 * Lấy danh sách tin nhắn trong một cuộc trò chuyện.
 */
router.get("/:conversationId/messages", async (req, res) => {
  try {
    const conversationId = Number(
      req.params.conversationId
    );

    const userId = Number(req.query.userId);

    if (!Number.isInteger(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "ID cuộc trò chuyện không hợp lệ.",
      });
    }

    if (!Number.isInteger(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    // Kiểm tra user có thuộc conversation không
    const member =
      await prisma.conversationMember.findUnique({
        where: {
          conversationId_userId: {
            conversationId,
            userId,
          },
        },
      });

    if (!member) {
      return res.status(403).json({
        success: false,
        message:
          "Bạn không phải thành viên của cuộc trò chuyện.",
      });
    }

    const messages = await prisma.message.findMany({
      where: {
        conversationId,
      },
      orderBy: {
        createdAt: "asc",
      },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            avatarUrl: true,
            isOnline: true,
          },
        },
      },
    });

    const data = messages.map((message) => ({
      id: message.id,
      content: message.content,
      conversationId: message.conversationId,
      senderId: message.senderId,
      sender: message.sender,
      isRead: message.isRead,
      createdAt: message.createdAt,
    }));

    res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error(
      "GET /api/conversations/:conversationId/messages error:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách tin nhắn.",
    });
  }
});


/**
 * POST /api/conversations/:conversationId/messages
 *
 * Gửi một tin nhắn.
 *
 * Body:
 * {
 *   senderId: 1,
 *   content: "Xin chào!"
 * }
 */
router.post(
  "/:conversationId/messages",
  async (req, res) => {
    try {
      const conversationId = Number(
        req.params.conversationId
      );

      const senderId = Number(req.body.senderId);
      const content = req.body.content;

      if (!Number.isInteger(conversationId)) {
        return res.status(400).json({
          success: false,
          message:
            "ID cuộc trò chuyện không hợp lệ.",
        });
      }

      if (!Number.isInteger(senderId)) {
        return res.status(400).json({
          success: false,
          message: "senderId không hợp lệ.",
        });
      }

      if (
        typeof content !== "string" ||
        content.trim().length === 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Nội dung tin nhắn không được để trống.",
        });
      }

      if (content.trim().length > 2000) {
        return res.status(400).json({
          success: false,
          message:
            "Tin nhắn không được vượt quá 2000 ký tự.",
        });
      }

      const conversation =
        await prisma.conversation.findUnique({
          where: {
            id: conversationId,
          },
        });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message:
            "Cuộc trò chuyện không tồn tại.",
        });
      }

      const member =
        await prisma.conversationMember.findUnique({
          where: {
            conversationId_userId: {
              conversationId,
              userId: senderId,
            },
          },
        });

      if (!member) {
        return res.status(403).json({
          success: false,
          message:
            "Bạn không phải thành viên của cuộc trò chuyện.",
        });
      }

      const message = await prisma.message.create({
        data: {
          content: content.trim(),
          conversationId,
          senderId,
          isRead: false,
        },
        include: {
          sender: {
            select: {
              id: true,
              fullName: true,
              studentId: true,
              avatarUrl: true,
              isOnline: true,
            },
          },
        },
      });

      // ==========================================
      // TẠO NOTIFICATION CHO NGƯỜI NHẬN
      // ==========================================

      const otherMembers =
        await prisma.conversationMember.findMany({
          where: {
            conversationId,
            userId: {
              not: senderId,
            },
          },
          select: {
            userId: true,
          },
        });

      for (const member of otherMembers) {
        await createNotification({
          type: "MESSAGE",
          title: "Tin nhắn mới",
          message: `${message.sender.fullName} đã gửi cho bạn một tin nhắn.`,
          receiverId: member.userId,
          creatorId: senderId,
          targetId: conversationId,
        });
      }

      // Cập nhật thời gian conversation
      await prisma.conversation.update({
        where: {
          id: conversationId,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      res.status(201).json({
        success: true,
        message: "Đã gửi tin nhắn.",
        data: {
          id: message.id,
          content: message.content,
          conversationId:
            message.conversationId,
          senderId: message.senderId,
          sender: message.sender,
          isRead: message.isRead,
          createdAt: message.createdAt,
        },
      });
    } catch (error) {
      console.error(
        "POST /api/conversations/:conversationId/messages error:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Không thể gửi tin nhắn.",
      });
    }
  }
);


export default router;