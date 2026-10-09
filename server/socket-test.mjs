import { io } from "socket.io-client";

// DÁN TOKEN STUDENT #7 MỚI VÀO ĐÂY
const TOKEN = "123";

const socket = io(
  "http://localhost:3000",
  {
    auth: {
      token: TOKEN,
    },

    transports: [
      "websocket",
    ],
  },
);

socket.on(
  "connect",
  () => {
    console.log(
      "✅ Socket connected:",
      socket.id,
    );
  },
);

socket.on(
  "socket:ready",
  (data) => {
    console.log(
      "✅ SOCKET READY:",
      data,
    );
  },
);

socket.on(
  "connect_error",
  (error) => {
    console.log(
      "❌ CONNECT ERROR:",
      error.message,
    );

    console.log(
      "Code:",
      error.data,
    );
  },
);

socket.on(
  "message:new",
  (message) => {
    console.log(
      "💬 NEW MESSAGE:",
      message,
    );
  },
);

socket.on(
  "typing:update",
  (data) => {
    console.log(
      "⌨️ TYPING:",
      data,
    );
  },
);

socket.on(
  "message:read",
  (data) => {
    console.log(
      "👁️ READ:",
      data,
    );
  },
);

socket.on(
  "presence:update",
  (data) => {
    console.log(
      "🟢 PRESENCE:",
      data,
    );
  },
);

socket.on(
  "disconnect",
  (reason) => {
    console.log(
      "🔌 DISCONNECTED:",
      reason,
    );
  },
);