import { Router } from "express";

import {
  Prisma,
  ReportReason,
  ReportTargetType,
} from "@prisma/client";

import { prisma } from "../lib/prisma.js";

import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";

const router = Router();

router.use(authenticateToken);

// ============================================================
// HELPER
// ============================================================

function getUserId(req: any) {
  return (
    req as AuthenticatedRequest
  ).userId;
}

function parseOptionalId(
  value: unknown
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  const id = Number(value);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return null;
  }

  return id;
}

// ============================================================
// POST /api/reports
//
// Sinh viên gửi báo cáo.
//
// Body:
// {
//   targetType: "POST" | "COMMENT" | "USER",
//   reason: "...",
//   description?: "...",
//
//   postId?: number,
//   commentId?: number,
//   reportedUserId?: number
// }
// ============================================================

router.post(
  "/",
  async (req, res) => {
    try {
      const userId =
        getUserId(req);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được người dùng.",
        });
      }

      // ======================================================
      // INPUT
      // ======================================================

      const targetType =
        String(
          req.body.targetType || ""
        )
          .trim()
          .toUpperCase();

      const reason =
        String(
          req.body.reason || ""
        )
          .trim()
          .toUpperCase();

      const rawDescription =
        String(
          req.body.description || ""
        ).trim();

      const description =
        rawDescription.length > 0
          ? rawDescription
          : null;

      // ======================================================
      // VALIDATE TARGET TYPE
      // ======================================================

      const allowedTargetTypes =
        Object.values(
          ReportTargetType
        );

      if (
        !allowedTargetTypes.includes(
          targetType as ReportTargetType
        )
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Loại nội dung báo cáo không hợp lệ.",
        });
      }

      // ======================================================
      // VALIDATE REASON
      // ======================================================

      const allowedReasons =
        Object.values(
          ReportReason
        );

      if (
        !allowedReasons.includes(
          reason as ReportReason
        )
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Lý do báo cáo không hợp lệ.",
        });
      }

      // ======================================================
      // DESCRIPTION
      // ======================================================

      if (
        description &&
        description.length > 1000
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Mô tả báo cáo không được vượt quá 1000 ký tự.",
        });
      }

      // ======================================================
      // TARGET IDS
      // ======================================================

      const postId =
        parseOptionalId(
          req.body.postId
        );

      const commentId =
        parseOptionalId(
          req.body.commentId
        );

      const reportedUserId =
        parseOptionalId(
          req.body.reportedUserId
        );

      const providedTargetCount =
        [
          postId,
          commentId,
          reportedUserId,
        ].filter(
          (id) => id !== null
        ).length;

      // Mỗi report chỉ được có đúng 1 target
      if (
        providedTargetCount !== 1
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Mỗi báo cáo phải có đúng một đối tượng.",
        });
      }

      // ======================================================
      // TARGET TYPE PHẢI KHỚP ID
      // ======================================================

      if (
        targetType ===
          ReportTargetType.POST &&
        postId === null
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Báo cáo bài viết phải có postId.",
        });
      }

      if (
        targetType ===
          ReportTargetType.COMMENT &&
        commentId === null
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Báo cáo bình luận phải có commentId.",
        });
      }

      if (
        targetType ===
          ReportTargetType.USER &&
        reportedUserId === null
      ) {
        return res.status(400).json({
          success: false,

          message:
            "Báo cáo sinh viên phải có reportedUserId.",
        });
      }

      // ======================================================
      // SNAPSHOT
      // ======================================================

      let targetSnapshot:
        Prisma.InputJsonValue;

      // ======================================================
      // REPORT POST
      // ======================================================

      if (
        targetType ===
        ReportTargetType.POST
      ) {
        const post =
          await prisma.post.findUnique({
            where: {
              id: postId!,
            },

            select: {
              id: true,
              content: true,
              privacy: true,

              isAnonymous: true,
              confessionNumber: true,

              authorId: true,
              clubId: true,

              createdAt: true,
              updatedAt: true,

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
          return res
            .status(404)
            .json({
              success: false,

              message:
                "Bài viết không tồn tại.",
            });
        }

        // Không report bài của chính mình
        if (
          post.authorId ===
          userId
        ) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Bạn không thể báo cáo bài viết của chính mình.",
            });
        }

        // Kiểm tra report trùng
        const existingReport =
          await prisma.report.findFirst({
            where: {
              reporterId:
                userId,

              postId:
                post.id,
            },

            select: {
              id: true,
              status: true,
            },
          });

        if (existingReport) {
          return res
            .status(409)
            .json({
              success: false,

              message:
                "Bạn đã báo cáo bài viết này trước đó.",

              data: {
                reportId:
                  existingReport.id,

                status:
                  existingReport.status,
              },
            });
        }

        // Snapshot bằng chứng
        targetSnapshot = {
          id: post.id,

          content:
            post.content,

          privacy:
            post.privacy,

          isAnonymous:
            post.isAnonymous,

          confessionNumber:
            post.confessionNumber,

          authorId:
            post.authorId,

          clubId:
            post.clubId,

          author: {
            id:
              post.author.id,

            fullName:
              post.author.fullName,

            studentId:
              post.author.studentId,
          },

          createdAt:
            post.createdAt.toISOString(),

          updatedAt:
            post.updatedAt.toISOString(),
        };
      }

      // ======================================================
      // REPORT COMMENT
      // ======================================================

      else if (
        targetType ===
        ReportTargetType.COMMENT
      ) {
        const comment =
          await prisma.comment.findUnique({
            where: {
              id: commentId!,
            },

            select: {
              id: true,

              content: true,

              isAnonymous: true,

              authorId: true,

              postId: true,

              createdAt: true,
              updatedAt: true,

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
          return res
            .status(404)
            .json({
              success: false,

              message:
                "Bình luận không tồn tại.",
            });
        }

        if (
          comment.authorId ===
          userId
        ) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Bạn không thể báo cáo bình luận của chính mình.",
            });
        }

        const existingReport =
          await prisma.report.findFirst({
            where: {
              reporterId:
                userId,

              commentId:
                comment.id,
            },

            select: {
              id: true,
              status: true,
            },
          });

        if (existingReport) {
          return res
            .status(409)
            .json({
              success: false,

              message:
                "Bạn đã báo cáo bình luận này trước đó.",

              data: {
                reportId:
                  existingReport.id,

                status:
                  existingReport.status,
              },
            });
        }

        targetSnapshot = {
          id:
            comment.id,

          content:
            comment.content,

          isAnonymous:
            comment.isAnonymous,

          authorId:
            comment.authorId,

          postId:
            comment.postId,

          author: {
            id:
              comment.author.id,

            fullName:
              comment.author.fullName,

            studentId:
              comment.author.studentId,
          },

          createdAt:
            comment.createdAt.toISOString(),

          updatedAt:
            comment.updatedAt.toISOString(),
        };
      }

      // ======================================================
      // REPORT USER
      // ======================================================

      else {
        const reportedUser =
          await prisma.user.findUnique({
            where: {
              id:
                reportedUserId!,
            },

            select: {
              id: true,

              fullName: true,

              studentId: true,

              role: true,

              major: true,

              className: true,

              avatarUrl: true,

              createdAt: true,
            },
          });

        if (!reportedUser) {
          return res
            .status(404)
            .json({
              success: false,

              message:
                "Sinh viên được báo cáo không tồn tại.",
            });
        }

        // Không tự report chính mình
        if (
          reportedUser.id ===
          userId
        ) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Bạn không thể báo cáo chính mình.",
            });
        }

        const existingReport =
          await prisma.report.findFirst({
            where: {
              reporterId:
                userId,

              reportedUserId:
                reportedUser.id,
            },

            select: {
              id: true,
              status: true,
            },
          });

        if (existingReport) {
          return res
            .status(409)
            .json({
              success: false,

              message:
                "Bạn đã báo cáo sinh viên này trước đó.",

              data: {
                reportId:
                  existingReport.id,

                status:
                  existingReport.status,
              },
            });
        }

        targetSnapshot = {
          id:
            reportedUser.id,

          fullName:
            reportedUser.fullName,

          studentId:
            reportedUser.studentId,

          role:
            reportedUser.role,

          major:
            reportedUser.major,

          className:
            reportedUser.className,

          avatarUrl:
            reportedUser.avatarUrl,

          createdAt:
            reportedUser.createdAt.toISOString(),
        };
      }

      // ======================================================
      // CREATE REPORT
      // ======================================================

      const report =
        await prisma.report.create({
          data: {
            reporterId:
              userId,

            targetType:
              targetType as ReportTargetType,

            reason:
              reason as ReportReason,

            description,

            postId:
              targetType ===
              ReportTargetType.POST
                ? postId
                : null,

            commentId:
              targetType ===
              ReportTargetType.COMMENT
                ? commentId
                : null,

            reportedUserId:
              targetType ===
              ReportTargetType.USER
                ? reportedUserId
                : null,

            targetSnapshot,
          },

          select: {
            id: true,

            targetType: true,

            reason: true,

            description: true,

            status: true,

            postId: true,

            commentId: true,

            reportedUserId: true,

            createdAt: true,
          },
        });

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Đã gửi báo cáo. Quản trị viên sẽ xem xét nội dung này.",

          data: report,
        });
    } catch (error) {
      // ======================================================
      // UNIQUE CONSTRAINT
      // Chặn trường hợp 2 request cùng lúc
      // ======================================================

      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "Bạn đã báo cáo nội dung này trước đó.",
          });
      }

      console.error(
        "POST /api/reports ERROR:",
        error
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể gửi báo cáo.",
        });
    }
  }
);

// ============================================================
// GET /api/reports/mine
//
// Sinh viên xem các báo cáo mình đã gửi.
//
// Không trả targetSnapshot vì snapshot dành cho Admin moderation.
// ============================================================

router.get(
  "/mine",
  async (req, res) => {
    try {
      const userId =
        getUserId(req);

      if (!userId) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Không xác định được người dùng.",
          });
      }

      const reports =
        await prisma.report.findMany({
          where: {
            reporterId:
              userId,
          },

          orderBy: {
            createdAt:
              "desc",
          },

          select: {
            id: true,

            targetType: true,

            reason: true,

            description: true,

            status: true,

            postId: true,

            commentId: true,

            reportedUserId: true,

            createdAt: true,

            updatedAt: true,

            reviewedAt: true,
          },
        });

      return res.json({
        success: true,

        count:
          reports.length,

        data:
          reports,
      });
    } catch (error) {
      console.error(
        "GET /api/reports/mine ERROR:",
        error
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể lấy danh sách báo cáo.",
        });
    }
  }
);

export default router;