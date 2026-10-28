import { Router } from "express";

import {
  AdminAuditAction,
  AdminAuditEntityType,
  Prisma,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";

import {
  createAdminAuditLog,
  getAdminAuditRequestContext,
} from "../../lib/admin-audit.js";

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

function getAdminId(
  req: unknown,
) {
  return (
    req as AuthenticatedRequest
  ).userId;
}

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
// GET /api/admin/comments
//
// Query:
// q         = nội dung / tác giả / MSSV / email / nội dung bài
// status    = active | deleted | all
// anonymous = all | yes | no
// page      = 1...
// limit     = 1..100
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

      const status =
        req.query.status ===
          "deleted" ||
        req.query.status ===
          "all"
          ? req.query.status
          : "active";

      const anonymous =
        req.query.anonymous ===
          "yes" ||
        req.query.anonymous ===
          "no"
          ? req.query.anonymous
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

      const where:
        Prisma.CommentWhereInput =
        {
          ...(status ===
          "active"
            ? {
                isDeleted:
                  false,
              }
            : status ===
                "deleted"
              ? {
                  isDeleted:
                    true,
                }
              : {}),

          ...(anonymous ===
          "yes"
            ? {
                isAnonymous:
                  true,
              }
            : anonymous ===
                "no"
              ? {
                  isAnonymous:
                    false,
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
                  {
                    post: {
                      is: {
                        content: {
                          contains:
                            q,
                        },
                      },
                    },
                  },
                ],
              }
            : {}),
        };

      const [
        comments,
        total,
        activeCount,
        deletedCount,
        anonymousCount,
      ] =
        await prisma.$transaction([
          prisma.comment.findMany({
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
              content: true,
              postId: true,

              isAnonymous:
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

              post: {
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
                      fullName:
                        true,
                      studentId:
                        true,
                    },
                  },
                },
              },

              _count: {
                select: {
                  reports:
                    true,
                },
              },
            },
          }),

          prisma.comment.count({
            where,
          }),

          prisma.comment.count({
            where: {
              isDeleted:
                false,
            },
          }),

          prisma.comment.count({
            where: {
              isDeleted:
                true,
            },
          }),

          prisma.comment.count({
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
          "Lấy danh sách bình luận thành công.",

        data:
          comments,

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

          anonymous:
            anonymousCount,
        },
      });
    } catch (error) {
      console.error(
        "ADMIN COMMENTS ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể lấy danh sách bình luận.",
      });
    }
  },
);

// ============================================================
// DELETE /api/admin/comments/:id
// Soft delete bình luận.
// ============================================================

router.delete(
  "/:id",
  async (req, res) => {
    try {
      const adminId =
        getAdminId(req);

      const auditContext =
        getAdminAuditRequestContext(
          req,
        );

      const commentId =
        Number(
          req.params.id,
        );

      const reason =
        typeof req.body
          ?.reason ===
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
          commentId,
        ) ||
        commentId <= 0
      ) {
        return res.status(400).json({
          success: false,

          message:
            "ID bình luận không hợp lệ.",
        });
      }

      if (!reason) {
        return res.status(400).json({
          success: false,

          message:
            "Vui lòng nhập lý do ẩn bình luận.",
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

      const comment =
        await prisma.comment.findUnique({
          where: {
            id:
              commentId,
          },

          select: {
            id: true,
            content: true,
            postId: true,

            isAnonymous:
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

      if (!comment) {
        return res.status(404).json({
          success: false,

          message:
            "Không tìm thấy bình luận.",
        });
      }

      if (
        comment.isDeleted
      ) {
        return res.status(409).json({
          success: false,

          message:
            "Bình luận này đã bị ẩn trước đó.",
        });
      }

      const now =
        new Date();

      const updated =
        await prisma.$transaction(
          async (tx) => {
            const result =
              await tx.comment.update({
                where: {
                  id:
                    commentId,
                },

                data: {
                  isDeleted:
                    true,

                  deletedAt:
                    now,

                  deletedById:
                    adminId,

                  deletionReason:
                    reason,
                },

                select: {
                  id: true,
                  postId: true,
                  isDeleted:
                    true,
                  deletedAt:
                    true,
                  deletionReason:
                    true,
                },
              });

            await createAdminAuditLog(
              tx,
              {
                actorAdminId:
                  adminId,

                action:
                  AdminAuditAction.COMMENT_SOFT_DELETE,

                entityType:
                  AdminAuditEntityType.COMMENT,

                entityId:
                  commentId,

                description:
                  `Admin #${adminId} đã ẩn bình luận #${commentId}.`,

                metadata: {
                  commentId,

                  postId:
                    comment.postId,

                  authorId:
                    comment.author.id,

                  authorStudentId:
                    comment.author.studentId,

                  isAnonymous:
                    comment.isAnonymous,

                  reason,

                  contentPreview:
                    comment.content.slice(
                      0,
                      200,
                    ),

                  previousIsDeleted:
                    false,

                  newIsDeleted:
                    true,
                },

                ...auditContext,
              },
            );

            return result;
          },
        );

      return res.status(200).json({
        success: true,

        message:
          "Đã ẩn bình luận.",

        data:
          updated,
      });
    } catch (error) {
      console.error(
        "ADMIN SOFT DELETE COMMENT ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể ẩn bình luận.",
      });
    }
  },
);

// ============================================================
// PATCH /api/admin/comments/:id/restore
// ============================================================

router.patch(
  "/:id/restore",
  async (req, res) => {
    try {
      const adminId =
        getAdminId(req);

      const auditContext =
        getAdminAuditRequestContext(
          req,
        );

      const commentId =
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
          commentId,
        ) ||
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
            id:
              commentId,
          },

          select: {
            id: true,
            content: true,
            postId: true,

            isAnonymous:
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

      if (!comment) {
        return res.status(404).json({
          success: false,

          message:
            "Không tìm thấy bình luận.",
        });
      }

      if (
        !comment.isDeleted
      ) {
        return res.status(409).json({
          success: false,

          message:
            "Bình luận này đang hiển thị.",
        });
      }

      const restored =
        await prisma.$transaction(
          async (tx) => {
            const result =
              await tx.comment.update({
                where: {
                  id:
                    commentId,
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
                  postId: true,
                  isDeleted:
                    true,
                },
              });

            await createAdminAuditLog(
              tx,
              {
                actorAdminId:
                  adminId,

                action:
                  AdminAuditAction.COMMENT_RESTORE,

                entityType:
                  AdminAuditEntityType.COMMENT,

                entityId:
                  commentId,

                description:
                  `Admin #${adminId} đã khôi phục bình luận #${commentId}.`,

                metadata: {
                  commentId,

                  postId:
                    comment.postId,

                  authorId:
                    comment.author.id,

                  authorStudentId:
                    comment.author.studentId,

                  isAnonymous:
                    comment.isAnonymous,

                  contentPreview:
                    comment.content.slice(
                      0,
                      200,
                    ),

                  previousIsDeleted:
                    true,

                  newIsDeleted:
                    false,
                },

                ...auditContext,
              },
            );

            return result;
          },
        );

      return res.status(200).json({
        success: true,

        message:
          "Đã khôi phục bình luận.",

        data:
          restored,
      });
    } catch (error) {
      console.error(
        "ADMIN RESTORE COMMENT ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể khôi phục bình luận.",
      });
    }
  },
);

export default router;
