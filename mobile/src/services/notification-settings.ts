import AsyncStorage from "@react-native-async-storage/async-storage";

import type { NotificationType } from "./api";

export type NotificationSettings = {
  enabled: boolean;

  likes: boolean;
  comments: boolean;
  connections: boolean;
  messages: boolean;
  events: boolean;
  school: boolean;
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,

  likes: true,
  comments: true,
  connections: true,
  messages: true,
  events: true,
  school: true,
};

function getStorageKey(userId: number) {
  return `upt_notification_settings_${userId}`;
}

export async function getNotificationSettings(
  userId: number,
): Promise<NotificationSettings> {
  try {
    const value = await AsyncStorage.getItem(getStorageKey(userId));

    if (!value) {
      return {
        ...DEFAULT_NOTIFICATION_SETTINGS,
      };
    }

    const parsed = JSON.parse(value);

    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...parsed,
    };
  } catch (error) {
    console.error("GET NOTIFICATION SETTINGS ERROR:", error);

    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
    };
  }
}

export async function saveNotificationSettings(
  userId: number,
  settings: NotificationSettings,
) {
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(settings));
}

export function isNotificationTypeEnabled(
  type: NotificationType,
  settings: NotificationSettings,
) {
  if (!settings.enabled) {
    return false;
  }

  switch (type) {
    case "LIKE":
      return settings.likes;

    case "COMMENT":
      return settings.comments;

    case "CONNECTION":
      return settings.connections;

    case "MESSAGE":
      return settings.messages;

    case "EVENT":
      return settings.events;

    case "SCHOOL":
      return settings.school;

    default:
      return true;
  }
}
