import { getNotifications } from "./api";
import { showLocalNotification } from "./notifications";

type NotificationWatcherOptions = {
  userId: number;
  interval?: number;
};

let watcherTimer: ReturnType<typeof setInterval> | null =
  null;

let initialized = false;

let shownNotificationIds = new Set<number>();

export function startNotificationWatcher({
  userId,
  interval = 5000,
}: NotificationWatcherOptions) {
  // Nếu watcher cũ đang chạy thì dừng trước
  stopNotificationWatcher();

  shownNotificationIds = new Set<number>();
  initialized = false;

  const checkNotifications = async () => {
    try {
      const result = await getNotifications(userId);

      const notifications =
        result.notifications ?? [];

      if (notifications.length === 0) {
        return;
      }

      // =====================================================
      // LẦN ĐẦU TIÊN
      // =====================================================
      if (!initialized) {
        // Ghi nhận tất cả notification hiện tại
        // để không hiện lại notification cũ.
        notifications.forEach((notification) => {
          shownNotificationIds.add(notification.id);
        });

        initialized = true;

        console.log(
          "NOTIFICATION WATCHER READY:",
          notifications.length
        );

        return;
      }

      // =====================================================
      // TÌM NOTIFICATION MỚI
      // =====================================================
      const newNotifications =
        notifications.filter(
          (notification) =>
            !shownNotificationIds.has(
              notification.id
            )
        );

      if (newNotifications.length === 0) {
        return;
      }

      // =====================================================
      // HIỂN THỊ NOTIFICATION
      // =====================================================
      for (const notification of newNotifications) {
        console.log(
          "NEW NOTIFICATION:",
          notification
        );

        await showLocalNotification(
          notification.title,
          notification.message,
          {
            notificationId:
              notification.id,
            type: notification.type,
            targetId:
              notification.targetId,
          }
        );

        // Đánh dấu đã hiển thị
        shownNotificationIds.add(
          notification.id
        );
      }
    } catch (error) {
      console.log(
        "NOTIFICATION WATCHER ERROR:",
        error
      );
    }
  };

  // Kiểm tra ngay khi bắt đầu
  checkNotifications();

  // Kiểm tra định kỳ
  watcherTimer = setInterval(
    checkNotifications,
    interval
  );
}

export function stopNotificationWatcher() {
  if (watcherTimer) {
    clearInterval(watcherTimer);
    watcherTimer = null;
  }

  initialized = false;
  shownNotificationIds.clear();
}