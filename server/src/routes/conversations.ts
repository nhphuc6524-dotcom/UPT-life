

import { Router } from "express";

import multer from "multer";

import path from "path";

import fs from "fs";



import { prisma } from "../lib/prisma.js";

import { isUserOnline } from "../utils/activity.js";

const router = Router();



function removeUploadedFile(fileUrl?: string | null) {

  if (!fileUrl || !fileUrl.startsWith("/uploads/")) {

    return;

  }



  try {

    const relativePath =

    fileUrl.replace(/^\/+/, "");



    const filePath = path.resolve(

      process.cwd(),

      relativePath,

    );



    const uploadsRoot = path.resolve(

      process.cwd(),

      "uploads",

    );



    if (

      filePath !== uploadsRoot &&

      !filePath.startsWith(

        `${uploadsRoot}${path.sep}`,

      )

    ) {

      return;

    }



    if (fs.existsSync(filePath)) {

      fs.unlinkSync(filePath);

    }

  } catch (error) {

    console.error(

      "REMOVE UPLOADED FILE ERROR:",

      error,

    );

  }

}



const groupAvatarDir = path.join(

  process.cwd(),

  "uploads",

  "groups",

);



if (!fs.existsSync(groupAvatarDir)) {

  fs.mkdirSync(groupAvatarDir, {

    recursive: true,

  });

}



const groupAvatarStorage = multer.diskStorage({

  destination: (_req, _file, cb) => {

    cb(null, groupAvatarDir);

  },



  filename: (_req, file, cb) => {

    const ext =

      path.extname(file.originalname) || ".jpg";



    const filename =

      `${Date.now()}-${Math.round(

        Math.random() * 1e9,

      )}${ext}`;



    cb(null, filename);

  },

});



const uploadGroupAvatar = multer({

  storage: groupAvatarStorage,



  limits: {

    fileSize: 10 * 1024 * 1024,

  },



  fileFilter: (_req, file, cb) => {

    if (file.mimetype.startsWith("image/")) {

      cb(null, true);

      return;

    }



    cb(

      new Error(

        "Chỉ được tải lên hình ảnh.",

      ),

    );

  },

});

/**

 * ============================================================

 * GET /api/conversations?userId=1

 *

 * Lấy danh sách conversation của user.

 * Không phụ thuộc trạng thái Connection.

 * ============================================================

 */

router.get("/", async (req, res) => {

  try {

    const userId = Number(req.query.userId);



    if (!Number.isInteger(userId)) {

      return res.status(400).json({

        success: false,

        message: "userId không hợp lệ.",

      });

    }



    const conversations =

      await prisma.conversation.findMany({

        where: {

          members: {

            some: {

              userId,

            },

          },

        },



        orderBy: {

          updatedAt: "desc",

        },



        include: {

          members: {

            include: {

              user: {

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

            },

          },



          messages: {

            orderBy: {

              createdAt: "desc",

            },

            take: 1,

            include: {

              sender: {

                select: {

                  id: true,

                  fullName: true,

                },

              },

            },

          },

        },

      });



    const data = await Promise.all(

      conversations.map(async (conversation) => {

        const otherMembers =

          conversation.members.filter(

            (member) =>

              member.userId !== userId

          );



        const lastMessage =

          conversation.messages[0];



          const currentMember =

  conversation.members.find(

    (member) =>

      member.userId === userId,

  );



        const displayName =

          conversation.isGroup

            ? conversation.name ||

              "Nhóm trò chuyện"

            : otherMembers[0]?.user.fullName ||

              "Cuộc trò chuyện";



        const unread =

          await getUnreadCount(

            conversation.id,

            userId

          );



        return {

          id: conversation.id,

          name: displayName,

          isGroup: conversation.isGroup,



          avatarUrl:

          conversation.isGroup

            ? conversation.avatarUrl

            : null,



          members: conversation.members.map(

            (member) => ({

              id: member.user.id,



              fullName:

                member.user.fullName,



              studentId:

                member.user.studentId,



              major:

                member.user.major,



              className:

                member.user.className,



              avatarUrl:

                member.user.avatarUrl,



              isOnline: member.user.showOnlineStatus
                ? isUserOnline(
                    member.user.isOnline,
                    member.user.lastActiveAt,
                  )
                : false,



              isOwner:

                member.isOwner,



              isAdmin:

                member.isAdmin,



              isMuted:

                member.isMuted,

            }),

          ),



          lastMessage: lastMessage

            ? {

                id: lastMessage.id,

                content:

                  lastMessage.content,

                senderId:

                  lastMessage.senderId,

                senderName:

                  lastMessage.sender

                    .fullName,

                isRead:

                  lastMessage.isRead,

                createdAt:

                  lastMessage.createdAt,

              }

            : null,



          unread,



          createdAt:

            conversation.createdAt,



          updatedAt:

            conversation.updatedAt,

        };

      })

    );



    return res.json({

      success: true,

      count: data.length,

      data,

    });

  } catch (error) {

    console.error(

      "GET /api/conversations error:",

      error

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể lấy danh sách cuộc trò chuyện.",

    });

  }

});





