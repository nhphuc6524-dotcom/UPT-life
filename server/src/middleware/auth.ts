import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

const JWT_SECRET =
  process.env.JWT_SECRET || "development-secret";

export interface AuthenticatedRequest
  extends Request {
  userId?: number;

  role?:
    | "STUDENT"
    | "DEPARTMENT"
    | "ADMIN";
}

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
      role?: "STUDENT" | "ADMIN";
      sessionVersion: number;
    };

    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: "Token không hợp lệ.",
      });
    }

    // Lấy thông tin phiên và quyền hiện tại từ database
    const user = await prisma.user.findUnique({
      where: {
        id: Number(decoded.userId),
      },
      select: {
        id: true,
        role: true,
        sessionVersion: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản không tồn tại.",
      });
    }

    // Token thuộc phiên cũ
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

    // Lưu thông tin user vào request
    authReq.userId = user.id;
    authReq.role = user.role;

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