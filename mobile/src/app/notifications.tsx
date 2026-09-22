import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import {
  useCallback,
  useMemo,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  deleteNotification,
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  Notification,
  NotificationType,
} from "../services/api";

import { getCurrentUserId } from "../services/auth";

type IconConfig = {
  name: keyof typeof Ionicons.glyphMap;
};

function getNotificationIcon(
  type: NotificationType
): IconConfig {
  switch (type) {
    case "LIKE":
      return {
        name: "heart",
      };

    case "COMMENT":
      return {
        name: "chatbubble",
      };

    case "MESSAGE":
      return {
        name: "chatbubble-ellipses",
      };

    case "CONNECTION":
      return {
        name: "people",
      };

    case "EVENT":
      return {
        name: "calendar",
      };

    case "SCHOOL":
      return {
        name: "school",
      };

    default:
      return {
        name: "notifications",
      };
  }
}

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  const diff =
    Math.floor(
      (now.getTime() - date.getTime()) / 1000
    );

  if (diff < 60) {
    return "Vừa xong";
  }

  if (diff < 3600) {
    return `${Math.floor(diff / 60)} phút trước`;
  }

  if (diff < 86400) {
    return `${Math.floor(diff / 3600)} giờ trước`;
  }

  if (diff < 604800) {
    return `${Math.floor(diff / 86400)} ngày trước`;
  }

  return date.toLocaleDateString("vi-VN");
}

export default function NotificationsScreen() {
  const router = useRouter();

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [userId, setUserId] = useState<number | null>(
    null
  );

  const [busyId, setBusyId] = useState<number | null>(
    null
  );

  

  const loadNotifications = useCallback(
    async (showLoading = false) => {
      try {
        if (showLoading) {
          setLoading(true);
        }

        const currentUserId =
          await getCurrentUserId();

        if (!currentUserId) {
          router.replace("/login");
          return;
        }

        setUserId(currentUserId);

        const result =
          await getNotifications(currentUserId);

        setNotifications(result.notifications);
      } catch (error) {
        console.error(
          "Load notifications error:",
          error
        );

        if (showLoading) {
          Alert.alert(
            "Lỗi",
            "Không thể tải thông báo."
          );
        }
      } finally {
        if (showLoading) {
          setLoading(false);
        }

        setRefreshing(false);
      }
    },
    [router]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications(true);

      const interval = setInterval(() => {
        loadNotifications(false);
      }, 4000);

      return () => {
        clearInterval(interval);
      };
    }, [loadNotifications])
  );

  const unreadCount = useMemo(() => {
    return notifications.filter(
      (item) => !item.isRead
    ).length;
  }, [notifications]);

