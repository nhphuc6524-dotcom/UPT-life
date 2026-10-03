import { Router } from "express";

import { prisma } from "../lib/prisma.js";

import { createNotification } from "../lib/notifications.js";

import fs from "fs";

import path from "path";

import { isUserOnline } from "../utils/activity.js";

const router = Router();

type PrivacyAwareUser = {
  id: number;
  fullName: string;
  studentId: string;
  major?: string | null;
  className?: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  lastActiveAt: Date | null;
  showOnlineStatus: boolean;
};

function mapVisibleUser(user: PrivacyAwareUser) {
  return {
    id: user.id,
    fullName: user.fullName,
    studentId: user.studentId,
    major:
      "major" in user
        ? user.major ?? null
        : undefined,
    className:
      "className" in user
        ? user.className ?? null
        : undefined,
    avatarUrl: user.avatarUrl,
    isOnline: user.showOnlineStatus
      ? isUserOnline(
          user.isOnline,
          user.lastActiveAt,
        )
      : false,
  };
}

async function areAcceptedFriends(
  userId: number,
  otherUserId: number,
) {
  if (userId === otherUserId) {
    return true;
  }

  const connection =
    await prisma.connection.findFirst({
      where: {
        status: "ACCEPTED",

        OR: [
          {
            senderId: userId,
            receiverId: otherUserId,
          },
          {
            senderId: otherUserId,
            receiverId: userId,
          },
        ],
      },

      select: {
        id: true,
      },
    });

  return Boolean(connection);
}

async function canUserViewPost(
  post: {
    authorId: number;
    privacy: "PUBLIC" | "FRIENDS";
    isAnonymous: boolean;
    clubId: number | null;
  },
  viewerId: number,
) {
  // Confession luôn public nhưng tác giả thật vẫn chỉ nằm server-side.
  if (post.isAnonymous) {
    return true;
  }

  // Bài CLB giữ nguyên cơ chế truy cập hiện tại của CLB.
  if (post.clubId !== null) {
    return true;
  }

  if (post.privacy === "PUBLIC") {
    return true;
  }

  if (post.authorId === viewerId) {
    return true;
  }

  return areAcceptedFriends(
    viewerId,
    post.authorId,
  );
}

async function getAcceptedFriendIds(
  userId: number,
) {
  const connections =
    await prisma.connection.findMany({
      where: {
        status: "ACCEPTED",

        OR: [
          {
            senderId: userId,
          },
          {
            receiverId: userId,
          },
        ],
      },

      select: {
        senderId: true,
        receiverId: true,
      },
    });

  return connections.map((connection) =>
    connection.senderId === userId
      ? connection.receiverId
      : connection.senderId,
  );
}




// =====================================================

// GET /api/posts
// CHỈ lấy bài viết thường trên Home.
// PUBLIC: mọi người xem được.
// FRIENDS: chủ bài + bạn bè ACCEPTED xem được.
// Bài CLB không trộn vào Home.
// =====================================================

