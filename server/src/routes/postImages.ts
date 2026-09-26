import { randomUUID } from "crypto";
import {
  NextFunction,
  Request,
  Response,
  Router,
} from "express";
import fs from "fs";
import multer from "multer";
import path from "path";

import { prisma } from "../lib/prisma.js";

const router = Router();

const MAX_IMAGES = 10;
const MAX_FILE_SIZE =
  10 * 1024 * 1024;

// ============================================================
// UPLOAD DIRECTORY
// ============================================================

const uploadDir = path.resolve(
  process.cwd(),
  "uploads",
  "posts"
);

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, {
    recursive: true,
  });
}

// ============================================================
// DELETE FILES
// ============================================================

function deleteFiles(
  files: Express.Multer.File[]
) {
  for (const file of files) {
    try {
      if (
        file.path &&
        fs.existsSync(file.path)
      ) {
        fs.unlinkSync(file.path);
      }
    } catch (error) {
      console.error(
        "DELETE POST IMAGE ERROR:",
        error
      );
    }
  }
}

// ============================================================
// STORAGE
// ============================================================

const storage =
  multer.diskStorage({
    destination: (
      _req,
      _file,
      callback
    ) => {
      callback(
        null,
        uploadDir
      );
    },

    filename: (
      _req,
      file,
      callback
    ) => {
      let extension =
        path
          .extname(
            file.originalname
          )
          .toLowerCase();

      // Nếu mobile không gửi extension
      // thì xác định từ MIME.
      if (!extension) {
        switch (
          file.mimetype
        ) {
          case "image/png":
            extension =
              ".png";
            break;

          case "image/webp":
            extension =
              ".webp";
            break;

          default:
            extension =
              ".jpg";
            break;
        }
      }

      const filename =
        `${Date.now()}-${randomUUID()}${extension}`;

      callback(
        null,
        filename
      );
    },
  });

// ============================================================
// FILE FILTER
// ============================================================

const fileFilter: multer.Options["fileFilter"] = (
  _req,
  file,
  callback
) => {
  console.log(
    "POST IMAGE RECEIVED:",
    {
      originalname:
        file.originalname,

      mimetype:
        file.mimetype,
    }
  );

  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ];

  if (
    !allowedMimeTypes.includes(
      file.mimetype
    )
  ) {
    callback(
      new Error(
        `Định dạng ảnh không được hỗ trợ: ${
          file.mimetype ||
          "không xác định"
        }. Chỉ hỗ trợ JPG, PNG hoặc WEBP.`
      )
    );

    return;
  }

  callback(
    null,
    true
  );
};

// ============================================================
// MULTER
// ============================================================

const upload = multer({
  storage,

  fileFilter,

  limits: {
    fileSize:
      MAX_FILE_SIZE,

    files:
      MAX_IMAGES,
  },
});

// ============================================================
// MULTER MIDDLEWARE
//
// Quan trọng:
// Bắt lỗi Multer tại đây để luôn trả JSON.
// Nếu dùng upload.array trực tiếp trong router.post,
// Multer có thể ném lỗi trước handler và Express trả HTML.
// ============================================================

function uploadPostImagesMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  upload.array(
    "images",
    MAX_IMAGES
  )(
    req,
    res,
    (error: any) => {
      if (!error) {
        next();
        return;
      }

      console.error(
        "MULTER POST IMAGE ERROR:",
        error
      );

      if (
        error instanceof
        multer.MulterError
      ) {
        if (
          error.code ===
          "LIMIT_FILE_SIZE"
        ) {
          res
            .status(400)
            .json({
              success:
                false,

              message:
                "Mỗi ảnh chỉ được tối đa 10MB.",
            });

          return;
        }

        if (
          error.code ===
          "LIMIT_FILE_COUNT"
        ) {
          res
            .status(400)
            .json({
              success:
                false,

              message:
                `Một bài viết chỉ được tối đa ${MAX_IMAGES} ảnh.`,
            });

          return;
        }

        if (
          error.code ===
          "LIMIT_UNEXPECTED_FILE"
        ) {
          res
            .status(400)
            .json({
              success:
                false,

              message:
                'Field upload không hợp lệ. Mobile phải gửi ảnh với field "images".',
            });

          return;
        }

        res
          .status(400)
          .json({
            success:
              false,

            message:
              error.message ||
              "Không thể tải ảnh.",
          });

        return;
      }

      res
        .status(400)
        .json({
          success: false,

          message:
            error?.message ||
            "File ảnh không hợp lệ.",
        });
    }
  );
}

