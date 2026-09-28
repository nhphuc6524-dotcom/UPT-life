import { Ionicons } from "@expo/vector-icons";

import { router, Stack, useFocusEffect } from "expo-router";

import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

import { getCurrentUserId } from "../services/auth";

import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getNotificationSettings,
  NotificationSettings,
  saveNotificationSettings,
} from "../services/notification-settings";

// ============================================================
// SCREEN
// ============================================================

export default function NotificationSettingsScreen() {
  const [userId, setUserId] = useState<number | null>(null);

  const [settings, setSettings] = useState<NotificationSettings>({
    ...DEFAULT_NOTIFICATION_SETTINGS,
  });

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  // ============================================================
  // LOAD
  // ============================================================

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        router.replace("/login");

        return;
      }

      setUserId(currentUserId);

      const data = await getNotificationSettings(currentUserId);

      setSettings(data);
    } catch (error) {
      console.error("LOAD NOTIFICATION SETTINGS ERROR:", error);

      Alert.alert("Lỗi", "Không thể tải cài đặt thông báo.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings]),
  );

  // ============================================================
  // UPDATE
  // ============================================================

  const updateSetting = async (
    key: keyof NotificationSettings,
    value: boolean,
  ) => {
    if (!userId || saving) {
      return;
    }

    const previous = settings;

    const next: NotificationSettings = {
      ...settings,
      [key]: value,
    };

    setSettings(next);

    try {
      setSaving(true);

      await saveNotificationSettings(userId, next);
    } catch (error) {
      console.error("SAVE NOTIFICATION SETTINGS ERROR:", error);

      setSettings(previous);

      Alert.alert("Lỗi", "Không thể lưu cài đặt thông báo.");
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // RESET
  // ============================================================

  const handleReset = () => {
    if (!userId) {
      return;
    }

    Alert.alert("Khôi phục mặc định", "Bạn muốn bật lại tất cả thông báo?", [
      {
        text: "Hủy",
        style: "cancel",
      },

      {
        text: "Khôi phục",

        onPress: async () => {
          try {
            const defaults = {
              ...DEFAULT_NOTIFICATION_SETTINGS,
            };

            setSettings(defaults);

            await saveNotificationSettings(userId, defaults);
          } catch (error) {
            console.error("RESET NOTIFICATION SETTINGS ERROR:", error);

            Alert.alert("Lỗi", "Không thể khôi phục cài đặt.");
          }
        },
      },
    ]);
  };

  // ============================================================
  // LOADING
  // ============================================================

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />

          <Text style={styles.loadingText}>Đang tải cài đặt...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ============================================================
  // UI
  // ============================================================

  const detailDisabled = !settings.enabled;

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Cài đặt thông báo</Text>

          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={handleReset}
          >
            <Ionicons name="refresh-outline" size={21} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* HERO */}

          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons
                name="notifications-outline"
                size={30}
                color={COLORS.primary}
              />
            </View>

            <View style={styles.heroContent}>
              <Text style={styles.heroTitle}>Thông báo UPT Life</Text>

              <Text style={styles.heroText}>
                Chọn những hoạt động bạn muốn nhận thông báo.
              </Text>
            </View>
          </View>

          {/* MASTER */}

          <Text style={styles.sectionTitle}>Chung</Text>

          <View style={styles.card}>
            <SettingSwitch
              icon="notifications"
              title="Cho phép thông báo"
              subtitle="Bật hoặc tắt toàn bộ thông báo trong ứng dụng"
              value={settings.enabled}
              disabled={saving}
              onValueChange={(value) => updateSetting("enabled", value)}
              last
            />
          </View>

          {/* ACTIVITY */}

          <Text style={styles.sectionTitle}>Hoạt động</Text>

          <View style={[styles.card, detailDisabled && styles.disabledCard]}>
            <SettingSwitch
              icon="heart-outline"
              title="Lượt thích"
              subtitle="Khi có người thích bài viết của bạn"
              value={settings.likes}
              disabled={detailDisabled || saving}
              onValueChange={(value) => updateSetting("likes", value)}
            />

            <SettingSwitch
              icon="chatbubble-outline"
              title="Bình luận"
              subtitle="Khi có bình luận mới trên bài viết của bạn"
              value={settings.comments}
              disabled={detailDisabled || saving}
              onValueChange={(value) => updateSetting("comments", value)}
            />

            <SettingSwitch
              icon="people-outline"
              title="Kết nối"
              subtitle="Lời mời và hoạt động kết nối sinh viên"
              value={settings.connections}
              disabled={detailDisabled || saving}
              onValueChange={(value) => updateSetting("connections", value)}
              last
            />
          </View>

          {/* COMMUNICATION */}

          <Text style={styles.sectionTitle}>Tin nhắn</Text>

          <View style={[styles.card, detailDisabled && styles.disabledCard]}>
            <SettingSwitch
              icon="chatbubble-ellipses-outline"
              title="Tin nhắn mới"
              subtitle="Khi bạn nhận được tin nhắn mới"
              value={settings.messages}
              disabled={detailDisabled || saving}
              onValueChange={(value) => updateSetting("messages", value)}
              last
            />
          </View>

          {/* UNIVERSITY */}

          <Text style={styles.sectionTitle}>Trường học</Text>

          <View style={[styles.card, detailDisabled && styles.disabledCard]}>
            <SettingSwitch
              icon="calendar-outline"
              title="Sự kiện"
              subtitle="Thông báo về các sự kiện và hoạt động"
              value={settings.events}
              disabled={detailDisabled || saving}
              onValueChange={(value) => updateSetting("events", value)}
            />

            <SettingSwitch
              icon="school-outline"
              title="Thông báo từ trường"
              subtitle="Tin tức và thông báo chính thức từ UPT"
              value={settings.school}
              disabled={detailDisabled || saving}
              onValueChange={(value) => updateSetting("school", value)}
              last
            />
          </View>

          {/* OPEN NOTIFICATIONS */}

          <Text style={styles.sectionTitle}>Quản lý</Text>

          <TouchableOpacity
            style={styles.openNotifications}
            activeOpacity={0.8}
            onPress={() => router.push("/notifications")}
          >
            <View style={styles.settingIcon}>
              <Ionicons name="list-outline" size={20} color={COLORS.primary} />
            </View>

            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Xem tất cả thông báo</Text>

              <Text style={styles.settingSubtitle}>
                Xem, đánh dấu đã đọc hoặc xóa thông báo
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={19} color="#9CA3AF" />
          </TouchableOpacity>

          <View style={styles.note}>
            <Ionicons
              name="information-circle-outline"
              size={19}
              color={COLORS.primary}
            />

            <Text style={styles.noteText}>
              Các thay đổi được lưu tự động cho tài khoản đang đăng nhập trên
              thiết bị này.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

// ============================================================
// SWITCH ITEM
// ============================================================

function SettingSwitch({
  icon,
  title,
  subtitle,
  value,
  disabled = false,
  onValueChange,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;

  title: string;
  subtitle: string;

  value: boolean;

  disabled?: boolean;

  onValueChange: (value: boolean) => void;

  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.settingRow,

        !last && styles.settingBorder,

        disabled && styles.settingDisabled,
      ]}
    >
      <View style={styles.settingIcon}>
        <Ionicons name={icon} size={20} color={COLORS.primary} />
      </View>

      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>{title}</Text>

        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>

      <Switch value={value} disabled={disabled} onValueChange={onValueChange} />
    </View>
  );
}

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: COLORS.textSecondary,
  },

  header: {
    height: 60,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
  },

  content: {
    padding: 16,
    paddingBottom: 45,
  },

  hero: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  heroContent: {
    flex: 1,
    marginLeft: 13,
  },

  heroTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
  },

  heroText: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },

  sectionTitle: {
    marginTop: 21,
    marginBottom: 9,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  card: {
    borderRadius: 17,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },

  disabledCard: {
    opacity: 0.55,
  },

  settingRow: {
    minHeight: 74,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  settingBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  settingDisabled: {
    opacity: 0.7,
  },

  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  settingContent: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
  },

  settingTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },

  settingSubtitle: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 15,
    color: COLORS.textSecondary,
  },

  openNotifications: {
    minHeight: 74,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
  },

  note: {
    marginTop: 18,
    padding: 13,
    borderRadius: 14,
    flexDirection: "row",
    backgroundColor: COLORS.primaryLight,
  },

  noteText: {
    flex: 1,
    marginLeft: 9,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
});
