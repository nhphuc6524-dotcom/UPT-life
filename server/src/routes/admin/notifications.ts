import { Router } from "express";

import {
  NotificationType,
  Prisma,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

router.use(
  authenticateToken,
  requireAdmin,
);

function parsePositiveInt(
  value: unknown,
  fallback: number,
) {
  const number =
    Number(value);

  if (
    !Number.isInteger(number) ||
    number <= 0
  ) {
    return fallback;
  }

  return number;
}

// ============================================================
// GET /api/admin/notifications
//
// Query:
// q      = tiêu đề / nội dung / tên / MSSV / email
// type   = LIKE | COMMENT | CONNECTION | MESSAGE | EVENT | SCHOOL
// read   = all | read | unread
// page   = 1...
// limit  = 1..100
// ============================================================

router.get(
  "/",
  async (req, res) => {
    try {
      const q =
        typeof req.query.q ===
        "string"
          ? req.query.q.trim()
          : "";

      const rawType =
        typeof req.query.type ===
        "string"
          ? req.query.type
              .trim()
              .toUpperCase()
          : "";

      let type:
        NotificationType
        | undefined;

      if (rawType) {
        const allowed =
          Object.values(
            NotificationType,
          );

        if (
          !allowed.includes(
            rawType as NotificationType,
          )
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Loại thông báo không hợp lệ.",
          });
        }

        type =
          rawType as NotificationType;
      }

      const read =
        req.query.read === "read" ||
        req.query.read === "unread"
          ? req.query.read
          : "all";

      const page =
        parsePositiveInt(
          req.query.page,
          1,
        );

      const limit =
        Math.min(
          parsePositiveInt(
            req.query.limit,
            20,
          ),
          100,
        );

      const skip =
        (page - 1) * limit;

      const userSearch =
        q
          ? {
              OR: [
                {
                  fullName: {
                    contains:
                      q,
                  },
                },
                {
                  studentId: {
                    contains:
                      q,
                  },
                },
                {
                  email: {
                    contains:
                      q,
                  },
                },
              ],
            }
          : undefined;

      const where:
        Prisma.NotificationWhereInput =
        {
          ...(type
            ? {
                type,
              }
            : {}),

          ...(read === "read"
            ? {
                isRead:
                  true,
              }
            : read === "unread"
              ? {
                  isRead:
                    false,
                }
              : {}),

          ...(q
            ? {
                OR: [
                  {
                    title: {
                      contains:
                        q,
                    },
                  },
                  {
                    message: {
                      contains:
                        q,
                    },
                  },
                  {
                    receiver: {
                      is:
                        userSearch,
                    },
                  },
                  {
                    creator: {
                      is:
                        userSearch,
                    },
                  },
                ],
              }
            : {}),
        };

      const [
        notifications,
        total,
        allCount,
        unreadCount,
        readCount,
        schoolCount,
      ] =
        await prisma.$transaction([
          prisma.notification.findMany({
            where,

            skip,
            take:
              limit,

            orderBy: [
              {
                createdAt:
                  "desc",
              },
              {
                id:
                  "desc",
              },
            ],

            select: {
              id: true,
              type: true,
              title: true,
              message: true,

              receiverId:
                true,

              creatorId:
                true,

              targetId:
                true,

              isRead:
                true,

              createdAt:
                true,

              receiver: {
                select: {
                  id: true,
                  fullName: true,
                  studentId: true,
                  email: true,
                  avatarUrl:
                    true,
                  major:
                    true,
                  className:
                    true,
                },
              },

              creator: {
                select: {
                  id: true,
                  fullName: true,
                  studentId: true,
                  email: true,
                  avatarUrl:
                    true,
                },
              },
            },
          }),

          prisma.notification.count({
            where,
          }),

          prisma.notification.count(),

          prisma.notification.count({
            where: {
              isRead:
                false,
            },
          }),

          prisma.notification.count({
            where: {
              isRead:
                true,
            },
          }),

          prisma.notification.count({
            where: {
              type:
                NotificationType.SCHOOL,
            },
          }),
        ]);

      const totalPages =
        Math.max(
          1,
          Math.ceil(
            total / limit,
          ),
        );

      return res.status(200).json({
        success: true,

        message:
          "Lấy danh sách thông báo thành công.",

        data:
          notifications,

        pagination: {
          page,
          limit,
          total,
          totalPages,
        },

        summary: {
          total:
            allCount,

          unread:
            unreadCount,

          read:
            readCount,

          school:
            schoolCount,
        },
      });
    } catch (error) {
      console.error(
        "ADMIN NOTIFICATIONS ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể lấy danh sách thông báo.",
      });
    }
  },
);

// ============================================================
// DELETE /api/admin/notifications/:id
//
// Notification không có soft-delete trong schema,
// nên thao tác này xóa thật notification.
// ============================================================

router.delete(
  "/:id",
  async (req, res) => {
    try {
      const notificationId =
        Number(
          req.params.id,
        );

      if (
        !Number.isInteger(
          notificationId,
        ) ||
        notificationId <= 0
      ) {
        return res.status(400).json({
          success: false,

          message:
            "ID thông báo không hợp lệ.",
        });
      }

      const notification =
        await prisma.notification.findUnique({
          where: {
            id:
              notificationId,
          },

          select: {
            id: true,
            type: true,
            title: true,
            receiverId:
              true,

            receiver: {
              select: {
                fullName:
                  true,
                studentId:
                  true,
              },
            },
          },
        });

      if (!notification) {
        return res.status(404).json({
          success: false,

          message:
            "Không tìm thấy thông báo.",
        });
      }

      await prisma.notification.delete({
        where: {
          id:
            notificationId,
        },
      });

      return res.status(200).json({
        success: true,

        message:
          `Đã xóa thông báo của ${notification.receiver.fullName}.`,

        data: {
          id:
            notification.id,

          type:
            notification.type,

          receiverId:
            notification.receiverId,
        },
      });
    } catch (error) {
      console.error(
        "DELETE ADMIN NOTIFICATION ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể xóa thông báo.",
      });
    }
  },
);

export default router;