/**

 * ============================================================

 * Đếm tin nhắn chưa đọc

 * ============================================================

 */

async function getUnreadCount(

  conversationId: number,

  userId: number

): Promise<number> {

  return prisma.message.count({

    where: {

      conversationId,



      senderId: {

        not: userId,

      },



      isRead: false,

    },

  });

}



/**

 * ============================================================

 * POST /api/conversations/group

 *

 * Tạo nhóm trò chuyện.

 *

 * Body:

 * {

 *   userId: 1,

 *   name: "Nhóm đồ án",

 *   memberIds: [2, 3]

 * }

 * ============================================================

 */

router.post("/group", async (req, res) => {

  try {

    const userId = Number(

      req.body.userId,

    );



    const name = String(

      req.body.name || "",

    ).trim();



    // =========================================================

    // CHUẨN HÓA MEMBER IDS

    // =========================================================



    const rawMemberIds: unknown[] =

      Array.isArray(

        req.body.memberIds,

      )

        ? req.body.memberIds

        : [];



    const memberIds: number[] =

      Array.from(

        new Set<number>(

          rawMemberIds

            .map(

              (

                value: unknown,

              ): number =>

                Number(value),

            )

            .filter(

              (

                id: number,

              ): boolean =>

                Number.isInteger(

                  id,

                ) &&

                id > 0 &&

                id !== userId,

            ),

        ),

      );



    // =========================================================

    // VALIDATE USER ID

    // =========================================================



    if (

      !Number.isInteger(

        userId,

      ) ||

      userId <= 0

    ) {

      return res

        .status(400)

        .json({

          success: false,



          message:

            "userId không hợp lệ.",

        });

    }



    // =========================================================

    // VALIDATE GROUP NAME

    // =========================================================



    if (

      name.length < 2 ||

      name.length > 100

    ) {

      return res

        .status(400)

        .json({

          success: false,



          message:

            "Tên nhóm phải từ 2 đến 100 ký tự.",

        });

    }



    // Người tạo + ít nhất 2 người khác

    if (

      memberIds.length < 2

    ) {

      return res

        .status(400)

        .json({

          success: false,



          message:

            "Nhóm phải có ít nhất 3 thành viên.",

        });

    }



    // =========================================================

    // TẤT CẢ THÀNH VIÊN

    // =========================================================



    const allUserIds: number[] =

      [

        userId,

        ...memberIds,

      ];



    // =========================================================

    // KIỂM TRA USER TỒN TẠI

    // =========================================================



    const users =

      await prisma.user.findMany({

        where: {

          id: {

            in: allUserIds,

          },

        },



        select: {

          id: true,

        },

      });



    if (

      users.length !==

      allUserIds.length

    ) {

      return res

        .status(404)

        .json({

          success: false,



          message:

            "Có thành viên không tồn tại.",

        });

    }



    // =========================================================

    // CREATE GROUP

    // =========================================================



    const conversation =

      await prisma.conversation.create({

        data: {

          name,



          isGroup: true,



          updatedAt:

            new Date(),



          members: {

            create: allUserIds.map((id: number) => ({

              user: {

                connect: {

                  id,

                },

              },



              isOwner: id === userId,



              isAdmin: false,



              isMuted: false,

            })),

          },

        },



        include: {

          members: {

            include: {

              user: {

                select: {

                  id: true,



                  fullName:

                    true,



                  studentId:

                    true,



                  major: true,



                  className:

                    true,



                  avatarUrl:

                    true,



                  isOnline:

                    true,



                  lastActiveAt:

                    true,



                  showOnlineStatus:

                    true,

                },

              },

            },

          },

        },

      });



    // =========================================================

    // RESPONSE

    // =========================================================



    return res

      .status(201)

      .json({

        success: true,



        message:

          "Tạo nhóm trò chuyện thành công.",



        data: {

          id:

            conversation.id,



          name:

            conversation.name,



          isGroup:

            conversation.isGroup,



          members:

            conversation.members.map(

              (member) => ({

                id:

                  member.user.id,



                fullName:

                  member.user

                    .fullName,



                studentId:

                  member.user

                    .studentId,



                major:

                  member.user

                    .major,



                className:

                  member.user

                    .className,



                avatarUrl:

                  member.user

                    .avatarUrl,



                isOnline:
                  member.user.showOnlineStatus
                    ? isUserOnline(
                        member.user.isOnline,
                        member.user.lastActiveAt,
                      )
                    : false,

              }),

            ),



          createdAt:

            conversation.createdAt,



          updatedAt:

            conversation.updatedAt,

        },

      });

  } catch (error) {

    console.error(

      "CREATE GROUP CONVERSATION ERROR:",

      error,

    );



    return res

      .status(500)

      .json({

        success: false,



        message:

          "Không thể tạo nhóm trò chuyện.",

      });

  }

});

