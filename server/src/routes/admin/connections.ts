import { Router } from "express";

import {
  ConnectionStatus,
  Prisma,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

router.use(
  authenticateToken,
  requireAdmin,
);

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
// GET /api/admin/connections
//
// Query:
// q      = tên / MSSV / email của người gửi hoặc người nhận
// status = PENDING | ACCEPTED | REJECTED | BLOCKED
// page   = 1...
// limit  = 1..100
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

      const rawStatus =
        typeof req.query.status ===
        "string"
          ? req.query.status
              .trim()
              .toUpperCase()
          : "";

      let status:
        ConnectionStatus
        | undefined;

      if (rawStatus) {
        const allowed =
          Object.values(
            ConnectionStatus,
          );

        if (
          !allowed.includes(
            rawStatus as ConnectionStatus,
          )
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Trạng thái kết nối không hợp lệ.",
          });
        }

        status =
          rawStatus as ConnectionStatus;
      }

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

      const userSearch =
        q
          ? {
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
            }
          : undefined;

      const where:
        Prisma.ConnectionWhereInput =
        {
          ...(status
            ? {
                status,
              }
            : {}),

          ...(q
            ? {
                OR: [
                  {
                    sender: {
                      is:
                        userSearch,
                    },
                  },
                  {
                    receiver: {
                      is:
                        userSearch,
                    },
                  },
                ],
              }
            : {}),
        };

      const [
        connections,
        total,
        pendingCount,
        acceptedCount,
        rejectedCount,
        blockedCount,
      ] =
        await prisma.$transaction([
          prisma.connection.findMany({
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
              senderId: true,
              receiverId: true,
              status: true,
              createdAt: true,
              updatedAt: true,

              sender: {
                select: {
                  id: true,
                  fullName: true,
                  studentId: true,
                  email: true,
                  avatarUrl:
                    true,
                  major:
                    true,
                  className:
                    true,
                  isLocked:
                    true,
                },
              },

              receiver: {
                select: {
                  id: true,
                  fullName: true,
                  studentId: true,
                  email: true,
                  avatarUrl:
                    true,
                  major:
                    true,
                  className:
                    true,
                  isLocked:
                    true,
                },
              },
            },
          }),

          prisma.connection.count({
            where,
          }),

          prisma.connection.count({
            where: {
              status:
                ConnectionStatus.PENDING,
            },
          }),

          prisma.connection.count({
            where: {
              status:
                ConnectionStatus.ACCEPTED,
            },
          }),

          prisma.connection.count({
            where: {
              status:
                ConnectionStatus.REJECTED,
            },
          }),

          prisma.connection.count({
            where: {
              status:
                ConnectionStatus.BLOCKED,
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
          "Lấy danh sách kết nối thành công.",

        data:
          connections,

        pagination: {
          page,
          limit,
          total,
          totalPages,
        },

        summary: {
          pending:
            pendingCount,

          accepted:
            acceptedCount,

          rejected:
            rejectedCount,

          blocked:
            blockedCount,
        },
      });
    } catch (error) {
      console.error(
        "ADMIN CONNECTIONS ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể lấy danh sách kết nối.",
      });
    }
  },
);

// ============================================================
// DELETE /api/admin/connections/:id
//
// Xóa thật quan hệ Connection.
// Không xóa Conversation / Message.
// ============================================================

router.delete(
  "/:id",
  async (req, res) => {
    try {
      const connectionId =
        Number(
          req.params.id,
        );

      if (
        !Number.isInteger(
          connectionId,
        ) ||
        connectionId <= 0
      ) {
        return res.status(400).json({
          success: false,

          message:
            "ID kết nối không hợp lệ.",
        });
      }

      const connection =
        await prisma.connection.findUnique({
          where: {
            id:
              connectionId,
          },

          select: {
            id: true,
            senderId: true,
            receiverId: true,
            status: true,

            sender: {
              select: {
                fullName:
                  true,
                studentId:
                  true,
              },
            },

            receiver: {
              select: {
                fullName:
                  true,
                studentId:
                  true,
              },
            },
          },
        });

      if (!connection) {
        return res.status(404).json({
          success: false,

          message:
            "Không tìm thấy kết nối.",
        });
      }

      await prisma.connection.delete({
        where: {
          id:
            connectionId,
        },
      });

      return res.status(200).json({
        success: true,

        message:
          connection.status ===
          ConnectionStatus.ACCEPTED
            ? `Đã hủy kết bạn giữa ${connection.sender.fullName} và ${connection.receiver.fullName}.`
            : connection.status ===
                ConnectionStatus.PENDING
              ? "Đã xóa lời mời kết nối."
              : connection.status ===
                  ConnectionStatus.BLOCKED
                ? "Đã xóa quan hệ chặn."
                : "Đã xóa kết nối.",

        data: {
          id:
            connectionId,

          senderId:
            connection.senderId,

          receiverId:
            connection.receiverId,

          status:
            connection.status,
        },
      });
    } catch (error) {
      console.error(
        "DELETE ADMIN CONNECTION ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,

        message:
          "Không thể xóa kết nối.",
      });
    }
  },
);

export default router;
