import {
  io,
  Socket,
} from "socket.io-client";

// ============================================================
// CONFIG
// ============================================================
//
// Trong file .env của mobile nên có:
//
// EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
//
// Nếu chạy Android Emulator có thể dùng:
// http://10.0.2.2:3000
//
// Nếu chạy điện thoại thật:
// PHẢI dùng IP LAN của máy tính, không dùng localhost.
// ============================================================

const SOCKET_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "http://localhost:3000";

// ============================================================
// TYPES
// ============================================================

export interface SocketUser {
  id: number;
  fullName: string;
  studentId: string;
  avatarUrl: string | null;
}

export interface SocketMessageImage {
  id: number;
  imageUrl: string;
  createdAt?: string;
}

export interface SocketMessage {
  id: number;

  content: string;

  conversationId: number;
  senderId: number;

  isRead: boolean;

  createdAt: string;

  clientMessageId?: string | null;

  sender: SocketUser;

  images: SocketMessageImage[];
}

export interface SocketReadyPayload {
  userId: number;
}

export interface PresencePayload {
  userId: number;

  isOnline: boolean;

  lastActiveAt: string;
}

export interface TypingPayload {
  conversationId: number;

  userId: number;

  isTyping: boolean;
}

export interface MessageReadPayload {
  conversationId: number;

  userId: number;

  upToMessageId: number;

  readAt: string;
}

export interface SocketAck<T = unknown> {
  success: boolean;

  message?: string;

  code?: string;

  data?: T;
}

export interface JoinConversationData {
  conversationId: number;
}

export interface SendMessageInput {
  conversationId: number;

  content: string;

  clientMessageId?: string;
}

export interface ReadMessageInput {
  conversationId: number;

  upToMessageId: number;
}

// ============================================================
// SOCKET SINGLETON
// ============================================================

let socket: Socket | null =
  null;

// Token hiện tại để có thể reconnect.
let currentToken:
  string | null = null;

// ============================================================
// CREATE SOCKET
// ============================================================

function createSocket(
  token: string,
) {
  const newSocket =
    io(
      SOCKET_URL,
      {
        autoConnect: false,

        transports: [
          "websocket",
        ],

        auth: {
          token,
        },

        reconnection: true,

        reconnectionAttempts:
          Infinity,

        reconnectionDelay:
          1000,

        reconnectionDelayMax:
          5000,

        timeout:
          10000,
      },
    );

  // ==========================================================
  // GLOBAL DEBUG
  // ==========================================================

  newSocket.on(
    "connect",
    () => {
      console.log(
        "[SOCKET] Connected:",
        newSocket.id,
      );
    },
  );

  newSocket.on(
    "socket:ready",
    (
      data:
        SocketReadyPayload,
    ) => {
      console.log(
        "[SOCKET] Ready:",
        data,
      );
    },
  );

  newSocket.on(
    "connect_error",
    (
      error: Error & {
        data?: unknown;
      },
    ) => {
      console.log(
        "[SOCKET] Connect error:",
        error.message,
        error.data,
      );
    },
  );

  newSocket.on(
    "disconnect",
    (reason) => {
      console.log(
        "[SOCKET] Disconnected:",
        reason,
      );
    },
  );

  return newSocket;
}

// ============================================================
// CONNECT
// ============================================================