/**

 * GET /api/conversations/:id/media?userId=1

 *

 * Lấy toàn bộ ảnh đã gửi trong cuộc trò chuyện.

 */

router.get("/:id/media", async (req, res) => {

  try {

    const conversationId = Number(req.params.id);

    const userId = Number(req.query.userId);



    if (

      !Number.isInteger(conversationId) ||

      conversationId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message: "ID cuộc trò chuyện không hợp lệ.",

      });

    }



    if (

      !Number.isInteger(userId) ||

      userId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message: "userId không hợp lệ.",

      });

    }



    // Kiểm tra user có nằm trong conversation

    const member =

      await prisma.conversationMember.findUnique({

        where: {

          conversationId_userId: {

            conversationId,

            userId,

          },

        },

      });



    if (!member) {

      return res.status(403).json({

        success: false,

        message:

          "Bạn không phải thành viên của cuộc trò chuyện.",

      });

    }



    // Lấy ảnh của tất cả message trong conversation

    const images =

      await prisma.messageImage.findMany({

        where: {

          message: {

            conversationId,

          },

        },



        orderBy: {

          createdAt: "desc",

        },



        include: {

          message: {

            select: {

              sender: {

                select: {

                  id: true,

                  fullName: true,

                },

              },

            },

          },

        },

      });



    const data = images.map((image) => ({

      id: image.id,



      imageUrl:

        image.imageUrl,



      createdAt:

        image.createdAt,



      sender: {

        id:

          image.message.sender.id,



        fullName:

          image.message.sender.fullName,

      },

    }));



    return res.status(200).json({

      success: true,

      count: data.length,

      data,

    });

  } catch (error) {

    console.error(

      "GET CONVERSATION MEDIA ERROR:",

      error,

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể tải ảnh đã gửi.",

    });

  }

});

router.patch(

  "/:id/avatar",

  uploadGroupAvatar.single("image"),

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0

      ) {

        return res.status(400).json({

          success: false,

          message:

            "ID nhóm không hợp lệ.",

        });

      }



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



      const conversation =

        await prisma.conversation.findUnique({

          where: {

            id: conversationId,

          },



          select: {

            id: true,

            isGroup: true,

            avatarUrl: true,

          },

        });



      if (!conversation) {

        return res.status(404).json({

          success: false,

          message:

            "Nhóm không tồn tại.",

        });

      }



      if (!conversation.isGroup) {

        return res.status(400).json({

          success: false,

          message:

            "Đây không phải cuộc trò chuyện nhóm.",

        });

      }



      const member =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },

        });



      if (!member) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của nhóm.",

        });

      }



      if (!req.file) {

        return res.status(400).json({

          success: false,

          message:

            "Vui lòng chọn ảnh nhóm.",

        });

      }



      const avatarUrl =

        `/uploads/groups/${req.file.filename}`;



      const updated =

        await prisma.conversation.update({

          where: {

            id: conversationId,

          },



          data: {

            avatarUrl,

            updatedAt: new Date(),

          },



          select: {

            id: true,

            name: true,

            avatarUrl: true,

          },

        });



      return res.json({

        success: true,

        message:

          "Đã cập nhật ảnh nhóm.",

        data: updated,

      });

    } catch (error) {

      console.error(

        "UPDATE GROUP AVATAR ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể cập nhật ảnh nhóm.",

      });

    }

  },

);