const handleNotificationPress = async (
  notification: Notification
) => {
  try {
    // Đánh dấu đã đọc
    if (!notification.isRead) {
      const currentUserId =
        await getCurrentUserId();

      if (currentUserId) {
        await markNotificationAsRead(
          notification.id,
          currentUserId
        );
      }
    }

    // Cập nhật trạng thái đã đọc trên UI
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id
          ? { ...item, isRead: true }
          : item
      )
    );

    // Không có nội dung liên quan
    if (!notification.targetId) {
      return;
    }

    switch (notification.type) {
      case "LIKE":
      case "COMMENT":
        // targetId = Post.id
        router.push(
          `/post/${notification.targetId}`
        );
        break;

      case "CONNECTION":
        // targetId = User.id
        router.push({
          pathname: "/students/[id]",
          params: {
            id: String(notification.targetId),
          },
        });
        break;

        case "MESSAGE":
      // targetId = Conversation.id
      router.push({
        pathname: "/chat/[id]",
        params: {
          id: String(notification.targetId),
        },
      });
      break;

      case "EVENT":
        // Chưa triển khai
        break;

      case "SCHOOL":
        // Chưa triển khai
        break;

      default:
        break;
    }
  } catch (error) {
    console.error(
      "Notification navigation error:",
      error
    );
  }
};

  const handleMarkAllRead = async () => {
    if (!userId || unreadCount === 0) {
      return;
    }

    try {
      setBusyId(-1);

      await markAllNotificationsAsRead(userId);

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          isRead: true,
        }))
      );
    } catch (error) {
      console.error(
        "Mark all notifications read error:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể đánh dấu tất cả thông báo."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (
    notification: Notification
  ) => {
    if (!userId) {
      return;
    }

    Alert.alert(
      "Xóa thông báo",
      "Bạn có chắc muốn xóa thông báo này?",
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              setBusyId(notification.id);

              await deleteNotification(
                notification.id,
                userId
              );

              setNotifications((current) =>
                current.filter(
                  (item) =>
                    item.id !== notification.id
                )
              );
            } catch (error) {
              console.error(
                "Delete notification error:",
                error
              );

              Alert.alert(
                "Lỗi",
                "Không thể xóa thông báo."
              );
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotifications(false);
  };

  if (loading) {
  return (
    <SafeAreaView
      style={styles.loadingContainer}
      edges={["top", "left", "right", "bottom"]}
    >
        <ActivityIndicator
          size="large"
          color="#2563EB"
        />

        <Text style={styles.loadingText}>
          Đang tải thông báo...
        </Text>
          </SafeAreaView>
  );
}

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top", "left", "right"]}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color="#111827"
          />
        </Pressable>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>
            Thông báo
          </Text>

          {unreadCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>
                {unreadCount}
              </Text>
            </View>
          )}
        </View>

        <Pressable
          style={[
            styles.readAllButton,
            unreadCount === 0 &&
              styles.readAllButtonDisabled,
          ]}
          disabled={
            unreadCount === 0 || busyId === -1
          }
          onPress={handleMarkAllRead}
        >
          {busyId === -1 ? (
            <ActivityIndicator
              size="small"
              color="#2563EB"
            />
          ) : (
            <Ionicons
              name="checkmark-done"
              size={23}
              color={
                unreadCount === 0
                  ? "#9CA3AF"
                  : "#2563EB"
              }
            />
          )}
        </Pressable>
      </View>

      {/* CONTENT */}
      <ScrollView
        contentContainerStyle={
          notifications.length === 0
            ? styles.emptyContent
            : styles.listContent
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#2563EB"]}
            tintColor="#2563EB"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="notifications-outline"
                size={42}
                color="#9CA3AF"
              />
            </View>

            <Text style={styles.emptyTitle}>
              Chưa có thông báo
            </Text>

            <Text style={styles.emptyText}>
              Các hoạt động mới sẽ được hiển thị
              tại đây.
            </Text>
          </View>
        ) : (
          notifications.map((notification) => {
            const icon =
              getNotificationIcon(
                notification.type
              );

            const isBusy =
              busyId === notification.id;

            return (
              <Pressable
                key={notification.id}
                style={[
                  styles.notificationItem,
                  !notification.isRead &&
                    styles.unreadItem,
                ]}
                onPress={() =>
                  handleNotificationPress(
                    notification
                  )
                }
              >
                {/* ICON */}
                <View
                  style={[
                    styles.iconContainer,
                    !notification.isRead &&
                      styles.unreadIconContainer,
                  ]}
                >
                  <Ionicons
                    name={icon.name}
                    size={22}
                    color="#2563EB"
                  />
                </View>

                {/* CONTENT */}
                <View style={styles.notificationContent}>
                  <View
                    style={
                      styles.notificationTitleRow
                    }
                  >
                    <Text
                      style={[
                        styles.notificationTitle,
                        !notification.isRead &&
                          styles.unreadTitle,
                      ]}
                      numberOfLines={1}
                    >
                      {notification.title}
                    </Text>

                    {!notification.isRead && (
                      <View
                        style={styles.unreadDot}
                      />
                    )}
                  </View>

                  <Text
                    style={styles.notificationMessage}
                  >
                    {notification.message}
                  </Text>

                  <Text style={styles.timeText}>
                    {formatTime(
                      notification.createdAt
                    )}
                  </Text>
                </View>

                {/* DELETE */}
                <Pressable
                  style={styles.deleteButton}
                  disabled={isBusy}
                  onPress={(event) => {
                    event.stopPropagation();
                    handleDelete(notification);
                  }}
                >
                  {isBusy ? (
                    <ActivityIndicator
                      size="small"
                      color="#9CA3AF"
                    />
                  ) : (
                    <Ionicons
                      name="close"
                      size={19}
                      color="#9CA3AF"
                    />
                  )}
                </Pressable>
              </Pressable>
            );
          })
        )}
      </ScrollView>
      </SafeAreaView>
);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F7FB",
  },

  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },

  header: {
    height: 64,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },

  headerTitleContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },

  headerBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
    paddingHorizontal: 6,
  },

  headerBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  readAllButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },

  readAllButtonDisabled: {
    opacity: 0.7,
  },

  listContent: {
    paddingVertical: 8,
  },

  notificationItem: {
    minHeight: 92,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF0F4",
  },

  unreadItem: {
    backgroundColor: "#EFF6FF",
  },

  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  unreadIconContainer: {
    backgroundColor: "#DBEAFE",
  },

  notificationContent: {
    flex: 1,
    minWidth: 0,
  },

  notificationTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  notificationTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },

  unreadTitle: {
    fontWeight: "700",
    color: "#111827",
  },

  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563EB",
    marginLeft: 8,
  },

  notificationMessage: {
    fontSize: 14,
    lineHeight: 20,
    color: "#4B5563",
    marginTop: 4,
  },

  timeText: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 5,
  },

  deleteButton: {
    width: 34,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
  },

  emptyContent: {
    flexGrow: 1,
    justifyContent: "center",
  },

  emptyContainer: {
    alignItems: "center",
    paddingHorizontal: 32,
  },

  emptyIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },

  emptyText: {
    textAlign: "center",
    fontSize: 14,
    lineHeight: 21,
    color: "#6B7280",
    marginTop: 8,
  },
});