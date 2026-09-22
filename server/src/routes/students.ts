  import { Router } from "express";
  import { prisma } from "../lib/prisma.js";

  const router = Router();

  // GET /api/students
  // Lấy danh sách sinh viên từ MySQL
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
          isOnline: true,
          createdAt: true,
        },

        orderBy: {
          fullName: "asc",
        },
      });

      res.json({
        success: true,
        count: students.length,
        data: students,
      });
    } catch (error) {
      console.error("GET /api/students error:", error);

      res.status(500).json({
        success: false,
        message: "Không thể lấy danh sách sinh viên.",
      });
    }
  });

  // GET /api/students/:id
// Lấy thông tin chi tiết một sinh viên
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID sinh viên không hợp lệ.",
      });
    }

    const student = await prisma.user.findUnique({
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
        isOnline: true,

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
        message: "Không tìm thấy sinh viên.",
      });
    }

    return res.json({
      success: true,
      data: student,
    });
  } catch (error) {
    console.error("GET /api/students/:id error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy thông tin sinh viên.",
    });
  }
});

  export default router;