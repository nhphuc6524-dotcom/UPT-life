import { Router } from "express";
import bcrypt from "bcryptjs";

import {
  AdminAuditAction,
  AdminAuditEntityType,
  UserRole,
} from "@prisma/client";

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


const SCHOOL_EMAIL_DOMAINS = [
  "@stu.upt.edu.vn",
  "@upt.edu.vn",
] as const;

function isValidSchoolEmail(
  email: string,
) {
  const normalized =
    email
      .trim()
      .toLowerCase();

  return SCHOOL_EMAIL_DOMAINS.some(
    (domain) =>
      normalized.endsWith(
        domain,
      ),
  );
}

function nullableString(
  value: unknown,
) {
  if (
    typeof value !==
    "string"
  ) {
    return null;
  }

  const normalized =
    value.trim();

  return normalized ||
    null;
}

function parseNullableDate(
  value: unknown,
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return {
      ok: true as const,
      value: null,
    };
  }

  const date =
    new Date(
      String(value),
    );

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return {
      ok: false as const,
      value: null,
    };
  }

  return {
    ok: true as const,
    value: date,
  };
}

const router = Router();

router.use(
  authenticateToken,
  requireAdmin,
);

// ============================================================
// GET /api/admin/students
// Danh sách sinh viên dành cho Admin
// - Search server-side
// - Pagination
// - Online status được chuẩn hóa theo lastActiveAt
// ============================================================

router.get(
  "/",
  async (req, res) => {
    try {
      const q =
        typeof req.query.q === "string"
          ? req.query.q.trim()
          : "";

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
          : 20;

      const skip =
        (page - 1) * limit;

      const where = {
        role: UserRole.STUDENT,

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
                {
                  className: {
                    contains: q,
                  },
                },
                {
                  major: {
                    contains: q,
                  },
                },
              ],
            }
          : {}),
      };

      const [
        total,
        students,
      ] =
        await prisma.$transaction([
          prisma.user.count({
            where,
          }),

          prisma.user.findMany({
            where,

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

              isOnline: true,
              lastActiveAt: true,

              isLocked: true,
              lockReason: true,
              lockedAt: true,
              lockedById: true,

              lockedBy: {
                select: {
                  id: true,
                  fullName: true,
                },
              },

              createdAt: true,
              updatedAt: true,
            },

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
            take: limit,
          }),
        ]);

      const data =
        students.map(
          (student) => ({
            ...student,

            isOnline:
              !student.isLocked &&
              isUserOnline(
                student.isOnline,
                student.lastActiveAt,
              ),
          }),
        );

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
          "Lấy danh sách sinh viên thành công.",

        count:
          data.length,

        data,

        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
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
// POST /api/admin/students
// Admin tạo tài khoản sinh viên
// ============================================================

