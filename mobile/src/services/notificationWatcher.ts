import { getNotifications } from "./api";

import {
  getNotificationSettings,
  isNotificationTypeEnabled,
} from "./notification-settings";

import { showLocalNotification } from "./notifications";

type NotificationWatcherOptions = {
  userId: number;
  interval?: number;
};

let watcherTimer: ReturnType<typeof setInterval> | null = null;

let initialized = false;

let isChecking = false;

let shownNotificationIds = new Set<number>();

export function startNotificationWatcher({
  userId,
  interval = 5000,
}: NotificationWatcherOptions) {
  // =====================================================
  // DỪNG WATCHER CŨ
  // =====================================================

  stopNotificationWatcher();

  shownNotificationIds = new Set<number>();

  initialized = false;

  isChecking = false;

  // =====================================================
  // CHECK NOTIFICATIONS
  // =====================================================

  const checkNotifications = async () => {
    // Tránh 2 lần kiểm tra chạy chồng nhau
    if (isChecking) {
      return;
    }

    isChecking = true;

    try {
      // =================================================
      // LẤY NOTIFICATION + CÀI ĐẶT
      // =================================================

      const [result, settings] = await Promise.all([
        getNotifications(userId),

        getNotificationSettings(userId),
      ]);

      const notifications = result.notifications ?? [];

      // =================================================
      // LẦN ĐẦU KHỞI TẠO WATCHER
      // =================================================

      if (!initialized) {
        // Những notification đã tồn tại trước khi
        // watcher chạy sẽ không hiện lại.
        notifications.forEach((notification) => {
          shownNotificationIds.add(notification.id);
        });

        // Quan trọng:
        // vẫn initialized kể cả danh sách đang rỗng.
        initialized = true;

        console.log("NOTIFICATION WATCHER READY:", notifications.length);

        return;
      }

      // =================================================
      // KHÔNG CÓ NOTIFICATION
      // =================================================

      if (notifications.length === 0) {
        return;
      }

      // =================================================
      // TÌM NOTIFICATION MỚI
      // =================================================

      const newNotifications = notifications.filter(
        (notification) => !shownNotificationIds.has(notification.id),
      );

      if (newNotifications.length === 0) {
        return;
      }

      // =================================================
      // XỬ LÝ NOTIFICATION MỚI
      // =================================================

      for (const notification of newNotifications) {
        // Đánh dấu đã xử lý ngay.
        //
        // Kể cả người dùng đang tắt loại notification này
        // thì sau khi bật lại cũng không hiện các thông báo
        // cũ đã bị bỏ qua.
        shownNotificationIds.add(notification.id);

        // =================================================
        // KIỂM TRA CÀI ĐẶT NGƯỜI DÙNG
        // =================================================

        const enabled = isNotificationTypeEnabled(notification.type, settings);

        if (!enabled) {
          console.log(
            "NOTIFICATION SKIPPED BY SETTINGS:",
            notification.id,
            notification.type,
          );

          continue;
        }

        // =================================================
        // HIỂN THỊ LOCAL NOTIFICATION
        // =================================================

        console.log("NEW NOTIFICATION:", notification);

        try {
          await showLocalNotification(
            notification.title,
            notification.message,
            {
              notificationId: notification.id,

              type: notification.type,

              targetId: notification.targetId,
            },
          );
        } catch (error) {
          console.log("SHOW LOCAL NOTIFICATION ERROR:", error);
        }
      }
    } catch (error) {
      console.log("NOTIFICATION WATCHER ERROR:", error);
    } finally {
      isChecking = false;
    }
  };

  // =====================================================
  // CHECK NGAY KHI BẮT ĐẦU
  // =====================================================

  void checkNotifications();

  // =====================================================
  // CHECK ĐỊNH KỲ
  // =====================================================

  watcherTimer = setInterval(() => {
    void checkNotifications();
  }, interval);
}

export function stopNotificationWatcher() {
  if (watcherTimer) {
    clearInterval(watcherTimer);

    watcherTimer = null;
  }

  initialized = false;

  isChecking = false;

  shownNotificationIds.clear();
}
