import { io, Socket } from "socket.io-client";

import { API_URL } from "./api";

// ============================================================
// SOCKET URL
// ============================================================
//
// API_URL có thể là:
// http://192.168.x.x:3000
// http://192.168.x.x:3000/api
//
// Socket.IO phải kết nối vào origin của server, không có /api.
// ============================================================

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "").replace(/\/$/, "");

console.log("[SOCKET] URL:", SOCKET_URL);

// Tăng số này khi thay đổi cấu hình transport/socket.
// Giúp Fast Refresh tự loại bỏ socket cũ đang giữ trong globalThis.
const SOCKET_CONFIG_VERSION = 2;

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
// GLOBAL SOCKET STORE
// ============================================================
//
// Giữ đúng 1 Socket instance xuyên Fast Refresh.
// Tránh mỗi lần Expo refresh lại tạo thêm một socket reconnect
// song song gây:
// [SOCKET] Connect error: websocket error
// ============================================================

type SocketStore = {
  socket: Socket | null;
  token: string | null;
  configVersion?: number;
};

type GlobalSocketState = typeof globalThis & {
  __UPT_LIFE_SOCKET__?: SocketStore;
};

const globalSocket = globalThis as GlobalSocketState;

const socketStore: SocketStore = globalSocket.__UPT_LIFE_SOCKET__ ?? {
  socket: null,
  token: null,
  configVersion: SOCKET_CONFIG_VERSION,
};

// Nếu Fast Refresh đang giữ socket được tạo từ cấu hình cũ,
// hủy nó ngay để lần connect tiếp theo dùng cấu hình mới.
if (socketStore.configVersion !== SOCKET_CONFIG_VERSION) {
  socketStore.socket?.removeAllListeners();
  socketStore.socket?.disconnect();

  socketStore.socket = null;
  socketStore.token = null;
}

socketStore.configVersion = SOCKET_CONFIG_VERSION;

globalSocket.__UPT_LIFE_SOCKET__ = socketStore;

// ============================================================
// INTERNAL HELPERS
// ============================================================

function destroyCurrentSocket() {
  const currentSocket = socketStore.socket;

  if (!currentSocket) {
    return;
  }

  currentSocket.removeAllListeners();

  currentSocket.disconnect();

  socketStore.socket = null;
}

function createSocket(token: string): Socket {
  const newSocket = io(SOCKET_URL, {
    autoConnect: false,

    // Không ép transports: ["websocket"].
    //
    // Socket.IO sẽ tự chọn transport phù hợp:
    // polling -> upgrade websocket khi có thể.
    // Cách này ổn định hơn trên Android / Expo / Wi-Fi LAN.
    auth: {
      token,
    },

    reconnection: true,

    reconnectionAttempts: Infinity,

    reconnectionDelay: 1000,

    reconnectionDelayMax: 5000,

    timeout: 10000,
  });

  // ==========================================================
  // GLOBAL DEBUG
  // ==========================================================

  newSocket.on("connect", () => {
    console.log(
      "[SOCKET] Connected:",
      newSocket.id,
      "| transport:",
      newSocket.io.engine.transport.name,
    );
  });

  newSocket.on("socket:ready", (data: SocketReadyPayload) => {
    console.log("[SOCKET] Ready:", data);
  });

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
        "| url:",
        SOCKET_URL,
      );
    },
  );

  newSocket.on("disconnect", (reason) => {
    console.log("[SOCKET] Disconnected:", reason);
  });

  return newSocket;
}

// ============================================================
// CONNECT
// ============================================================

export function connectSocket(token: string) {
  const normalizedToken = token.trim();

  if (!normalizedToken) {
    console.log("[SOCKET] Không có token.");

    return null;
  }

  // ==========================================================
  // TOKEN THAY ĐỔI
  //
  // Login mới làm sessionVersion đổi -> JWT mới.
  // Socket cũ phải bị hủy hoàn toàn để không reconnect bằng
  // token cũ.
  // ==========================================================

  if (
    socketStore.socket &&
    socketStore.token &&
    socketStore.token !== normalizedToken
  ) {
    console.log("[SOCKET] Auth token changed. Destroy old socket.");

    destroyCurrentSocket();
  }

  socketStore.token = normalizedToken;

  // ==========================================================
  // CHƯA CÓ SOCKET
  // ==========================================================

  if (!socketStore.socket) {
    const newSocket = createSocket(normalizedToken);

    socketStore.socket = newSocket;

    newSocket.connect();

    return newSocket;
  }

  const currentSocket = socketStore.socket;

  // Luôn đồng bộ auth token hiện tại.
  currentSocket.auth = {
    token: normalizedToken,
  };

  // Socket đã connected -> không tạo/kết nối lại.
  if (currentSocket.connected) {
    return currentSocket;
  }

  // Socket đang trong quá trình connect/reconnect.
  // Không gọi connect() lần nữa.
  if (currentSocket.active) {
    return currentSocket;
  }

  currentSocket.connect();

  return currentSocket;
}

