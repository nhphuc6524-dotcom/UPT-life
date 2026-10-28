import { Router } from "express";

import {
  ConnectionStatus,
  ReportStatus,
  UserRole,
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";

import {
  authenticateToken,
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
// HELPERS
// ============================================================

function startOfDay(
  date: Date,
) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
}

function addDays(
  date: Date,
  amount: number,
) {
  const result =
    new Date(date);

  result.setDate(
    result.getDate() +
      amount,
  );

  return result;
}

function toDateKey(
  date: Date,
) {
  const year =
    date.getFullYear();

  const month =
    String(
      date.getMonth() + 1,
    ).padStart(
      2,
      "0",
    );

  const day =
    String(
      date.getDate(),
    ).padStart(
      2,
      "0",
    );

  return `${year}-${month}-${day}`;
}

function formatDayLabel(
  date: Date,
) {
  return date.toLocaleDateString(
    "vi-VN",
    {
      day: "2-digit",
      month: "2-digit",
    },
  );
}

type CreatedAtItem = {
  createdAt: Date;
};

function countByDay(
  items: CreatedAtItem[],
  keys: string[],
) {
  const counts =
    new Map<
      string,
      number
    >();

  for (
    const key
    of keys
  ) {
    counts.set(
      key,
      0,
    );
  }

  for (
    const item
    of items
  ) {
    const key =
      toDateKey(
        item.createdAt,
      );

    if (
      !counts.has(key)
    ) {
      continue;
    }

    counts.set(
      key,
      (counts.get(key) ?? 0) +
        1,
    );
  }

  return counts;
}

// ============================================================
// GET /api/admin/dashboard
// ============================================================

router.get(
  "/",
  async (_req, res) => {
    try {
      const now =
        new Date();

      const todayStart =
        startOfDay(now);

      const tomorrowStart =
        addDays(
          todayStart,
          1,
        );

      // 7 ngày gồm hôm nay:
      // hôm nay + 6 ngày trước.
      const trendStart =
        addDays(
          todayStart,
          -6,
        );

      const trendDates =
        Array.from(
          {
            length: 7,
          },
          (
            _,
            index,
          ) =>
            addDays(
              trendStart,
              index,
            ),
        );

      const trendKeys =
        trendDates.map(
          toDateKey,
        );

      const [
        // ====================================================
        // KPI
        // ====================================================
        totalStudents,
        onlineStudents,
        lockedStudents,

        totalPosts,
        totalComments,

        totalMessages,
        totalConversations,

        totalClubs,
        totalSchoolNews,

        pendingReports,
        reviewingReports,

        acceptedConnections,

        // ====================================================
        // TODAY
        // ====================================================
        newStudentsToday,
        postsToday,
        messagesToday,
        reportsToday,
        schoolNewsToday,

        // ====================================================
        // 7-DAY TREND RAW DATA
        // ====================================================
        studentTrendRows,
        postTrendRows,
        messageTrendRows,

        // ====================================================
        // RECENT
        // ====================================================
        recentStudents,
        recentReports,
      ] =
        await prisma.$transaction([
          // Students
          prisma.user.count({
            where: {
              role:
                UserRole.STUDENT,
            },
          }),

          prisma.user.count({
            where: {
              role:
                UserRole.STUDENT,

              isOnline:
                true,

              isLocked:
                false,
            },
          }),

          prisma.user.count({
            where: {
              role:
                UserRole.STUDENT,

              isLocked:
                true,
            },
          }),

          // Content
          prisma.post.count(),

          prisma.comment.count(),

          // Chat
          prisma.message.count(),

          prisma.conversation.count(),

          // Clubs
          prisma.club.count(),

          // School News
          prisma.schoolNews.count({
            where: {
              isPublished: true,
            },
          }),

          // Reports
          prisma.report.count({
            where: {
              status:
                ReportStatus.PENDING,
            },
          }),

          prisma.report.count({
            where: {
              status:
                ReportStatus.REVIEWING,
            },
          }),

          // Connections
          prisma.connection.count({
            where: {
              status:
                ConnectionStatus.ACCEPTED,
            },
          }),

          // Today
          prisma.user.count({
            where: {
              role:
                UserRole.STUDENT,

              createdAt: {
                gte:
                  todayStart,

                lt:
                  tomorrowStart,
              },
            },
          }),

          prisma.post.count({
            where: {
              createdAt: {
                gte:
                  todayStart,

                lt:
                  tomorrowStart,
              },
            },
          }),

          prisma.message.count({
            where: {
              createdAt: {
                gte:
                  todayStart,

                lt:
                  tomorrowStart,
              },
            },
          }),

          prisma.report.count({
            where: {
              createdAt: {
                gte:
                  todayStart,

                lt:
                  tomorrowStart,
              },
            },
          }),

          // School News today
          prisma.schoolNews.count({
            where: {
              isPublished: true,

              publishedAt: {
                gte:
                  todayStart,

                lt:
                  tomorrowStart,
              },
            },
          }),

          // Trend rows
          prisma.user.findMany({
            where: {
              role:
                UserRole.STUDENT,

              createdAt: {
                gte:
                  trendStart,

                lt:
                  tomorrowStart,
              },
            },

            select: {
              createdAt:
                true,
            },
          }),

          prisma.post.findMany({
            where: {
              createdAt: {
                gte:
                  trendStart,

                lt:
                  tomorrowStart,
              },
            },

            select: {
              createdAt:
                true,
            },
          }),

          prisma.message.findMany({
            where: {
              createdAt: {
                gte:
                  trendStart,

                lt:
                  tomorrowStart,
              },
            },

            select: {
              createdAt:
                true,
            },
          }),

          // Recent students
          prisma.user.findMany({
            where: {
              role:
                UserRole.STUDENT,
            },

            orderBy: {
              createdAt:
                "desc",
            },

            take:
              5,

            select: {
              id:
                true,

              fullName:
                true,

              studentId:
                true,

              email:
                true,

              avatarUrl:
                true,

              isOnline:
                true,

              isLocked:
                true,

              createdAt:
                true,
            },
          }),

          // Recent reports
          prisma.report.findMany({
            orderBy: {
              createdAt:
                "desc",
            },

            take:
              5,

            select: {
              id:
                true,

              targetType:
                true,

              reason:
                true,

              status:
                true,

              createdAt:
                true,

              reporter: {
                select: {
                  id:
                    true,

                  fullName:
                    true,

                  studentId:
                    true,
                },
              },
            },
          }),
        ]);

      // ======================================================
      // BUILD TREND
      // ======================================================

      const studentByDay =
        countByDay(
          studentTrendRows,
          trendKeys,
        );

      const postByDay =
        countByDay(
          postTrendRows,
          trendKeys,
        );

      const messageByDay =
        countByDay(
          messageTrendRows,
          trendKeys,
        );

      const trend =
        trendDates.map(
          (
            date,
            index,
          ) => {
            const key =
              trendKeys[index];

            return {
              date:
                key,

              label:
                formatDayLabel(
                  date,
                ),

              students:
                studentByDay.get(
                  key,
                ) ?? 0,

              posts:
                postByDay.get(
                  key,
                ) ?? 0,

              messages:
                messageByDay.get(
                  key,
                ) ?? 0,
            };
          },
        );

      // ======================================================
      // RESPONSE
      // ======================================================

      return res.json({
        success: true,

        generatedAt:
          now,

        data: {
          overview: {
            students:
              totalStudents,

            onlineStudents,

            lockedStudents,

            posts:
              totalPosts,

            comments:
              totalComments,

            messages:
              totalMessages,

            conversations:
              totalConversations,

            clubs:
              totalClubs,

            schoolNews:
              totalSchoolNews,

            acceptedConnections,

            reports: {
              pending:
                pendingReports,

              reviewing:
                reviewingReports,

              open:
                pendingReports +
                reviewingReports,
            },
          },

          today: {
            newStudents:
              newStudentsToday,

            posts:
              postsToday,

            messages:
              messagesToday,

            reports:
              reportsToday,

            schoolNews:
              schoolNewsToday,
          },

          trend,

          recentStudents,

          recentReports,
        },
      });
    } catch (error) {
      console.error(
        "GET /api/admin/dashboard ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Không thể tải dữ liệu Analytics Dashboard.",
        });
    }
  },
);

export default router;
