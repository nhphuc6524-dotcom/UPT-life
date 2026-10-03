import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import { prisma } from "../lib/prisma.js";
import { createNotification } from "../lib/notifications.js";
import { isUserOnline } from "../utils/activity.js";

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
  destination: (_req, _file, cb) => {
    cb(null, messageUploadDir);
  },

  filename: (_req, file, cb) => {
    const extension =
      path.extname(file.originalname) || ".jpg";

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
    fileSize: 10 * 1024 * 1024,
    files: 6,
  },

  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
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

// ============================================================
// XÓA FILE ẢNH ĐÃ UPLOAD KHI REQUEST BỊ TỪ CHỐI
// ============================================================

function removeUploadedMessageFiles(
  files?: Express.Multer.File[],
) {
  if (!files || files.length === 0) {
    return;
  }

  for (const file of files) {
    try {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    } catch (error) {
      console.error(
        "REMOVE MESSAGE UPLOAD ERROR:",
        error,
      );
    }
  }
}

// ============================================================
// KIỂM TRA QUYỀN GỬI TIN NHẮN
//
// Group chat:
// - chỉ cần sender là thành viên
// - không áp dụng allowMessages
//
// Chat cá nhân:
// - sender phải là thành viên
// - người còn lại phải allowMessages = true
// ============================================================

type MessagePermissionResult =
  | {
      ok: true;
      isGroup: boolean;
    }
  | {
      ok: false;
      status: number;
      message: string;
    };

async function checkMessagePermission(
  conversationId: number,
  senderId: number,
): Promise<MessagePermissionResult> {
  const conversation =
    await prisma.conversation.findUnique({
      where: {
        id: conversationId,
      },

      select: {
        id: true,
        isGroup: true,

        members: {
          select: {
            userId: true,

            user: {
              select: {
                allowMessages: true,
              },
            },
          },
        },
      },
    });

  if (!conversation) {
    return {
      ok: false,
      status: 404,
      message:
        "Cuộc trò chuyện không tồn tại.",
    };
  }

  const senderMember =
    conversation.members.find(
      (member) =>
        member.userId === senderId,
    );

  if (!senderMember) {
    return {
      ok: false,
      status: 403,
      message:
        "Bạn không phải thành viên của cuộc trò chuyện.",
    };
  }

  // Group chat không bị chặn bởi allowMessages.
  if (conversation.isGroup) {
    return {
      ok: true,
      isGroup: true,
    };
  }

  const receiverMember =
    conversation.members.find(
      (member) =>
        member.userId !== senderId,
    );

  if (!receiverMember) {
    return {
      ok: false,
      status: 400,
      message:
        "Cuộc trò chuyện cá nhân không hợp lệ.",
    };
  }

  if (
    !receiverMember.user.allowMessages
  ) {
    return {
      ok: false,
      status: 403,
      message:
        "Người dùng này hiện không cho phép nhận tin nhắn.",
    };
  }

  return {
    ok: true,
    isGroup: false,
  };
}

// ============================================================
// GET /api/conversations/:conversationId/messages?userId=1
// Lấy danh sách tin nhắn trong một cuộc trò chuyện.
// ============================================================

router.get(
  "/:conversationId/messages",
  async (req, res) => {
    try {
      const conversationId = Number(
        req.params.conversationId,
      );

      const userId = Number(
        req.query.userId,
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
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "userId không hợp lệ.",
          });
      }

      const conversation =
        await prisma.conversation.findUnique({
          where: {
            id: conversationId,
          },

          select: {
            id: true,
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

        return res
          .status(403)
          .json({
            success: false,
            message:
              "Bạn không phải thành viên của cuộc trò chuyện.",
          });
      }

      const messages =
        await prisma.message.findMany({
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
                lastActiveAt: true,
                showOnlineStatus: true,
              },
            },

            images: {
              orderBy: {
                createdAt: "asc",
              },
            },
          },
        });

      const data = messages.map(
        (message) => ({
          id: message.id,

          content:
            message.content,

          conversationId:
            message.conversationId,

          senderId:
            message.senderId,

          sender: {
            id:
              message.sender.id,

            fullName:
              message.sender.fullName,

            studentId:
              message.sender.studentId,

            avatarUrl:
              message.sender.avatarUrl,

            isOnline:
              message.sender
                .showOnlineStatus
                ? isUserOnline(
                    message.sender
                      .isOnline,
                    message.sender
                      .lastActiveAt,
                  )
                : false,
          },

          images:
            message.images,

          isRead:
            message.isRead,

          createdAt:
            message.createdAt,
        }),
      );

      return res.json({
        success: true,
        count: data.length,
        data,
      });
    } catch (error) {
      console.error(
        "GET /api/conversations/:conversationId/messages error:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Không thể lấy danh sách tin nhắn.",
        });
    }
  },
);

