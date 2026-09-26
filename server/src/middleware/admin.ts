import { NextFunction, Request, Response } from "express";
import { AuthenticatedRequest } from "./auth.js";

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authReq = req as AuthenticatedRequest;

  if (!authReq.userId) {
    return res.status(401).json({
      success: false,
      message: "Bạn chưa đăng nhập.",
    });
  }

  if (authReq.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Bạn không có quyền quản trị.",
    });
  }

  next();
}