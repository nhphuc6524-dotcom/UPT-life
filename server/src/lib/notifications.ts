import { NotificationType } from "@prisma/client";
import { prisma } from "./prisma";

type CreateNotificationParams = {
  type: NotificationType;
  title: string;
  message: string;
  receiverId: number;
  creatorId?: number | null;
  targetId?: number | null;
};

export async function createNotification({
  type,
  title,
  message,
  receiverId,
  creatorId = null,
  targetId = null,
}: CreateNotificationParams) {
  // Không tạo thông báo cho chính mình
  if (creatorId !== null && creatorId === receiverId) {
    return null;
  }

  return prisma.notification.create({
    data: {
      type,
      title,
      message,
      receiverId,
      creatorId,
      targetId,
      isRead: false,
    },
  });
}