// ============================================================
// POST /api/conversations/:conversationId/messages/images
// Gửi tối đa 6 ảnh trong một tin nhắn.
// multipart/form-data:
// - senderId
// - images[]
// ============================================================

router.post(
  "/:conversationId/messages/images",

  uploadMessageImages.array(
    "images",
    6,
  ),

  async (req, res) => {
    const files =
      req.files as
        | Express.Multer.File[]
        | undefined;

    let messageCreated = false;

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
        removeUploadedMessageFiles(
          files,
        );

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
        removeUploadedMessageFiles(
          files,
        );

        return res
          .status(400)
          .json({
            success: false,

            message:
              "senderId không hợp lệ.",
          });
      }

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

      // ======================================================
      // PRIVACY
      // ======================================================

      const permission =
        await checkMessagePermission(
          conversationId,
          senderId,
        );

      if (!permission.ok) {
        removeUploadedMessageFiles(
          files,
        );

        return res
          .status(
            permission.status,
          )
          .json({
            success: false,
            message:
              permission.message,
          });
      }

      // ======================================================
      // CREATE MESSAGE + MESSAGE IMAGES
      // ======================================================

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
                fullName: true,
                studentId: true,
                avatarUrl: true,

                isOnline: true,
                lastActiveAt: true,
                showOnlineStatus: true,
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

      messageCreated = true;

      // ======================================================
      // UPDATE CONVERSATION
      // ======================================================

      await prisma.conversation.update({
        where: {
          id:
            conversationId,
        },

        data: {
          updatedAt:
            new Date(),
        },
      });

      // ======================================================
      // NOTIFICATION
      // ======================================================

      const otherMembers =
        await prisma.conversationMember.findMany({
          where: {
            conversationId,

            userId: {
              not:
                senderId,
            },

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

      // ======================================================
      // RESPONSE
      // ======================================================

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

            sender: {
              id:
                message.sender.id,

              fullName:
                message.sender
                  .fullName,

              studentId:
                message.sender
                  .studentId,

              avatarUrl:
                message.sender
                  .avatarUrl,

              isOnline:
                message.sender
                  .showOnlineStatus
                  ? isUserOnline(
                      message.sender
                        .isOnline,
                      message.sender
                        .lastActiveAt,
                    )
                  : false,
            },

            images:
              message.images,

            isRead:
              message.isRead,

            createdAt:
              message.createdAt,
          },
        });
    } catch (error) {
      if (!messageCreated) {
        removeUploadedMessageFiles(
          files,
        );
      }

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

// ============================================================
// POST /api/conversations/:conversationId/messages
// Gửi một tin nhắn văn bản.
// Body:
// {
//   senderId: 1,
//   content: "Xin chào!"
// }
// ============================================================

router.post(
  "/:conversationId/messages",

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

      const content =
        req.body.content;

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

      if (
        typeof content !==
          "string" ||
        content.trim().length ===
          0
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Nội dung tin nhắn không được để trống.",
          });
      }

      if (
        content.trim().length >
        2000
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Tin nhắn không được vượt quá 2000 ký tự.",
          });
      }

      // ======================================================
      // PRIVACY
      // ======================================================

      const permission =
        await checkMessagePermission(
          conversationId,
          senderId,
        );

      if (!permission.ok) {
        return res
          .status(
            permission.status,
          )
          .json({
            success: false,
            message:
              permission.message,
          });
      }

      // ======================================================
      // CREATE MESSAGE
      // ======================================================

      const message =
        await prisma.message.create({
          data: {
            content:
              content.trim(),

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
                lastActiveAt: true,
                showOnlineStatus: true,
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

      // ======================================================
      // NOTIFICATION
      // ======================================================

      const otherMembers =
        await prisma.conversationMember.findMany({
          where: {
            conversationId,

            userId: {
              not:
                senderId,
            },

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
            `${message.sender.fullName} đã gửi cho bạn một tin nhắn.`,

          receiverId:
            member.userId,

          creatorId:
            senderId,

          targetId:
            conversationId,
        });
      }

      // ======================================================
      // UPDATE CONVERSATION
      // ======================================================

      await prisma.conversation.update({
        where: {
          id:
            conversationId,
        },

        data: {
          updatedAt:
            new Date(),
        },
      });

      // ======================================================
      // RESPONSE
      // ======================================================

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Đã gửi tin nhắn.",

          data: {
            id:
              message.id,

            content:
              message.content,

            conversationId:
              message.conversationId,

            senderId:
              message.senderId,

            sender: {
              id:
                message.sender.id,

              fullName:
                message.sender
                  .fullName,

              studentId:
                message.sender
                  .studentId,

              avatarUrl:
                message.sender
                  .avatarUrl,

              isOnline:
                message.sender
                  .showOnlineStatus
                  ? isUserOnline(
                      message.sender
                        .isOnline,
                      message.sender
                        .lastActiveAt,
                    )
                  : false,
            },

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
        error,
      );

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Không thể gửi tin nhắn.",
        });
    }
  },
);

export default router;
