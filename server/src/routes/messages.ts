import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import { prisma } from "../lib/prisma.js";
import { createNotification } from "../lib/notifications.js";
const router = Router();
const messageUploadDir = path.join(
  process.cwd(),
  "uploads",
  "messages",
);

if (!fs.existsSync(messageUploadDir)) {
  fs.mkdirSync(messageUploadDir, {
    recursive: true,
  });
}

const messageStorage = multer.diskStorage({
  destination: (
    _req,
    _file,
    cb,
  ) => {
    cb(null, messageUploadDir);
  },

  filename: (
    _req,
    file,
    cb,
  ) => {
    const extension =
      path.extname(
        file.originalname,
      ) || ".jpg";

    const uniqueName =
      `${Date.now()}-${Math.round(
        Math.random() * 1e9,
      )}${extension}`;

    cb(null, uniqueName);
  },
});

const uploadMessageImages = multer({
  storage: messageStorage,

  limits: {
    fileSize:
      10 * 1024 * 1024,
    files: 6,
  },

  fileFilter: (
    _req,
    file,
    cb,
  ) => {
    if (
      file.mimetype.startsWith(
        "image/",
      )
    ) {
      cb(null, true);
      return;
    }

    cb(
      new Error(
        "Chỉ được gửi tệp hình ảnh.",
      ),
    );
  },
});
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

    // ============================================================
// KIỂM TRA CONVERSATION TỒN TẠI
// ============================================================

const conversation =
  await prisma.conversation.findUnique({
    where: {
      id: conversationId,
    },

    select: {
      id: true,
      isGroup: true,
    },
  });

if (!conversation) {
  return res.status(404).json({
    success: false,
    message:
      "Cuộc trò chuyện không tồn tại.",
  });
}

// ============================================================
// KIỂM TRA USER CÓ THUỘC CONVERSATION KHÔNG
// ============================================================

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
  console.log(
    "MESSAGE MEMBERSHIP NOT FOUND:",
    {
      conversationId,
      userId,
    },
  );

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

  images: {
    orderBy: {
      createdAt: "asc",
    },
  },
},
    });

    const data = messages.map((message) => ({
  id: message.id,

  content: message.content,

  conversationId:
    message.conversationId,

  senderId:
    message.senderId,

  sender:
    message.sender,

  images:
    message.images,

  isRead:
    message.isRead,

  createdAt:
    message.createdAt,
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
 * ============================================================
 * POST /api/conversations/:conversationId/messages/images
 *
 * Gửi tối đa 6 ảnh trong một tin nhắn.
 *
 * multipart/form-data:
 * senderId
 * images[]
 * ============================================================
 */
router.post(
  "/:conversationId/messages/images",

  uploadMessageImages.array(
    "images",
    6,
  ),

  async (req, res) => {
    try {
      const conversationId =
        Number(
          req.params
            .conversationId,
        );

      const senderId =
        Number(
          req.body.senderId,
        );

      if (
        !Number.isInteger(
          conversationId,
        ) ||
        conversationId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "ID cuộc trò chuyện không hợp lệ.",
          });
      }

      if (
        !Number.isInteger(
          senderId,
        ) ||
        senderId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "senderId không hợp lệ.",
          });
      }

      // =====================================================
      // KIỂM TRA CONVERSATION
      // =====================================================

      const conversation =
        await prisma
          .conversation
          .findUnique({
            where: {
              id:
                conversationId,
            },
          });

      if (!conversation) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "Cuộc trò chuyện không tồn tại.",
          });
      }

      // =====================================================
      // KIỂM TRA MEMBERSHIP
      // =====================================================

      const senderMember =
        await prisma
          .conversationMember
          .findUnique({
            where: {
              conversationId_userId:
                {
                  conversationId,

                  userId:
                    senderId,
                },
            },
          });

      if (!senderMember) {
        return res
          .status(403)
          .json({
            success: false,

            message:
              "Bạn không phải thành viên của cuộc trò chuyện.",
          });
      }

      // =====================================================
      // FILES
      // =====================================================

      const files =
        req.files as
          | Express.Multer.File[]
          | undefined;

      if (
        !files ||
        files.length === 0
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Vui lòng chọn ít nhất một ảnh.",
          });
      }

      // =====================================================
      // CREATE MESSAGE + MESSAGE IMAGES
      // =====================================================

      const message =
        await prisma.message.create({
          data: {
            content: "",

            conversationId,

            senderId,

            isRead: false,

            images: {
              create:
                files.map(
                  (file) => ({
                    imageUrl:
                      `/uploads/messages/${file.filename}`,
                  }),
                ),
            },
          },

          include: {
            sender: {
              select: {
                id: true,

                fullName:
                  true,

                studentId:
                  true,

                avatarUrl:
                  true,

                isOnline:
                  true,
              },
            },

            images: {
              orderBy: {
                createdAt:
                  "asc",
              },
            },
          },
        });

      // =====================================================
      // UPDATE CONVERSATION
      // =====================================================

      await prisma
        .conversation
        .update({
          where: {
            id:
              conversationId,
          },

          data: {
            updatedAt:
              new Date(),
          },
        });

      // =====================================================
      // NOTIFICATION
      // =====================================================

      const otherMembers =
        await prisma
          .conversationMember
          .findMany({
            where: {
              conversationId,

              userId: {
                not:
                  senderId,
              },

              // Nếu đã thêm isMuted vào Prisma
              // thì người tắt thông báo sẽ không nhận notification.
              isMuted: false,
            },

            select: {
              userId: true,
            },
          });

      for (
        const member of
        otherMembers
      ) {
        await createNotification({
          type: "MESSAGE",

          title:
            "Tin nhắn mới",

          message:
            `${message.sender.fullName} đã gửi ảnh.`,

          receiverId:
            member.userId,

          creatorId:
            senderId,

          targetId:
            conversationId,
        });
      }

      // =====================================================
      // RESPONSE
      // =====================================================

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Đã gửi ảnh.",

          data: {
            id:
              message.id,

            content:
              message.content,

            conversationId:
              message.conversationId,

            senderId:
              message.senderId,

            sender:
              message.sender,

            images:
              message.images,

            isRead:
              message.isRead,

            createdAt:
              message.createdAt,
          },
        });
    } catch (error) {
      console.error(
        "SEND IMAGE MESSAGE ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            error instanceof Error
              ? error.message
              : "Không thể gửi ảnh.",
        });
    }
  },
);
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

  images: {
    orderBy: {
      createdAt: "asc",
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

          isMuted: false,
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
  id:
    message.id,

  content:
    message.content,

  conversationId:
    message.conversationId,

  senderId:
    message.senderId,

  sender:
    message.sender,

  images:
    message.images,

  isRead:
    message.isRead,

  createdAt:
    message.createdAt,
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