router.post(

  "/:id/members",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      const rawMemberIds: unknown[] =

        Array.isArray(req.body.memberIds)

          ? req.body.memberIds

          : [];



      const memberIds =

        Array.from(

          new Set<number>(

            rawMemberIds

              .map(

                (value: unknown) =>

                  Number(value),

              )

              .filter(

                (id: number) =>

                  Number.isInteger(id) &&

                  id > 0,

              ),

          ),

        );



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0

      ) {

        return res.status(400).json({

          success: false,

          message:

            "ID nhóm không hợp lệ.",

        });

      }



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



      if (memberIds.length === 0) {

        return res.status(400).json({

          success: false,

          message:

            "Vui lòng chọn thành viên cần thêm.",

        });

      }



      const conversation =

        await prisma.conversation.findUnique({

          where: {

            id: conversationId,

          },



          select: {

            id: true,

            isGroup: true,

          },

        });



      if (!conversation) {

        return res.status(404).json({

          success: false,

          message:

            "Nhóm không tồn tại.",

        });

      }



      if (!conversation.isGroup) {

        return res.status(400).json({

          success: false,

          message:

            "Đây không phải cuộc trò chuyện nhóm.",

        });

      }



      // Người đang thao tác phải nằm trong nhóm

      const currentMember =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },

        });



      // User không nằm trong nhóm

      if (!currentMember) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của nhóm.",

        });

      }



      // Chỉ trưởng hoặc phó nhóm mới được thêm người

      if (

        !currentMember.isOwner &&

        !currentMember.isAdmin

      ) {

        return res.status(403).json({

          success: false,

          message:

            "Chỉ nhóm trưởng hoặc phó nhóm mới được thêm thành viên.",

        });

      }



      // Kiểm tra các user cần thêm có tồn tại

      const users =

        await prisma.user.findMany({

          where: {

            id: {

              in: memberIds,

            },

          },



          select: {

            id: true,

          },

        });



      if (

        users.length !==

        memberIds.length

      ) {

        return res.status(400).json({

          success: false,

          message:

            "Có sinh viên không tồn tại.",

        });

      }



      // Những người đã có trong nhóm

      const existingMembers =

        await prisma.conversationMember.findMany({

          where: {

            conversationId,



            userId: {

              in: memberIds,

            },

          },



          select: {

            userId: true,

          },

        });



      const existingIds =

        new Set(

          existingMembers.map(

            (member) =>

              member.userId,

          ),

        );



      const newMemberIds =

        memberIds.filter(

          (id) =>

            !existingIds.has(id),

        );



      if (newMemberIds.length === 0) {

        return res.status(400).json({

          success: false,

          message:

            "Các sinh viên đã có trong nhóm.",

        });

      }



      await prisma.conversationMember.createMany({

        data: newMemberIds.map(

          (newUserId) => ({

            conversationId,

            userId: newUserId,



            isOwner: false,

            isAdmin: false,

            isMuted: false,

          }),

        ),

      });



      await prisma.conversation.update({

        where: {

          id: conversationId,

        },



        data: {

          updatedAt:

            new Date(),

        },

      });



      return res.status(201).json({

        success: true,



        message:

          "Đã thêm thành viên vào nhóm.",



        data: {

          addedMemberIds:

            newMemberIds,

        },

      });

    } catch (error) {

      console.error(

        "ADD GROUP MEMBERS ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể thêm thành viên.",

      });

    }

  },

);



router.patch(

  "/:id/mute",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      const isMuted =

        req.body.isMuted;



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0

      ) {

        return res.status(400).json({

          success: false,

          message:

            "ID cuộc trò chuyện không hợp lệ.",

        });

      }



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



      if (

        typeof isMuted !==

        "boolean"

      ) {

        return res.status(400).json({

          success: false,

          message:

            "Trạng thái thông báo không hợp lệ.",

        });

      }



      const member =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },

        });



      if (!member) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của cuộc trò chuyện.",

        });

      }



      const updatedMember =

        await prisma.conversationMember.update({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },



          data: {

            isMuted,

          },



          select: {

            conversationId:

              true,



            userId: true,



            isMuted: true,

          },

        });



      return res.json({

        success: true,



        message: isMuted

          ? "Đã tắt thông báo."

          : "Đã bật thông báo.",



        data: updatedMember,

      });

    } catch (error) {

      console.error(

        "UPDATE CONVERSATION MUTE ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể cập nhật thông báo.",

      });

    }

  },

);



router.patch("/:id/name", async (req, res) => {

  try {

    const conversationId = Number(req.params.id);

    const userId = Number(req.body.userId);

    const name = String(req.body.name || "").trim();



    if (

      !Number.isInteger(conversationId) ||

      !Number.isInteger(userId)

    ) {

      return res.status(400).json({

        success: false,

        message: "Dữ liệu không hợp lệ.",

      });

    }



    if (name.length < 2 || name.length > 100) {

      return res.status(400).json({

        success: false,

        message: "Tên nhóm phải từ 2 đến 100 ký tự.",

      });

    }



    const conversation =

      await prisma.conversation.findUnique({

        where: {

          id: conversationId,

        },



        select: {

          id: true,

          isGroup: true,

        },

      });



    if (!conversation || !conversation.isGroup) {

      return res.status(404).json({

        success: false,

        message: "Nhóm không tồn tại.",

      });

    }



    const member =

      await prisma.conversationMember.findUnique({

        where: {

          conversationId_userId: {

            conversationId,

            userId,

          },

        },

      });



    if (

      !member ||

      (!member.isOwner && !member.isAdmin)

    ) {

      return res.status(403).json({

        success: false,

        message:

          "Chỉ nhóm trưởng hoặc phó nhóm mới được đổi tên nhóm.",

      });

    }



    const updated =

      await prisma.conversation.update({

        where: {

          id: conversationId,

        },



        data: {

          name,

          updatedAt: new Date(),

        },



        select: {

          id: true,

          name: true,

        },

      });



    return res.json({

      success: true,

      message: "Đã đổi tên nhóm.",

      data: updated,

    });

  } catch (error) {

    console.error("RENAME GROUP ERROR:", error);



    return res.status(500).json({

      success: false,

      message: "Không thể đổi tên nhóm.",

    });

  }

});



