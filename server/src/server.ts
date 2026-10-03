import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import path from "path";

import connectionsRouter from "./routes/connections.js";
import healthRouter from "./routes/health.js";
import postsRouter from "./routes/posts.js";
import postImagesRouter from "./routes/postImages.js";
import studentsRouter from "./routes/students.js";
import messagesRouter from "./routes/messages.js";
import authRouter from "./routes/auth.js";
import conversationsRouter from "./routes/conversations.js";
import notificationsRouter from "./routes/notifications.js";
import avatarRouter from "./routes/avatar.js";
import timetableRoutes from "./routes/timetable.js";
import clubRoutes from "./routes/clubs.js";
import privacyRoutes from "./routes/privacy.js";
// =========================
// ADMIN ROUTES
// =========================

import adminDashboardRouter from "./routes/admin/dashboard.js";
import adminStudentsRouter from "./routes/admin/students.js";
import adminPostsRouter from "./routes/admin/posts.js";

dotenv.config();

const app = express();

const PORT = Number(process.env.PORT) || 3000;

/* =========================
  MIDDLEWARE
========================= */

app.use(cors());

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  })
);

/* =========================
  STATIC FILES
========================= */

// Cho phép truy cập ảnh upload
app.use(
  "/uploads",
  express.static(
    path.join(
      process.cwd(),
      "uploads"
    )
  )
);

/* =========================
  ROOT
========================= */

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to UPT Life API",
    version: "1.0.0",
  });
});

/* =========================
  API ROUTES
========================= */

app.use(
  "/api/health",
  healthRouter
);

app.use(
  "/api/auth",
  authRouter
);

/* =========================
  ADMIN API ROUTES
========================= */

app.use(
  "/api/admin/dashboard",
  adminDashboardRouter
);

app.use(
  "/api/admin/students",
  adminStudentsRouter
);

app.use(
  "/api/admin/posts",
  adminPostsRouter
);

/* =========================
  OTHER API ROUTES
========================= */

app.use(
  "/api/avatar",
  avatarRouter
);

app.use(
  "/api/students",
  studentsRouter
);

app.use(
  "/api/posts",
  postsRouter
);

app.use(
  "/api/posts",
  postImagesRouter
);

app.use(
  "/api/connections",
  connectionsRouter
);

app.use(
  "/api/conversations",
  conversationsRouter
);

app.use(
  "/api/notifications",
  notificationsRouter
);
app.use("/api/timetable", timetableRoutes);
app.use("/api/clubs", clubRoutes);
app.use("/api/privacy", privacyRoutes);
app.use(
  "/api/conversations",
  messagesRouter
);

/* =========================
  404
========================= */

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint không tồn tại.",
  });
});

/* =========================
  START SERVER
========================= */

app.listen(
  PORT,
  "0.0.0.0",
  () => {
    console.log("");

    console.log(
      "================================="
    );

    console.log(
      "        UPT LIFE API SERVER      "
    );

    console.log(
      "================================="
    );

    console.log(
      `Server: http://localhost:${PORT}`
    );

    console.log(
      `Health: http://localhost:${PORT}/api/health`
    );

    console.log(
      `Students: http://localhost:${PORT}/api/students`
    );

    console.log(
      `Posts: http://localhost:${PORT}/api/posts`
    );

    console.log(
      `Connections: http://localhost:${PORT}/api/connections`
    );

    console.log(
      `Avatar: http://localhost:${PORT}/api/avatar`
    );

    console.log(
      `Uploads: http://localhost:${PORT}/uploads`
    );

    console.log("");

    console.log(
      "----- ADMIN API -----"
    );

    console.log(
      `Admin Dashboard: http://localhost:${PORT}/api/admin/dashboard`
    );

    console.log(
      `Admin Students: http://localhost:${PORT}/api/admin/students`
    );

    console.log(
      `Admin Posts: http://localhost:${PORT}/api/admin/posts`
    );

    console.log(
      "================================="
    );

    console.log("");
  }
);