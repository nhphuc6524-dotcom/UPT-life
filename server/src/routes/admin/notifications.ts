import { Router } from "express";

import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

// ============================================================
// GET /api/admin/notifications
// ADMIN: Lấy toàn bộ thông báo
// ============================================================

router.get(
  "/",
  authenticateToken,
  requireAdmin,
  async (_req, res) => {
    try {
      const notifications =
        await prisma.notification.findMany({
          orderBy: {
            createdAt: "desc",
          },

          select: {
            id: true,
            type: true,
            title: true,
            message: true,

            receiverId: true,
            creatorId: true,
            targetId: true,

            isRead: true,
            createdAt: true,
          },
        });

      // ======================================================
      // Lấy danh sách user liên quan
      // Không phụ thuộc tên relation trong Prisma
      // ======================================================

      const userIds = Array.from(
        new Set(
          notifications.flatMap(
            (notification) => {
              const ids = [
                notification.receiverId,
              ];

              if (
                notification.creatorId !==
                null
              ) {
                ids.push(
                  notification.creatorId
                );
              }

              return ids;
            }
          )
        )
      );

      const users =
        userIds.length > 0
          ? await prisma.user.findMany({
              where: {
                id: {
                  in: userIds,
                },
              },

              select: {
                id: true,
                fullName: true,
                studentId: true,
                email: true,
                avatarUrl: true,
              },
            })
          : [];

      const userMap = new Map(
        users.map((user) => [
          user.id,
          user,
        ])
      );

      const data =
        notifications.map(
          (notification) => ({
            ...notification,

            receiver:
              userMap.get(
                notification.receiverId
              ) ?? null,

            creator:
              notification.creatorId !==
              null
                ? userMap.get(
                    notification.creatorId
                  ) ?? null
                : null,
          })
        );

      return res.json({
        success: true,

        message:
          "Lấy danh sách thông báo thành công.",

        count: data.length,

        data,
      });
    } catch (error) {
      console.error(
        "ADMIN NOTIFICATIONS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể lấy danh sách thông báo.",
      });
    }
  }
);

// ============================================================
// DELETE /api/admin/notifications/:id
// ADMIN: Xóa bất kỳ thông báo nào
// ============================================================

router.delete(
  "/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const notificationId =
        Number(req.params.id);

      if (
        !Number.isInteger(
          notificationId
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
            id: notificationId,
          },

          select: {
            id: true,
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
          id: notificationId,
        },
      });

      return res.json({
        success: true,

        message:
          "Admin đã xóa thông báo.",

        data: {
          id: notificationId,
        },
      });
    } catch (error) {
      console.error(
        "DELETE ADMIN NOTIFICATION ERROR:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể xóa thông báo.",
      });
    }
  }
);

export default router;