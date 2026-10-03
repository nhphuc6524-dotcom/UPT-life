import { Privacy } from "@prisma/client";
import { Router } from "express";

import { prisma } from "../lib/prisma.js";
import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";

const router = Router();

router.use(authenticateToken);

// ============================================================
// GET /api/privacy
// Lấy cài đặt quyền riêng tư của tài khoản đang đăng nhập
// ============================================================

router.get("/", async (req, res) => {
  try {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    const settings = await prisma.user.findUnique({
      where: {
        id: authReq.userId,
      },
      select: {
        showOnlineStatus: true,
        allowMessages: true,
        allowConnectionRequests: true,
        defaultPostPrivacy: true,
      },
    });

    if (!settings) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản.",
      });
    }

    return res.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("GET /api/privacy error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể tải cài đặt quyền riêng tư.",
    });
  }
});

// ============================================================
// PATCH /api/privacy
// Cập nhật cài đặt quyền riêng tư
// ============================================================

router.patch("/", async (req, res) => {
  try {
    const authReq = req as AuthenticatedRequest;

    if (!authReq.userId) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được người dùng.",
      });
    }

    const {
      showOnlineStatus,
      allowMessages,
      allowConnectionRequests,
      defaultPostPrivacy,
    } = req.body ?? {};

    const data: {
      showOnlineStatus?: boolean;
      allowMessages?: boolean;
      allowConnectionRequests?: boolean;
      defaultPostPrivacy?: Privacy;
    } = {};

    if (showOnlineStatus !== undefined) {
      if (typeof showOnlineStatus !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "showOnlineStatus không hợp lệ.",
        });
      }

      data.showOnlineStatus = showOnlineStatus;
    }

    if (allowMessages !== undefined) {
      if (typeof allowMessages !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "allowMessages không hợp lệ.",
        });
      }

      data.allowMessages = allowMessages;
    }

    if (allowConnectionRequests !== undefined) {
      if (typeof allowConnectionRequests !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "allowConnectionRequests không hợp lệ.",
        });
      }

      data.allowConnectionRequests = allowConnectionRequests;
    }

    if (defaultPostPrivacy !== undefined) {
      if (
        defaultPostPrivacy !== Privacy.PUBLIC &&
        defaultPostPrivacy !== Privacy.FRIENDS
      ) {
        return res.status(400).json({
          success: false,
          message: "defaultPostPrivacy không hợp lệ.",
        });
      }

      data.defaultPostPrivacy = defaultPostPrivacy;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Không có cài đặt nào để cập nhật.",
      });
    }

    const updated = await prisma.user.update({
      where: {
        id: authReq.userId,
      },
      data,
      select: {
        showOnlineStatus: true,
        allowMessages: true,
        allowConnectionRequests: true,
        defaultPostPrivacy: true,
      },
    });

    return res.json({
      success: true,
      message: "Đã cập nhật cài đặt quyền riêng tư.",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/privacy error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật cài đặt quyền riêng tư.",
    });
  }
});

export default router;
