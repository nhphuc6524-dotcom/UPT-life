import {
  NextFunction,
  Request,
  Response,
} from "express";

import jwt from "jsonwebtoken";

import { prisma } from "../lib/prisma.js";

const JWT_SECRET =
  process.env.JWT_SECRET ||
  "development-secret";

type AppUserRole =
  | "STUDENT"
  | "DEPARTMENT"
  | "ADMIN";

interface JwtPayload {
  userId: number;
  role?: AppUserRole;
  sessionVersion: number;
}

export interface AuthenticatedRequest
  extends Request {
  userId?: number;
  role?: AppUserRole;
}

export async function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const authReq =
    req as AuthenticatedRequest;

  const authHeader =
    req.headers.authorization;

  // ==========================================================
  // KIỂM TRA AUTHORIZATION HEADER
  // ==========================================================

  if (!authHeader) {
    return res
      .status(401)
      .json({
        success: false,

        message:
          "Không tìm thấy token xác thực.",
      });
  }

  const [
    type,
    token,
  ] =
    authHeader.split(" ");

  if (
    type !== "Bearer" ||
    !token
  ) {
    return res
      .status(401)
      .json({
        success: false,

        message:
          "Authorization header không hợp lệ.",
      });
  }

  try {
    // ========================================================
    // VERIFY JWT
    // ========================================================

    const decoded =
      jwt.verify(
        token,
        JWT_SECRET,
      ) as JwtPayload;

    if (
      !decoded.userId ||
      !Number.isInteger(
        Number(
          decoded.userId,
        ),
      )
    ) {
      return res
        .status(401)
        .json({
          success: false,

          message:
            "Token không hợp lệ.",
        });
    }

    // ========================================================
    // LẤY TRẠNG THÁI TÀI KHOẢN HIỆN TẠI
    // ========================================================

    const user =
      await prisma.user.findUnique({
        where: {
          id:
            Number(
              decoded.userId,
            ),
        },

        select: {
          id: true,

          role: true,

          isLocked:
            true,

          lockedAt:
            true,

          lockReason:
            true,

          sessionVersion:
            true,
        },
      });

    if (!user) {
      return res
        .status(401)
        .json({
          success: false,

          message:
            "Tài khoản không tồn tại.",
        });
    }

    // ========================================================
    // ACCOUNT LOCK
    //
    // Kiểm tra trước sessionVersion để user nhận đúng thông báo
    // rằng tài khoản đã bị Admin khóa.
    // ========================================================

    if (user.isLocked) {
      return res
        .status(403)
        .json({
          success: false,

          code:
            "ACCOUNT_LOCKED",

          message:
            user.lockReason
              ? `Tài khoản đã bị khóa: ${user.lockReason}`
              : "Tài khoản của bạn đã bị khóa.",

          data: {
            lockedAt:
              user.lockedAt,
          },
        });
    }

    // ========================================================
    // SESSION VERSION
    //
    // Khi login trên phiên mới, logout toàn bộ hoặc Admin
    // lock/unlock tài khoản thì sessionVersion thay đổi.
    //
    // JWT cũ sẽ không còn hợp lệ.
    // ========================================================

    if (
      typeof decoded.sessionVersion !==
        "number" ||
      decoded.sessionVersion !==
        user.sessionVersion
    ) {
      return res
        .status(401)
        .json({
          success: false,

          code:
            "SESSION_INVALID",

          message:
            "Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.",
        });
    }

    // ========================================================
    // LƯU USER VÀO REQUEST
    // ========================================================

    authReq.userId =
      user.id;

    authReq.role =
      user.role;

    return next();
  } catch (error) {
    console.error(
      "AUTHENTICATION ERROR:",
      error,
    );

    return res
      .status(401)
      .json({
        success: false,

        code:
          "INVALID_TOKEN",

        message:
          "Token không hợp lệ hoặc đã hết hạn.",
      });
  }
}