/**

 * ============================================================

 * PATCH /api/conversations/:id/members/:memberId/admin

 *

 * Nhóm trưởng bổ nhiệm hoặc gỡ phó nhóm.

 * ============================================================

 */

router.patch(

  "/:id/members/:memberId/admin",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const memberId =

        Number(req.params.memberId);



      const userId =

        Number(req.body.userId);



      const isAdmin =

        req.body.isAdmin;



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0 ||

        !Number.isInteger(memberId) ||

        memberId <= 0 ||

        !Number.isInteger(userId) ||

        userId <= 0 ||

        typeof isAdmin !== "boolean"

      ) {

        return res.status(400).json({

          success: false,

          message: "Dữ liệu không hợp lệ.",

        });

      }



      const conversation =

        await prisma.conversation.findUnique({

          where: {

            id: conversationId,

          },



          select: {

            id: true,

            isGroup: true,

          },

        });



      if (

        !conversation ||

        !conversation.isGroup

      ) {

        return res.status(404).json({

          success: false,

          message: "Nhóm không tồn tại.",

        });

      }



      // Người đang thao tác

      const currentMember =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },

        });



      if (!currentMember) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của nhóm.",

        });

      }



      // Chỉ nhóm trưởng

      if (!currentMember.isOwner) {

        return res.status(403).json({

          success: false,

          message:

            "Chỉ nhóm trưởng mới được quản lý phó nhóm.",

        });

      }



      const targetMember =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId: memberId,

            },

          },

        });



      if (!targetMember) {

        return res.status(404).json({

          success: false,

          message:

            "Thành viên không tồn tại trong nhóm.",

        });

      }



      // Không thay đổi quyền của trưởng nhóm

      if (targetMember.isOwner) {

        return res.status(400).json({

          success: false,

          message:

            "Không thể thay đổi quyền của nhóm trưởng.",

        });

      }



      const updated =

        await prisma.conversationMember.update({

          where: {

            conversationId_userId: {

              conversationId,

              userId: memberId,

            },

          },



          data: {

            isAdmin,

          },



          select: {

            userId: true,

            isOwner: true,

            isAdmin: true,

          },

        });



      await prisma.conversation.update({

        where: {

          id: conversationId,

        },



        data: {

          updatedAt: new Date(),

        },

      });



      return res.json({

        success: true,



        message: isAdmin

          ? "Đã bổ nhiệm phó nhóm."

          : "Đã gỡ quyền phó nhóm.",



        data: updated,

      });

    } catch (error) {

      console.error(

        "UPDATE GROUP DEPUTY ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể cập nhật quyền phó nhóm.",

      });

    }

  },

);



/**

 * ============================================================

 * DELETE /api/conversations/:id/members/:memberId

 *

 * Nhóm trưởng:

 * - kick phó nhóm

 * - kick thành viên

 *

 * Phó nhóm:

 * - chỉ kick thành viên thường

 * ============================================================

 */

router.delete(

  "/:id/members/:memberId",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const memberId =

        Number(req.params.memberId);



      const userId =

        Number(req.body.userId);



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0 ||

        !Number.isInteger(memberId) ||

        memberId <= 0 ||

        !Number.isInteger(userId) ||

        userId <= 0

      ) {

        return res.status(400).json({

          success: false,

          message: "Dữ liệu không hợp lệ.",

        });

      }



      if (memberId === userId) {

        return res.status(400).json({

          success: false,

          message:

            "Không thể tự xóa chính mình. Hãy sử dụng chức năng rời nhóm.",

        });

      }



      const conversation =

        await prisma.conversation.findUnique({

          where: {

            id: conversationId,

          },



          select: {

            id: true,

            isGroup: true,

          },

        });



      if (

        !conversation ||

        !conversation.isGroup

      ) {

        return res.status(404).json({

          success: false,

          message: "Nhóm không tồn tại.",

        });

      }



      const currentMember =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },

        });



      if (!currentMember) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của nhóm.",

        });

      }



      if (

        !currentMember.isOwner &&

        !currentMember.isAdmin

      ) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không có quyền xóa thành viên.",

        });

      }



      const targetMember =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId: memberId,

            },

          },

        });



      if (!targetMember) {

        return res.status(404).json({

          success: false,

          message:

            "Thành viên không tồn tại trong nhóm.",

        });

      }



      // Không ai được kick trưởng nhóm

      if (targetMember.isOwner) {

        return res.status(403).json({

          success: false,

          message:

            "Không thể xóa nhóm trưởng.",

        });

      }



      // Phó không được kick phó khác

      if (

        !currentMember.isOwner &&

        currentMember.isAdmin &&

        targetMember.isAdmin

      ) {

        return res.status(403).json({

          success: false,

          message:

            "Phó nhóm không thể xóa phó nhóm khác.",

        });

      }



      await prisma.conversationMember.delete({

        where: {

          conversationId_userId: {

            conversationId,

            userId: memberId,

          },

        },

      });



      await prisma.conversation.update({

        where: {

          id: conversationId,

        },



        data: {

          updatedAt: new Date(),

        },

      });



      return res.json({

        success: true,

        message:

          "Đã xóa thành viên khỏi nhóm.",



        data: {

          memberId,

        },

      });

    } catch (error) {

      console.error(

        "REMOVE GROUP MEMBER ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể xóa thành viên.",

      });

    }

  },

);