router.post(
  "/",
  async (req, res) => {
    try {
      const fullName =
        typeof req.body?.fullName ===
        "string"
          ? req.body.fullName.trim()
          : "";

      const studentId =
        typeof req.body?.studentId ===
        "string"
          ? req.body.studentId
              .trim()
              .toUpperCase()
          : "";

      const email =
        typeof req.body?.email ===
        "string"
          ? req.body.email
              .trim()
              .toLowerCase()
          : "";

      const password =
        typeof req.body?.password ===
        "string"
          ? req.body.password
          : "";

      if (
        !fullName ||
        !studentId ||
        !email ||
        !password
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Vui lòng nhập họ tên, MSSV, email và mật khẩu.",
        });
      }

      if (
        fullName.length >
        100
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Họ tên không được vượt quá 100 ký tự.",
        });
      }

      if (
        studentId.length >
        30
      ) {
        return res.status(400).json({
          success: false,
          message:
            "MSSV không được vượt quá 30 ký tự.",
        });
      }

      if (
        !isValidSchoolEmail(
          email,
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Email phải sử dụng @stu.upt.edu.vn hoặc @upt.edu.vn.",
        });
      }

      if (
        password.length <
        6
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Mật khẩu phải có ít nhất 6 ký tự.",
        });
      }

      const birthDate =
        parseNullableDate(
          req.body?.birthDate,
        );

      if (!birthDate.ok) {
        return res.status(400).json({
          success: false,
          message:
            "Ngày sinh không hợp lệ.",
        });
      }

      const [
        emailExists,
        studentIdExists,
      ] =
        await prisma.$transaction([
          prisma.user.findUnique({
            where: {
              email,
            },
            select: {
              id: true,
            },
          }),

          prisma.user.findUnique({
            where: {
              studentId,
            },
            select: {
              id: true,
            },
          }),
        ]);

      if (emailExists) {
        return res.status(409).json({
          success: false,
          message:
            "Email này đã được sử dụng.",
        });
      }

      if (
        studentIdExists
      ) {
        return res.status(409).json({
          success: false,
          message:
            "MSSV này đã được sử dụng.",
        });
      }

      const hashedPassword =
        await bcrypt.hash(
          password,
          10,
        );

      const created =
        await prisma.user.create({
          data: {
            fullName,
            studentId,
            email,
            password:
              hashedPassword,

            role:
              UserRole.STUDENT,

            major:
              nullableString(
                req.body?.major,
              ),

            className:
              nullableString(
                req.body?.className,
              ),

            phone:
              nullableString(
                req.body?.phone,
              ),

            bio:
              nullableString(
                req.body?.bio,
              ),

            address:
              nullableString(
                req.body?.address,
              ),

            birthDate:
              birthDate.value,

            cohort:
              nullableString(
                req.body?.cohort,
              ),

            educationType:
              nullableString(
                req.body
                  ?.educationType,
              ),

            placeOfBirth:
              nullableString(
                req.body
                  ?.placeOfBirth,
              ),

            isOnline:
              false,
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

            isOnline: true,
            lastActiveAt: true,

            isLocked: true,
            lockReason: true,
            lockedAt: true,
            lockedById: true,

            createdAt: true,
            updatedAt: true,
          },
        });

      return res.status(201).json({
        success: true,
        message:
          `Đã tạo tài khoản sinh viên ${created.fullName}.`,
        data:
          created,
      });
    } catch (error) {
      console.error(
        "ADMIN CREATE STUDENT ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể tạo tài khoản sinh viên.",
      });
    }
  },
);

// ============================================================
// PATCH /api/admin/students/:id
// Admin chỉnh sửa hồ sơ sinh viên
// password là tùy chọn; nếu có sẽ đặt mật khẩu mới.
// ============================================================