// ============================================================
// POST /api/posts/:id/images
// Upload tối đa 10 ảnh cho bài viết
// ============================================================

router.post(
  "/:id/images",

  uploadPostImagesMiddleware,

  async (
    req: Request,
    res: Response
  ) => {
    const files =
      (req.files as Express.Multer.File[]) ||
      [];

    try {
      // ========================================================
      // POST ID
      // ========================================================

      const postId =
        Number(
          req.params.id
        );

      if (
        !Number.isInteger(
          postId
        ) ||
        postId <= 0
      ) {
        deleteFiles(
          files
        );

        return res
          .status(400)
          .json({
            success:
              false,

            message:
              "ID bài viết không hợp lệ.",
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
            isAnonymous:
              true,
          },
        });

      if (!post) {
        deleteFiles(
          files
        );

        return res
          .status(404)
          .json({
            success:
              false,

            message:
              "Không tìm thấy bài viết.",
          });
      }

      // Route này hiện dùng cho bài thường.
      // Confession chưa cho upload ảnh.
      if (
        post.isAnonymous
      ) {
        deleteFiles(
          files
        );

        return res
          .status(400)
          .json({
            success:
              false,

            message:
              "Confession hiện chưa hỗ trợ tải ảnh.",
          });
      }

      // ========================================================
      // CHECK FILES
      // ========================================================

      if (
        files.length === 0
      ) {
        return res
          .status(400)
          .json({
            success:
              false,

            message:
              "Vui lòng chọn ít nhất một ảnh.",
          });
      }

      // ========================================================
      // CHECK TOTAL IMAGES
      // ========================================================

      const existingCount =
        await prisma.postImage.count({
          where: {
            postId,
          },
        });

      const totalImages =
        existingCount +
        files.length;

      if (
        totalImages >
        MAX_IMAGES
      ) {
        deleteFiles(
          files
        );

        return res
          .status(400)
          .json({
            success:
              false,

            message:
              `Một bài viết chỉ được tối đa ${MAX_IMAGES} ảnh.`,
          });
      }

      // ========================================================
      // SAVE DATABASE
      // ========================================================

      await prisma.postImage.createMany({
        data:
          files.map(
            (file) => ({
              postId,

              imageUrl:
                `/uploads/posts/${file.filename}`,
            })
          ),
      });

      // ========================================================
      // GET ALL POST IMAGES
      // ========================================================

      const images =
        await prisma.postImage.findMany({
          where: {
            postId,
          },

          select: {
            id: true,
            imageUrl:
              true,
            createdAt:
              true,
          },

          orderBy: {
            createdAt:
              "asc",
          },
        });

      console.log(
        "POST IMAGES UPLOADED:",
        {
          postId,
          uploaded:
            files.length,
          total:
            images.length,
        }
      );

      return res
        .status(201)
        .json({
          success:
            true,

          message:
            `Đã tải lên ${files.length} ảnh.`,

          data:
            images,
        });
    } catch (error) {
      console.error(
        "UPLOAD POST IMAGES ERROR:",
        error
      );

      // Nếu ghi database thất bại
      // thì xóa các file vật lý vừa upload.
      deleteFiles(
        files
      );

      return res
        .status(500)
        .json({
          success:
            false,

          message:
            "Không thể tải ảnh bài viết.",
        });
    }
  }
);

export default router;