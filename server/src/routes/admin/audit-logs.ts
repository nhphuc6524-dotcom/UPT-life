import { Router } from "express";

import {
  AdminAuditAction,
  AdminAuditEntityType,
  Prisma,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";

import {
  authenticateToken,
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

function parsePositiveInt(
  value: unknown,
  fallback: number,
) {
  const number =
    Number(value);

  if (
    !Number.isInteger(
      number,
    ) ||
    number <= 0
  ) {
    return fallback;
  }

  return number;
}

function parseOptionalPositiveInt(
  value: unknown,
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  const number =
    Number(value);

  if (
    !Number.isInteger(
      number,
    ) ||
    number <= 0
  ) {
    return null;
  }

  return number;
}

function parseDateStart(
  value: unknown,
) {
  if (!value) {
    return null;
  }

  const raw =
    String(value).trim();

  if (!raw) {
    return null;
  }

  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(
      raw,
    )
      ? new Date(
          `${raw}T00:00:00.000+07:00`,
        )
      : new Date(raw);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return null;
  }

  return date;
}

function parseDateEnd(
  value: unknown,
) {
  if (!value) {
    return null;
  }

  const raw =
    String(value).trim();

  if (!raw) {
    return null;
  }

  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(
      raw,
    )
      ? new Date(
          `${raw}T23:59:59.999+07:00`,
        )
      : new Date(raw);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return null;
  }

  return date;
}

// ============================================================
// GET /api/admin/audit-logs
//
// Query:
// ?page=1
// ?limit=20
// ?action=REPORT_RESOLVE
// ?entityType=POST
// ?adminId=13
// ?from=2026-10-01
// ?to=2026-10-31
// ============================================================

