import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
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
import {
  getNotificationSettings,
  isNotificationTypeEnabled,
} from "../services/notification-settings";

// Đồng bộ màu với màn hình Home UPT Life – Campus Hub.
const UPT = {
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  navy: "#103B63",
  navySoft: "#EAF1F7",
  jade: "#188978",
  mint: "#CDECE3",
  mintSoft: "#E6F5F1",
  gold: "#F7C554",
  goldSoft: "#FFF5D8",
  muted: "#718296",
  border: "#E5EBED",
  soft: "#EEF3F4",
  red: "#D95359",
} as const;

type IconName = keyof typeof Ionicons.glyphMap;
type ViewMode = "all" | "unread";

type NotificationAppearance = {
  icon: IconName;
  label: string;
  color: string;
  backgroundColor: string;
};

function getNotificationAppearance(
  type: NotificationType,
): NotificationAppearance {
  switch (type) {
    case "LIKE":
      return {
        icon: "heart",
        label: "Lượt thích",
        color: "#D95359",
        backgroundColor: "#FCECEF",
      };
    case "COMMENT":
      return {
        icon: "chatbubble-ellipses",
        label: "Bình luận",
        color: "#155E91",
        backgroundColor: "#EAF1F7",
      };
    case "MESSAGE":
      return {
        icon: "chatbubbles",
        label: "Tin nhắn",
        color: "#188978",
        backgroundColor: "#E6F5F1",
      };
    case "CONNECTION":
      return {
        icon: "people",
        label: "Kết nối",
        color: "#188978",
        backgroundColor: "#CDECE3",
      };
    case "EVENT":
      return {
        icon: "calendar",
        label: "Sự kiện",
        color: "#9A6905",
        backgroundColor: "#FFF0C8",
      };
    case "SCHOOL":
      return {
        icon: "school",
        label: "Nhà trường",
        color: "#155E91",
        backgroundColor: "#EAF1F7",
      };
    default:
      return {
        icon: "notifications",
        label: "UPT Life",
        color: "#103B63",
        backgroundColor: "#EEF3F4",
      };
  }
}

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diff < 60) return "Vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

