import { Router } from "express";

import { prisma } from "../lib/prisma.js";

const router = Router();

// GET /api/school-news
// Query hỗ trợ:
//   ?category=Thông báo
//   ?q=tuyển sinh
router.get("/", async (req, res) => {
  try {
    const category =
      typeof req.query.category === "string" ? req.query.category.trim() : "";

    const q =
      typeof req.query.q === "string" ? req.query.q.trim() : "";

    const news = await prisma.schoolNews.findMany({
      where: {
        isPublished: true,
        ...(category
          ? {
              category: {
                contains: category,
              },
            }
          : {}),
        ...(q
          ? {
              OR: [
                {
                  title: {
                    contains: q,
                  },
                },
                {
                  summary: {
                    contains: q,
                  },
                },
                {
                  content: {
                    contains: q,
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: {
        publishedAt: "desc",
      },
      select: {
        id: true,
        title: true,
        summary: true,
        category: true,
        tagColor: true,
        imageUrl: true,
        sourceUrl: true,
        publishedAt: true,
      },
    });

    res.json(news);
  } catch (error) {
    console.error("GET SCHOOL NEWS ERROR:", error);

    res.status(500).json({
      message: "Không thể tải bản tin trường.",
    });
  }
});

// GET /api/school-news/:id
router.get("/:id", async (req, res) => {
  try {
    const news = await prisma.schoolNews.findFirst({
      where: {
        id: req.params.id,
        isPublished: true,
      },
    });

    if (!news) {
      return res.status(404).json({
        message: "Không tìm thấy bản tin.",
      });
    }

    res.json(news);
  } catch (error) {
    console.error("GET SCHOOL NEWS DETAIL ERROR:", error);

    res.status(500).json({
      message: "Không thể tải chi tiết bản tin.",
    });
  }
});

export default router;