router.get(
  "/",
  async (req, res) => {
    try {
      const page =
        parsePositiveInt(
          req.query.page,
          1,
        );

      const requestedLimit =
        parsePositiveInt(
          req.query.limit,
          20,
        );

      const limit =
        Math.min(
          requestedLimit,
          100,
        );

      const skip =
        (page - 1) *
        limit;

      // ======================================================
      // ACTION FILTER
      // ======================================================

      const rawAction =
        String(
          req.query.action ??
            "",
        )
          .trim()
          .toUpperCase();

      let action:
        AdminAuditAction
        | undefined;

      if (rawAction) {
        const allowedActions =
          Object.values(
            AdminAuditAction,
          );

        if (
          !allowedActions.includes(
            rawAction as AdminAuditAction,
          )
        ) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Hành động Audit không hợp lệ.",
            });
        }

        action =
          rawAction as AdminAuditAction;
      }

      // ======================================================
      // ENTITY TYPE FILTER
      // ======================================================

      const rawEntityType =
        String(
          req.query.entityType ??
            "",
        )
          .trim()
          .toUpperCase();

      let entityType:
        AdminAuditEntityType
        | undefined;

      if (rawEntityType) {
        const allowedEntityTypes =
          Object.values(
            AdminAuditEntityType,
          );

        if (
          !allowedEntityTypes.includes(
            rawEntityType as AdminAuditEntityType,
          )
        ) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Loại đối tượng Audit không hợp lệ.",
            });
        }

        entityType =
          rawEntityType as AdminAuditEntityType;
      }

      // ======================================================
      // ADMIN FILTER
      // ======================================================

      let adminId:
        number
        | undefined;

      if (
        req.query.adminId !==
          undefined &&
        req.query.adminId !==
          ""
      ) {
        const parsedAdminId =
          parseOptionalPositiveInt(
            req.query.adminId,
          );

        if (!parsedAdminId) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "ID quản trị viên không hợp lệ.",
            });
        }

        adminId =
          parsedAdminId;
      }

      // ======================================================
      // DATE FILTER
      // ======================================================

      let fromDate:
        Date
        | undefined;

      let toDate:
        Date
        | undefined;

      if (
        req.query.from !==
          undefined &&
        req.query.from !==
          ""
      ) {
        const parsedFrom =
          parseDateStart(
            req.query.from,
          );

        if (!parsedFrom) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Ngày bắt đầu không hợp lệ.",
            });
        }

        fromDate =
          parsedFrom;
      }

      if (
        req.query.to !==
          undefined &&
        req.query.to !==
          ""
      ) {
        const parsedTo =
          parseDateEnd(
            req.query.to,
          );

        if (!parsedTo) {
          return res
            .status(400)
            .json({
              success: false,

              message:
                "Ngày kết thúc không hợp lệ.",
            });
        }

        toDate =
          parsedTo;
      }

      if (
        fromDate &&
        toDate &&
        fromDate >
          toDate
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Ngày bắt đầu không được lớn hơn ngày kết thúc.",
          });
      }

      // ======================================================
      // WHERE
      // ======================================================

      const where:
        Prisma.AdminAuditLogWhereInput =
        {
          ...(action
            ? {
                action,
              }
            : {}),

          ...(entityType
            ? {
                entityType,
              }
            : {}),

          ...(adminId
            ? {
                actorAdminId:
                  adminId,
              }
            : {}),

          ...(fromDate ||
          toDate
            ? {
                createdAt: {
                  ...(fromDate
                    ? {
                        gte:
                          fromDate,
                      }
                    : {}),

                  ...(toDate
                    ? {
                        lte:
                          toDate,
                      }
                    : {}),
                },
              }
            : {}),
        };

      // ======================================================
      // QUERY
      // ======================================================

      const [
        auditLogs,
        total,
      ] =
        await prisma.$transaction([
          prisma.adminAuditLog.findMany({
            where,

            skip,
            take:
              limit,

            orderBy: [
              {
                createdAt: "desc",
              },
              {
                id: "desc",
              },
            ],

            select: {
              id: true,

              action:
                true,

              entityType:
                true,

              entityId:
                true,

              description:
                true,

              actorAdminId:
                true,

              ipAddress:
                true,

              userAgent:
                true,

              createdAt:
                true,

              actorAdmin: {
                select: {
                  id: true,
                  fullName:
                    true,
                  email:
                    true,
                  role:
                    true,
                },
              },
            },
          }),

          prisma.adminAuditLog.count({
            where,
          }),
        ]);

      const totalPages =
        Math.max(
          1,
          Math.ceil(
            total / limit,
          ),
        );

      return res.json({
        success: true,

        data:
          auditLogs,

        pagination: {
          page,
          limit,
          total,
          totalPages,
        },

        filters: {
          action:
            action ??
            null,

          entityType:
            entityType ??
            null,

          adminId:
            adminId ??
            null,

          from:
            fromDate ??
            null,

          to:
            toDate ??
            null,
        },
      });
    } catch (error) {
      console.error(
        "GET ADMIN AUDIT LOGS ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể lấy nhật ký quản trị.",
        });
    }
  },
);

// ============================================================
// GET /api/admin/audit-logs/:id
//
// Chi tiết một Audit Log.
// Bao gồm metadata đầy đủ.
// ============================================================

router.get(
  "/:id",
  async (req, res) => {
    try {
      const auditLogId =
        Number(
          req.params.id,
        );

      if (
        !Number.isInteger(
          auditLogId,
        ) ||
        auditLogId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "ID Audit Log không hợp lệ.",
          });
      }

      const auditLog =
        await prisma.adminAuditLog.findUnique({
          where: {
            id:
              auditLogId,
          },

          select: {
            id: true,

            action:
              true,

            entityType:
              true,

            entityId:
              true,

            description:
              true,

            metadata:
              true,

            actorAdminId:
              true,

            ipAddress:
              true,

            userAgent:
              true,

            createdAt:
              true,

            actorAdmin: {
              select: {
                id: true,
                fullName:
                  true,
                email:
                  true,
                role:
                  true,
              },
            },
          },
        });

      if (!auditLog) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "Không tìm thấy Audit Log.",
          });
      }

      return res.json({
        success: true,

        data:
          auditLog,
      });
    } catch (error) {
      console.error(
        "GET ADMIN AUDIT LOG DETAIL ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể lấy chi tiết nhật ký quản trị.",
        });
    }
  },
);

export default router;
