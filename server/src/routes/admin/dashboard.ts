import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

router.get(
  "/",
  authenticateToken,
  requireAdmin,
  async (_req, res) => {
    try {
      const [
        students,
        posts,
        connections,
        notifications,
        onlineStudents,
      ] = await Promise.all([
        prisma.user.count({
          where: {
            role: "STUDENT",
          },
        }),

        prisma.post.count(),

        prisma.connection.count(),

        prisma.notification.count(),

        prisma.user.count({
          where: {
            role: "STUDENT",
            isOnline: true,
          },
        }),
      ]);

      return res.json({
        success: true,
        message: "Lấy thống kê dashboard thành công.",
        data: {
          students,
          posts,
          connections,
          notifications,
          onlineStudents,
        },
      });
    } catch (error) {
      console.error(
        "ADMIN DASHBOARD ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể lấy dữ liệu dashboard.",
      });
    }
  }
);

export default router;