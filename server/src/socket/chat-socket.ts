import { Server } from "socket.io";

import type { Server as HttpServer } from "http";

import jwt from "jsonwebtoken";

import {

  NotificationType,

} from "@prisma/client";

import { prisma } from "../lib/prisma.js";

import { isUserOnline } from "../utils/activity.js";

import {

  socketMessageRateGuard,

} from "./socket-rate-guard.js";

const JWT_SECRET =

  process.env.JWT_SECRET ||

  "development-secret";

type Ack<T = unknown> = (

  response:

    | {

        success: true;

        data?: T;

      }

    | {

        success: false;

        code?: string;

        message: string;

      },

) => void;

type ConversationPayload = {

  conversationId: number;

};

type SendMessagePayload = {

  conversationId: number;

  content?: string;

  imageUrls?: string[];

  clientMessageId?: string;

};

type ReadMessagePayload = {

  conversationId: number;

  upToMessageId: number;

};

type MessageDto = {

  id: number;

  content: string;

  conversationId: number;

  senderId: number;

  isRead: boolean;

  createdAt: string;

  clientMessageId: string | null;

  sender: {

    id: number;

    fullName: string;

    studentId: string;

    avatarUrl: string | null;

  };

  images: Array<{

    id: number;

    imageUrl: string;

    createdAt: string;

  }>;

};

interface ClientToServerEvents {

  "conversation:join": (

    payload: ConversationPayload,

    ack: Ack<{ conversationId: number }>,

  ) => void;

  "message:send": (

    payload: SendMessagePayload,

    ack: Ack<MessageDto>,

  ) => void;

  "typing:start": (

    payload: ConversationPayload,

  ) => void;

  "typing:stop": (

    payload: ConversationPayload,

  ) => void;

  "message:read": (

    payload: ReadMessagePayload,

    ack: Ack<{

      conversationId: number;

      upToMessageId: number;

      readAt: string;

    }>,

  ) => void;

}

interface ServerToClientEvents {

  "socket:ready": (payload: {

    userId: number;

  }) => void;

  "message:new": (

    message: MessageDto,

  ) => void;

  "typing:update": (payload: {

    conversationId: number;

    userId: number;

    isTyping: boolean;

  }) => void;

  "message:read": (payload: {

    conversationId: number;

    userId: number;

    upToMessageId: number;

    readAt: string;

  }) => void;

  "presence:update": (payload: {

    userId: number;

    isOnline: boolean;

    lastActiveAt: string;

  }) => void;

}

interface InterServerEvents {}

interface SocketData {

  userId: number;

  role:

    | "STUDENT"

    | "DEPARTMENT"

    | "ADMIN";

  sessionVersion: number;

}

type JwtPayload = {

  userId: number;

  sessionVersion: number;

};

function conversationRoom(

  conversationId: number,

) {

  return `conversation:${conversationId}`;

}

function userRoom(

  userId: number,

) {

  return `user:${userId}`;

}

function parsePositiveInt(

  value: unknown,

) {

  const number =

    Number(value);

  if (

    !Number.isInteger(number) ||

    number <= 0

  ) {

    return null;

  }

  return number;

}

function createSocketAuthError(

  message: string,

  code: string,

) {

  const error =

    new Error(message) as Error & {

      data?: {

        code: string;

      };

    };

  error.data = {

    code,

  };

  return error;

}

