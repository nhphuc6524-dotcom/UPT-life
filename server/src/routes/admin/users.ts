import { Router } from "express";

import {
  AdminAuditAction,
  AdminAuditEntityType,
  UserRole,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";

import {
  createAdminAuditLog,
  getAdminAuditRequestContext,
} from "../../lib/admin-audit.js";

import {
  authenticateToken,
  AuthenticatedRequest,
} from "../../middleware/auth.js";

import {
  requireAdmin,
} from "../../middleware/admin.js";

const router =
  Router();

router.use(
  authenticateToken,
  requireAdmin,
);

// ============================================================
// HELPERS
// ============================================================

function getAdminId(
  req: unknown,
) {
  return (
    req as AuthenticatedRequest
  ).userId;
}

function parseUserId(
  value: unknown,
) {
  const userId =
    Number(value);

  if (
    !Number.isInteger(
      userId,
    ) ||
    userId <= 0
  ) {
    return null;
  }

  return userId;
}

function normalizeReason(
  value: unknown,
) {
  return String(
    value ?? "",
  ).trim();
}

// ============================================================
// GET /api/admin/users/:id/lock-status
// ============================================================

router.get(
  "/:id/lock-status",
  async (req, res) => {
    try {
      const userId =
        parseUserId(
          req.params.id,
        );

      if (!userId) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "ID người dùng không hợp lệ.",
          });
      }

      const user =
        await prisma.user.findUnique({
          where: {
            id:
              userId,
          },

          select: {
            id: true,
            fullName:
              true,
            studentId:
              true,
            email:
              true,
            role:
              true,

            isLocked:
              true,
            lockedAt:
              true,
            lockedById:
              true,
            lockReason:
              true,

            sessionVersion:
              true,
          },
        });

      if (!user) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "Không tìm thấy tài khoản.",
          });
      }

      return res.json({
        success: true,

        data:
          user,
      });
    } catch (error) {
      console.error(
        "GET USER LOCK STATUS ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể lấy trạng thái khóa tài khoản.",
        });
    }
  },
);

// ============================================================
// PATCH /api/admin/users/:id/lock
//
// Body:
// {
//   "reason": "Vi phạm quy định cộng đồng."
// }
// ============================================================

router.patch(
  "/:id/lock",
  async (req, res) => {
    try {
      const adminId =
        getAdminId(req);

      if (!adminId) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Không xác định được quản trị viên.",
          });
      }

      const userId =
        parseUserId(
          req.params.id,
        );

      if (!userId) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "ID người dùng không hợp lệ.",
          });
      }

      const reason =
        normalizeReason(
          req.body?.reason,
        );

      if (!reason) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Vui lòng nhập lý do khóa tài khoản.",
          });
      }

      if (
        reason.length >
        500
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Lý do khóa không được vượt quá 500 ký tự.",
          });
      }

      const targetUser =
        await prisma.user.findUnique({
          where: {
            id:
              userId,
          },

          select: {
            id: true,
            fullName:
              true,
            studentId:
              true,
            email:
              true,
            role:
              true,

            isLocked:
              true,
            lockedAt:
              true,
            lockedById:
              true,
            lockReason:
              true,

            sessionVersion:
              true,
          },
        });

      if (!targetUser) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "Không tìm thấy tài khoản.",
          });
      }

      // Part 4 hiện chỉ quản lý khóa tài khoản sinh viên.
      if (
        targetUser.role !==
        UserRole.STUDENT
      ) {
        return res
          .status(403)
          .json({
            success: false,

            message:
              "Chức năng này chỉ áp dụng cho tài khoản sinh viên.",
          });
      }

      if (
        targetUser.isLocked
      ) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "Tài khoản này đã bị khóa.",
          });
      }

      const auditContext =
        getAdminAuditRequestContext(
          req,
        );

      const updatedUser =
        await prisma.$transaction(
          async (tx) => {
            const now =
              new Date();

            const locked =
              await tx.user.updateMany({
                where: {
                  id:
                    userId,

                  role:
                    UserRole.STUDENT,

                  isLocked:
                    false,
                },

                data: {
                  isLocked:
                    true,

                  lockedAt:
                    now,

                  lockedById:
                    adminId,

                  lockReason:
                    reason,

                  // Thu hồi các token/session cũ nếu middleware
                  // đang kiểm tra sessionVersion.
                  sessionVersion: {
                    increment:
                      1,
                  },
                },
              });

            if (
              locked.count !==
              1
            ) {
              throw new Error(
                "USER_LOCK_STATE_CHANGED",
              );
            }

            await createAdminAuditLog(
              tx,
              {
                actorAdminId:
                  adminId,

                action:
                  AdminAuditAction.USER_LOCK,

                entityType:
                  AdminAuditEntityType.USER,

                entityId:
                  userId,

                description:
                  `Admin #${adminId} đã khóa tài khoản sinh viên #${userId}.`,

                metadata: {
                  userId,

                  studentId:
                    targetUser.studentId,

                  fullName:
                    targetUser.fullName,

                  previousIsLocked:
                    false,

                  newIsLocked:
                    true,

                  reason,

                  previousSessionVersion:
                    targetUser.sessionVersion,

                  newSessionVersion:
                    targetUser.sessionVersion +
                    1,
                },

                ...auditContext,
              },
            );

            return tx.user.findUnique({
              where: {
                id:
                  userId,
              },

              select: {
                id: true,
                fullName:
                  true,
                studentId:
                  true,
                email:
                  true,
                role:
                  true,

                isLocked:
                  true,
                lockedAt:
                  true,
                lockedById:
                  true,
                lockReason:
                  true,

                sessionVersion:
                  true,
              },
            });
          },
        );

      return res.json({
        success: true,

        message:
          "Đã khóa tài khoản sinh viên.",

        data:
          updatedUser,
      });
    } catch (error) {
      if (
        error instanceof
          Error &&
        error.message ===
          "USER_LOCK_STATE_CHANGED"
      ) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "Trạng thái tài khoản vừa thay đổi. Vui lòng tải lại.",
          });
      }

      console.error(
        "LOCK USER ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể khóa tài khoản.",
        });
    }
  },
);

