import fs from "fs";
import path from "path";
import { Router } from "express";

import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

// ============================================================
// GET /api/admin/posts
// ADMIN: Lấy toàn bộ bài viết
// ============================================================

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

// ============================================================
// DELETE /api/admin/posts/:id
// ADMIN: Có quyền xóa bất kỳ bài viết nào
// ============================================================

router.delete(
  "/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const postId =
        Number(req.params.id);

      // ======================================================
      // VALIDATE ID
      // ======================================================

      if (
        !Number.isInteger(postId) ||
        postId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID bài viết không hợp lệ.",
        });
      }

      // ======================================================
      // FIND POST
      // ======================================================

      const post =
        await prisma.post.findUnique({
          where: {
            id: postId,
          },

          select: {
            id: true,

            isAnonymous: true,

            images: {
              select: {
                imageUrl: true,
              },
            },
          },
        });

      if (!post) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy bài viết.",
        });
      }

      // Lưu đường dẫn ảnh trước khi xóa database
      const imageUrls =
        post.images.map(
          (image) => image.imageUrl
        );

      // ======================================================
      // DELETE DATABASE
      // PostImage / Like / Comment đang Cascade
      // ======================================================

      await prisma.post.delete({
        where: {
          id: postId,
        },
      });

      // ======================================================
      // DELETE PHYSICAL IMAGES
      // ======================================================

      const postsUploadDir =
        path.resolve(
          process.cwd(),
          "uploads",
          "posts"
        );

      for (
        const imageUrl of imageUrls
      ) {
        try {
          const relativePath =
            imageUrl.replace(
              /^\/+/,
              ""
            );

          const filePath =
            path.resolve(
              process.cwd(),
              relativePath
            );

          // Chặn đường dẫn đi ra ngoài uploads/posts
          const relative =
            path.relative(
              postsUploadDir,
              filePath
            );

          if (
            relative.startsWith("..") ||
            path.isAbsolute(relative)
          ) {
            console.warn(
              "SKIP UNSAFE IMAGE PATH:",
              filePath
            );

            continue;
          }

          if (
            fs.existsSync(filePath)
          ) {
            fs.unlinkSync(filePath);

            console.log(
              "ADMIN DELETED POST IMAGE:",
              filePath
            );
          }
        } catch (fileError) {
          // DB đã xóa thành công nên
          // không làm request thất bại
          // chỉ vì file ảnh lỗi
          console.error(
            "ADMIN DELETE POST IMAGE ERROR:",
            fileError
          );
        }
      }

      return res.json({
        success: true,

        message:
          post.isAnonymous
            ? "Admin đã xóa Confession."
            : "Admin đã xóa bài viết.",

        data: {
          id: postId,
        },
      });
    } catch (error) {
      console.error(
        "DELETE ADMIN POST ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể xóa bài viết.",
      });
    }
  }
);

export default router;