export function initializeChatSocket(

  httpServer: HttpServer,

) {

  const io =

    new Server<

      ClientToServerEvents,

      ServerToClientEvents,

      InterServerEvents,

      SocketData

    >(httpServer, {

      cors: {

        origin: "*",

        methods: [

          "GET",

          "POST",

        ],

      },

    });

  // ==========================================================

  // SOCKET AUTH

  // ==========================================================

  io.use(

    async (

      socket,

      next,

    ) => {

      try {

        const rawToken =

          socket.handshake.auth

            ?.token;

        const token =

          typeof rawToken ===

          "string"

            ? rawToken.trim()

            : "";

        if (!token) {

          return next(

            createSocketAuthError(

              "Không tìm thấy token xác thực.",

              "MISSING_TOKEN",

            ),

          );

        }

        const decoded =

          jwt.verify(

            token,

            JWT_SECRET,

          ) as JwtPayload;

        const userId =

          parsePositiveInt(

            decoded.userId,

          );

        if (!userId) {

          return next(

            createSocketAuthError(

              "Token không hợp lệ.",

              "INVALID_TOKEN",

            ),

          );

        }

        const user =

          await prisma.user.findUnique({

            where: {

              id:

                userId,

            },

            select: {

              id: true,

              role:

                true,

              isLocked:

                true,

              sessionVersion:

                true,

            },

          });

        if (!user) {

          return next(

            createSocketAuthError(

              "Tài khoản không tồn tại.",

              "USER_NOT_FOUND",

            ),

          );

        }

        if (user.isLocked) {

          return next(

            createSocketAuthError(

              "Tài khoản đã bị khóa.",

              "ACCOUNT_LOCKED",

            ),

          );

        }

        if (

          decoded.sessionVersion !==

          user.sessionVersion

        ) {

          return next(

            createSocketAuthError(

              "Phiên đăng nhập đã hết hiệu lực.",

              "SESSION_INVALID",

            ),

          );

        }

        socket.data.userId =

          user.id;

        socket.data.role =

          user.role;

        socket.data.sessionVersion =

          user.sessionVersion;

        return next();

      } catch (error) {

        console.error(

          "SOCKET AUTH ERROR:",

          error,

        );

        return next(

          createSocketAuthError(

            "Token không hợp lệ hoặc đã hết hạn.",

            "INVALID_TOKEN",

          ),

        );

      }

    },

  );

  // ==========================================================

  // CONNECTION

  // ==========================================================

  io.on(

    "connection",

    async (socket) => {

      const userId =

        socket.data.userId;

      try {

        const memberships =

          await prisma.conversationMember.findMany({

            where: {

              userId,

            },

            select: {

              conversationId:

                true,

            },

          });

        const conversationIds =

          memberships.map(

            (membership) =>

              membership.conversationId,

          );

        const rooms =

          conversationIds.map(

            conversationRoom,

          );

        await socket.join(

          userRoom(userId),

        );

        if (

          rooms.length >

          0

        ) {

          await socket.join(

            rooms,

          );

        }

        const now =

          new Date();

        await prisma.user.update({

          where: {

            id:

              userId,

          },

          data: {

            isOnline:

              true,

            lastActiveAt:

              now,

          },

        });

        if (

          rooms.length >

          0

        ) {

          socket

            .to(rooms)

            .emit(

              "presence:update",

              {

                userId,

                isOnline:

                  true,

                lastActiveAt:

                  now.toISOString(),

              },

            );

        }

        socket.emit(

          "socket:ready",

          {

            userId,

          },

        );

        // ====================================================

        // JOIN CONVERSATION

        // ====================================================

        socket.on(

          "conversation:join",

          async (

            payload,

            ack,

          ) => {

            try {

              const conversationId =

                parsePositiveInt(

                  payload

                    ?.conversationId,

                );

              if (

                !conversationId

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "ID cuộc trò chuyện không hợp lệ.",

                });

              }

              const membership =

                await prisma.conversationMember.findUnique({

                  where: {

                    conversationId_userId:

                      {

                        conversationId,

                        userId,

                      },

                  },

                  select: {

                    id: true,

                  },

                });

              if (

                !membership

              ) {

                return ack({

                  success:

                    false,

                  code:

                    "NOT_CONVERSATION_MEMBER",

                  message:

                    "Bạn không phải thành viên của cuộc trò chuyện này.",

                });

              }

              await socket.join(

                conversationRoom(

                  conversationId,

                ),

              );

              return ack({

                success:

                  true,

                data: {

                  conversationId,

                },

              });

            } catch (

              error

            ) {

              console.error(

                "SOCKET JOIN CONVERSATION ERROR:",

                error,

              );

              return ack({

                success:

                  false,

                message:

                  "Không thể tham gia cuộc trò chuyện.",

              });

            }

          },

        );

        // ====================================================

        // SEND MESSAGE

        // ====================================================

        socket.on(

          "message:send",

          async (

            payload,

            ack,

          ) => {

            try {

              // ==================================================
              // RATE LIMIT
              //
              // 60 message / phút / user.
              // Express middleware không chạy qua Socket.IO nên
              // phải kiểm tra riêng tại event message:send.
              // ==================================================

              const rate =
                socketMessageRateGuard.consume(
                  userId,
                );

              if (!rate.allowed) {
                return ack({
                  success:
                    false,

                  code:
                    "RATE_LIMITED",

                  message:
                    `Bạn đang gửi tin nhắn quá nhanh. Vui lòng thử lại sau ${rate.retryAfter} giây.`,
                });
              }

              const conversationId =

                parsePositiveInt(

                  payload

                    ?.conversationId,

                );

              if (

                !conversationId

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "ID cuộc trò chuyện không hợp lệ.",

                });

              }

              const content =

                String(

                  payload

                    ?.content ??

                    "",

                ).trim();

              const imageUrls =

                Array.isArray(

                  payload

                    ?.imageUrls,

                )

                  ? payload.imageUrls

                      .filter(

                        (

                          value,

                        ): value is string =>

                          typeof value ===

                          "string",

                      )

                      .map(

                        (

                          value,

                        ) =>

                          value.trim(),

                      )

                      .filter(

                        Boolean,

                      )

                      .slice(

                        0,

                        10,

                      )

                  : [];

              if (

                content.length ===

                  0 &&

                imageUrls.length ===

                  0

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "Tin nhắn phải có nội dung hoặc hình ảnh.",

                });

              }

              if (

                content.length >

                2000

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "Tin nhắn không được vượt quá 2000 ký tự.",

                });

              }

              // Re-check account state because Admin may lock

              // the account after the socket connected.

              const activeUser =

                await prisma.user.findUnique({

                  where: {

                    id:

                      userId,

                  },

                  select: {

                    isLocked:

                      true,

                    sessionVersion:

                      true,

                  },

                });

              if (

                !activeUser ||

                activeUser.isLocked ||

                activeUser.sessionVersion !==

                  socket.data

                    .sessionVersion

              ) {

                socket.disconnect(

                  true,

                );

                return ack({

                  success:

                    false,

                  code:

                    "SESSION_INVALID",

                  message:

                    "Phiên đăng nhập không còn hợp lệ.",

                });

              }

              const conversation =

                await prisma.conversation.findUnique({

                  where: {

                    id:

                      conversationId,

                  },

                  select: {

                    id: true,

                    members: {

                      select: {

                        userId:

                          true,

                      },

                    },

                  },

                });

              if (

                !conversation

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "Không tìm thấy cuộc trò chuyện.",

                });

              }

              const memberIds =

                conversation.members.map(

                  (member) =>

                    member.userId,

                );

              if (

                !memberIds.includes(

                  userId,

                )

              ) {

                return ack({

                  success:

                    false,

                  code:

                    "NOT_CONVERSATION_MEMBER",

                  message:

                    "Bạn không phải thành viên của cuộc trò chuyện này.",

                });

              }

              const otherMemberIds =

                memberIds.filter(

                  (memberId) =>

                    memberId !==

                    userId,

                );

              const createdMessage =

                await prisma.$transaction(

                  async (tx) => {

                    const message =

                      await tx.message.create({

                        data: {

                          content,

                          conversationId,

                          senderId:

                            userId,

                          images:

                            imageUrls.length >

                            0

                              ? {

                                  create:

                                    imageUrls.map(

                                      (

                                        imageUrl,

                                      ) => ({

                                        imageUrl,

                                      }),

                                    ),

                                }

                              : undefined,

                        },

                        include: {

                          sender: {

                            select: {

                              id: true,

                              fullName:

                                true,

                              studentId:

                                true,

                              avatarUrl:

                                true,

                            },

                          },

                          images: {

                            select: {

                              id: true,

                              imageUrl:

                                true,

                              createdAt:

                                true,

                            },

                            orderBy: {

                              id:

                                "asc",

                            },

                          },

                        },

                      });

                    if (

                      otherMemberIds.length >

                      0

                    ) {

                      await tx.notification.createMany({

                        data:

                          otherMemberIds.map(

                            (

                              receiverId,

                            ) => ({

                              type:

                                NotificationType.MESSAGE,

                              title:

                                "Tin nhắn mới",

                              message:

                                content ||

                                "Bạn nhận được một hình ảnh mới.",

                              receiverId,

                              creatorId:

                                userId,

                              targetId:

                                conversationId,

                            }),

                          ),

                      });

                    }

                    await tx.conversation.update({

                      where: {

                        id:

                          conversationId,

                      },

                      data: {

                        updatedAt:

                          new Date(),

                      },

                    });

                    return message;

                  },

                );

              const messageDto:

                MessageDto =

                {

                  id:

                    createdMessage.id,

                  content:

                    createdMessage.content,

                  conversationId:

                    createdMessage.conversationId,

                  senderId:

                    createdMessage.senderId,

                  isRead:

                    createdMessage.isRead,

                  createdAt:

                    createdMessage.createdAt.toISOString(),

                  clientMessageId:

                    typeof payload

                      ?.clientMessageId ===

                    "string"

                      ? payload.clientMessageId

                      : null,

                  sender:

                    createdMessage.sender,

                  images:

                    createdMessage.images.map(

                      (image) => ({

                        ...image,

                        createdAt:

                          image.createdAt.toISOString(),

                      }),

                    ),

                };

              // Ensure the sender is in the room even if the

              // conversation was created after socket connect.

              await socket.join(

                conversationRoom(

                  conversationId,

                ),

              );

              io

                .to(

                  conversationRoom(

                    conversationId,

                  ),

                )

                .emit(

                  "message:new",

                  messageDto,

                );

              return ack({

                success:

                  true,

                data:

                  messageDto,

              });

            } catch (

              error

            ) {

              console.error(

                "SOCKET SEND MESSAGE ERROR:",

                error,

              );

              return ack({

                success:

                  false,

                message:

                  "Không thể gửi tin nhắn.",

              });

            }

          },

        );

        // ====================================================

        // TYPING

        // ====================================================

        const emitTyping =

          (

            payload:

              ConversationPayload,

            isTyping:

              boolean,

          ) => {

            const conversationId =

              parsePositiveInt(

                payload

                  ?.conversationId,

              );

            if (

              !conversationId

            ) {

              return;

            }

            const room =

              conversationRoom(

                conversationId,

              );

            if (

              !socket.rooms.has(

                room,

              )

            ) {

              return;

            }

            socket

              .to(room)

              .emit(

                "typing:update",

                {

                  conversationId,

                  userId,

                  isTyping,

                },

              );

          };

        socket.on(

          "typing:start",

          (

            payload,

          ) => {

            emitTyping(

              payload,

              true,

            );

          },

        );

        socket.on(

          "typing:stop",

          (

            payload,

          ) => {

            emitTyping(

              payload,

              false,

            );

          },

        );

        // ====================================================

        // READ RECEIPT

        // ====================================================

        socket.on(

          "message:read",

          async (

            payload,

            ack,

          ) => {

            try {

              const conversationId =

                parsePositiveInt(

                  payload

                    ?.conversationId,

                );

              const upToMessageId =

                parsePositiveInt(

                  payload

                    ?.upToMessageId,

                );

              if (

                !conversationId ||

                !upToMessageId

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "Dữ liệu đánh dấu đã đọc không hợp lệ.",

                });

              }

              const conversation =

                await prisma.conversation.findUnique({

                  where: {

                    id:

                      conversationId,

                  },

                  select: {

                    id: true,

                    isGroup:

                      true,

                    members: {

                      where: {

                        userId,

                      },

                      select: {

                        id: true,

                      },

                    },

                  },

                });

              if (

                !conversation ||

                conversation.members.length ===

                  0

              ) {

                return ack({

                  success:

                    false,

                  code:

                    "NOT_CONVERSATION_MEMBER",

                  message:

                    "Bạn không phải thành viên của cuộc trò chuyện này.",

                });

              }

              const targetMessage =

                await prisma.message.findFirst({

                  where: {

                    id:

                      upToMessageId,

                    conversationId,

                  },

                  select: {

                    id: true,

                  },

                });

              if (

                !targetMessage

              ) {

                return ack({

                  success:

                    false,

                  message:

                    "Tin nhắn mốc không tồn tại trong cuộc trò chuyện.",

                });

              }

              const unreadMessages =

                await prisma.message.findMany({

                  where: {

                    conversationId,

                    id: {

                      lte:

                        upToMessageId,

                    },

                    senderId: {

                      not:

                        userId,

                    },

                    messageReads: {

                      none: {

                        userId,

                      },

                    },

                  },

                  select: {

                    id: true,

                  },

                });

              const readAt =

                new Date();

              await prisma.$transaction(

                async (tx) => {

                  if (

                    unreadMessages.length >

                    0

                  ) {

                    await tx.messageRead.createMany({

                      data:

                        unreadMessages.map(

                          (

                            message,

                          ) => ({

                            messageId:

                              message.id,

                            userId,

                            readAt,

                          }),

                        ),

                      skipDuplicates:

                        true,

                    });

                  }

                  // Backward compatibility for the old 1-1 UI.

                  // Do not use the global isRead flag for groups.

                  if (

                    !conversation.isGroup

                  ) {

                    await tx.message.updateMany({

                      where: {

                        conversationId,

                        id: {

                          lte:

                            upToMessageId,

                        },

                        senderId: {

                          not:

                            userId,

                        },

                      },

                      data: {

                        isRead:

                          true,

                      },

                    });

                  }

                },

              );

              const event =

                {

                  conversationId,

                  userId,

                  upToMessageId,

                  readAt:

                    readAt.toISOString(),

                };

              socket

                .to(

                  conversationRoom(

                    conversationId,

                  ),

                )

                .emit(

                  "message:read",

                  event,

                );

              return ack({

                success:

                  true,

                data:

                  event,

              });

            } catch (

              error

            ) {

              console.error(

                "SOCKET READ MESSAGE ERROR:",

                error,

              );

              return ack({

                success:

                  false,

                message:

                  "Không thể cập nhật trạng thái đã đọc.",

              });

            }

          },

        );

        // ====================================================

        // DISCONNECT

        // ====================================================

        socket.on(

          "disconnect",

          async () => {

            try {

              // Socket.IO tự rời rooms khi disconnect.

              // Kiểm tra xem user còn socket khác hay không.

              const remainingSockets =

                await io

                  .in(

                    userRoom(

                      userId,

                    ),

                  )

                  .fetchSockets();

              if (

                remainingSockets.length >

                0

              ) {

                return;

              }

              const now =

                new Date();

              await prisma.user.update({

                where: {

                  id:

                    userId,

                },

                data: {

                  isOnline:

                    false,

                  lastActiveAt:

                    now,

                },

              });

              if (

                rooms.length >

                0

              ) {

                io

                  .to(rooms)

                  .emit(

                    "presence:update",

                    {

                      userId,

                      isOnline:

                        false,

                      lastActiveAt:

                        now.toISOString(),

                    },

                  );

              }

            } catch (

              error

            ) {

              console.error(

                "SOCKET DISCONNECT ERROR:",

                error,

              );

            }

          },

        );

      } catch (error) {

        console.error(

          "SOCKET CONNECTION SETUP ERROR:",

          error,

        );

        socket.disconnect(

          true,

        );

      }

    },

  );

  console.log(

    "Socket.IO realtime chat initialized.",

  );

  return io;

}
