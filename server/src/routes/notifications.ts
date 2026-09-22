import { Router } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

/**
 * GET /api/notifications?userId=1
 * Lấy danh sách thông báo của người dùng
 */
router.get("/", async (req, res) => {
  try {
    const userId = Number(req.query.userId);

    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    const notifications = await prisma.notification.findMany({
      where: {
        receiverId: userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
      },
    });

    const unreadCount = await prisma.notification.count({
      where: {
        receiverId: userId,
        isRead: false,
      },
    });

    return res.json({
      success: true,
      data: notifications,
      unreadCount,
    });
  } catch (error) {
    console.error("GET /notifications error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách thông báo.",
    });
  }
});

/**
 * PUT /api/notifications/:id/read
 * Đánh dấu một thông báo đã đọc
 */
router.put("/:id/read", async (req, res) => {
  try {
    const notificationId = Number(req.params.id);
    const userId = Number(req.body.userId);

    if (
      !notificationId ||
      Number.isNaN(notificationId) ||
      !userId ||
      Number.isNaN(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Dữ liệu không hợp lệ.",
      });
    }

    const notification = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        receiverId: userId,
      },
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông báo.",
      });
    }

    const updated = await prisma.notification.update({
      where: {
        id: notificationId,
      },
      data: {
        isRead: true,
      },
    });

    return res.json({
      success: true,
      message: "Đã đánh dấu thông báo là đã đọc.",
      data: updated,
    });
  } catch (error) {
    console.error("PUT /notifications/:id/read error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật thông báo.",
    });
  }
});

/**
 * PUT /api/notifications/read-all
 * Đánh dấu tất cả thông báo đã đọc
 */
router.put("/read-all", async (req, res) => {
  try {
    const userId = Number(req.body.userId);

    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    await prisma.notification.updateMany({
      where: {
        receiverId: userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return res.json({
      success: true,
      message: "Đã đánh dấu tất cả thông báo là đã đọc.",
    });
  } catch (error) {
    console.error("PUT /notifications/read-all error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật thông báo.",
    });
  }
});

/**
 * DELETE /api/notifications/:id
 * Xóa một thông báo
 */
router.delete("/:id", async (req, res) => {
  try {
    const notificationId = Number(req.params.id);
    const userId = Number(req.body.userId);

    if (
      !notificationId ||
      Number.isNaN(notificationId) ||
      !userId ||
      Number.isNaN(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Dữ liệu không hợp lệ.",
      });
    }

    const notification = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        receiverId: userId,
      },
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông báo.",
      });
    }

    await prisma.notification.delete({
      where: {
        id: notificationId,
      },
    });

    return res.json({
      success: true,
      message: "Đã xóa thông báo.",
    });
  } catch (error) {
    console.error("DELETE /notifications/:id error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể xóa thông báo.",
    });
  }
});

export default router;