router.get("/", async (req, res) => {
  try {
    const userId = Number(
      req.query.userId,
    );

    if (
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "userId không hợp lệ.",
      });
    }

    const friendIds =
      await getAcceptedFriendIds(
        userId,
      );

    const visibleFriendAuthorIds = [
      userId,
      ...friendIds,
    ];

    const posts =
      await prisma.post.findMany({
        where: {
          isAnonymous: false,
          clubId: null,

          OR: [
            {
              privacy: "PUBLIC",
            },
            {
              privacy: "FRIENDS",

              authorId: {
                in:
                  visibleFriendAuthorIds,
              },
            },
          ],
        },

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
              lastActiveAt: true,
              showOnlineStatus: true,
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

          images: {
            select: {
              id: true,
              imageUrl: true,
              createdAt: true,
            },

            orderBy: {
              createdAt: "asc",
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

    const data = posts.map(
      (post) => ({
        id: post.id,
        content: post.content,
        privacy: post.privacy,

        isAnonymous: false,
        confessionNumber: null,

        author:
          mapVisibleUser(
            post.author,
          ),

        images: post.images,

        likes:
          post._count.likes,

        comments:
          post._count.comments,

        liked:
          post.likes.length > 0,

        createdAt:
          post.createdAt,

        updatedAt:
          post.updatedAt,
      }),
    );

    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error(
      "GET /api/posts error:",
      error,
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể lấy danh sách bài viết.",
    });
  }
});



// =====================================================

// POST /api/posts
// CHỈ tạo bài viết thường.
// Nếu mobile không truyền privacy:
// dùng User.defaultPostPrivacy.
// =====================================================

router.post("/", async (req, res) => {
  try {
    const {
      content,
      privacy,
      authorId,
    } = req.body;

    if (
      typeof content !== "string" ||
      content.trim().length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Nội dung bài viết không được để trống.",
      });
    }

    if (
      content.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Nội dung bài viết không được vượt quá 2000 ký tự.",
      });
    }

    if (
      !Number.isInteger(authorId) ||
      authorId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "authorId không hợp lệ.",
      });
    }

    if (
      privacy !== undefined &&
      privacy !== "PUBLIC" &&
      privacy !== "FRIENDS"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Quyền riêng tư không hợp lệ.",
      });
    }

    const user =
      await prisma.user.findUnique({
        where: {
          id: authorId,
        },

        select: {
          id: true,
          defaultPostPrivacy: true,
        },
      });

    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          "Không tìm thấy người dùng.",
      });
    }

    const resolvedPrivacy:
      "PUBLIC" | "FRIENDS" =
      privacy === "PUBLIC" ||
      privacy === "FRIENDS"
        ? privacy
        : user.defaultPostPrivacy;

    const post =
      await prisma.post.create({
        data: {
          content:
            content.trim(),

          privacy:
            resolvedPrivacy,

          authorId,

          // Bài thường trên Home/Profile.
          clubId: null,

          isAnonymous: false,
          confessionNumber: null,

          updatedAt:
            new Date(),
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
              lastActiveAt: true,
              showOnlineStatus: true,
            },
          },

          images: {
            select: {
              id: true,
              imageUrl: true,
              createdAt: true,
            },

            orderBy: {
              createdAt: "asc",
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

    return res
      .status(201)
      .json({
        success: true,

        message:
          "Tạo bài viết thành công.",

        data: {
          id: post.id,

          content:
            post.content,

          privacy:
            post.privacy,

          isAnonymous:
            false,

          confessionNumber:
            null,

          author:
            mapVisibleUser(
              post.author,
            ),

          images:
            post.images,

          likes:
            post._count.likes,

          comments:
            post._count.comments,

          liked:
            false,

          createdAt:
            post.createdAt,

          updatedAt:
            post.updatedAt,
        },
      });
  } catch (error) {
    console.error(
      "POST /api/posts error:",
      error,
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể tạo bài viết.",
    });
  }
});



// =====================================================

// GET /api/posts/confessions

// CHỈ lấy Confession

//

// PHẢI đặt trước GET /:id

// =====================================================

