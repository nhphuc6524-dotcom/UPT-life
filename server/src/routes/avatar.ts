import {
  Router,
  Request,
  Response,
  NextFunction,
} from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import { prisma } from "../lib/prisma.js";
import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";

const router = Router();

/* =========================
   UPLOAD DIRECTORY
========================= */

const uploadDir = path.join(
  process.cwd(),
  "uploads",
  "avatars"
);

fs.mkdirSync(uploadDir, {
  recursive: true,
});

/* =========================
   MULTER STORAGE
========================= */

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const authReq =
      req as AuthenticatedRequest;

    let ext = path
      .extname(file.originalname)
      .toLowerCase();

    /*
     * Một số thiết bị / Expo có thể gửi
     * filename không có extension.
     *
     * Khi đó dựa vào MIME type.
     */
    if (!ext) {
      if (file.mimetype === "image/png") {
        ext = ".png";
      } else if (
        file.mimetype === "image/webp"
      ) {
        ext = ".webp";
      } else {
        ext = ".jpg";
      }
    }

    /*
     * Chuẩn hóa jpeg -> jpg
     */
    if (ext === ".jpeg") {
      ext = ".jpg";
    }

    const filename =
      `avatar-${authReq.userId}-${Date.now()}${ext}`;

    cb(null, filename);
  },
});

/* =========================
   MULTER
========================= */

const upload = multer({
  storage,

  limits: {
    fileSize: 5 * 1024 * 1024,
  },

  fileFilter: (_req, file, cb) => {
    const allowedMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const allowedExtensions = [
      ".jpg",
      ".jpeg",
      ".png",
      ".webp",
    ];

    /*
     * Bình thường kiểm tra MIME type.
     */
    const validMimeType =
      allowedMimeTypes.includes(
        file.mimetype
      );

    /*
     * Expo / React Native đôi khi gửi
     * MIME type không chuẩn khi upload Blob.
     *
     * Vì vậy kiểm tra thêm extension.
     */
    const validExtension =
      allowedExtensions.includes(
        extension
      );

    if (
      !validMimeType &&
      !validExtension
    ) {
      return cb(
        new Error(
          "Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP."
        )
      );
    }

    cb(null, true);
  },
});

/* =========================
   UPLOAD AVATAR
========================= */

router.post(
  "/",
  authenticateToken,
  upload.single("avatar"),
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message: "Chưa đăng nhập.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng chọn ảnh.",
        });
      }

      /* =========================
         GET CURRENT AVATAR
      ========================= */

      const user =
        await prisma.user.findUnique({
          where: {
            id: authReq.userId,
          },

          select: {
            avatarUrl: true,
          },
        });

      if (!user) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy người dùng.",
        });
      }

      /* =========================
         DELETE OLD AVATAR
      ========================= */

      if (
        user.avatarUrl &&
        user.avatarUrl.startsWith(
          "/uploads/avatars/"
        )
      ) {
        const oldFilePath = path.join(
          process.cwd(),
          user.avatarUrl
        );

        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }

      /* =========================
         NEW AVATAR URL
      ========================= */

      const avatarUrl =
        `/uploads/avatars/${req.file.filename}`;

      /* =========================
         UPDATE DATABASE
      ========================= */

      const updatedUser =
        await prisma.user.update({
          where: {
            id: authReq.userId,
          },

          data: {
            avatarUrl,
          },
        });

      return res.status(200).json({
        success: true,
        message:
          "Cập nhật ảnh đại diện thành công.",

        data: {
          avatarUrl:
            updatedUser.avatarUrl,
        },
      });
    } catch (error) {
      console.error(
        "UPLOAD AVATAR ERROR:",
        error
      );

      /*
       * Nếu database update thất bại,
       * xóa file vừa upload.
       */
      if (req.file) {
        const uploadedFilePath =
          path.join(
            uploadDir,
            req.file.filename
          );

        if (
          fs.existsSync(
            uploadedFilePath
          )
        ) {
          fs.unlinkSync(
            uploadedFilePath
          );
        }
      }

      return res.status(500).json({
        success: false,
        message:
          "Không thể cập nhật ảnh đại diện.",
      });
    }
  }
);

/* =========================
   MULTER ERROR HANDLER
========================= */

router.use(
  (
    error: any,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    console.error(
      "AVATAR MULTER ERROR:",
      error
    );

    if (
      error instanceof multer.MulterError
    ) {
      if (
        error.code ===
        "LIMIT_FILE_SIZE"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Ảnh không được vượt quá 5MB.",
        });
      }

      return res.status(400).json({
        success: false,
        message:
          "Không thể tải ảnh lên.",
      });
    }

    if (error instanceof Error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Không thể tải ảnh lên.",
    });
  }
);

export default router;