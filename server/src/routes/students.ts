import { Router } from "express";

import { prisma } from "../lib/prisma.js";

import { isUserOnline } from "../utils/activity.js";

const router = Router();

// ============================================================
// GET /api/students
// Lấy danh sách sinh viên
// ============================================================

router.get("/", async (req, res) => {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const major =
      typeof req.query.major === "string"
        ? req.query.major.trim()
        : "";

    const students = await prisma.user.findMany({
      where: {
        AND: [
          search
            ? {
                OR: [
                  {
                    fullName: {
                      contains: search,
                    },
                  },

                  {
                    major: {
                      contains: search,
                    },
                  },

                  {
                    className: {
                      contains: search,
                    },
                  },
                ],
              }
            : {},

          major
            ? {
                major: {
                  contains: major,
                },
              }
            : {},
        ],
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

        // Trạng thái thật trong hệ thống
        isOnline: true,
        lastActiveAt: true,

        // Privacy
        showOnlineStatus: true,

        createdAt: true,
      },

      orderBy: {
        fullName: "asc",
      },
    });

    // ========================================================
    // ÁP DỤNG QUYỀN RIÊNG TƯ
    // ========================================================

    const data = students.map((student) => ({
      id: student.id,
      fullName: student.fullName,
      studentId: student.studentId,
      email: student.email,
      major: student.major,
      className: student.className,
      phone: student.phone,
      bio: student.bio,
      avatarUrl: student.avatarUrl,

      // Nếu user tắt hiển thị hoạt động
      // thì người khác luôn nhận false.
      isOnline: student.showOnlineStatus
        ? isUserOnline(
            student.isOnline,
            student.lastActiveAt,
          )
        : false,

      createdAt: student.createdAt,
    }));

    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error(
      "GET /api/students error:",
      error,
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể lấy danh sách sinh viên.",
    });
  }
});

// ============================================================
// GET /api/students/:id
// Lấy thông tin chi tiết một sinh viên
// ============================================================

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (
      !Number.isInteger(id) ||
      id <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "ID sinh viên không hợp lệ.",
      });
    }

    const student =
      await prisma.user.findUnique({
        where: {
          id,
        },

        select: {
          id: true,
          fullName: true,
          studentId: true,
          email: true,

          // Thông tin học tập
          major: true,
          className: true,
          cohort: true,
          educationType: true,

          // Thông tin liên hệ
          phone: true,

          // Hồ sơ
          bio: true,
          avatarUrl: true,

          // Online
          isOnline: true,
          lastActiveAt: true,

          // Privacy
          showOnlineStatus: true,

          // Thông tin cá nhân
          address: true,
          birthDate: true,
          placeOfBirth: true,

          createdAt: true,
        },
      });

    if (!student) {
      return res.status(404).json({
        success: false,
        message:
          "Không tìm thấy sinh viên.",
      });
    }

    // ========================================================
    // ÁP DỤNG QUYỀN RIÊNG TƯ
    // ========================================================

    const data = {
      id: student.id,
      fullName: student.fullName,
      studentId: student.studentId,
      email: student.email,

      major: student.major,
      className: student.className,
      cohort: student.cohort,
      educationType:
        student.educationType,

      phone: student.phone,

      bio: student.bio,
      avatarUrl: student.avatarUrl,

      isOnline: student.showOnlineStatus
        ? isUserOnline(
            student.isOnline,
            student.lastActiveAt,
          )
        : false,

      address: student.address,
      birthDate: student.birthDate,
      placeOfBirth:
        student.placeOfBirth,

      createdAt: student.createdAt,
    };

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(
      "GET /api/students/:id error:",
      error,
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể lấy thông tin sinh viên.",
    });
  }
});

export default router;