router.get("/confessions", async (req, res) => {

  try {

    const userId = Number(req.query.userId);



    if (!Number.isInteger(userId)) {

      return res.status(400).json({

        success: false,

        message: "userId không hợp lệ.",

      });

    }



    const posts = await prisma.post.findMany({

      where: {

        isAnonymous: true,

      },



      orderBy: [

        {

          confessionNumber: "desc",

        },

        {

          createdAt: "desc",

        },

      ],



      include: {

        likes: {

          where: {

            userId,

          },



          select: {

            id: true,

          },

        },



        images: {

          select: {

            id: true,

            imageUrl: true,

            createdAt: true,

          },



          orderBy: {

            createdAt: "asc",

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



      isAnonymous: true,



      confessionNumber:

        post.confessionNumber,



      // Tuyệt đối không trả thông tin thật

      // của người đăng Confession

      author: {

        id: 0,

        fullName: "Ẩn danh",

        studentId: "",

        major: null,

        className: null,

        avatarUrl: null,

        isOnline: false,

      },



      images: post.images,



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

    console.error(

      "GET /api/posts/confessions error:",

      error

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể lấy danh sách Confession.",

    });

  }

});



// =====================================================

// POST /api/posts/confessions

// CHỈ tạo Confession

// =====================================================

router.post(

  "/confessions",

  async (req, res) => {

    try {

      const {

        content,

        authorId,

      } = req.body;



      // ===============================================

      // VALIDATE CONTENT

      // ===============================================



      if (

        typeof content !== "string" ||

        content.trim().length === 0

      ) {

        return res.status(400).json({

          success: false,

          message:

            "Nội dung Confession không được để trống.",

        });

      }



      if (content.trim().length > 2000) {

        return res.status(400).json({

          success: false,

          message:

            "Confession không được vượt quá 2000 ký tự.",

        });

      }



      // ===============================================

      // VALIDATE USER

      // ===============================================



      if (!Number.isInteger(authorId)) {

        return res.status(400).json({

          success: false,

          message: "authorId không hợp lệ.",

        });

      }



      const user =

        await prisma.user.findUnique({

          where: {

            id: authorId,

          },



          select: {

            id: true,

          },

        });



      if (!user) {

        return res.status(404).json({

          success: false,

          message:

            "Không tìm thấy người dùng.",

        });

      }



      // ===============================================

      // CREATE CONFESSION

      // ===============================================



      const post =

        await prisma.$transaction(

          async (tx) => {

            let confessionNumber: number;



            // Kiểm tra counter đã tồn tại chưa

            const existingCounter =

              await tx.confessionCounter.findUnique(

                {

                  where: {

                    id: 1,

                  },

                }

              );



            if (existingCounter) {

              // Counter đã có -> tăng 1

              const counter =

                await tx.confessionCounter.update(

                  {

                    where: {

                      id: 1,

                    },



                    data: {

                      value: {

                        increment: 1,

                      },

                    },

                  }

                );



              confessionNumber =

                counter.value;

            } else {

              // Counter chưa có.

              // Tìm số Confession lớn nhất hiện tại

              // để tránh trùng nếu database đã có

              // Confession trước đó.

              const lastConfession =

                await tx.post.aggregate({

                  _max: {

                    confessionNumber: true,

                  },

                });



              confessionNumber =

                (lastConfession._max

                  .confessionNumber ?? 0) + 1;



              await tx.confessionCounter.create({

                data: {

                  id: 1,

                  value:

                    confessionNumber,

                },

              });

            }



            return tx.post.create({

              data: {

                content:

                  content.trim(),



                // Confession luôn public

                privacy: "PUBLIC",



                // Vẫn lưu user thật trong DB

                // để quản trị khi cần

                authorId,



                isAnonymous: true,



                confessionNumber,



                updatedAt:

                  new Date(),

              },



              include: {

                images: {

                  select: {

                    id: true,

                    imageUrl: true,

                    createdAt: true,

                  },



                  orderBy: {

                    createdAt: "asc",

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

          }

        );



      // ===============================================

      // RESPONSE

      // ===============================================



      return res.status(201).json({

        success: true,



        message:

          `Đăng #cfs${post.confessionNumber} thành công.`,



        data: {

          id: post.id,



          content: post.content,



          privacy: post.privacy,



          isAnonymous: true,



          confessionNumber:

            post.confessionNumber,



          // Không trả user thật ra app

          author: {

            id: 0,

            fullName: "Ẩn danh",

            studentId: "",

            major: null,

            className: null,

            avatarUrl: null,

            isOnline: false,

          },



          images: post.images,



          likes: post._count.likes,



          comments:

            post._count.comments,



          liked: false,



          createdAt: post.createdAt,



          updatedAt: post.updatedAt,

        },

      });

    } catch (error) {

      console.error(

        "POST /api/posts/confessions error:",

        error

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể đăng Confession.",

      });

    }

  }

);



// =====================================================

// POST /api/posts/:id/like

// LIKE / UNLIKE

// Dùng được cho cả bài thường và Confession

// =====================================================

router.post("/:id/like", async (req, res) => {

  try {

    const postId = Number(req.params.id);

    const userId = Number(req.body.userId);



    if (

      !Number.isInteger(postId) ||

      !Number.isInteger(userId)

    ) {

      return res.status(400).json({

        success: false,

        message:

          "postId hoặc userId không hợp lệ.",

      });

    }



    const post =

      await prisma.post.findUnique({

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



    const user =

      await prisma.user.findUnique({

        where: {

          id: userId,

        },



        select: {

          id: true,

        },

      });



    if (!user) {

      return res.status(404).json({

        success: false,

        message:

          "Người dùng không tồn tại.",

      });

    }

    if (
      !(await canUserViewPost(
        {
          authorId:
            post.authorId,

          privacy:
            post.privacy,

          isAnonymous:
            post.isAnonymous,

          clubId:
            post.clubId,
        },

        userId,
      ))
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Bạn không có quyền tương tác với bài viết này.",
      });
    }



    const existingLike =

      await prisma.like.findUnique({

        where: {

          postId_userId: {

            postId,

            userId,

          },

        },

      });



    if (existingLike) {

      // Unlike

      await prisma.like.delete({

        where: {

          id: existingLike.id,

        },

      });

    } else {

      // Like

      await prisma.like.create({

        data: {

          postId,

          userId,

        },

      });



      // Không tự gửi thông báo cho chính mình

        if (post.authorId !== userId) {

          await createNotification({

            type: "LIKE",



            title: post.isAnonymous

              ? "Confession được thích"

              : "Bài viết được thích",



            message: post.isAnonymous

              ? `Có sinh viên đã thích #cfs${

                  post.confessionNumber ?? ""

                } của bạn.`

              : "Có sinh viên đã thích bài viết của bạn.",



            receiverId:

              post.authorId,



            creatorId:

              userId,



            targetId:

              postId,

          });

        }

    }



    const likes =

      await prisma.like.count({

        where: {

          postId,

        },

      });



    return res.json({

      success: true,



      liked: !existingLike,



      likes,

    });

  } catch (error) {

    console.error(

      "POST /api/posts/:id/like error:",

      error

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể thích bài viết.",

    });

  }

});



// =====================================================

// POST /api/posts/:id/comments

//

// Bài thường:

// -> luôn hiện tài khoản

//

// Confession:

// -> có thể bình luận tài khoản hoặc ẩn danh

// =====================================================

router.post(

  "/:id/comments",

  async (req, res) => {

    try {

      const postId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      const content =

        req.body.content;



      const requestedAnonymous =

        Boolean(req.body.isAnonymous);



      // ===============================================

      // VALIDATE

      // ===============================================



      if (!Number.isInteger(postId)) {

        return res.status(400).json({

          success: false,

          message:

            "ID bài viết không hợp lệ.",

        });

      }



      if (!Number.isInteger(userId)) {

        return res.status(400).json({

          success: false,

          message:

            "userId không hợp lệ.",

        });

      }



      if (

        typeof content !== "string" ||

        content.trim().length === 0

      ) {

        return res.status(400).json({

          success: false,

          message:

            "Nội dung bình luận không được để trống.",

        });

      }



      if (content.trim().length > 1000) {

        return res.status(400).json({

          success: false,

          message:

            "Bình luận không được vượt quá 1000 ký tự.",

        });

      }



      // ===============================================

      // CHECK POST

      // ===============================================



      const post =

        await prisma.post.findUnique({

          where: {

            id: postId,

          },

        });



      if (!post) {

        return res.status(404).json({

          success: false,

          message:

            "Bài viết không tồn tại.",

        });

      }



      // ===============================================

      // CHECK USER

      // ===============================================



      const user =

        await prisma.user.findUnique({

          where: {

            id: userId,

          },



          select: {

            id: true,

          },

        });



      if (!user) {

        return res.status(404).json({

          success: false,

          message:

            "Người dùng không tồn tại.",

        });

      }

      if (
        !(await canUserViewPost(
          {
            authorId:
              post.authorId,

            privacy:
              post.privacy,

            isAnonymous:
              post.isAnonymous,

            clubId:
              post.clubId,
          },

          userId,
        ))
      ) {
        return res.status(403).json({
          success: false,
          message:
            "Bạn không có quyền bình luận bài viết này.",
        });
      }



      // ===============================================

      // ẨN DANH COMMENT CHỈ DÙNG TRONG CONFESSION

      // ===============================================



      const isAnonymous =

        post.isAnonymous

          ? requestedAnonymous

          : false;



      // ===============================================

      // CREATE COMMENT

      // ===============================================



      const comment =

        await prisma.comment.create({

          data: {

            content:

              content.trim(),



            postId,



            authorId: userId,



            isAnonymous,



            updatedAt:

              new Date(),

          },



          include: {

            author: {

              select: {

                id: true,

                fullName: true,

                studentId: true,

                avatarUrl: true,

                isOnline: true,

                lastActiveAt: true,

                showOnlineStatus: true,

              },

            },

          },

        });



      // ===============================================

      // NOTIFICATION

      // ===============================================



      if (post.authorId !== userId) {

        await createNotification({

          type: "COMMENT",



          title: post.isAnonymous

            ? "Confession có bình luận mới"

            : "Bài viết có bình luận mới",



          message: post.isAnonymous

            ? isAnonymous

              ? `Có sinh viên ẩn danh đã bình luận về #cfs${

                  post.confessionNumber ?? ""

                } của bạn.`

              : `${comment.author.fullName} đã bình luận về #cfs${

                  post.confessionNumber ?? ""

                } của bạn.`

            : `${comment.author.fullName} đã bình luận về bài viết của bạn.`,



          receiverId:

            post.authorId,



          // Nếu comment ẩn danh thì không trả creator thật

          creatorId:

            isAnonymous

              ? null

              : userId,



          targetId:

            postId,

        });

      }



      const commentCount =

        await prisma.comment.count({

          where: {

            postId,

          },

        });



      // ===============================================

      // RESPONSE

      // ===============================================



      return res.status(201).json({

        success: true,



        message:

          "Bình luận thành công.",



        data: {

          id: comment.id,



          content:

            comment.content,



          isAnonymous:

            comment.isAnonymous,



          author:

            comment.isAnonymous

              ? {

                  id: 0,

                  fullName: "Ẩn danh",

                  studentId: "",

                  avatarUrl: null,

                  isOnline: false,

                }

              : mapVisibleUser(
                  comment.author,
                ),



          postId:

            comment.postId,



          canDelete: true,



          createdAt:

            comment.createdAt,



          updatedAt:

            comment.updatedAt,



          comments:

            commentCount,

        },

      });

    } catch (error) {

      console.error(

        "POST /api/posts/:id/comments error:",

        error

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể thêm bình luận.",

      });

    }

  }

);



// ============================================================

// GET POSTS BY STUDENT
//
// GET /api/posts/user/:studentId?userId=...
//
// studentId = chủ trang cá nhân
// userId    = người đang xem
//
// Quyền xem:
// - chính chủ: PUBLIC + FRIENDS
// - bạn bè ACCEPTED: PUBLIC + FRIENDS
// - người khác: chỉ PUBLIC
// ============================================================

router.get(
  "/user/:studentId",
  async (req, res) => {
    try {
      const studentId =
        Number(
          req.params.studentId,
        );

      const currentUserId =
        Number(
          req.query.userId,
        );

      if (
        !Number.isInteger(
          studentId,
        ) ||
        studentId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "ID sinh viên không hợp lệ.",
          });
      }

      if (
        !Number.isInteger(
          currentUserId,
        ) ||
        currentUserId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "userId không hợp lệ.",
          });
      }

      const student =
        await prisma.user.findUnique({
          where: {
            id: studentId,
          },

          select: {
            id: true,
          },
        });

      if (!student) {
        return res
          .status(404)
          .json({
            success: false,
            message:
              "Không tìm thấy sinh viên.",
          });
      }

      const canSeeFriendsPosts =
        currentUserId === studentId ||
        (await areAcceptedFriends(
          currentUserId,
          studentId,
        ));

      const posts =
        await prisma.post.findMany({
          where: {
            authorId:
              studentId,

            isAnonymous:
              false,

            clubId:
              null,

            privacy:
              canSeeFriendsPosts
                ? {
                    in: [
                      "PUBLIC",
                      "FRIENDS",
                    ],
                  }
                : "PUBLIC",
          },

          orderBy: {
            createdAt:
              "desc",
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
                lastActiveAt: true,
                showOnlineStatus: true,
              },
            },

            images: {
              select: {
                id: true,
                imageUrl: true,
                createdAt: true,
              },

              orderBy: {
                createdAt:
                  "asc",
              },
            },

            likes: {
              where: {
                userId:
                  currentUserId,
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

      const data =
        posts.map(
          (post) => ({
            id: post.id,

            content:
              post.content,

            privacy:
              post.privacy,

            isAnonymous:
              false,

            confessionNumber:
              null,

            author:
              mapVisibleUser(
                post.author,
              ),

            images:
              post.images,

            likes:
              post._count.likes,

            comments:
              post._count.comments,

            liked:
              post.likes.length >
              0,

            createdAt:
              post.createdAt,

            updatedAt:
              post.updatedAt,
          }),
        );

      return res.json({
        success: true,
        count:
          data.length,
        data,
      });
    } catch (error) {
      console.error(
        "GET STUDENT POSTS ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Không thể lấy bài viết của sinh viên.",
        });
    }
  },
);



// ============================================================

// GET POST DETAIL
// Dùng chung cho bài thường + Confession.
// FRIENDS chỉ chủ bài hoặc bạn bè ACCEPTED được xem.
// Confession vẫn luôn ẩn danh tuyệt đối.
// ============================================================

router.get("/:id", async (req, res) => {
  try {
    const postId =
      Number(req.params.id);

    if (
      !Number.isInteger(postId) ||
      postId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "ID bài viết không hợp lệ.",
      });
    }

    const parsedUserId =
      Number(req.query.userId);

    const currentUserId =
      Number.isInteger(
        parsedUserId,
      ) &&
      parsedUserId > 0
        ? parsedUserId
        : -1;

    const post =
      await prisma.post.findUnique({
        where: {
          id: postId,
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
              lastActiveAt: true,
              showOnlineStatus: true,
            },
          },

          likes: {
            where: {
              userId:
                currentUserId,
            },

            select: {
              id: true,
            },
          },

          images: {
            select: {
              id: true,
              imageUrl: true,
              createdAt: true,
            },

            orderBy: {
              createdAt: "asc",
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
                  lastActiveAt: true,
                  showOnlineStatus: true,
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
      return res
        .status(404)
        .json({
          success: false,
          message:
            "Không tìm thấy bài viết.",
        });
    }

    if (
      !post.isAnonymous &&
      currentUserId <= 0
    ) {
      return res
        .status(401)
        .json({
          success: false,
          message:
            "Vui lòng đăng nhập để xem bài viết.",
        });
    }

    if (
      !post.isAnonymous &&
      !(await canUserViewPost(
        {
          authorId:
            post.authorId,

          privacy:
            post.privacy,

          isAnonymous:
            post.isAnonymous,

          clubId:
            post.clubId,
        },

        currentUserId,
      ))
    ) {
      return res
        .status(403)
        .json({
          success: false,
          message:
            "Bạn không có quyền xem bài viết này.",
        });
    }

    const anonymousAuthor = {
      id: 0,
      fullName:
        "Ẩn danh",
      studentId: "",
      major: null,
      className: null,
      avatarUrl: null,
      isOnline: false,
    };

    const commentList =
      post.comments.map(
        (comment) => ({
          id:
            comment.id,

          content:
            comment.content,

          isAnonymous:
            comment.isAnonymous,

          author:
            comment.isAnonymous
              ? {
                  id: 0,
                  fullName:
                    "Ẩn danh",
                  studentId: "",
                  avatarUrl:
                    null,
                  isOnline:
                    false,
                }
              : mapVisibleUser(
                  comment.author,
                ),

          postId:
            comment.postId,

          canDelete:
            comment.authorId ===
            currentUserId,

          createdAt:
            comment.createdAt,

          updatedAt:
            comment.updatedAt,
        }),
      );

    return res.json({
      success: true,

      data: {
        id:
          post.id,

        content:
          post.content,

        privacy:
          post.privacy,

        isAnonymous:
          post.isAnonymous,

        confessionNumber:
          post.confessionNumber,

        author:
          post.isAnonymous
            ? anonymousAuthor
            : mapVisibleUser(
                post.author,
              ),

        images:
          post.images,

        likes:
          post._count.likes,

        liked:
          post.likes.length >
          0,

        comments:
          post._count.comments,

        commentList,

        canDelete:
          post.authorId ===
          currentUserId,

        createdAt:
          post.createdAt,

        updatedAt:
          post.updatedAt,
      },
    });
  } catch (error) {
    console.error(
      "GET POST DETAIL ERROR:",
      error,
    );

    return res
      .status(500)
      .json({
        success: false,
        message:
          "Không thể lấy chi tiết bài viết.",
      });
  }
});



// ============================================================

// DELETE POST

// Chỉ chủ bài viết mới được xóa

// DELETE /api/posts/:id

// ============================================================



router.delete("/:id", async (req, res) => {

  try {

    const postId = Number(req.params.id);

    const userId = Number(req.body.userId);



    if (

      !Number.isInteger(postId) ||

      postId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message: "ID bài viết không hợp lệ.",

      });

    }



    if (

      !Number.isInteger(userId) ||

      userId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message: "ID người dùng không hợp lệ.",

      });

    }



    // ========================================================

    // FIND POST

    // ========================================================



    const post = await prisma.post.findUnique({

      where: {

        id: postId,

      },



      select: {

        id: true,

        authorId: true,

        isAnonymous: true,



        images: {

          select: {

            imageUrl: true,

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



    // ========================================================

    // CHECK OWNER

    // ========================================================



    if (post.authorId !== userId) {

      return res.status(403).json({

        success: false,

        message:

          "Bạn không có quyền xóa bài viết này.",

      });

    }



    // Lưu danh sách đường dẫn ảnh trước khi xóa DB

    const imageUrls = post.images.map(

      (image) => image.imageUrl

    );



    // ========================================================

    // DELETE DATABASE

    // ========================================================



    /**

     * Prisma schema hiện tại:

     *

     * PostImage -> onDelete: Cascade

     * Like      -> onDelete: Cascade

     * Comment   -> onDelete: Cascade

     *

     * nên chỉ cần xóa Post.

     */

    await prisma.post.delete({

      where: {

        id: postId,

      },

    });



    // ========================================================

    // DELETE PHYSICAL IMAGES

    // ========================================================



    for (const imageUrl of imageUrls) {

      try {

        // Ví dụ:

        // /uploads/posts/abc.jpg

        // ->

        // D:/StudentConnect/server/uploads/posts/abc.jpg



        const relativePath =

          imageUrl.replace(

            /^\/+/,

            ""

          );



        const filePath =

          path.resolve(

            process.cwd(),

            relativePath

          );



        // Chỉ cho phép xóa file trong uploads/posts

        const postsUploadDir =

          path.resolve(

            process.cwd(),

            "uploads",

            "posts"

          );



        if (

          !filePath.startsWith(

            postsUploadDir

          )

        ) {

          console.warn(

            "SKIP UNSAFE IMAGE PATH:",

            filePath

          );



          continue;

        }



        if (

          fs.existsSync(filePath)

        ) {

          fs.unlinkSync(filePath);



          console.log(

            "DELETED POST IMAGE:",

            filePath

          );

        }

      } catch (fileError) {

        /**

         * Không làm request thất bại chỉ vì

         * file vật lý không xóa được.

         * Post trong DB đã được xóa thành công.

         */

        console.error(

          "DELETE POST IMAGE FILE ERROR:",

          fileError

        );

      }

    }



    return res.json({

      success: true,



      message: post.isAnonymous

        ? "Đã xóa Confession."

        : "Đã xóa bài viết.",



      data: {

        id: postId,

      },

    });

  } catch (error) {

    console.error(

      "DELETE POST ERROR:",

      error

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể xóa bài viết.",

    });

  }

});



// ============================================================

// DELETE COMMENT

// Chỉ người tạo bình luận mới được xóa

//

// DELETE /api/posts/:postId/comments/:commentId

// ============================================================



router.delete(

  "/:postId/comments/:commentId",

  async (req, res) => {

    try {

      const postId =

        Number(

          req.params.postId

        );



      const commentId =

        Number(

          req.params.commentId

        );



      const userId =

        Number(

          req.body.userId

        );



      // ========================================================

      // VALIDATE

      // ========================================================



      if (

        !Number.isInteger(

          postId

        ) ||

        postId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "ID bài viết không hợp lệ.",

          });

      }



      if (

        !Number.isInteger(

          commentId

        ) ||

        commentId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "ID bình luận không hợp lệ.",

          });

      }



      if (

        !Number.isInteger(

          userId

        ) ||

        userId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "ID người dùng không hợp lệ.",

          });

      }



      // ========================================================

      // CHECK POST

      // ========================================================



      const post =

        await prisma.post.findUnique({

          where: {

            id: postId,

          },



          select: {

            id: true,

          },

        });



      if (!post) {

        return res

          .status(404)

          .json({

            success: false,

            message:

              "Bài viết không tồn tại.",

          });

      }



      // ========================================================

      // FIND COMMENT

      // ========================================================



      const comment =

        await prisma.comment.findUnique({

          where: {

            id: commentId,

          },



          select: {

            id: true,

            postId: true,

            authorId: true,

            isAnonymous: true,

          },

        });



      if (!comment) {

        return res

          .status(404)

          .json({

            success: false,

            message:

              "Bình luận không tồn tại.",

          });

      }



      // Comment phải thuộc đúng bài viết

      if (

        comment.postId !==

        postId

      ) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "Bình luận không thuộc bài viết này.",

          });

      }



      // ========================================================

      // CHECK OWNER

      // ========================================================



      if (

        comment.authorId !==

        userId

      ) {

        return res

          .status(403)

          .json({

            success: false,

            message:

              "Bạn không có quyền xóa bình luận này.",

          });

      }



      // ========================================================

      // DELETE

      // ========================================================



      await prisma.comment.delete({

        where: {

          id: commentId,

        },

      });



      // ========================================================

      // NEW COMMENT COUNT

      // ========================================================



      const commentCount =

        await prisma.comment.count({

          where: {

            postId,

          },

        });



      return res.json({

        success: true,



        message:

          "Đã xóa bình luận.",



        data: {

          id: commentId,



          comments:

            commentCount,

        },

      });

    } catch (error) {

      console.error(

        "DELETE COMMENT ERROR:",

        error

      );



      return res

        .status(500)

        .json({

          success: false,

          message:

            "Không thể xóa bình luận.",

        });

    }

  }

);



