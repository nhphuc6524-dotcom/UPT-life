import { Router } from "express";

import {
  AdminAuditAction,
  AdminAuditEntityType,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";

import {
  authenticateToken,
  type AuthenticatedRequest,
} from "../../middleware/auth.js";

import {
  requireAdmin,
} from "../../middleware/admin.js";

const router = Router();

router.use(
  authenticateToken,
  requireAdmin,
);

// ============================================================
// GET /api/admin/posts
// Admin: danh sách bài viết
//
// Query:
// q       = nội dung / tên / MSSV / email
// status  = active | deleted | all
// type    = all | post | confession
// page    = 1...
// limit   = 1..100
// ============================================================

router.get(
  "/",
  async (req, res) => {
    try {
      const q =
        typeof req.query.q === "string"
          ? req.query.q.trim()
          : "";

      const status =
        req.query.status === "deleted" ||
        req.query.status === "all"
          ? req.query.status
          : "active";

      const type =
        req.query.type === "post" ||
        req.query.type === "confession"
          ? req.query.type
          : "all";

      const rawPage =
        Number(req.query.page);

      const rawLimit =
        Number(req.query.limit);

      const page =
        Number.isInteger(rawPage) &&
        rawPage > 0
          ? rawPage
          : 1;

      const limit =
        Number.isInteger(rawLimit) &&
        rawLimit > 0
          ? Math.min(rawLimit, 100)
          : 12;

      const skip =
        (page - 1) * limit;

      const where = {
        ...(status === "active"
          ? {
              isDeleted:
                false,
            }
          : status === "deleted"
            ? {
                isDeleted:
                  true,
              }
            : {}),

        ...(type === "post"
          ? {
              isAnonymous:
                false,
            }
          : type === "confession"
            ? {
                isAnonymous:
                  true,
              }
            : {}),

        ...(q
          ? {
              OR: [
                {
                  content: {
                    contains:
                      q,
                  },
                },
                {
                  author: {
                    is: {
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
                    },
                  },
                },
              ],
            }
          : {}),
      };

      const [
        total,
        posts,
        activeCount,
        deletedCount,
        confessionCount,
      ] =
        await prisma.$transaction([
          prisma.post.count({
            where,
          }),

          prisma.post.findMany({
            where,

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

            skip,
            take:
              limit,

            select: {
              id: true,
              content: true,
              privacy: true,

              isAnonymous:
                true,

              confessionNumber:
                true,

              isDeleted:
                true,

              deletedAt:
                true,

              deletedById:
                true,

              deletionReason:
                true,

              createdAt:
                true,

              updatedAt:
                true,

              author: {
                select: {
                  id: true,
                  fullName: true,
                  studentId: true,
                  email: true,
                  avatarUrl:
                    true,
                },
              },

              club: {
                select: {
                  id: true,
                  name: true,
                  shortName:
                    true,
                },
              },

              images: {
                select: {
                  id: true,
                  imageUrl:
                    true,
                },

                orderBy: {
                  id: "asc",
                },
              },

              _count: {
                select: {
                  likes: true,
                  comments: true,
                  reports: true,
                },
              },
            },
          }),

          prisma.post.count({
            where: {
              isDeleted:
                false,
            },
          }),

          prisma.post.count({
            where: {
              isDeleted:
                true,
            },
          }),

          prisma.post.count({
            where: {
              isAnonymous:
                true,
              isDeleted:
                false,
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
          "Lấy danh sách bài viết thành công.",

        data:
          posts,

        pagination: {
          page,
          limit,
          total,
          totalPages,
        },

        summary: {
          active:
            activeCount,

          deleted:
            deletedCount,

          confessions:
            confessionCount,
        },
      });
    } catch (error) {
      console.error(
        "ADMIN POSTS ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể lấy danh sách bài viết.",
      });
    }
  },
);

// ============================================================
// DELETE /api/admin/posts/:id
// Soft delete bài viết.
// Không xóa ảnh vật lý để còn có thể khôi phục.
// ============================================================

router.delete(
  "/:id",
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      const adminId =
        authReq.userId;

      const postId =
        Number(
          req.params.id,
        );

      const reason =
        typeof req.body?.reason ===
        "string"
          ? req.body.reason.trim()
          : "";

      if (!adminId) {
        return res.status(401).json({
          success: false,

          message:
            "Không xác định được quản trị viên.",
        });
      }

      if (
        !Number.isInteger(
          postId,
        ) ||
        postId <= 0
      ) {
        return res.status(400).json({
          success: false,

          message:
            "ID bài viết không hợp lệ.",
        });
      }

      if (!reason) {
        return res.status(400).json({
          success: false,

          message:
            "Vui lòng nhập lý do ẩn bài viết.",
        });
      }

      if (
        reason.length >
        500
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Lý do không được vượt quá 500 ký tự.",
        });
      }

      const post =
        await prisma.post.findUnique({
          where: {
            id:
              postId,
          },

          select: {
            id: true,
            content: true,

            isAnonymous:
              true,

            confessionNumber:
              true,

            isDeleted:
              true,

            author: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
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

      if (
        post.isDeleted
      ) {
        return res.status(409).json({
          success: false,

          message:
            "Bài viết này đã bị ẩn trước đó.",
        });
      }

      const deletedAt =
        new Date();

      const updated =
        await prisma.$transaction(
          async (tx) => {
            const result =
              await tx.post.update({
                where: {
                  id:
                    postId,
                },

                data: {
                  isDeleted:
                    true,

                  deletedAt,

                  deletedById:
                    adminId,

                  deletionReason:
                    reason,
                },

                select: {
                  id: true,
                  isDeleted:
                    true,
                  deletedAt:
                    true,
                  deletionReason:
                    true,
                },
              });

            await tx.adminAuditLog.create({
              data: {
                actorAdminId:
                  adminId,

                action:
                  AdminAuditAction.POST_SOFT_DELETE,

                entityType:
                  AdminAuditEntityType.POST,

                entityId:
                  postId,

                description:
                  post.isAnonymous
                    ? `Ẩn Confession #${post.confessionNumber ?? post.id}.`
                    : `Ẩn bài viết của ${post.author.fullName} (${post.author.studentId}).`,

                metadata: {
                  postId:
                    post.id,

                  authorId:
                    post.author.id,

                  isAnonymous:
                    post.isAnonymous,

                  confessionNumber:
                    post.confessionNumber,

                  reason,

                  contentPreview:
                    post.content.slice(
                      0,
                      200,
                    ),
                },

                ipAddress:
                  req.ip ??
                  null,

                userAgent:
                  req.get(
                    "user-agent",
                  ) ?? null,
              },
            });

            return result;
          },
        );

      return res.status(200).json({
        success: true,

        message:
          post.isAnonymous
            ? "Đã ẩn Confession."
            : "Đã ẩn bài viết.",

        data:
          updated,
      });
    } catch (error) {
      console.error(
        "ADMIN SOFT DELETE POST ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể ẩn bài viết.",
      });
    }
  },
);

// ============================================================
// PATCH /api/admin/posts/:id/restore
// Khôi phục bài viết đã bị soft delete.
// ============================================================

router.patch(
  "/:id/restore",
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      const adminId =
        authReq.userId;

      const postId =
        Number(
          req.params.id,
        );

      if (!adminId) {
        return res.status(401).json({
          success: false,

          message:
            "Không xác định được quản trị viên.",
        });
      }

      if (
        !Number.isInteger(
          postId,
        ) ||
        postId <= 0
      ) {
        return res.status(400).json({
          success: false,

          message:
            "ID bài viết không hợp lệ.",
        });
      }

      const post =
        await prisma.post.findUnique({
          where: {
            id:
              postId,
          },

          select: {
            id: true,
            content: true,

            isAnonymous:
              true,

            confessionNumber:
              true,

            isDeleted:
              true,

            author: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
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

      if (
        !post.isDeleted
      ) {
        return res.status(409).json({
          success: false,

          message:
            "Bài viết này đang hiển thị.",
        });
      }

      const restored =
        await prisma.$transaction(
          async (tx) => {
            const result =
              await tx.post.update({
                where: {
                  id:
                    postId,
                },

                data: {
                  isDeleted:
                    false,

                  deletedAt:
                    null,

                  deletedById:
                    null,

                  deletionReason:
                    null,
                },

                select: {
                  id: true,
                  isDeleted:
                    true,
                },
              });

            await tx.adminAuditLog.create({
              data: {
                actorAdminId:
                  adminId,

                action:
                  AdminAuditAction.POST_RESTORE,

                entityType:
                  AdminAuditEntityType.POST,

                entityId:
                  postId,

                description:
                  post.isAnonymous
                    ? `Khôi phục Confession #${post.confessionNumber ?? post.id}.`
                    : `Khôi phục bài viết của ${post.author.fullName} (${post.author.studentId}).`,

                metadata: {
                  postId:
                    post.id,

                  authorId:
                    post.author.id,

                  isAnonymous:
                    post.isAnonymous,

                  confessionNumber:
                    post.confessionNumber,

                  contentPreview:
                    post.content.slice(
                      0,
                      200,
                    ),
                },

                ipAddress:
                  req.ip ??
                  null,

                userAgent:
                  req.get(
                    "user-agent",
                  ) ?? null,
              },
            });

            return result;
          },
        );

      return res.status(200).json({
        success: true,

        message:
          post.isAnonymous
            ? "Đã khôi phục Confession."
            : "Đã khôi phục bài viết.",

        data:
          restored,
      });
    } catch (error) {
      console.error(
        "ADMIN RESTORE POST ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể khôi phục bài viết.",
      });
    }
  },
);

export default router;