/**

 * ============================================================

 * DELETE /api/conversations/:id/leave

 * ============================================================

 */

router.delete(

  "/:id/leave",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0 ||

        !Number.isInteger(userId) ||

        userId <= 0

      ) {

        return res.status(400).json({

          success: false,

          message: "Dữ liệu không hợp lệ.",

        });

      }



      const conversation =

        await prisma.conversation.findUnique({

          where: {

            id: conversationId,

          },



          select: {

            id: true,

            isGroup: true,

          },

        });



      if (

        !conversation ||

        !conversation.isGroup

      ) {

        return res.status(404).json({

          success: false,

          message: "Nhóm không tồn tại.",

        });

      }



      const member =

        await prisma.conversationMember.findUnique({

          where: {

            conversationId_userId: {

              conversationId,

              userId,

            },

          },

        });



      if (!member) {

        return res.status(404).json({

          success: false,

          message:

            "Bạn không còn là thành viên của nhóm.",

        });

      }



      // Trưởng nhóm không được tự rời

      if (member.isOwner) {

        return res.status(400).json({

          success: false,

          message:

            "Nhóm trưởng không thể rời nhóm. Hãy chuyển quyền hoặc giải tán nhóm.",

        });

      }



      await prisma.conversationMember.delete({

        where: {

          conversationId_userId: {

            conversationId,

            userId,

          },

        },

      });



      await prisma.conversation.update({

        where: {

          id: conversationId,

        },



        data: {

          updatedAt: new Date(),

        },

      });



      return res.json({

        success: true,

        message: "Bạn đã rời nhóm.",



        data: {

          conversationId,

        },

      });

    } catch (error) {

      console.error(

        "LEAVE GROUP ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message: "Không thể rời nhóm.",

      });

    }

  },

);



/**

 * ============================================================

 * DELETE /api/conversations/:id/dissolve

 *

 * Chỉ nhóm trưởng được giải tán.

 *

 * Xóa:

 * - Conversation

 * - ConversationMember

 * - Message

 * - MessageImage

 * - file ảnh tin nhắn

 * - avatar nhóm

 * ============================================================

 */

router.delete(

  "/:id/dissolve",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      if (

        !Number.isInteger(conversationId) ||

        conversationId <= 0 ||

        !Number.isInteger(userId) ||

        userId <= 0

      ) {

        return res.status(400).json({

          success: false,

          message: "Dữ liệu không hợp lệ.",

        });

      }



      const conversation =

        await prisma.conversation.findUnique({

          where: {

            id: conversationId,

          },



          include: {

            members: true,



            messages: {

              include: {

                images: true,

              },

            },

          },

        });



      if (!conversation) {

        return res.status(404).json({

          success: false,

          message: "Nhóm không tồn tại.",

        });

      }



      if (!conversation.isGroup) {

        return res.status(400).json({

          success: false,

          message:

            "Đây không phải cuộc trò chuyện nhóm.",

        });

      }



      const currentMember =

        conversation.members.find(

          (member) =>

            member.userId === userId,

        );



      if (!currentMember) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của nhóm.",

        });

      }



      if (!currentMember.isOwner) {

        return res.status(403).json({

          success: false,

          message:

            "Chỉ nhóm trưởng mới được giải tán nhóm.",

        });

      }



      // Lưu đường dẫn ảnh trước khi xóa DB

      const messageImageUrls =

        conversation.messages.flatMap(

          (message) =>

            message.images.map(

              (image) =>

                image.imageUrl,

            ),

        );



      const groupAvatarUrl =

        conversation.avatarUrl;



      /**

       * Nếu schema đang có:

       *

       * ConversationMember -> onDelete: Cascade

       * Message -> onDelete: Cascade

       * MessageImage -> onDelete: Cascade

       *

       * thì chỉ cần delete Conversation.

       */

      await prisma.conversation.delete({

        where: {

          id: conversationId,

        },

      });



      // Xóa file ảnh message khỏi uploads

      for (

        const imageUrl of messageImageUrls

      ) {

        removeUploadedFile(imageUrl);

      }



      // Xóa avatar nhóm

      removeUploadedFile(

        groupAvatarUrl,

      );



      return res.json({

        success: true,

        message:

          "Đã giải tán nhóm và xóa toàn bộ tin nhắn.",



        data: {

          conversationId,

        },

      });

    } catch (error) {

      console.error(

        "DISSOLVE GROUP ERROR:",

        error,

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể giải tán nhóm.",

      });

    }

  },

);