export function connectSocket(
  token: string,
) {
  if (!token) {
    console.log(
      "[SOCKET] Không có token.",
    );

    return null;
  }

  currentToken =
    token;

  // Chưa có socket
  if (!socket) {
    socket =
      createSocket(
        token,
      );

    socket.connect();

    return socket;
  }

  // Socket đã tồn tại.
  // Cập nhật token mới để dùng cho reconnect.
  socket.auth = {
    token,
  };

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

// ============================================================
// UPDATE TOKEN
//
// Dùng sau khi login lại và nhận JWT mới.
// ============================================================

export function updateSocketToken(
  token: string,
) {
  currentToken =
    token;

  if (!socket) {
    return connectSocket(
      token,
    );
  }

  socket.auth = {
    token,
  };

  // Reconnect để handshake lại bằng token mới.
  if (socket.connected) {
    socket.disconnect();
  }

  socket.connect();

  return socket;
}

// ============================================================
// GET SOCKET
// ============================================================

export function getSocket() {
  return socket;
}

// ============================================================
// CHECK CONNECTION
// ============================================================

export function isSocketConnected() {
  return Boolean(
    socket?.connected,
  );
}

// ============================================================
// DISCONNECT
//
// Gọi khi logout.
// ============================================================

export function disconnectSocket() {
  if (!socket) {
    return;
  }

  socket.removeAllListeners();

  socket.disconnect();

  socket = null;

  currentToken =
    null;

  console.log(
    "[SOCKET] Fully disconnected.",
  );
}

// ============================================================
// RECONNECT
// ============================================================

export function reconnectSocket() {
  if (!currentToken) {
    return null;
  }

  return connectSocket(
    currentToken,
  );
}

// ============================================================
// JOIN CONVERSATION
// ============================================================

export function joinConversation(
  conversationId: number,
) {
  return new Promise<
    SocketAck<JoinConversationData>
  >(
    (resolve) => {
      if (
        !socket ||
        !socket.connected
      ) {
        resolve({
          success: false,

          message:
            "Socket chưa kết nối.",
        });

        return;
      }

      socket.emit(
        "conversation:join",

        {
          conversationId,
        },

        (
          response:
            SocketAck<JoinConversationData>,
        ) => {
          resolve(
            response,
          );
        },
      );
    },
  );
}

// ============================================================
// SEND MESSAGE
// ============================================================

export function sendSocketMessage(
  input: SendMessageInput,
) {
  return new Promise<
    SocketAck<SocketMessage>
  >(
    (resolve) => {
      if (
        !socket ||
        !socket.connected
      ) {
        resolve({
          success: false,

          message:
            "Socket chưa kết nối.",
        });

        return;
      }

      const clientMessageId =
        input.clientMessageId ||
        `mobile-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;

      socket.emit(
        "message:send",

        {
          conversationId:
            input.conversationId,

          content:
            input.content,

          clientMessageId,
        },

        (
          response:
            SocketAck<SocketMessage>,
        ) => {
          resolve(
            response,
          );
        },
      );
    },
  );
}

// ============================================================
// TYPING START
// ============================================================

export function startTyping(
  conversationId: number,
) {
  if (
    !socket ||
    !socket.connected
  ) {
    return;
  }

  socket.emit(
    "typing:start",
    {
      conversationId,
    },
  );
}

// ============================================================
// TYPING STOP
// ============================================================

export function stopTyping(
  conversationId: number,
) {
  if (
    !socket ||
    !socket.connected
  ) {
    return;
  }

  socket.emit(
    "typing:stop",
    {
      conversationId,
    },
  );
}

// ============================================================
// MESSAGE READ
// ============================================================

export function markMessagesAsRead(
  input: ReadMessageInput,
) {
  return new Promise<
    SocketAck<MessageReadPayload>
  >(
    (resolve) => {
      if (
        !socket ||
        !socket.connected
      ) {
        resolve({
          success: false,

          message:
            "Socket chưa kết nối.",
        });

        return;
      }

      socket.emit(
        "message:read",

        {
          conversationId:
            input.conversationId,

          upToMessageId:
            input.upToMessageId,
        },

        (
          response:
            SocketAck<MessageReadPayload>,
        ) => {
          resolve(
            response,
          );
        },
      );
    },
  );
}

// ============================================================
// EVENT LISTENERS
// ============================================================

export function onNewMessage(
  callback: (
    message:
      SocketMessage,
  ) => void,
) {
  socket?.on(
    "message:new",
    callback,
  );

  return () => {
    socket?.off(
      "message:new",
      callback,
    );
  };
}

export function onTypingUpdate(
  callback: (
    data:
      TypingPayload,
  ) => void,
) {
  socket?.on(
    "typing:update",
    callback,
  );

  return () => {
    socket?.off(
      "typing:update",
      callback,
    );
  };
}

export function onMessageRead(
  callback: (
    data:
      MessageReadPayload,
  ) => void,
) {
  socket?.on(
    "message:read",
    callback,
  );

  return () => {
    socket?.off(
      "message:read",
      callback,
    );
  };
}

export function onPresenceUpdate(
  callback: (
    data:
      PresencePayload,
  ) => void,
) {
  socket?.on(
    "presence:update",
    callback,
  );

  return () => {
    socket?.off(
      "presence:update",
      callback,
    );
  };
}

export function onSocketReady(
  callback: (
    data:
      SocketReadyPayload,
  ) => void,
) {
  socket?.on(
    "socket:ready",
    callback,
  );

  return () => {
    socket?.off(
      "socket:ready",
      callback,
    );
  };
}