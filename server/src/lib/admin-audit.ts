import type { Request } from "express";

import {
  AdminAuditAction,
  AdminAuditEntityType,
  Prisma,
} from "@prisma/client";

import { prisma } from "./prisma.js";

type AuditDb =
  | typeof prisma
  | Prisma.TransactionClient;

export type AdminAuditRequestContext = {
  ipAddress: string | null;
  userAgent: string | null;
};

type CreateAdminAuditLogInput = {
  actorAdminId: number;
  action: AdminAuditAction;
  entityType: AdminAuditEntityType;
  entityId?: number | null;
  description?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function trimNullable(
  value: string | null | undefined,
  maxLength: number,
) {
  if (!value) {
    return null;
  }

  const normalized =
    value.trim();

  if (!normalized) {
    return null;
  }

  return normalized.slice(
    0,
    maxLength,
  );
}

export function getAdminAuditRequestContext(
  req: Request,
): AdminAuditRequestContext {
  const forwarded =
    req.headers["x-forwarded-for"];

  let forwardedIp:
    string | null = null;

  if (
    typeof forwarded ===
    "string"
  ) {
    forwardedIp =
      forwarded
        .split(",")[0]
        ?.trim() ||
      null;
  } else if (
    Array.isArray(
      forwarded,
    ) &&
    forwarded.length > 0
  ) {
    forwardedIp =
      forwarded[0]
        ?.split(",")[0]
        ?.trim() ||
      null;
  }

  const ipAddress =
    trimNullable(
      forwardedIp ||
        req.ip ||
        req.socket
          .remoteAddress ||
        null,
      64,
    );

  const userAgent =
    trimNullable(
      req.get(
        "user-agent",
      ),
      500,
    );

  return {
    ipAddress,
    userAgent,
  };
}

export async function createAdminAuditLog(
  db: AuditDb,
  input: CreateAdminAuditLogInput,
) {
  return db.adminAuditLog.create({
    data: {
      actorAdminId:
        input.actorAdminId,

      action:
        input.action,

      entityType:
        input.entityType,

      entityId:
        input.entityId ??
        null,

      description:
        trimNullable(
          input.description,
          1000,
        ),

      ipAddress:
        trimNullable(
          input.ipAddress,
          64,
        ),

      userAgent:
        trimNullable(
          input.userAgent,
          500,
        ),

      ...(input.metadata !==
      undefined
        ? {
            metadata:
              input.metadata,
          }
        : {}),
    },
  });
}

export {
  AdminAuditAction,
  AdminAuditEntityType,
};