/**

 * ============================================================

 * GET /api/conversations/:id?userId=1

 *

 * Lấy thông tin conversation.

 *

 * Chỉ thành viên conversation mới được truy cập.

 * Không kiểm tra Connection.

 * ============================================================

 */

router.get("/:id", async (req, res) => {

  try {

    const conversationId =

      Number(req.params.id);



    const userId =

      Number(req.query.userId);



    if (!Number.isInteger(conversationId)) {

      return res.status(400).json({

        success: false,

        message:

          "ID cuộc trò chuyện không hợp lệ.",

      });

    }



    if (!Number.isInteger(userId)) {

      return res.status(400).json({

        success: false,

        message: "userId không hợp lệ.",

      });

    }



    const conversation =

      await prisma.conversation.findUnique({

        where: {

          id: conversationId,

        },



        include: {

          members: {

            include: {

              user: {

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

            },

          },

        },

      });



    if (!conversation) {

      return res.status(404).json({

        success: false,

        message:

          "Cuộc trò chuyện không tồn tại.",

      });

    }



    const isMember =

      conversation.members.some(

        (member) =>

          member.userId === userId

      );



    if (!isMember) {

      return res.status(403).json({

        success: false,

        message:

          "Bạn không phải thành viên của cuộc trò chuyện.",

      });

    }



    const otherMembers =

      conversation.members.filter(

        (member) =>

          member.userId !== userId

      );



      const currentMember =

        conversation.members.find(

          (member) =>

            member.userId === userId,

        );



    const displayName =

      conversation.isGroup

        ? conversation.name ||

          "Nhóm trò chuyện"

        : otherMembers[0]?.user.fullName ||

          "Cuộc trò chuyện";



    return res.json({

      success: true,



      data: {

        id:

          conversation.id,



        name:

          displayName,



        isGroup:

          conversation.isGroup,



        // Ảnh đại diện của nhóm

        avatarUrl:

          conversation.avatarUrl,



        // Trạng thái mute của chính user đang mở nhóm

        isMuted:

          currentMember?.isMuted ??

          false,



        members: conversation.members.map((member) => ({

          id: member.user.id,



          fullName: member.user.fullName,



          studentId: member.user.studentId,



          major: member.user.major,



          className: member.user.className,



          avatarUrl: member.user.avatarUrl,



          isOnline: member.user.showOnlineStatus
            ? isUserOnline(
                member.user.isOnline,
                member.user.lastActiveAt,
              )
            : false,



          isOwner: member.isOwner,



          isAdmin: member.isAdmin,



          isMuted: member.isMuted,

        })),



        createdAt:

          conversation.createdAt,



        updatedAt:

          conversation.updatedAt,

      },

    });

  } catch (error) {

    console.error(

      "GET /api/conversations/:id error:",

      error

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể lấy thông tin cuộc trò chuyện.",

    });

  }

});





/**

 * ============================================================

 * POST /api/conversations

 *

 * Tạo hoặc lấy conversation cá nhân.

 *

 * Body:

 * {

 *   userId: 1,

 *   receiverId: 2

 * }

 *

 * Đặc điểm:

 * - Không yêu cầu hai người phải là bạn bè.

 * - Nếu conversation đã tồn tại → dùng lại.

 * - Không tạo conversation mới nếu đã có.

 * - Conversation tồn tại độc lập với Connection.

 * ============================================================

 */

