import { io } from "socket.io-client";

// ================================
// THAY 3 GIÁ TRỊ NÀY
// ================================

const TOKEN_A = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjE1LCJyb2xlIjoiU1RVREVOVCIsInNlc3Npb25WZXJzaW9uIjo2LCJpYXQiOjE3OTE1NTk2MTksImV4cCI6MTc5MjE2NDQxOX0.u2y_p0WaPXNKubpy-6jQ74SmTKRJ_5QUuGKexqFw3ZA";
const TOKEN_B = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjcsInJvbGUiOiJTVFVERU5UIiwic2Vzc2lvblZlcnNpb24iOjE4LCJpYXQiOjE3OTE1NTkyOTMsImV4cCI6MTc5MjE2NDA5M30.s9uTwqVMUa9l4026BN89K2kMcHnqWnsirBbFnRaGze0";

const CONVERSATION_ID = 21;

// ================================

function createSocket(name, token) {
  const socket = io(
    "http://localhost:3000",
    {
      auth: {
        token,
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
        `✅ ${name} connected:`,
        socket.id,
      );
    },
  );

  socket.on(
    "socket:ready",
    (data) => {
      console.log(
        `✅ ${name} ready:`,
        data,
      );
    },
  );

  socket.on(
    "connect_error",
    (error) => {
      console.log(
        `❌ ${name} connect error:`,
        error.message,
        error.data,
      );
    },
  );

  socket.on(
    "message:new",
    (message) => {
      console.log(
        `💬 ${name} nhận message:new:`,
        message,
      );
    },
  );

  socket.on(
    "typing:update",
    (data) => {
      console.log(
        `⌨️ ${name} typing:update:`,
        data,
      );
    },
  );

  socket.on(
    "message:read",
    (data) => {
      console.log(
        `👁️ ${name} message:read:`,
        data,
      );
    },
  );

  socket.on(
    "presence:update",
    (data) => {
      console.log(
        `🟢 ${name} presence:`,
        data,
      );
    },
  );

  return socket;
}

const socketA =
  createSocket(
    "USER A",
    TOKEN_A,
  );

const socketB =
  createSocket(
    "USER B",
    TOKEN_B,
  );

// Đợi cả hai socket kết nối
setTimeout(
  () => {
    console.log(
      "\n=== JOIN CONVERSATION ===",
    );

    socketA.emit(
      "conversation:join",
      {
        conversationId:
          CONVERSATION_ID,
      },
      (response) => {
        console.log(
          "A join:",
          response,
        );
      },
    );

    socketB.emit(
      "conversation:join",
      {
        conversationId:
          CONVERSATION_ID,
      },
      (response) => {
        console.log(
          "B join:",
          response,
        );
      },
    );
  },
  1500,
);

// Test typing B → A
setTimeout(
  () => {
    console.log(
      "\n=== TEST TYPING ===",
    );

    socketB.emit(
      "typing:start",
      {
        conversationId:
          CONVERSATION_ID,
      },
    );
  },
  3000,
);

setTimeout(
  () => {
    socketB.emit(
      "typing:stop",
      {
        conversationId:
          CONVERSATION_ID,
      },
    );
  },
  4000,
);

// A gửi message
setTimeout(
  () => {
    console.log(
      "\n=== SEND MESSAGE ===",
    );

    socketA.emit(
      "message:send",
      {
        conversationId:
          CONVERSATION_ID,

        content:
          "Test Socket.IO realtime UPT Life",

        clientMessageId:
          `test-${Date.now()}`,
      },

      (response) => {
        console.log(
          "📤 SEND ACK:",
          response,
        );

        const messageId =
          response?.data?.id;

        if (!messageId) {
          return;
        }

        // Sau khi B nhận tin,
        // giả lập B đọc tin nhắn.
        setTimeout(
          () => {
            socketB.emit(
              "message:read",
              {
                conversationId:
                  CONVERSATION_ID,

                upToMessageId:
                  messageId,
              },

              (readResponse) => {
                console.log(
                  "👁️ READ ACK:",
                  readResponse,
                );
              },
            );
          },
          1000,
        );
      },
    );
  },
  5000,
);

// Kết thúc
setTimeout(
  () => {
    console.log(
      "\n=== TEST FINISHED ===",
    );

    socketA.disconnect();
    socketB.disconnect();

    process.exit(0);
  },
  9000,
);