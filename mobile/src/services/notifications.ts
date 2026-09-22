import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { Platform } from "react-native";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function setupNotifications() {
  try {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } =
        await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log(
        "Người dùng chưa cấp quyền thông báo."
      );

      return false;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(
        "default",
        {
          name: "Thông báo UPT Life",
          importance:
            Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
        }
      );
    }

    return true;
  } catch (error) {
    console.log(
      "NOTIFICATION SETUP ERROR:",
      error
    );

    return false;
  }
}

export async function showLocalNotification(
  title: string,
  body: string,
  data: Record<string, any> = {}
) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
      },
      trigger: null,
    });
  } catch (error) {
    console.log(
      "SHOW NOTIFICATION ERROR:",
      error
    );
  }
}

export function handleNotificationResponse(
  response: Notifications.NotificationResponse
) {
  const data =
    response.notification.request.content.data as {
      type?: string;
      targetId?: number;
      test?: boolean;
    };

  console.log(
    "NOTIFICATION PRESSED:",
    data
  );

  // =========================
  // TEST
  // =========================
  if (data.test) {
    router.push("/notifications");
    return;
  }

  // =========================
  // LIKE / COMMENT
  // =========================
  if (
    (data.type === "LIKE" ||
      data.type === "COMMENT") &&
    data.targetId
  ) {
    router.push({
      pathname: "/post/[id]",
      params: {
        id: String(data.targetId),
      },
    });

    return;
  }

  // =========================
  // CONNECTION
  // =========================
  if (
    data.type === "CONNECTION" &&
    data.targetId
  ) {
    router.push({
      pathname: "/students/[id]",
      params: {
        id: String(data.targetId),
      },
    });

    return;
  }


  // =========================
  // MESSAGE
  // =========================
  if (
    data.type === "MESSAGE" &&
    data.targetId
  ) {
    router.push({
      pathname: "/chat/[id]",
      params: {
        id: String(data.targetId),
      },
    });

    return;
  }

  // =========================
  // EVENT / SCHOOL
  // =========================
  if (
    data.type === "EVENT" ||
    data.type === "SCHOOL"
  ) {
    router.push("/notifications");
    return;
  }

  // Nếu không xác định được loại
  router.push("/notifications");
}