router.post("/", async (req, res) => {

  try {

    const userId =

      Number(req.body.userId);



    const receiverId =

      Number(req.body.receiverId);



    if (

      !Number.isInteger(userId) ||

      !Number.isInteger(receiverId)

    ) {

      return res.status(400).json({

        success: false,

        message:

          "userId hoặc receiverId không hợp lệ.",

      });

    }



    if (userId === receiverId) {

      return res.status(400).json({

        success: false,

        message:

          "Không thể tạo cuộc trò chuyện với chính mình.",

      });

    }



    /**

     * Kiểm tra cả hai user tồn tại.

     */

    const users =

      await prisma.user.findMany({

        where: {

          id: {

            in: [

              userId,

              receiverId,

            ],

          },

        },



        select: {

          id: true,

          fullName: true,

          allowMessages: true,

        },

      });



    if (users.length !== 2) {

      return res.status(404).json({

        success: false,

        message:

          "Một trong hai người dùng không tồn tại.",

      });

    }



    // =====================================================
    // PRIVACY - KIỂM TRA NGƯỜI NHẬN CÓ CHO NHẮN TIN KHÔNG
    // =====================================================

    const receiver = users.find(
      (user) => user.id === receiverId,
    );

    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người nhận.",
      });
    }

    if (!receiver.allowMessages) {
      return res.status(403).json({
        success: false,
        message:
          "Người dùng này hiện không cho phép nhận tin nhắn.",
      });
    }



    /**

     * Tìm tất cả conversation cá nhân

     * có chứa cả hai user.

     */

    const conversations =

      await prisma.conversation.findMany({

        where: {

          isGroup: false,



          members: {

            some: {

              userId,

            },

          },

        },



        include: {

          members: true,

        },

      });



    /**

     * Tìm conversation có đúng 2 thành viên:

     *

     * userId

     * receiverId

     */

    const existingConversation =

      conversations.find(

        (conversation) => {

          if (

            conversation.members.length !==

            2

          ) {

            return false;

          }



          const memberIds =

            conversation.members.map(

              (member) =>

                member.userId

            );



          return (

            memberIds.includes(

              userId

            ) &&

            memberIds.includes(

              receiverId

            )

          );

        }

      );



    /**

     * Nếu đã tồn tại → trả conversation cũ.

     *

     * Không tạo conversation mới.

     */

    if (existingConversation) {

      return res.json({

        success: true,



        message:

          "Cuộc trò chuyện đã tồn tại.",



        data: {

          id:

            existingConversation.id,



          name:

            existingConversation.name,



          isGroup:

            existingConversation.isGroup,



          createdAt:

            existingConversation.createdAt,



          updatedAt:

            existingConversation.updatedAt,

        },

      });

    }



    /**

     * Nếu chưa có → tạo mới.

     */

    const conversation =

      await prisma.conversation.create({

        data: {

          isGroup: false,

          updatedAt: new Date(),



          members: {

            create: [

              {

                userId,

              },

              {

                userId: receiverId,

              },

            ],

          },

        },



        include: {

          members: {

            include: {

              user: {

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

            },

          },

        },

      });



    return res.status(201).json({

      success: true,



      message:

        "Đã tạo cuộc trò chuyện.",



      data: {

        id:

          conversation.id,



        name:

          conversation.name,



        isGroup:

          conversation.isGroup,



        members:

          conversation.members.map(

            (member) => ({

              id:

                member.user.id,



              fullName:

                member.user.fullName,



              studentId:

                member.user.studentId,



              major:

                member.user.major,



              className:

                member.user.className,



              avatarUrl:

                member.user.avatarUrl,



              isOnline:
                member.user.showOnlineStatus
                  ? isUserOnline(
                      member.user.isOnline,
                      member.user.lastActiveAt,
                    )
                  : false,

            }),

          ),



        createdAt:

          conversation.createdAt,



        updatedAt:

          conversation.updatedAt,

      },

    });

  } catch (error) {

    console.error(

      "POST /api/conversations error:",

      error

    );



    return res.status(500).json({

      success: false,

      message:

        "Không thể tạo cuộc trò chuyện.",

    });

  }

});





/**

 * ============================================================

 * PUT /api/conversations/:id/read

 *

 * Đánh dấu tin nhắn của người khác

 * là đã đọc.

 *

 * Body:

 * {

 *   userId: 1

 * }

 * ============================================================

 */

router.put(

  "/:id/read",

  async (req, res) => {

    try {

      const conversationId =

        Number(req.params.id);



      const userId =

        Number(req.body.userId);



      if (

        !Number.isInteger(

          conversationId

        )

      ) {

        return res.status(400).json({

          success: false,

          message:

            "ID cuộc trò chuyện không hợp lệ.",

        });

      }



      if (

        !Number.isInteger(userId)

      ) {

        return res.status(400).json({

          success: false,

          message:

            "userId không hợp lệ.",

        });

      }



      /**

       * Kiểm tra membership.

       */

      const member =

        await prisma.conversationMember.findUnique(

          {

            where: {

              conversationId_userId: {

                conversationId,

                userId,

              },

            },

          }

        );



      if (!member) {

        return res.status(403).json({

          success: false,

          message:

            "Bạn không phải thành viên của cuộc trò chuyện.",

        });

      }



      /**

       * Đánh dấu tin nhắn người khác

       * là đã đọc.

       */

      const result =

        await prisma.message.updateMany({

          where: {

            conversationId,



            senderId: {

              not: userId,

            },



            isRead: false,

          },



          data: {

            isRead: true,

          },

        });



      return res.json({

        success: true,



        message:

          "Đã đánh dấu tin nhắn là đã đọc.",



        count: result.count,

      });

    } catch (error) {

      console.error(

        "PUT /api/conversations/:id/read error:",

        error

      );



      return res.status(500).json({

        success: false,

        message:

          "Không thể đánh dấu tin nhắn đã đọc.",

      });

    }

  }

);





export default router;