router.patch(
  "/:id",
  async (req, res) => {
    try {
      const studentIdParam =
        Number(req.params.id);

      if (
        !Number.isInteger(
          studentIdParam,
        ) ||
        studentIdParam <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID sinh viên không hợp lệ.",
        });
      }

      const existing =
        await prisma.user.findFirst({
          where: {
            id:
              studentIdParam,
            role:
              UserRole.STUDENT,
          },

          select: {
            id: true,
            email: true,
            studentId: true,
          },
        });

      if (!existing) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy sinh viên.",
        });
      }

      const fullName =
        typeof req.body?.fullName ===
        "string"
          ? req.body.fullName.trim()
          : "";

      const studentCode =
        typeof req.body?.studentId ===
        "string"
          ? req.body.studentId
              .trim()
              .toUpperCase()
          : "";

      const email =
        typeof req.body?.email ===
        "string"
          ? req.body.email
              .trim()
              .toLowerCase()
          : "";

      const newPassword =
        typeof req.body?.password ===
        "string"
          ? req.body.password
          : "";

      if (
        !fullName ||
        !studentCode ||
        !email
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Họ tên, MSSV và email không được để trống.",
        });
      }

      if (
        fullName.length >
        100
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Họ tên không được vượt quá 100 ký tự.",
        });
      }

      if (
        studentCode.length >
        30
      ) {
        return res.status(400).json({
          success: false,
          message:
            "MSSV không được vượt quá 30 ký tự.",
        });
      }

      if (
        !isValidSchoolEmail(
          email,
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Email phải sử dụng @stu.upt.edu.vn hoặc @upt.edu.vn.",
        });
      }

      if (
        newPassword &&
        newPassword.length <
          6
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Mật khẩu mới phải có ít nhất 6 ký tự.",
        });
      }

      const birthDate =
        parseNullableDate(
          req.body?.birthDate,
        );

      if (!birthDate.ok) {
        return res.status(400).json({
          success: false,
          message:
            "Ngày sinh không hợp lệ.",
        });
      }

      if (
        email !==
        existing.email
      ) {
        const emailExists =
          await prisma.user.findUnique({
            where: {
              email,
            },
            select: {
              id: true,
            },
          });

        if (
          emailExists &&
          emailExists.id !==
            studentIdParam
        ) {
          return res.status(409).json({
            success: false,
            message:
              "Email này đã được sử dụng.",
          });
        }
      }

      if (
        studentCode !==
        existing.studentId
      ) {
        const codeExists =
          await prisma.user.findUnique({
            where: {
              studentId:
                studentCode,
            },
            select: {
              id: true,
            },
          });

        if (
          codeExists &&
          codeExists.id !==
            studentIdParam
        ) {
          return res.status(409).json({
            success: false,
            message:
              "MSSV này đã được sử dụng.",
          });
        }
      }

      const passwordData =
        newPassword
          ? {
              password:
                await bcrypt.hash(
                  newPassword,
                  10,
                ),

              sessionVersion: {
                increment: 1,
              },

              isOnline:
                false,
            }
          : {};

      const updated =
        await prisma.user.update({
          where: {
            id:
              studentIdParam,
          },

          data: {
            fullName,
            studentId:
              studentCode,
            email,

            major:
              nullableString(
                req.body?.major,
              ),

            className:
              nullableString(
                req.body?.className,
              ),

            phone:
              nullableString(
                req.body?.phone,
              ),

            bio:
              nullableString(
                req.body?.bio,
              ),

            address:
              nullableString(
                req.body?.address,
              ),

            birthDate:
              birthDate.value,

            cohort:
              nullableString(
                req.body?.cohort,
              ),

            educationType:
              nullableString(
                req.body
                  ?.educationType,
              ),

            placeOfBirth:
              nullableString(
                req.body
                  ?.placeOfBirth,
              ),

            ...passwordData,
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

            isOnline: true,
            lastActiveAt: true,

            isLocked: true,
            lockReason: true,
            lockedAt: true,
            lockedById: true,

            createdAt: true,
            updatedAt: true,
          },
        });

      return res.status(200).json({
        success: true,
        message:
          `Đã cập nhật sinh viên ${updated.fullName}.`,
        data:
          updated,
      });
    } catch (error) {
      console.error(
        "ADMIN UPDATE STUDENT ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể cập nhật sinh viên.",
      });
    }
  },
);

// ============================================================
// DELETE /api/admin/students/:id
// Xóa vĩnh viễn tài khoản sinh viên
//
// An toàn:
// - chỉ xóa role STUDENT
// - yêu cầu confirmStudentId trùng MSSV
// - không cho xóa nếu sinh viên đang là OWNER của CLB
// - dọn direct conversation còn < 2 thành viên sau khi xóa
// ============================================================

