import { Router } from "express";

import { prisma } from "../lib/prisma.js";

import { createNotification } from "../lib/notifications.js";

import { isUserOnline } from "../utils/activity.js";

import {

  connectionWriteRateLimit,

  validateConnectionCreateBody,

} from "../middleware/write-security.js";

const router = Router();

/**

 * Chuẩn hóa thông tin user trước khi trả về mobile.

 *

 * Nếu user tắt showOnlineStatus thì API luôn trả isOnline = false.

 */

function mapConnectionUser(user: {

  id: number;

  fullName: string;

  studentId: string;

  major: string | null;

  className: string | null;

  avatarUrl: string | null;

  isOnline: boolean;

  lastActiveAt: Date | null;

  showOnlineStatus: boolean;

}) {

  return {

    id: user.id,

    fullName: user.fullName,

    studentId: user.studentId,

    major: user.major,

    className: user.className,

    avatarUrl: user.avatarUrl,

    isOnline: user.showOnlineStatus

      ? isUserOnline(

          user.isOnline,

          user.lastActiveAt,

        )

      : false,

  };

}

/**

 * GET /api/connections?userId=1

 *

 * Lấy danh sách kết nối của user.

 */

router.get("/", async (req, res) => {

  try {

    const userId = Number(req.query.userId);

    if (

      !Number.isInteger(userId) ||

      userId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message: "userId không hợp lệ.",

      });

    }

    const connections =

      await prisma.connection.findMany({

        where: {

          OR: [

            {

              senderId: userId,

            },

            {

              receiverId: userId,

            },

          ],

        },

        include: {

          sender: {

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

          receiver: {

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

        orderBy: {

          createdAt: "desc",

        },

      });

    const data = connections.map(

      (connection) => {

        const otherUser =

          connection.senderId === userId

            ? connection.receiver

            : connection.sender;

        return {

          id: connection.id,

          senderId:

            connection.senderId,

          receiverId:

            connection.receiverId,

          status:

            connection.status,

          createdAt:

            connection.createdAt,

          user:

            mapConnectionUser(

              otherUser,

            ),

        };

      },

    );

    return res.json({

      success: true,

      count: data.length,

      data,

    });

  } catch (error) {

    console.error(

      "GET /api/connections error:",

      error,

    );

    return res.status(500).json({

      success: false,

      message:

        "Không thể lấy danh sách kết nối.",

    });

  }

});

/**

 * POST /api/connections

 *

 * Gửi lời mời kết nối.

 *

 * Privacy:

 * - Nếu receiver.allowConnectionRequests = false

 *   thì không tạo Connection mới.

 */

router.post(

  "/",

  connectionWriteRateLimit,

  validateConnectionCreateBody,

  async (req, res) => {

  try {

    const senderId =

      Number(req.body.senderId);

    const receiverId =

      Number(req.body.receiverId);

    if (

      !Number.isInteger(senderId) ||

      senderId <= 0 ||

      !Number.isInteger(receiverId) ||

      receiverId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message:

          "senderId hoặc receiverId không hợp lệ.",

      });

    }

    if (senderId === receiverId) {

      return res.status(400).json({

        success: false,

        message:

          "Không thể kết nối với chính mình.",

      });

    }

    /**

     * Kiểm tra cả sender và receiver tồn tại.

     *

     * Đồng thời lấy Privacy của receiver.

     */

    const users =

      await prisma.user.findMany({

        where: {

          id: {

            in: [

              senderId,

              receiverId,

            ],

          },

        },

        select: {

          id: true,

          allowConnectionRequests:

            true,

        },

      });

    if (users.length !== 2) {

      return res.status(404).json({

        success: false,

        message:

          "Một trong hai sinh viên không tồn tại.",

      });

    }

    const receiver =

      users.find(

        (user) =>

          user.id === receiverId,

      );

    if (!receiver) {

      return res.status(404).json({

        success: false,

        message:

          "Sinh viên nhận lời mời không tồn tại.",

      });

    }

    /**

     * Kiểm tra đã tồn tại kết nối theo cả 2 chiều.

     *

     * Kiểm tra phần này trước Privacy để nếu hai người đã

     * là bạn bè / đã có lời mời thì trả đúng trạng thái hiện tại.

     */

    const existing =

      await prisma.connection.findFirst({

        where: {

          OR: [

            {

              senderId,

              receiverId,

            },

            {

              senderId:

                receiverId,

              receiverId:

                senderId,

            },

          ],

        },

      });

    if (existing) {

      return res.status(400).json({

        success: false,

        message:

          existing.status ===

          "ACCEPTED"

            ? "Hai người đã là bạn bè."

            : existing.status ===

                "PENDING"

              ? "Lời mời kết nối đã tồn tại."

              : "Kết nối giữa hai người đã tồn tại.",

        data: existing,

      });

    }

    /**

     * ==========================================================

     * PRIVACY

     * ==========================================================

     */

    if (

      !receiver.allowConnectionRequests

    ) {

      return res.status(403).json({

        success: false,

        message:

          "Sinh viên này hiện không nhận lời mời kết nối.",

      });

    }

    const connection =

      await prisma.connection.create({

        data: {

          senderId,

          receiverId,

          status: "PENDING",

          updatedAt:

            new Date(),

        },

        include: {

          sender: {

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

          receiver: {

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

      });

    await createNotification({

      type: "CONNECTION",

      title:

        "Lời mời kết nối",

      message:

        `${connection.sender.fullName} đã gửi cho bạn một lời mời kết nối.`,

      receiverId,

      creatorId:

        senderId,

      targetId:

        senderId,

    });

    return res.status(201).json({

      success: true,

      message:

        "Đã gửi lời mời kết nối.",

      data: {

        id:

          connection.id,

        senderId:

          connection.senderId,

        receiverId:

          connection.receiverId,

        status:

          connection.status,

        createdAt:

          connection.createdAt,

        sender:

          mapConnectionUser(

            connection.sender,

          ),

        receiver:

          mapConnectionUser(

            connection.receiver,

          ),

      },

    });

  } catch (error) {

    console.error(

      "POST /api/connections error:",

      error,

    );

    return res.status(500).json({

      success: false,

      message:

        "Không thể gửi lời mời kết nối.",

    });

  }

});

/**

 * PUT /api/connections/:id

 *

 * Chấp nhận / từ chối lời mời.

 */

router.put("/:id", async (req, res) => {

  try {

    const connectionId =

      Number(req.params.id);

    const userId =

      Number(req.body.userId);

    const status =

      req.body.status;

    if (

      !Number.isInteger(

        connectionId,

      ) ||

      connectionId <= 0 ||

      !Number.isInteger(userId) ||

      userId <= 0

    ) {

      return res.status(400).json({

        success: false,

        message:

          "connectionId hoặc userId không hợp lệ.",

      });

    }

    if (

      status !== "ACCEPTED" &&

      status !== "REJECTED"

    ) {

      return res.status(400).json({

        success: false,

        message:

          "Trạng thái không hợp lệ.",

      });

    }

    const connection =

      await prisma.connection.findUnique({

        where: {

          id: connectionId,

        },

      });

    if (!connection) {

      return res.status(404).json({

        success: false,

        message:

          "Lời mời kết nối không tồn tại.",

      });

    }

    /**

     * Chỉ receiver mới được chấp nhận / từ chối.

     */

    if (

      connection.receiverId !==

      userId

    ) {

      return res.status(403).json({

        success: false,

        message:

          "Bạn không có quyền xử lý lời mời này.",

      });

    }

    /**

     * Chỉ lời mời PENDING mới cần xử lý.

     */

    if (

      connection.status !==

      "PENDING"

    ) {

      return res.status(400).json({

        success: false,

        message:

          "Lời mời này đã được xử lý.",

      });

    }

    const updated =

      await prisma.connection.update({

        where: {

          id: connectionId,

        },

        data: {

          status,

          updatedAt:

            new Date(),

        },

      });

    if (

      status === "ACCEPTED"

    ) {

      await createNotification({

        type: "CONNECTION",

        title:

          "Lời mời kết nối được chấp nhận",

        message:

          "Lời mời kết nối của bạn đã được chấp nhận.",

        receiverId:

          connection.senderId,

        creatorId:

          userId,

        targetId:

          userId,

      });

    }

    return res.json({

      success: true,

      message:

        status === "ACCEPTED"

          ? "Đã chấp nhận lời mời."

          : "Đã từ chối lời mời.",

      data: updated,

    });

  } catch (error) {

    console.error(

      "PUT /api/connections/:id error:",

      error,

    );

    return res.status(500).json({

      success: false,

      message:

        "Không thể cập nhật lời mời.",

    });

  }

});

/**

 * DELETE /api/connections/:id

 *

 * PENDING  → Gỡ lời mời

 * ACCEPTED → Hủy kết bạn

 *

 * Chỉ xóa Connection.

 * Không xóa Conversation hoặc Message.

 */

router.delete(

  "/:id",

  async (req, res) => {

    try {

      const connectionId =

        Number(req.params.id);

      const userId =

        Number(req.body.userId);

      if (

        !Number.isInteger(

          connectionId,

        ) ||

        connectionId <= 0 ||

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

              "connectionId hoặc userId không hợp lệ.",

          });

      }

      const connection =

        await prisma.connection.findUnique({

          where: {

            id: connectionId,

          },

        });

      if (!connection) {

        return res

          .status(404)

          .json({

            success: false,

            message:

              "Kết nối không tồn tại.",

          });

      }

      /**

       * Chỉ sender hoặc receiver mới được xóa.

       */

      if (

        connection.senderId !==

          userId &&

        connection.receiverId !==

          userId

      ) {

        return res

          .status(403)

          .json({

            success: false,

            message:

              "Bạn không có quyền xóa kết nối này.",

          });

      }

      const wasAccepted =

        connection.status ===

        "ACCEPTED";

      await prisma.connection.delete({

        where: {

          id:

            connectionId,

        },

      });

      /**

       * Không xóa conversation.

       * Không xóa message.

       *

       * Conversation và Message độc lập

       * với Connection.

       */

      return res.json({

        success: true,

        message: wasAccepted

          ? "Đã hủy kết bạn."

          : "Đã gỡ lời mời kết nối.",

      });

    } catch (error) {

      console.error(

        "DELETE /api/connections/:id error:",

        error,

      );

      return res

        .status(500)

        .json({

          success: false,

          message:

            "Không thể xóa kết nối.",

        });

    }

  },

);

export default router;