// ============================================================

// SAVE / UNSAVE NORMAL POST

// Không cho lưu Confession

// POST /api/posts/:id/save

// ============================================================



router.post(

  "/:id/save",

  async (req, res) => {

    try {

      const postId = Number(

        req.params.id,

      );



      const userId = Number(

        req.body.userId,

      );



      // ================================================

      // VALIDATE

      // ================================================



      if (

        !Number.isInteger(postId) ||

        postId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "ID bài viết không hợp lệ.",

          });

      }



      if (

        !Number.isInteger(userId) ||

        userId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "ID người dùng không hợp lệ.",

          });

      }



      // ================================================

      // CHECK USER

      // ================================================



      const user =

        await prisma.user.findUnique({

          where: {

            id: userId,

          },



          select: {

            id: true,

          },

        });



      if (!user) {

        return res

          .status(404)

          .json({

            success: false,

            message:

              "Người dùng không tồn tại.",

          });

      }



      // ================================================

      // CHECK POST

      // ================================================



      const post =

        await prisma.post.findUnique({

          where: {

            id: postId,

          },



          select: {

            id: true,

            authorId: true,

            privacy: true,

            isAnonymous: true,

            clubId: true,

          },

        });



      if (!post) {

        return res

          .status(404)

          .json({

            success: false,

            message:

              "Bài viết không tồn tại.",

          });

      }



      /*

       * Không lưu Confession.

       * Quan trọng:

       * không trả authorId hoặc bất kỳ

       * thông tin tác giả thật nào.

       */

      if (post.isAnonymous) {

        return res

          .status(400)

          .json({

            success: false,

            message:

              "Không thể lưu Confession.",

          });

      }



      // ================================================

      // CHECK SAVED

      // ================================================



      const existing =

        await prisma.savedPost.findUnique({

          where: {

            userId_postId: {

              userId,

              postId,

            },

          },

        });



      // ================================================

      // UNSAVE

      // ================================================



      if (existing) {

        await prisma.savedPost.delete({

          where: {

            id: existing.id,

          },

        });



        return res.json({

          success: true,

          saved: false,

          message:

            "Đã bỏ lưu bài viết.",

        });

      }

      if (
        !(await canUserViewPost(
          {
            authorId:
              post.authorId,

            privacy:
              post.privacy,

            isAnonymous:
              post.isAnonymous,

            clubId:
              post.clubId,
          },

          userId,
        ))
      ) {
        return res.status(403).json({
          success: false,
          message:
            "Bạn không có quyền lưu bài viết này.",
        });
      }



      // ================================================

      // SAVE

      // ================================================



      await prisma.savedPost.create({

        data: {

          userId,

          postId,

        },

      });



      return res.json({

        success: true,

        saved: true,

        message:

          "Đã lưu bài viết.",

      });

    } catch (error) {

      console.error(

        "SAVE POST ERROR:",

        error,

      );



      return res

        .status(500)

        .json({

          success: false,

          message:

            "Không thể cập nhật bài viết đã lưu.",

        });

    }

  },

);