router.delete(
  "/:id",
  async (req, res) => {
    try {
      const studentId =
        Number(
          req.params.id,
        );

      const confirmStudentId =
        typeof req.body
          ?.confirmStudentId ===
        "string"
          ? req.body
              .confirmStudentId
              .trim()
              .toUpperCase()
          : "";

      if (
        !Number.isInteger(
          studentId,
        ) ||
        studentId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "ID sinh viên không hợp lệ.",
        });
      }

      const student =
        await prisma.user.findFirst({
          where: {
            id:
              studentId,

            role:
              UserRole.STUDENT,
          },

          select: {
            id: true,
            fullName: true,
            studentId: true,
            email: true,

            clubMemberships: {
              where: {
                role:
                  "OWNER",
              },

              select: {
                club: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },

            conversationMembers: {
              select: {
                conversationId:
                  true,
              },
            },
          },
        });

      if (!student) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy sinh viên.",
        });
      }

      if (
        !confirmStudentId ||
        confirmStudentId !==
          student.studentId
            .trim()
            .toUpperCase()
      ) {
        return res.status(400).json({
          success: false,
          message:
            "MSSV xác nhận không chính xác.",
        });
      }

      if (
        student
          .clubMemberships
          .length > 0
      ) {
        const ownedClubs =
          student
            .clubMemberships
            .map(
              (membership) =>
                membership
                  .club.name,
            )
            .join(", ");

        return res.status(409).json({
          success: false,

          message:
            `Không thể xóa vì sinh viên đang là chủ nhiệm CLB: ${ownedClubs}. Hãy chuyển quyền chủ nhiệm trước.`,
        });
      }

      const conversationIds =
        [
          ...new Set(
            student
              .conversationMembers
              .map(
                (membership) =>
                  membership
                    .conversationId,
              ),
          ),
        ];

      await prisma.$transaction(
        async (tx) => {
          await tx.user.delete({
            where: {
              id:
                student.id,
            },
          });

          // Direct chat chỉ còn 0 hoặc 1 thành viên
          // thì không còn ý nghĩa, xóa luôn.
          if (
            conversationIds.length >
            0
          ) {
            const directChats =
              await tx.conversation.findMany({
                where: {
                  id: {
                    in:
                      conversationIds,
                  },

                  isGroup:
                    false,

                  clubId:
                    null,
                },

                select: {
                  id: true,

                  _count: {
                    select: {
                      members:
                        true,
                    },
                  },
                },
              });

            const orphanIds =
              directChats
                .filter(
                  (conversation) =>
                    conversation
                      ._count
                      .members < 2,
                )
                .map(
                  (conversation) =>
                    conversation.id,
                );

            if (
              orphanIds.length >
              0
            ) {
              await tx.conversation.deleteMany({
                where: {
                  id: {
                    in:
                      orphanIds,
                  },
                },
              });
            }
          }
        },
      );

      return res.status(200).json({
        success: true,

        message:
          `Đã xóa vĩnh viễn tài khoản ${student.fullName} (${student.studentId}).`,

        data: {
          id:
            student.id,

          studentId:
            student.studentId,

          email:
            student.email,
        },
      });
    } catch (error) {
      console.error(
        "ADMIN DELETE STUDENT ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể xóa tài khoản sinh viên.",
      });
    }
  },
);

// ============================================================
// PATCH /api/admin/students/:id/lock
// Khóa / mở khóa tài khoản sinh viên
// - sessionVersion +1 để vô hiệu phiên cũ
// - ghi AdminAuditLog
// ============================================================

router.patch(
  "/:id/lock",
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

      const student =
        await prisma.user.findFirst({
          where: {
            id: studentId,
            role:
              UserRole.STUDENT,
          },

          select: {
            id: true,
            fullName: true,
            studentId: true,
            email: true,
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

      const updated =
        await prisma.$transaction(
          async (tx) => {
            const user =
              await tx.user.update({
                where: {
                  id: studentId,
                },

                data: isLocked
                  ? {
                      isLocked:
                        true,

                      lockReason:
                        reason,

                      lockedAt:
                        new Date(),

                      lockedById:
                        adminId,

                      isOnline:
                        false,

                      lastActiveAt:
                        new Date(),

                      sessionVersion: {
                        increment:
                          1,
                      },
                    }
                  : {
                      isLocked:
                        false,

                      lockReason:
                        null,

                      lockedAt:
                        null,

                      lockedById:
                        null,

                      isOnline:
                        false,

                      sessionVersion: {
                        increment:
                          1,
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

            await tx.adminAuditLog.create({
              data: {
                actorAdminId:
                  adminId,

                action:
                  isLocked
                    ? AdminAuditAction.USER_LOCK
                    : AdminAuditAction.USER_UNLOCK,

                entityType:
                  AdminAuditEntityType.USER,

                entityId:
                  studentId,

                description:
                  isLocked
                    ? `Khóa tài khoản sinh viên ${student.fullName} (${student.studentId}).`
                    : `Mở khóa tài khoản sinh viên ${student.fullName} (${student.studentId}).`,

                metadata: {
                  studentId:
                    student.studentId,

                  email:
                    student.email,

                  previousStatus:
                    student.isLocked
                      ? "LOCKED"
                      : "ACTIVE",

                  newStatus:
                    isLocked
                      ? "LOCKED"
                      : "ACTIVE",

                  reason:
                    isLocked
                      ? reason
                      : null,
                },

                ipAddress:
                  req.ip ?? null,

                userAgent:
                  req.get(
                    "user-agent",
                  ) ?? null,
              },
            });

            return user;
          },
        );

      return res.status(200).json({
        success: true,

        message: isLocked
          ? `Đã khóa tài khoản ${updated.fullName}.`
          : `Đã mở khóa tài khoản ${updated.fullName}.`,

        data:
          updated,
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