// ============================================================
// UPDATE TOKEN
// ============================================================
//
// Có thể gọi sau login.
// Thực tế connectSocket đã tự phát hiện JWT mới nên hàm này
// chỉ forward về connectSocket để tránh có hai luồng reconnect.
// ============================================================

export function updateSocketToken(token: string) {
  return connectSocket(token);
}

// ============================================================
// GET SOCKET
// ============================================================

export function getSocket() {
  return socketStore.socket;
}

// ============================================================
// CONNECTION STATUS
// ============================================================

export function isSocketConnected() {
  return Boolean(socketStore.socket?.connected);
}

// ============================================================
// DISCONNECT
// ============================================================
//
// Chỉ gọi khi logout hoặc muốn hủy hoàn toàn phiên Socket.
// ============================================================

export function disconnectSocket() {
  destroyCurrentSocket();

  socketStore.token = null;

  console.log("[SOCKET] Fully disconnected.");
}

// ============================================================
// RECONNECT
// ============================================================

export function reconnectSocket() {
  const token = socketStore.token;

  if (!token) {
    return null;
  }

  return connectSocket(token);
}

// ============================================================
// JOIN CONVERSATION
// ============================================================

export function joinConversation(conversationId: number) {
  return new Promise<SocketAck<JoinConversationData>>((resolve) => {
    const currentSocket = socketStore.socket;

    if (!currentSocket || !currentSocket.connected) {
      resolve({
        success: false,
        message: "Socket chưa kết nối.",
      });

      return;
    }

    currentSocket.emit(
      "conversation:join",
      {
        conversationId,
      },
      (response: SocketAck<JoinConversationData>) => {
        resolve(response);
      },
    );
  });
}

// ============================================================
// SEND MESSAGE
// ============================================================

export function sendSocketMessage(input: SendMessageInput) {
  return new Promise<SocketAck<SocketMessage>>((resolve) => {
    const currentSocket = socketStore.socket;

    if (!currentSocket || !currentSocket.connected) {
      resolve({
        success: false,
        message: "Socket chưa kết nối.",
      });

      return;
    }

    const content = input.content.trim();

    if (!content) {
      resolve({
        success: false,
        message: "Nội dung tin nhắn không được để trống.",
      });

      return;
    }

    const clientMessageId =
      input.clientMessageId ??
      `mobile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    currentSocket.emit(
      "message:send",
      {
        conversationId: input.conversationId,

        content,

        clientMessageId,
      },
      (response: SocketAck<SocketMessage>) => {
        resolve(response);
      },
    );
  });
}

// ============================================================
// TYPING START
// ============================================================

export function startTyping(conversationId: number) {
  const currentSocket = socketStore.socket;

  if (!currentSocket || !currentSocket.connected) {
    return;
  }

  currentSocket.emit("typing:start", {
    conversationId,
  });
}

// ============================================================
// TYPING STOP
// ============================================================

export function stopTyping(conversationId: number) {
  const currentSocket = socketStore.socket;

  if (!currentSocket || !currentSocket.connected) {
    return;
  }

  currentSocket.emit("typing:stop", {
    conversationId,
  });
}

// ============================================================
// MESSAGE READ
// ============================================================

export function markMessagesAsRead(input: ReadMessageInput) {
  return new Promise<SocketAck<MessageReadPayload>>((resolve) => {
    const currentSocket = socketStore.socket;

    if (!currentSocket || !currentSocket.connected) {
      resolve({
        success: false,
        message: "Socket chưa kết nối.",
      });

      return;
    }

    currentSocket.emit(
      "message:read",
      {
        conversationId: input.conversationId,

        upToMessageId: input.upToMessageId,
      },
      (response: SocketAck<MessageReadPayload>) => {
        resolve(response);
      },
    );
  });
}

// ============================================================
// EVENT LISTENERS
// ============================================================
//
// Quan trọng:
// capture instance hiện tại vào currentSocket.
// Nếu user login lại và socketStore.socket bị thay thế,
// cleanup của màn hình cũ sẽ không remove listener của socket mới.
// ============================================================

export function onNewMessage(callback: (message: SocketMessage) => void) {
  const currentSocket = socketStore.socket;

  currentSocket?.on("message:new", callback);

  return () => {
    currentSocket?.off("message:new", callback);
  };
}

export function onTypingUpdate(callback: (data: TypingPayload) => void) {
  const currentSocket = socketStore.socket;

  currentSocket?.on("typing:update", callback);

  return () => {
    currentSocket?.off("typing:update", callback);
  };
}

export function onMessageRead(callback: (data: MessageReadPayload) => void) {
  const currentSocket = socketStore.socket;

  currentSocket?.on("message:read", callback);

  return () => {
    currentSocket?.off("message:read", callback);
  };
}

export function onPresenceUpdate(callback: (data: PresencePayload) => void) {
  const currentSocket = socketStore.socket;

  currentSocket?.on("presence:update", callback);

  return () => {
    currentSocket?.off("presence:update", callback);
  };
}

export function onSocketReady(callback: (data: SocketReadyPayload) => void) {
  const currentSocket = socketStore.socket;

  currentSocket?.on("socket:ready", callback);

  return () => {
    currentSocket?.off("socket:ready", callback);
  };
}
