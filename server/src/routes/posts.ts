import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { createNotification } from "../lib/notifications";
const router = Router();

// GET danh sách bài viết
router.get("/", async (req, res) => {
  try {
    const userId = Number(req.query.userId);

    if (!Number.isInteger(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    const posts = await prisma.post.findMany({
      orderBy: {
        createdAt: "desc",
      },

      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            major: true,
            className: true,
            avatarUrl: true,
            isOnline: true,
          },
        },

        likes: {
          where: {
            userId,
          },
          select: {
            id: true,
          },
        },

        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    const data = posts.map((post) => ({
      id: post.id,
      content: post.content,
      privacy: post.privacy,

      author: post.author,

      likes: post._count.likes,
      comments: post._count.comments,

      liked: post.likes.length > 0,

      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    }));

    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error("GET /api/posts error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách bài viết.",
    });
  }
});
// POST tạo bài viết
router.post("/", async (req, res) => {
  try {
    const { content, privacy, authorId } = req.body;

    if (
      typeof content !== "string" ||
      content.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Nội dung bài viết không được để trống.",
      });
    }

    if (!Number.isInteger(authorId)) {
      return res.status(400).json({
        success: false,
        message: "authorId không hợp lệ.",
      });
    }

    const post = await prisma.post.create({
      data: {
        content,
        privacy,
        authorId,
        updatedAt: new Date(),
      },

      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            major: true,
            className: true,
            avatarUrl: true,
            isOnline: true,
          },
        },

        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      message: "Tạo bài viết thành công.",
      data: {
      id: post.id,
      content: post.content,
      privacy: post.privacy,
      author: post.author,
      likes: post._count.likes,
      comments: post._count.comments,
      liked: false,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    },
    });
  } catch (error) {
    console.error("POST /api/posts error:", error);

    res.status(500).json({
      success: false,
      message: "Không thể tạo bài viết.",
    });
  }
});

router.post("/:id/like", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const userId = Number(req.body.userId);

    if (!Number.isInteger(postId) || !Number.isInteger(userId)) {
      return res.status(400).json({
        success: false,
        message: "postId hoặc userId không hợp lệ.",
      });
    }

    const post = await prisma.post.findUnique({
      where: {
        id: postId,
      },
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Bài viết không tồn tại.",
      });
    }

    const existingLike = await prisma.like.findUnique({
      where: {
        postId_userId: {
          postId,
          userId,
        },
      },
    });

    if (existingLike) {
      await prisma.like.delete({
        where: {
          id: existingLike.id,
        },
      });
    } else {
      await prisma.like.create({
        data: {
          postId,
          userId,
        },
      });

      await createNotification({
        type: "LIKE",
        title: "Bài viết được thích",
        message: "Có sinh viên đã thích bài viết của bạn.",
        receiverId: post.authorId,
        creatorId: userId,
        targetId: postId,
      });
    }

    const likes = await prisma.like.count({
      where: {
        postId,
      },
    });

    res.json({
      success: true,
      liked: !existingLike,
      likes,
    });   } catch (error) {
        console.error("POST /api/posts/:id/like error:", error);

        res.status(500).json({
          success: false,
          message: "Không thể thích bài viết.",
        });
      }
    });

// POST thêm comment vào bài viết
router.post("/:id/comments", async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const userId = Number(req.body.userId);
    const content = req.body.content;

    if (!Number.isInteger(postId)) {
      return res.status(400).json({
        success: false,
        message: "ID bài viết không hợp lệ.",
      });
    }

    if (!Number.isInteger(userId)) {
      return res.status(400).json({
        success: false,
        message: "userId không hợp lệ.",
      });
    }

    if (
      typeof content !== "string" ||
      content.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Nội dung bình luận không được để trống.",
      });
    }

    const post = await prisma.post.findUnique({
      where: {
        id: postId,
      },
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Bài viết không tồn tại.",
      });
    }

    const comment = await prisma.comment.create({
      data: {
        content,
        postId,
        authorId: userId,
        updatedAt: new Date(),
      },

      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            avatarUrl: true,
            isOnline: true,
          },
        },
      },
    });

    await createNotification({
      type: "COMMENT",
      title: "Bài viết có bình luận mới",
      message: `${comment.author.fullName} đã bình luận về bài viết của bạn.`,
      receiverId: post.authorId,
      creatorId: userId,
      targetId: postId,
    });

    const commentCount = await prisma.comment.count({
      where: {
        postId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Bình luận thành công.",
      data: {
        id: comment.id,
        content: comment.content,
        author: comment.author,
        postId: comment.postId,
        createdAt: comment.createdAt,
        updatedAt: comment.updatedAt,
        comments: commentCount,
      },
    });
  } catch (error) {
    console.error(
      "POST /api/posts/:id/comments error:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Không thể thêm bình luận.",
    });
  }
});

// GET chi tiết bài viết
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({
        success: false,
        message: "ID bài viết không hợp lệ.",
      });
    }

    const post = await prisma.post.findUnique({
      where: {
        id,
      },

      include: {
        author: {
          select: {
            id: true,
            fullName: true,
            studentId: true,
            major: true,
            className: true,
            avatarUrl: true,
            isOnline: true,
          },
        },

        comments: {
          orderBy: {
            createdAt: "asc",
          },

          include: {
            author: {
              select: {
                id: true,
                fullName: true,
                studentId: true,
                avatarUrl: true,
                isOnline: true,
              },
            },
          },
        },

        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy bài viết.",
      });
    }

    res.json({
      success: true,

      data: {
        id: post.id,
        content: post.content,
        privacy: post.privacy,

        author: post.author,

        likes: post._count.likes,
        comments: post._count.comments,

        commentList: post.comments,

        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      },
    });
  } catch (error) {
    console.error("GET /api/posts/:id error:", error);

    res.status(500).json({
      success: false,
      message: "Không thể lấy chi tiết bài viết.",
    });
  }
});

export default router;