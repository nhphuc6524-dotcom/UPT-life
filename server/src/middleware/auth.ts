import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

const JWT_SECRET =
  process.env.JWT_SECRET || "development-secret";

export type AuthenticatedRequest = Request & {
  userId?: number;
};

export async function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authReq = req as AuthenticatedRequest;

  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: "Không tìm thấy token xác thực.",
    });
  }

  const [type, token] = authHeader.split(" ");

  if (type !== "Bearer" || !token) {
    return res.status(401).json({
      success: false,
      message: "Authorization header không hợp lệ.",
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      JWT_SECRET
    ) as {
      userId: number;
      sessionVersion: number;
    };

    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: "Token không hợp lệ.",
      });
    }

    // Lấy phiên hiện tại của tài khoản từ database
    const user = await prisma.user.findUnique({
      where: {
        id: Number(decoded.userId),
      },
      select: {
        id: true,
        sessionVersion: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản không tồn tại.",
      });
    }

    // Token thuộc phiên cũ => đăng nhập trên thiết bị khác
    if (
      decoded.sessionVersion !==
      user.sessionVersion
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Phiên đăng nhập đã được sử dụng trên thiết bị khác.",
      });
    }

    authReq.userId = user.id;

    next();
  } catch (error) {
    console.error(
      "AUTHENTICATION ERROR:",
      error
    );

    return res.status(401).json({
      success: false,
      message:
        "Token không hợp lệ hoặc đã hết hạn.",
    });
  }
}