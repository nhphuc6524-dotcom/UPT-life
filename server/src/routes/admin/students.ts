import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { authenticateToken } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/admin.js";

const router = Router();

router.get(
  "/",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const q =
        typeof req.query.q === "string"
          ? req.query.q.trim()
          : "";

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
            isOnline: true,
            address: true,
            birthDate: true,
            cohort: true,
            educationType: true,
            placeOfBirth: true,
            createdAt: true,
            updatedAt: true,
          },

          orderBy: {
            createdAt: "desc",
          },
        });

      return res.json({
        success: true,
        message:
          "Lấy danh sách sinh viên thành công.",
        data: students,
      });
    } catch (error) {
      console.error(
        "ADMIN STUDENTS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể lấy danh sách sinh viên.",
      });
    }
  }
);

export default router;