router.get(
  "/saved/:userId",
  async (req, res) => {
    try {
      const userId =
        Number(
          req.params.userId,
        );

      if (
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "ID người dùng không hợp lệ.",
          });
      }

      const saved =
        await prisma.savedPost.findMany({
          where: {
            userId,

            post: {
              isAnonymous:
                false,
            },
          },

          orderBy: {
            createdAt:
              "desc",
          },

          include: {
            post: {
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
                    lastActiveAt: true,
                    showOnlineStatus: true,
                  },
                },

                images: true,

                likes: {
                  where: {
                    userId,
                  },
                },

                _count: {
                  select: {
                    likes: true,
                    comments: true,
                  },
                },
              },
            },
          },
        });

      const visibleSaved = [];

      for (
        const savedItem of saved
      ) {
        const post =
          savedItem.post;

        const canView =
          await canUserViewPost(
            {
              authorId:
                post.authorId,

              privacy:
                post.privacy,

              isAnonymous:
                post.isAnonymous,

              clubId:
                post.clubId,
            },

            userId,
          );

        if (canView) {
          visibleSaved.push(
            savedItem,
          );
        }
      }

      const data =
        visibleSaved.map(
          ({ post }) => ({
            id:
              post.id,

            content:
              post.content,

            privacy:
              post.privacy,

            isAnonymous:
              false,

            confessionNumber:
              null,

            author:
              mapVisibleUser(
                post.author,
              ),

            images:
              post.images,

            likes:
              post._count.likes,

            comments:
              post._count.comments,

            liked:
              post.likes.length >
              0,

            saved:
              true,

            createdAt:
              post.createdAt,

            updatedAt:
              post.updatedAt,
          }),
        );

      return res.json({
        success: true,
        count:
          data.length,
        data,
      });
    } catch (error) {
      console.error(
        "GET SAVED POSTS ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Không thể tải bài viết đã lưu.",
        });
    }
  },
);

export default router;