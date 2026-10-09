import { Router } from "express";

import {
  ConnectionStatus,
  UserRole,
} from "@prisma/client";

import { prisma } from "../lib/prisma.js";

import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";

import {
  isUserOnline,
} from "../utils/activity.js";

const router =
  Router();

router.use(
  authenticateToken,
);

// ============================================================
// HELPERS
// ============================================================

function parseLimit(
  value: unknown,
) {
  const number =
    Number(value);

  if (
    !Number.isInteger(
      number,
    ) ||
    number <= 0
  ) {
    return 10;
  }

  return Math.min(
    number,
    50,
  );
}

function normalizeText(
  value:
    | string
    | null
    | undefined,
) {
  return String(
    value ?? "",
  )
    .trim()
    .toLocaleLowerCase(
      "vi-VN",
    );
}

function isSameText(
  first:
    | string
    | null
    | undefined,
  second:
    | string
    | null
    | undefined,
) {
  const normalizedFirst =
    normalizeText(
      first,
    );

  const normalizedSecond =
    normalizeText(
      second,
    );

  return (
    normalizedFirst.length >
      0 &&
    normalizedFirst ===
      normalizedSecond
  );
}

// ============================================================
// GET /api/recommendations/friends
//
// Query:
// ?limit=10
//
// Logic:
// +50 cùng lớp
// +25 cùng ngành
// +15 cùng khóa
// +12 / bạn chung, tối đa +36
//
// Loại khỏi gợi ý:
// - chính mình
// - tài khoản không phải STUDENT
// - tài khoản bị khóa
// - đã có Connection ở bất kỳ trạng thái nào
//   (PENDING / ACCEPTED / REJECTED / BLOCKED)
// ============================================================

