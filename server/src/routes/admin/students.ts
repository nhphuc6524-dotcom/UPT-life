import { Router } from "express";

import { prisma } from "../../lib/prisma.js";

import {
  authenticateToken,
  type AuthenticatedRequest,
} from "../../middleware/auth.js";

import {
  requireAdmin,
} from "../../middleware/admin.js";

import {
  isUserOnline,
} from "../../utils/activity.js";

const router = Router();

// ============================================================
// GET /api/admin/students
// Danh sách sinh viên dành cho Admin
// ============================================================

router.get(
  "/",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      // ======================================================
      // SEARCH
      // ======================================================

      const q =
        typeof req.query.q === "string"
          ? req.query.q.trim()
          : "";

      // ======================================================
      // GET STUDENTS
      // ======================================================

      const students =
        await prisma.user.findMany({
          where: {
            role: "STUDENT",

            ...(q
              ? {
                  OR: [
                    {
                      fullName: {
                        contains: q,
                      },
                    },
                    {
                      studentId: {
                        contains: q,
                      },
                    },
                    {
                      email: {
                        contains: q,
                      },
                    },
                  ],
                }
              : {}),
          },

          select: {
            id: true,

            fullName: true,
            studentId: true,
            email: true,

            major: true,
            className: true,

            phone: true,
            bio: true,
            avatarUrl: true,

            address: true,
            birthDate: true,
            cohort: true,
            educationType: true,
            placeOfBirth: true,

            // ==================================================
            // ONLINE STATUS
            // ==================================================

            isOnline: true,
            lastActiveAt: true,

            // ==================================================
            // ACCOUNT LOCK
            // ==================================================

            isLocked: true,
            lockReason: true,
            lockedAt: true,
            lockedById: true,

            // ==================================================
            // DATE
            // ==================================================

            createdAt: true,
            updatedAt: true,
          },

          orderBy: {
            createdAt: "desc",
          },
        });

      // ======================================================
      // NORMALIZE ONLINE STATUS
      //
      // Không dùng trực tiếp isOnline trong DB vì có thể bị treo
      // nếu app đóng bất thường hoặc mất mạng.
      //
      // isUserOnline() sẽ kết hợp:
      // - isOnline
      // - lastActiveAt
      //
      // Tài khoản đã khóa luôn được xem là Offline.
      // ======================================================

      const data = students.map(
        (student) => {
          const online =
            !student.isLocked &&
            isUserOnline(
              student.isOnline,
              student.lastActiveAt,
            );

          return {
            ...student,

            isOnline: online,
          };
        },
      );

      // ======================================================
      // RESPONSE
      // ======================================================

      return res.status(200).json({
        success: true,

        message:
          "Lấy danh sách sinh viên thành công.",

        count: data.length,

        data,
      });
    } catch (error) {
      console.error(
        "ADMIN STUDENTS ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể lấy danh sách sinh viên.",
      });
    }
  },
);
// ============================================================
// PATCH /api/admin/students/:id/lock
// Khóa / mở khóa tài khoản sinh viên
// ============================================================

router.patch(
  "/:id/lock",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      const adminId =
        authReq.userId;

      const studentId =
        Number(req.params.id);

      const isLocked =
        req.body?.isLocked;

      const reason =
        typeof req.body?.reason ===
        "string"
          ? req.body.reason.trim()
          : "";

      // ======================================================
      // VALIDATE
      // ======================================================

      if (!adminId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được quản trị viên.",
        });
      }

      if (
        !Number.isInteger(studentId) ||
        studentId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID sinh viên không hợp lệ.",
        });
      }

      if (
        typeof isLocked !==
        "boolean"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Trạng thái khóa không hợp lệ.",
        });
      }

      if (
        isLocked &&
        !reason
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Vui lòng nhập lý do khóa tài khoản.",
        });
      }

      if (
        reason.length > 500
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Lý do khóa không được vượt quá 500 ký tự.",
        });
      }

      // ======================================================
      // CHECK STUDENT
      // ======================================================

      const student =
        await prisma.user.findFirst({
          where: {
            id: studentId,
            role: "STUDENT",
          },

          select: {
            id: true,
            fullName: true,
            isLocked: true,
          },
        });

      if (!student) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy sinh viên.",
        });
      }

      // ======================================================
      // NO CHANGE
      // ======================================================

      if (
        student.isLocked ===
        isLocked
      ) {
        return res.status(409).json({
          success: false,

          message: isLocked
            ? "Tài khoản này đã bị khóa."
            : "Tài khoản này hiện không bị khóa.",
        });
      }

      // ======================================================
      // UPDATE
      //
      // sessionVersion +1:
      // làm JWT/session cũ mất hiệu lực.
      // ======================================================

      const updated =
        await prisma.user.update({
          where: {
            id: studentId,
          },

          data: isLocked
            ? {
                isLocked: true,

                lockReason:
                  reason,

                lockedAt:
                  new Date(),

                lockedById:
                  adminId,

                // User bị khóa phải Offline
                isOnline: false,

                lastActiveAt:
                  new Date(),

                // Vô hiệu session hiện tại
                sessionVersion: {
                  increment: 1,
                },
              }
            : {
                isLocked: false,

                lockReason:
                  null,

                lockedAt:
                  null,

                lockedById:
                  null,

                isOnline: false,

                // Giữ các token cũ không dùng lại
                sessionVersion: {
                  increment: 1,
                },
              },

          select: {
            id: true,
            fullName: true,
            studentId: true,
            email: true,

            isOnline: true,

            isLocked: true,
            lockReason: true,
            lockedAt: true,
            lockedById: true,

            sessionVersion:
              true,
          },
        });

      return res.status(200).json({
        success: true,

        message: isLocked
          ? `Đã khóa tài khoản ${updated.fullName}.`
          : `Đã mở khóa tài khoản ${updated.fullName}.`,

        data: updated,
      });
    } catch (error) {
      console.error(
        "ADMIN STUDENT LOCK ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể cập nhật trạng thái tài khoản.",
      });
    }
  },
);
export default router;