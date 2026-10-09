import { Router } from "express";

import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

// ============================================================
// GET /api/admin/connections
// ADMIN: Lấy toàn bộ kết nối
// ============================================================

router.get(
  "/",
  authenticateToken,
  requireAdmin,
  async (_req, res) => {
    try {
      const connections =
        await prisma.connection.findMany({
          orderBy: {
            createdAt: "desc",
          },

          include: {
            sender: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
                email: true,
              },
            },

            receiver: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
                email: true,
              },
            },
          },
        });

      return res.json({
        success: true,
        message:
          "Lấy danh sách kết nối thành công.",
        data: connections,
      });
    } catch (error) {
      console.error(
        "ADMIN CONNECTIONS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể lấy danh sách kết nối.",
      });
    }
  }
);

// ============================================================
// DELETE /api/admin/connections/:id
// ADMIN: Xóa bất kỳ kết nối nào
// Không xóa Conversation / Message
// ============================================================

router.delete(
  "/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const connectionId =
        Number(req.params.id);

      if (
        !Number.isInteger(
          connectionId
        ) ||
        connectionId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID kết nối không hợp lệ.",
        });
      }

      const connection =
        await prisma.connection.findUnique({
          where: {
            id: connectionId,
          },

          select: {
            id: true,
            senderId: true,
            receiverId: true,
            status: true,
          },
        });

      if (!connection) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy kết nối.",
        });
      }

      await prisma.connection.delete({
        where: {
          id: connectionId,
        },
      });

      return res.json({
        success: true,

        message:
          connection.status ===
          "ACCEPTED"
            ? "Admin đã hủy kết bạn."
            : "Admin đã xóa lời mời kết nối.",

        data: {
          id: connectionId,
        },
      });
    } catch (error) {
      console.error(
        "DELETE ADMIN CONNECTION ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể xóa kết nối.",
      });
    }
  }
);

export default router;