router.get(
  "/friends",
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Không xác định được người dùng.",
          });
      }

      const userId =
        authReq.userId;

      const limit =
        parseLimit(
          req.query.limit,
        );

      // ======================================================
      // CURRENT USER
      // ======================================================

      const currentUser =
        await prisma.user.findUnique({
          where: {
            id:
              userId,
          },

          select: {
            id: true,
            role:
              true,

            major:
              true,

            className:
              true,

            cohort:
              true,
          },
        });

      if (!currentUser) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "Không tìm thấy tài khoản.",
          });
      }

      if (
        currentUser.role !==
        UserRole.STUDENT
      ) {
        return res
          .status(403)
          .json({
            success: false,

            message:
              "Chức năng gợi ý kết bạn chỉ dành cho sinh viên.",
          });
      }

      // ======================================================
      // CONNECTION HIỆN TẠI
      //
      // Dùng tất cả status để tránh gợi ý:
      // - người đã là bạn
      // - người đã gửi/nhận lời mời
      // - người từng từ chối
      // - người đã block
      // ======================================================

      const existingConnections =
        await prisma.connection.findMany({
          where: {
            OR: [
              {
                senderId:
                  userId,
              },

              {
                receiverId:
                  userId,
              },
            ],
          },

          select: {
            senderId:
              true,

            receiverId:
              true,

            status:
              true,
          },
        });

      const excludedUserIds =
        new Set<number>([
          userId,
        ]);

      const acceptedFriendIds:
        number[] = [];

      for (
        const connection of
        existingConnections
      ) {
        const otherUserId =
          connection.senderId ===
          userId
            ? connection.receiverId
            : connection.senderId;

        excludedUserIds.add(
          otherUserId,
        );

        if (
          connection.status ===
          ConnectionStatus.ACCEPTED
        ) {
          acceptedFriendIds.push(
            otherUserId,
          );
        }
      }

      // ======================================================
      // CANDIDATES
      //
      // Giới hạn pool để API vẫn nhẹ nếu dữ liệu tăng lớn.
      // Với quy mô app trường đại học, 500 ứng viên là đủ
      // cho demo và vẫn dễ nâng cấp sau này.
      // ======================================================

      const candidates =
        await prisma.user.findMany({
          where: {
            id: {
              notIn:
                Array.from(
                  excludedUserIds,
                ),
            },

            role:
              UserRole.STUDENT,

            isLocked:
              false,
          },

          select: {
            id: true,

            fullName:
              true,

            studentId:
              true,

            major:
              true,

            className:
              true,

            cohort:
              true,

            avatarUrl:
              true,

            isOnline:
              true,

            lastActiveAt:
              true,

            showOnlineStatus:
              true,

            createdAt:
              true,
          },

          take:
            500,
        });

      if (
        candidates.length ===
        0
      ) {
        return res.json({
          success: true,

          data: [],

          meta: {
            totalCandidates:
              0,

            returned:
              0,
          },
        });
      }

      const candidateIds =
        candidates.map(
          (candidate) =>
            candidate.id,
        );

      // ======================================================
      // MUTUAL FRIENDS
      //
      // Nếu A đang là bạn của current user,
      // và A cũng là bạn của candidate,
      // thì A là một mutual friend.
      // ======================================================

      const mutualFriendCount =
        new Map<
          number,
          number
        >();

      if (
        acceptedFriendIds.length >
        0
      ) {
        const mutualConnections =
          await prisma.connection.findMany({
            where: {
              status:
                ConnectionStatus.ACCEPTED,

              OR: [
                {
                  senderId: {
                    in:
                      candidateIds,
                  },

                  receiverId: {
                    in:
                      acceptedFriendIds,
                  },
                },

                {
                  receiverId: {
                    in:
                      candidateIds,
                  },

                  senderId: {
                    in:
                      acceptedFriendIds,
                  },
                },
              ],
            },

            select: {
              senderId:
                true,

              receiverId:
                true,
            },
          });

        const candidateIdSet =
          new Set(
            candidateIds,
          );

        for (
          const connection of
          mutualConnections
        ) {
          const candidateId =
            candidateIdSet.has(
              connection.senderId,
            )
              ? connection.senderId
              : connection.receiverId;

          mutualFriendCount.set(
            candidateId,

            (
              mutualFriendCount.get(
                candidateId,
              ) ??
              0
            ) +
              1,
          );
        }
      }

      // ======================================================
      // SCORING
      // ======================================================

      const recommendations =
        candidates
          .map(
            (candidate) => {
              let score =
                0;

              const reasons:
                string[] =
                [];

              const sameClass =
                isSameText(
                  currentUser.className,
                  candidate.className,
                );

              const sameMajor =
                isSameText(
                  currentUser.major,
                  candidate.major,
                );

              const sameCohort =
                isSameText(
                  currentUser.cohort,
                  candidate.cohort,
                );

              const mutualFriends =
                mutualFriendCount.get(
                  candidate.id,
                ) ??
                0;

              if (
                sameClass
              ) {
                score +=
                  50;

                reasons.push(
                  candidate.className
                    ? `Cùng lớp ${candidate.className}`
                    : "Cùng lớp",
                );
              }

              if (
                sameMajor
              ) {
                score +=
                  25;

                reasons.push(
                  candidate.major
                    ? `Cùng ngành ${candidate.major}`
                    : "Cùng ngành",
                );
              }

              if (
                sameCohort
              ) {
                score +=
                  15;

                reasons.push(
                  candidate.cohort
                    ? `Cùng khóa ${candidate.cohort}`
                    : "Cùng khóa",
                );
              }

              if (
                mutualFriends >
                0
              ) {
                score +=
                  Math.min(
                    mutualFriends *
                      12,
                    36,
                  );

                reasons.push(
                  `${mutualFriends} bạn chung`,
                );
              }

              return {
                id:
                  candidate.id,

                fullName:
                  candidate.fullName,

                studentId:
                  candidate.studentId,

                major:
                  candidate.major,

                className:
                  candidate.className,

                cohort:
                  candidate.cohort,

                avatarUrl:
                  candidate.avatarUrl,

                isOnline:
                  candidate.showOnlineStatus
                    ? isUserOnline(
                        candidate.isOnline,
                        candidate.lastActiveAt,
                      )
                    : false,

                recommendationScore:
                  score,

                mutualFriends,

                reasons,

                createdAt:
                  candidate.createdAt,
              };
            },
          )

          // Chỉ giữ người có ít nhất một tín hiệu gợi ý.
          .filter(
            (candidate) =>
              candidate.recommendationScore >
              0,
          )

          .sort(
            (
              first,
              second,
            ) => {
              if (
                second.recommendationScore !==
                first.recommendationScore
              ) {
                return (
                  second.recommendationScore -
                  first.recommendationScore
                );
              }

              if (
                second.mutualFriends !==
                first.mutualFriends
              ) {
                return (
                  second.mutualFriends -
                  first.mutualFriends
                );
              }

              return (
                second.createdAt.getTime() -
                first.createdAt.getTime()
              );
            },
          )

          .slice(
            0,
            limit,
          );

      return res.json({
        success: true,

        data:
          recommendations,

        meta: {
          totalCandidates:
            candidates.length,

          returned:
            recommendations.length,

          scoring: {
            sameClass:
              50,

            sameMajor:
              25,

            sameCohort:
              15,

            mutualFriend:
              12,

            mutualFriendMax:
              36,
          },
        },
      });
    } catch (error) {
      console.error(
        "GET FRIEND RECOMMENDATIONS ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể lấy danh sách gợi ý kết bạn.",
        });
    }
  },
);

export default router;
