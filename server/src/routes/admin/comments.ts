import { Router } from "express";

import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

// ============================================================
// GET /api/admin/comments
// ADMIN: Lấy toàn bộ bình luận
// ============================================================

router.get(
  "/",
  authenticateToken,
  requireAdmin,
  async (_req, res) => {
    try {
      const comments =
        await prisma.comment.findMany({
          orderBy: {
            createdAt: "desc",
          },

          include: {
            author: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
                email: true,
              },
            },

            post: {
              select: {
                id: true,
                content: true,
                isAnonymous: true,
                confessionNumber: true,
              },
            },
          },
        });

      return res.json({
        success: true,
        message:
          "Lấy danh sách bình luận thành công.",
        data: comments,
      });
    } catch (error) {
      console.error(
        "ADMIN COMMENTS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể lấy danh sách bình luận.",
      });
    }
  }
);

// ============================================================
// DELETE /api/admin/comments/:id
// ADMIN: Xóa bất kỳ bình luận nào
// ============================================================

router.delete(
  "/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const commentId =
        Number(req.params.id);

      if (
        !Number.isInteger(commentId) ||
        commentId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID bình luận không hợp lệ.",
        });
      }

      const comment =
        await prisma.comment.findUnique({
          where: {
            id: commentId,
          },

          select: {
            id: true,
            postId: true,
            isAnonymous: true,
          },
        });

      if (!comment) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy bình luận.",
        });
      }

      await prisma.comment.delete({
        where: {
          id: commentId,
        },
      });

      return res.json({
        success: true,
        message:
          "Admin đã xóa bình luận.",
        data: {
          id: commentId,
          postId: comment.postId,
        },
      });
    } catch (error) {
      console.error(
        "DELETE ADMIN COMMENT ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể xóa bình luận.",
      });
    }
  }
);

export default router;