// ============================================================
// PATCH /api/admin/users/:id/unlock
//
// Body:
// {
//   "reason": "Đã xác minh và cho phép sử dụng lại tài khoản."
// }
// ============================================================

router.patch(
  "/:id/unlock",
  async (req, res) => {
    try {
      const adminId =
        getAdminId(req);

      if (!adminId) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Không xác định được quản trị viên.",
          });
      }

      const userId =
        parseUserId(
          req.params.id,
        );

      if (!userId) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "ID người dùng không hợp lệ.",
          });
      }

      const reason =
        normalizeReason(
          req.body?.reason,
        );

      if (!reason) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Vui lòng nhập lý do mở khóa tài khoản.",
          });
      }

      if (
        reason.length >
        500
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Lý do mở khóa không được vượt quá 500 ký tự.",
          });
      }

      const targetUser =
        await prisma.user.findUnique({
          where: {
            id:
              userId,
          },

          select: {
            id: true,
            fullName:
              true,
            studentId:
              true,
            email:
              true,
            role:
              true,

            isLocked:
              true,
            lockedAt:
              true,
            lockedById:
              true,
            lockReason:
              true,

            sessionVersion:
              true,
          },
        });

      if (!targetUser) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "Không tìm thấy tài khoản.",
          });
      }

      if (
        targetUser.role !==
        UserRole.STUDENT
      ) {
        return res
          .status(403)
          .json({
            success: false,

            message:
              "Chức năng này chỉ áp dụng cho tài khoản sinh viên.",
          });
      }

      if (
        !targetUser.isLocked
      ) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "Tài khoản này hiện không bị khóa.",
          });
      }

      const auditContext =
        getAdminAuditRequestContext(
          req,
        );

      const updatedUser =
        await prisma.$transaction(
          async (tx) => {
            const unlocked =
              await tx.user.updateMany({
                where: {
                  id:
                    userId,

                  role:
                    UserRole.STUDENT,

                  isLocked:
                    true,
                },

                data: {
                  isLocked:
                    false,

                  lockedAt:
                    null,

                  lockedById:
                    null,

                  lockReason:
                    null,

                  // Đổi sessionVersion lần nữa để mọi token
                  // phát hành trước lúc mở khóa không được tái sử dụng.
                  sessionVersion: {
                    increment:
                      1,
                  },
                },
              });

            if (
              unlocked.count !==
              1
            ) {
              throw new Error(
                "USER_UNLOCK_STATE_CHANGED",
              );
            }

            await createAdminAuditLog(
              tx,
              {
                actorAdminId:
                  adminId,

                action:
                  AdminAuditAction.USER_UNLOCK,

                entityType:
                  AdminAuditEntityType.USER,

                entityId:
                  userId,

                description:
                  `Admin #${adminId} đã mở khóa tài khoản sinh viên #${userId}.`,

                metadata: {
                  userId,

                  studentId:
                    targetUser.studentId,

                  fullName:
                    targetUser.fullName,

                  previousIsLocked:
                    true,

                  newIsLocked:
                    false,

                  previousLockedAt:
                    targetUser.lockedAt
                      ? targetUser.lockedAt.toISOString()
                      : null,

                  previousLockedById:
                    targetUser.lockedById,

                  previousLockReason:
                    targetUser.lockReason,

                  unlockReason:
                    reason,

                  previousSessionVersion:
                    targetUser.sessionVersion,

                  newSessionVersion:
                    targetUser.sessionVersion +
                    1,
                },

                ...auditContext,
              },
            );

            return tx.user.findUnique({
              where: {
                id:
                  userId,
              },

              select: {
                id: true,
                fullName:
                  true,
                studentId:
                  true,
                email:
                  true,
                role:
                  true,

                isLocked:
                  true,
                lockedAt:
                  true,
                lockedById:
                  true,
                lockReason:
                  true,

                sessionVersion:
                  true,
              },
            });
          },
        );

      return res.json({
        success: true,

        message:
          "Đã mở khóa tài khoản sinh viên.",

        data:
          updatedUser,
      });
    } catch (error) {
      if (
        error instanceof
          Error &&
        error.message ===
          "USER_UNLOCK_STATE_CHANGED"
      ) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "Trạng thái tài khoản vừa thay đổi. Vui lòng tải lại.",
          });
      }

      console.error(
        "UNLOCK USER ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể mở khóa tài khoản.",
        });
    }
  },
);

export default router;