export default function NotificationsScreen() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [loadError, setLoadError] = useState(false);

  const loadNotifications = useCallback(
    async (showLoading = false) => {
      try {
        if (showLoading) setLoading(true);
        setLoadError(false);

        const currentUserId = await getCurrentUserId();
        if (!currentUserId) {
          router.replace("/login");
          return;
        }
        setUserId(currentUserId);

        const [result, notificationSettings] = await Promise.all([
          getNotifications(currentUserId),
          getNotificationSettings(currentUserId),
        ]);

        // Giữ nguyên bộ lọc theo cài đặt thông báo của người dùng.
        const visible = result.notifications.filter((notification) =>
          isNotificationTypeEnabled(notification.type, notificationSettings),
        );
        setNotifications(visible);
      } catch (error) {
        console.error("Load notifications error:", error);
        if (showLoading) {
          setLoadError(true);
        }
      } finally {
        if (showLoading) setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  useFocusEffect(
    useCallback(() => {
      void loadNotifications(true);
      const interval = setInterval(() => {
        void loadNotifications(false);
      }, 4000);
      return () => clearInterval(interval);
    }, [loadNotifications]),
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  );
  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.isRead),
    [notifications],
  );
  const readNotifications = useMemo(
    () => notifications.filter((item) => item.isRead),
    [notifications],
  );

  const handleNotificationPress = async (notification: Notification) => {
    try {
      if (!notification.isRead) {
        const currentUserId = await getCurrentUserId();
        if (currentUserId) {
          await markNotificationAsRead(notification.id, currentUserId);
          setNotifications((current) =>
            current.map((item) =>
              item.id === notification.id ? { ...item, isRead: true } : item,
            ),
          );
        }
      }

      // Duy trì đúng các màn hình đích đang có của UPT Life.
      if (!notification.targetId) return;
      switch (notification.type) {
        case "LIKE":
        case "COMMENT":
          router.push(`/post/${notification.targetId}`);
          break;
        case "CONNECTION":
          router.push({
            pathname: "/students/[id]",
            params: { id: String(notification.targetId) },
          });
          break;
        case "MESSAGE":
          router.push({
            pathname: "/chat/[id]",
            params: { id: String(notification.targetId) },
          });
          break;
        case "EVENT":
        case "SCHOOL":
          // Chưa có Route tương ứng trong mã gốc; không tạo điều hướng giả.
          break;
        default:
          break;
      }
    } catch (error) {
      console.error("Notification navigation error:", error);
      Alert.alert("Không thể mở thông báo", "Vui lòng thử lại.");
    }
  };

  const handleMarkAllRead = async () => {
    if (!userId || unreadCount === 0 || busyId !== null) return;
    try {
      setBusyId(-1);
      await markAllNotificationsAsRead(userId);
      setNotifications((current) =>
        current.map((item) => ({ ...item, isRead: true })),
      );
    } catch (error) {
      console.error("Mark all notifications read error:", error);
      Alert.alert("Lỗi", "Không thể đánh dấu tất cả thông báo.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (notification: Notification) => {
    if (!userId || busyId !== null) return;
    Alert.alert("Xóa thông báo", "Bạn có chắc muốn xóa thông báo này?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            setBusyId(notification.id);
            await deleteNotification(notification.id, userId);
            setNotifications((current) =>
              current.filter((item) => item.id !== notification.id),
            );
          } catch (error) {
            console.error("Delete notification error:", error);
            Alert.alert("Lỗi", "Không thể xóa thông báo.");
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotifications(false);
  };

  const renderNotification = (notification: Notification) => {
    const appearance = getNotificationAppearance(notification.type);
    const isBusy = busyId === notification.id;
    const isUnread = !notification.isRead;

    return (
      <Pressable
        key={notification.id}
        style={({ pressed }) => [
          styles.notificationCard,
          isUnread && styles.notificationCardUnread,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${notification.title}. ${notification.message}`}
        onPress={() => void handleNotificationPress(notification)}
      >
        <View
          style={[
            styles.notificationIconBox,
            { backgroundColor: appearance.backgroundColor },
          ]}
        >
          <Ionicons name={appearance.icon} size={23} color={appearance.color} />
          {isUnread && <View style={styles.smallIndicator} />}
        </View>

        <View style={styles.notificationTextBlock}>
          <View style={styles.notificationMetaRow}>
            <Text
              style={[styles.typeLabel, { color: appearance.color }]}
              numberOfLines={1}
            >
              {appearance.label.toUpperCase()}
            </Text>
            <Text style={styles.timeText}>
              {formatTime(notification.createdAt)}
            </Text>
          </View>
          <Text
            style={[
              styles.notificationTitle,
              isUnread && styles.notificationTitleUnread,
            ]}
            numberOfLines={2}
          >
            {notification.title}
          </Text>
          <Text style={styles.notificationMessage} numberOfLines={3}>
            {notification.message}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && styles.deleteButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Xóa thông báo: ${notification.title}`}
          disabled={busyId !== null}
          onPress={(event) => {
            event.stopPropagation();
            handleDelete(notification);
          }}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color={UPT.muted} />
          ) : (
            <Ionicons name="close" size={17} color={UPT.muted} />
          )}
        </Pressable>
      </Pressable>
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.loadingContainer}
        edges={["top", "left", "right", "bottom"]}
      >
        <View style={styles.loadingBrand}>
          <Ionicons name="school-outline" color={UPT.navy} size={27} />
        </View>
        <ActivityIndicator size="large" color={UPT.jade} />
        <Text style={styles.loadingText}>Đang kết nối với UPT Life...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.topbar}>
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <Ionicons name="arrow-back" size={21} color={UPT.navy} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={styles.topbarTitle}>
            Thông báo<Text style={styles.topbarDot}>.</Text>
          </Text>
          <Text style={styles.topbarSubtitle}>KHÔNG GIAN SINH VIÊN</Text>
        </View>
        <Pressable
          style={[
            styles.markAllButton,
            unreadCount === 0 && styles.markAllButtonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Đánh dấu tất cả là đã đọc"
          disabled={unreadCount === 0 || busyId !== null}
          onPress={() => void handleMarkAllRead()}
        >
          {busyId === -1 ? (
            <ActivityIndicator size="small" color={UPT.navy} />
          ) : (
            <Ionicons
              name="checkmark-done"
              size={22}
              color={unreadCount === 0 ? UPT.muted : UPT.navy}
            />
          )}
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            colors={[UPT.jade]}
            tintColor={UPT.jade}
          />
        }
      >
        <View style={styles.summaryCard}>
          <View style={styles.summaryLabelRow}>
            <Ionicons name="radio-outline" size={15} color={UPT.gold} />
            <Text style={styles.summaryEyebrow}>TÍN HIỆU TỪ CỘNG ĐỒNG</Text>
          </View>
          <View style={styles.summaryMainRow}>
            <View style={styles.summaryTextColumn}>
              <Text style={styles.summaryTitle}>
                {unreadCount > 0
                  ? "Có điều mới\nđang chờ bạn."
                  : "Bạn đã bắt kịp\nnhịp sống UPT."}
              </Text>
              <Text style={styles.summaryDescription}>
                {unreadCount > 0
                  ? "Cập nhật những tương tác và kết nối quanh bạn."
                  : "Mọi thông báo đã được bạn xem qua."}
              </Text>
            </View>
            <View style={styles.summaryCounter}>
              <Text style={styles.summaryCounterNumber}>
                {unreadCount > 99 ? "99+" : unreadCount}
              </Text>
              <Text style={styles.summaryCounterLabel}>CHƯA ĐỌC</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionKicker}>02 / KẾT NỐI</Text>
            <Text style={styles.sectionTitle}>
              Nhịp sống UPT<Text style={styles.sectionTitleDot}>.</Text>
            </Text>
            <Text style={styles.sectionSubtitle}>
              Những hoạt động liên quan đến bạn
            </Text>
          </View>
        </View>

        <View style={styles.filterBar}>
          <Pressable
            style={[
              styles.filterTab,
              viewMode === "all" && styles.filterTabActive,
            ]}
            accessibilityRole="button"
            onPress={() => setViewMode("all")}
          >
            <Ionicons
              name="layers-outline"
              size={17}
              color={viewMode === "all" ? UPT.white : UPT.muted}
            />
            <Text
              style={[
                styles.filterText,
                viewMode === "all" && styles.filterTextActive,
              ]}
            >
              Tất cả
            </Text>
            <View
              style={[
                styles.countPill,
                viewMode === "all" && styles.countPillActive,
              ]}
            >
              <Text
                style={[
                  styles.countPillText,
                  viewMode === "all" && styles.countPillTextActive,
                ]}
              >
                {notifications.length}
              </Text>
            </View>
          </Pressable>
          <Pressable
            style={[
              styles.filterTab,
              viewMode === "unread" && styles.filterTabActive,
            ]}
            accessibilityRole="button"
            onPress={() => setViewMode("unread")}
          >
            <Ionicons
              name="mail-unread-outline"
              size={17}
              color={viewMode === "unread" ? UPT.white : UPT.muted}
            />
            <Text
              style={[
                styles.filterText,
                viewMode === "unread" && styles.filterTextActive,
              ]}
            >
              Chưa đọc
            </Text>
            {unreadCount > 0 && (
              <View
                style={[
                  styles.countPill,
                  viewMode === "unread" && styles.countPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.countPillText,
                    viewMode === "unread" && styles.countPillTextActive,
                  ]}
                >
                  {unreadCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>

        {loadError && notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="cloud-offline-outline"
                size={30}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.emptyTitle}>Chưa thể tải thông báo</Text>
            <Text style={styles.emptyDescription}>
              Kiểm tra kết nối mạng, sau đó thử tải lại.
            </Text>
            <Pressable
              style={styles.emptyButton}
              onPress={() => void loadNotifications(true)}
            >
              <Ionicons name="refresh" size={17} color={UPT.white} />
              <Text style={styles.emptyButtonText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : notifications.length === 0 ||
          (viewMode === "unread" && unreadCount === 0) ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name={
                  viewMode === "unread"
                    ? "checkmark-done-outline"
                    : "notifications-outline"
                }
                size={30}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {viewMode === "unread"
                ? "Bạn đã xem hết tin mới"
                : "Chưa có thông báo nào"}
            </Text>
            <Text style={styles.emptyDescription}>
              {viewMode === "unread"
                ? "Những thông báo mới sẽ xuất hiện ở đây."
                : "Khi có tương tác, tin nhắn hoặc lời mời kết nối, UPT Life sẽ thông báo cho bạn."}
            </Text>
            {viewMode === "unread" && notifications.length > 0 && (
              <Pressable
                style={styles.emptyButton}
                onPress={() => setViewMode("all")}
              >
                <Ionicons name="layers-outline" size={17} color={UPT.white} />
                <Text style={styles.emptyButtonText}>Xem tất cả</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View>
            {unreadNotifications.length > 0 && (
              <View>
                <View style={styles.groupLabelRow}>
                  <View style={styles.groupDot} />
                  <Text style={styles.groupLabel}>CHƯA ĐỌC</Text>
                  <View style={styles.groupLine} />
                </View>
                {unreadNotifications.map(renderNotification)}
              </View>
            )}
            {viewMode === "all" && readNotifications.length > 0 && (
              <View>
                <View style={styles.groupLabelRow}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    color={UPT.muted}
                    size={15}
                  />
                  <Text style={[styles.groupLabel, styles.groupLabelMuted]}>
                    ĐÃ XEM
                  </Text>
                  <View style={styles.groupLine} />
                </View>
                {readNotifications.map(renderNotification)}
              </View>
            )}
          </View>
        )}
        <View style={styles.footer}>
          <Ionicons name="heart-outline" size={14} color={UPT.jade} />
          <Text style={styles.footerText}>
            Kết nối mỗi ngày, gần nhau hơn tại UPT
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  loadingContainer: {
    flex: 1,
    backgroundColor: UPT.paper,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingBrand: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 25,
  },
  loadingText: {
    marginTop: 15,
    color: UPT.muted,
    fontSize: 13,
    fontWeight: "600",
  },

  topbar: {
    height: 73,
    paddingHorizontal: 16,
    backgroundColor: UPT.white,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: UPT.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
  titleWrap: { flex: 1, marginLeft: 13 },
  topbarTitle: {
    color: UPT.navy,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  topbarDot: { color: UPT.jade },
  topbarSubtitle: {
    color: UPT.muted,
    fontWeight: "800",
    fontSize: 9,
    letterSpacing: 1.2,
    marginTop: 2,
  },
  markAllButton: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  markAllButtonDisabled: { backgroundColor: UPT.soft },

  scrollContent: { paddingHorizontal: 16, paddingBottom: 32, flexGrow: 1 },
  summaryCard: {
    marginTop: 15,
    backgroundColor: UPT.navy,
    borderRadius: 23,
    paddingHorizontal: 18,
    paddingTop: 17,
    paddingBottom: 19,
  },
  summaryLabelRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  summaryEyebrow: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
    color: "#DCE9F1",
  },
  summaryMainRow: {
    marginTop: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  summaryTextColumn: { flex: 1 },
  summaryTitle: {
    color: UPT.white,
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 27,
    letterSpacing: -0.45,
  },
  summaryDescription: {
    color: "#D3E3ED",
    marginTop: 8,
    fontSize: 11.5,
    lineHeight: 17,
  },
  summaryCounter: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryCounterNumber: {
    color: UPT.navy,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -1,
  },
  summaryCounterLabel: {
    color: UPT.navy,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.7,
    marginTop: 1,
  },

  sectionHeader: { marginTop: 23, marginBottom: 14 },
  sectionKicker: {
    fontSize: 10,
    fontWeight: "900",
    color: UPT.jade,
    letterSpacing: 1.6,
  },
  sectionTitle: {
    marginTop: 5,
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.7,
    color: UPT.ink,
  },
  sectionTitleDot: { color: UPT.jade },
  sectionSubtitle: { marginTop: 4, color: UPT.muted, fontSize: 12 },

  filterBar: {
    flexDirection: "row",
    backgroundColor: "#EAF0F0",
    borderRadius: 18,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  filterTab: {
    flex: 1,
    borderRadius: 14,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  filterTabActive: { backgroundColor: UPT.navy },
  filterText: { color: UPT.muted, fontSize: 12, fontWeight: "800" },
  filterTextActive: { color: UPT.white },
  countPill: {
    minWidth: 21,
    height: 21,
    borderRadius: 11,
    paddingHorizontal: 5,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
  },
  countPillActive: { backgroundColor: "#315E80" },
  countPillText: { color: UPT.navy, fontSize: 10, fontWeight: "900" },
  countPillTextActive: { color: UPT.white },

  groupLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  groupDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: UPT.jade },
  groupLabel: {
    color: UPT.jade,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  groupLabelMuted: { color: UPT.muted },
  groupLine: { flex: 1, height: 1, backgroundColor: UPT.border },

  notificationCard: {
    minHeight: 114,
    backgroundColor: UPT.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 12,
    paddingVertical: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  notificationCardUnread: {
    borderColor: "#C8E8E0",
    backgroundColor: "#F8FCFA",
  },
  notificationIconBox: {
    width: 47,
    height: 47,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  smallIndicator: {
    position: "absolute",
    width: 9,
    height: 9,
    borderRadius: 5,
    right: -2,
    top: -2,
    backgroundColor: UPT.jade,
    borderWidth: 2,
    borderColor: UPT.white,
  },
  notificationTextBlock: { flex: 1, minWidth: 0 },
  notificationMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginBottom: 6,
  },
  typeLabel: {
    flexShrink: 1,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  timeText: { color: UPT.muted, fontSize: 10, flexShrink: 0 },
  notificationTitle: {
    color: UPT.ink,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 19,
  },
  notificationTitleUnread: { fontWeight: "900", color: UPT.navy },
  notificationMessage: {
    color: "#617487",
    fontSize: 12.5,
    lineHeight: 19,
    marginTop: 5,
  },
  deleteButton: {
    width: 28,
    height: 28,
    borderRadius: 10,
    marginLeft: 6,
    marginTop: -3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.soft,
  },
  deleteButtonPressed: { backgroundColor: "#DBE4E8" },

  emptyCard: {
    paddingVertical: 36,
    paddingHorizontal: 24,
    borderRadius: 23,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    alignItems: "center",
    marginTop: 17,
  },
  emptyIcon: {
    height: 72,
    width: 72,
    borderRadius: 23,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    color: UPT.ink,
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  emptyDescription: {
    color: UPT.muted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 7,
  },
  emptyButton: {
    marginTop: 18,
    backgroundColor: UPT.jade,
    height: 43,
    paddingHorizontal: 17,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  emptyButtonText: { color: UPT.white, fontSize: 12.5, fontWeight: "900" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 26,
    gap: 6,
  },
  footerText: { color: UPT.muted, fontSize: 11, textAlign: "center" },
});
