import type {
  NextFunction,
  Request,
  Response,
} from "express";

import {
  createRateLimiter,
  keyByIpAndBodyField,
} from "./rate-limit.js";

type ValidationIssue = {
  field: string;
  message: string;
};

function bodyObject(req: Request) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return null;
  }
  return req.body as Record<string, unknown>;
}

function positiveInt(value: unknown) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0;
}

function trimmed(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function fail(res: Response, issues: ValidationIssue[]) {
  return res.status(400).json({
    success: false,
    code: "VALIDATION_ERROR",
    message: issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    errors: issues,
  });
}

export const connectionWriteRateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  keyGenerator: keyByIpAndBodyField("senderId"),
  message: "Bạn đã gửi quá nhiều yêu cầu kết nối. Vui lòng thử lại sau.",
});

export const reportWriteRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: keyByIpAndBodyField("reporterId"),
  message: "Bạn đã gửi quá nhiều báo cáo. Vui lòng thử lại sau.",
});

export const messageWriteRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: keyByIpAndBodyField("senderId"),
  message: "Bạn đang gửi tin nhắn quá nhanh. Vui lòng chờ một chút.",
});

export const adminReviewRateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: "Bạn đang thực hiện quá nhiều thao tác kiểm duyệt.",
});

export function validateConnectionCreateBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body = bodyObject(req);

  if (!body) {
    fail(res, [
      {
        field: "body",
        message: "Body request phải là JSON object.",
      },
    ]);
    return;
  }

  const issues: ValidationIssue[] = [];

  if (!positiveInt(body.senderId)) {
    issues.push({
      field: "senderId",
      message: "senderId phải là số nguyên dương.",
    });
  }

  if (!positiveInt(body.receiverId)) {
    issues.push({
      field: "receiverId",
      message: "receiverId phải là số nguyên dương.",
    });
  }

  if (
    positiveInt(body.senderId) &&
    positiveInt(body.receiverId) &&
    Number(body.senderId) === Number(body.receiverId)
  ) {
    issues.push({
      field: "receiverId",
      message: "Không thể gửi lời mời kết nối cho chính mình.",
    });
  }

  if (issues.length > 0) {
    fail(res, issues);
    return;
  }

  next();
}

export function validateReportCreateBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body = bodyObject(req);

  if (!body) {
    fail(res, [
      {
        field: "body",
        message: "Body request phải là JSON object.",
      },
    ]);
    return;
  }

  const issues: ValidationIssue[] = [];

  if (!positiveInt(body.reporterId)) {
    issues.push({
      field: "reporterId",
      message: "reporterId phải là số nguyên dương.",
    });
  }

  const targetType = trimmed(body.targetType).toUpperCase();
  const allowedTargets = ["POST", "COMMENT", "USER"];

  if (!allowedTargets.includes(targetType)) {
    issues.push({
      field: "targetType",
      message: "targetType phải là POST, COMMENT hoặc USER.",
    });
  }

  const reason = trimmed(body.reason);

  if (!reason) {
    issues.push({
      field: "reason",
      message: "Lý do báo cáo không được để trống.",
    });
  } else if (reason.length > 100) {
    issues.push({
      field: "reason",
      message: "Lý do báo cáo không được vượt quá 100 ký tự.",
    });
  }

  const description = trimmed(body.description);

  if (description.length > 1000) {
    issues.push({
      field: "description",
      message: "Mô tả báo cáo không được vượt quá 1000 ký tự.",
    });
  }

  const targetIds = [
    positiveInt(body.postId),
    positiveInt(body.commentId),
    positiveInt(body.reportedUserId),
  ].filter(Boolean).length;

  if (targetIds !== 1) {
    issues.push({
      field: "target",
      message: "Report phải chứa đúng một target hợp lệ.",
    });
  }

  if (targetType === "POST" && !positiveInt(body.postId)) {
    issues.push({
      field: "postId",
      message: "Report POST phải có postId hợp lệ.",
    });
  }

  if (targetType === "COMMENT" && !positiveInt(body.commentId)) {
    issues.push({
      field: "commentId",
      message: "Report COMMENT phải có commentId hợp lệ.",
    });
  }

  if (targetType === "USER" && !positiveInt(body.reportedUserId)) {
    issues.push({
      field: "reportedUserId",
      message: "Report USER phải có reportedUserId hợp lệ.",
    });
  }

  if (issues.length > 0) {
    fail(res, issues);
    return;
  }

  next();
}

export function validateAdminReportReviewBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const reportId = Number(req.params.id);
  const issues: ValidationIssue[] = [];

  if (!Number.isInteger(reportId) || reportId <= 0) {
    issues.push({
      field: "id",
      message: "ID report không hợp lệ.",
    });
  }

  const body = bodyObject(req);

  if (!body) {
    issues.push({
      field: "body",
      message: "Body request phải là JSON object.",
    });
    fail(res, issues);
    return;
  }

  const status = trimmed(body.status).toUpperCase();
  const allowedStatuses = ["REVIEWING", "RESOLVED", "DISMISSED"];

  if (!allowedStatuses.includes(status)) {
    issues.push({
      field: "status",
      message: "Trạng thái xử lý không hợp lệ.",
    });
  }

  const adminNote = trimmed(body.adminNote);

  if (adminNote.length > 1000) {
    issues.push({
      field: "adminNote",
      message: "Ghi chú Admin không được vượt quá 1000 ký tự.",
    });
  }

  if ((status === "RESOLVED" || status === "DISMISSED") && !adminNote) {
    issues.push({
      field: "adminNote",
      message: "Vui lòng nhập ghi chú kết quả xử lý.",
    });
  }

  if (issues.length > 0) {
    fail(res, issues);
    return;
  }

  next();
}

export function validateMessageCreateBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body = bodyObject(req);

  if (!body) {
    fail(res, [
      {
        field: "body",
        message: "Body request phải là JSON object.",
      },
    ]);
    return;
  }

  const issues: ValidationIssue[] = [];

  if (!positiveInt(body.conversationId)) {
    issues.push({
      field: "conversationId",
      message: "conversationId phải là số nguyên dương.",
    });
  }

  if (body.senderId !== undefined && !positiveInt(body.senderId)) {
    issues.push({
      field: "senderId",
      message: "senderId phải là số nguyên dương.",
    });
  }

  const content = trimmed(body.content);
  const imageUrls = Array.isArray(body.imageUrls) ? body.imageUrls : [];

  if (!content && imageUrls.length === 0) {
    issues.push({
      field: "content",
      message: "Tin nhắn phải có nội dung hoặc hình ảnh.",
    });
  }

  if (content.length > 2000) {
    issues.push({
      field: "content",
      message: "Tin nhắn không được vượt quá 2000 ký tự.",
    });
  }

  if (imageUrls.length > 10) {
    issues.push({
      field: "imageUrls",
      message: "Mỗi tin nhắn không được vượt quá 10 hình ảnh.",
    });
  }

  const invalidUrl = imageUrls.some(
    (value) =>
      typeof value !== "string" ||
      !value.trim() ||
      value.length > 500,
  );

  if (invalidUrl) {
    issues.push({
      field: "imageUrls",
      message: "Danh sách ảnh không hợp lệ.",
    });
  }

  if (issues.length > 0) {
    fail(res, issues);
    return;
  }

  next();
}
