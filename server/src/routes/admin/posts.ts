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
      const posts =
        await prisma.post.findMany({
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

            _count: {
              select: {
                likes: true,
                comments: true,
              },
            },
          },
        });

      return res.json({
        success: true,
        message:
          "Lấy danh sách bài viết thành công.",
        data: posts,
      });
    } catch (error) {
      console.error(
        "ADMIN POSTS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể lấy danh sách bài viết.",
      });
    }
  }
);

export default router;