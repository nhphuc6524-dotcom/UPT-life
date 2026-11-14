import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getCurrentUserId } from "../services/auth";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getNotificationSettings,
  saveNotificationSettings,
  type NotificationSettings,
} from "../services/notification-settings";

// Hệ thiết kế UPT Life – Campus Hub, thống nhất với Trang chủ và Cài đặt.
const UPT = {
  navy: "#103B63",
  navySoft: "#1E567E",
  jade: "#188978",
  mint: "#CDECE3",
  gold: "#F7C554",
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  muted: "#718296",
  border: "#E5EBED",
  mist: "#EEF3F4",
  red: "#C94C55",
};

type Tone = "navy" | "jade" | "gold";

type SettingSwitchProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
  tone?: Tone;
  last?: boolean;
};

function tonePalette(tone: Tone) {
  if (tone === "jade") return { bg: "#E4F4EE", color: UPT.jade };
  if (tone === "gold") return { bg: "#FFF4D4", color: "#98701D" };
  return { bg: UPT.mist, color: UPT.navy };
}

function SettingSwitch({
  icon,
  title,
  subtitle,
  value,
  disabled = false,
  onValueChange,
  tone = "navy",
  last = false,
}: SettingSwitchProps) {
  const palette = tonePalette(tone);
  return (
    <View
      style={[
        styles.settingRow,
        !last && styles.settingDivider,
        disabled && styles.settingDisabled,
      ]}
    >
      <View style={[styles.settingIcon, { backgroundColor: palette.bg }]}>
        <Ionicons name={icon} size={20} color={palette.color} />
      </View>
      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityHint={subtitle}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: "#DCE4E6", true: UPT.mint }}
        thumbColor={value ? UPT.jade : "#FFFFFF"}
        ios_backgroundColor="#DCE4E6"
      />
    </View>
  );
}

function SectionHeading({
  icon,
  title,
  detail,
  tone = "navy",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail?: string;
  tone?: Tone;
}) {
  const palette = tonePalette(tone);
  return (
    <View style={styles.sectionHeading}>
      <View
        style={[styles.sectionHeadingIcon, { backgroundColor: palette.bg }]}
      >
        <Ionicons name={icon} size={16} color={palette.color} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {detail ? <Text style={styles.sectionDetail}>{detail}</Text> : null}
    </View>
  );
}

export default function NotificationSettingsScreen() {
  const [userId, setUserId] = useState<number | null>(null);
  const [settings, setSettings] = useState<NotificationSettings>({
    ...DEFAULT_NOTIFICATION_SETTINGS,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetVisible, setResetVisible] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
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
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSettings();
    }, [loadSettings]),
  );

  const updateSetting = async (
    key: keyof NotificationSettings,
    value: boolean,
  ) => {
    if (!userId || saving) return;
    const previous = settings;
    const next: NotificationSettings = { ...previous, [key]: value };
    setSettings(next);
    setSaving(true);
    try {
      await saveNotificationSettings(userId, next);
    } catch (error) {
      console.error("SAVE NOTIFICATION SETTINGS ERROR:", error);
      setSettings(previous);
      Alert.alert(
        "Không thể lưu",
        "Không thể cập nhật thông báo. Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!userId || saving) return;
    const previous = settings;
    const defaults: NotificationSettings = { ...DEFAULT_NOTIFICATION_SETTINGS };
    setResetVisible(false);
    setSaving(true);
    setSettings(defaults);
    try {
      await saveNotificationSettings(userId, defaults);
    } catch (error) {
      console.error("RESET NOTIFICATION SETTINGS ERROR:", error);
      setSettings(previous);
      Alert.alert(
        "Không thể khôi phục",
        "Cài đặt cũ đã được giữ lại. Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  };

  const activeCategories = useMemo(() => {
    const categories: (keyof NotificationSettings)[] = [
      "likes",
      "comments",
      "connections",
      "messages",
      "events",
      "school",
    ];
    return categories.filter((key) => settings[key]).length;
  }, [settings]);

  if (loading) {
    return (
      <SafeAreaView style={styles.centerScreen} edges={["top", "bottom"]}>
        <ActivityIndicator size="large" color={UPT.navy} />
        <Text style={styles.loadingText}>Đang tải cài đặt thông báo...</Text>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.centerScreen} edges={["top", "bottom"]}>
        <View style={styles.errorIcon}>
          <Ionicons name="cloud-offline-outline" size={30} color={UPT.navy} />
        </View>
        <Text style={styles.errorTitle}>Chưa tải được cài đặt</Text>
        <Text style={styles.errorText}>Kiểm tra kết nối rồi thử lại nhé.</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => void loadSettings()}
        >
          <Ionicons name="refresh-outline" size={18} color={UPT.white} />
          <Text style={styles.retryText}>Thử lại</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.backTextButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>Quay lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const detailDisabled = !settings.enabled;
  const sectionDisabled = detailDisabled || saving;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* Header dùng chung bộ màu Campus Hub */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.75}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={21} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerEyebrow}>UPT LIFE · TÀI KHOẢN</Text>
            <Text style={styles.headerTitle}>Cài đặt thông báo</Text>
          </View>
          <TouchableOpacity
            style={[styles.resetHeaderButton, saving && styles.faded]}
            onPress={() => setResetVisible(true)}
            disabled={saving || !userId}
            accessibilityRole="button"
            accessibilityLabel="Khôi phục cài đặt mặc định"
          >
            {saving ? (
              <ActivityIndicator size="small" color={UPT.navy} />
            ) : (
              <Ionicons name="refresh-outline" size={20} color={UPT.navy} />
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Banner ngắn để các mục lựa chọn vẫn xuất hiện sớm trên Android */}
          <View style={styles.hero}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroEmblem}>
                <Ionicons
                  name="notifications-outline"
                  size={23}
                  color={UPT.navy}
                />
              </View>
              <View style={styles.heroStatus}>
                <View
                  style={[
                    styles.statusDot,
                    !settings.enabled && styles.statusDotOff,
                  ]}
                />
                <Text style={styles.heroStatusText}>
                  {settings.enabled ? "Đang bật" : "Đang tắt"}
                </Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>Điều gì quan trọng với bạn?</Text>
            <Text style={styles.heroDescription}>
              Chọn những cập nhật bạn muốn theo dõi trong cộng đồng sinh viên
              UPT.
            </Text>
            <View style={styles.heroFooter}>
              <Ionicons name="options-outline" size={15} color={UPT.gold} />
              <Text style={styles.heroFooterText}>
                {settings.enabled
                  ? `${activeCategories}/6 loại thông báo đang bật`
                  : "Tất cả thông báo đang tắt"}
              </Text>
            </View>
          </View>

          <SectionHeading
            icon="settings-outline"
            title="Tùy chọn chung"
            detail="01"
          />
          <View style={styles.card}>
            <SettingSwitch
              icon="notifications"
              title="Cho phép thông báo"
              subtitle="Bật hoặc tắt toàn bộ thông báo trong ứng dụng"
              value={settings.enabled}
              disabled={saving}
              onValueChange={(value) => void updateSetting("enabled", value)}
              tone="navy"
              last
            />
          </View>

          <SectionHeading
            icon="heart-outline"
            title="Tương tác bài viết"
            detail="02"
            tone="gold"
          />
          <View style={[styles.card, sectionDisabled && styles.cardDimmed]}>
            <SettingSwitch
              icon="heart-outline"
              title="Lượt thích"
              subtitle="Có người thích bài viết của bạn"
              value={settings.likes}
              disabled={sectionDisabled}
              onValueChange={(value) => void updateSetting("likes", value)}
              tone="gold"
            />
            <SettingSwitch
              icon="chatbubble-outline"
              title="Bình luận"
              subtitle="Bài viết của bạn có bình luận mới"
              value={settings.comments}
              disabled={sectionDisabled}
              onValueChange={(value) => void updateSetting("comments", value)}
              tone="jade"
              last
            />
          </View>

          <SectionHeading
            icon="people-outline"
            title="Kết nối & trò chuyện"
            detail="03"
            tone="jade"
          />
          <View style={[styles.card, sectionDisabled && styles.cardDimmed]}>
            <SettingSwitch
              icon="people-outline"
              title="Lời mời kết nối"
              subtitle="Lời mời và cập nhật kết nối sinh viên"
              value={settings.connections}
              disabled={sectionDisabled}
              onValueChange={(value) =>
                void updateSetting("connections", value)
              }
              tone="jade"
            />
            <SettingSwitch
              icon="chatbubbles-outline"
              title="Tin nhắn mới"
              subtitle="Khi bạn nhận được tin nhắn mới"
              value={settings.messages}
              disabled={sectionDisabled}
              onValueChange={(value) => void updateSetting("messages", value)}
              tone="navy"
              last
            />
          </View>

          <SectionHeading
            icon="school-outline"
            title="Nhà trường & sự kiện"
            detail="04"
            tone="gold"
          />
          <View style={[styles.card, sectionDisabled && styles.cardDimmed]}>
            <SettingSwitch
              icon="calendar-outline"
              title="Sự kiện"
              subtitle="Hoạt động và sự kiện dành cho sinh viên"
              value={settings.events}
              disabled={sectionDisabled}
              onValueChange={(value) => void updateSetting("events", value)}
              tone="gold"
            />
            <SettingSwitch
              icon="school-outline"
              title="Thông báo từ trường"
              subtitle="Tin tức và thông báo chính thức từ UPT"
              value={settings.school}
              disabled={sectionDisabled}
              onValueChange={(value) => void updateSetting("school", value)}
              tone="navy"
              last
            />
          </View>

          <SectionHeading
            icon="albums-outline"
            title="Quản lý thông báo"
            detail="05"
          />
          <TouchableOpacity
            style={styles.openNotifications}
            activeOpacity={0.75}
            onPress={() => router.push("/notifications")}
          >
            <View style={[styles.settingIcon, styles.openNotificationsIcon]}>
              <Ionicons name="list-outline" size={20} color={UPT.navy} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Trung tâm thông báo</Text>
              <Text style={styles.settingSubtitle}>
                Xem, đánh dấu đã đọc và xóa thông báo
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={UPT.muted} />
          </TouchableOpacity>

          <View style={styles.note}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={UPT.jade}
            />
            <Text style={styles.noteText}>
              Cài đặt được lưu tự động cho tài khoản của bạn trên thiết bị này.
              {saving ? " Đang lưu thay đổi..." : ""}
            </Text>
          </View>
          <Text style={styles.footerBrand}>UPT LIFE · CAMPUS HUB</Text>
        </ScrollView>

        {/* Bottom sheet xác nhận, đồng bộ các menu còn lại */}
        <Modal
          visible={resetVisible}
          transparent
          animationType="slide"
          onRequestClose={() => !saving && setResetVisible(false)}
        >
          <View style={styles.modalRoot}>
            <Pressable
              style={styles.modalBackdrop}
              onPress={() => !saving && setResetVisible(false)}
            />
            <View style={styles.modalSheet}>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetIcon}>
                <Ionicons name="refresh-outline" size={25} color={UPT.navy} />
              </View>
              <Text style={styles.sheetTitle}>Khôi phục cài đặt?</Text>
              <Text style={styles.sheetDescription}>
                Các tùy chọn thông báo sẽ trở về cấu hình mặc định của UPT Life.
              </Text>
              <TouchableOpacity
                style={styles.sheetPrimaryButton}
                onPress={() => void handleReset()}
                disabled={saving}
              >
                <Text style={styles.sheetPrimaryText}>Khôi phục mặc định</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.sheetCancelButton}
                onPress={() => setResetVisible(false)}
                disabled={saving}
              >
                <Text style={styles.sheetCancelText}>Để sau</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  centerScreen: {
    flex: 1,
    backgroundColor: UPT.paper,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  loadingText: { fontSize: 13, marginTop: 12, color: UPT.muted },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: UPT.ink,
    marginTop: 14,
  },
  errorText: {
    fontSize: 13,
    color: UPT.muted,
    marginTop: 6,
    textAlign: "center",
  },
  retryButton: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginTop: 19,
    backgroundColor: UPT.navy,
    paddingHorizontal: 20,
    height: 44,
    borderRadius: 13,
  },
  retryText: { fontSize: 13, fontWeight: "800", color: UPT.white },
  backTextButton: { marginTop: 12, padding: 8 },
  backText: { fontSize: 13, color: UPT.navy, fontWeight: "700" },

  header: {
    minHeight: 70,
    backgroundColor: UPT.navy,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.navySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  headerInfo: { flex: 1, minWidth: 0, marginHorizontal: 12 },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.gold,
    letterSpacing: 1.15,
  },
  headerTitle: {
    fontSize: 17,
    color: UPT.white,
    fontWeight: "900",
    marginTop: 3,
  },
  resetHeaderButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    justifyContent: "center",
    alignItems: "center",
  },
  faded: { opacity: 0.6 },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 36 },

  hero: {
    borderRadius: 20,
    backgroundColor: UPT.navySoft,
    padding: 18,
    marginBottom: 5,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroEmblem: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  heroStatus: {
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: "rgba(255,255,255,0.13)",
    flexDirection: "row",
    alignItems: "center",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.mint,
    marginRight: 6,
  },
  statusDotOff: { backgroundColor: "#C7CDD1" },
  heroStatusText: { fontSize: 11, color: UPT.white, fontWeight: "700" },
  heroTitle: {
    color: UPT.white,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 13,
  },
  heroDescription: {
    color: "#D9EBF1",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 6,
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 13,
    gap: 6,
  },
  heroFooterText: { fontSize: 11, fontWeight: "700", color: UPT.gold },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 9,
  },
  sectionHeadingIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  sectionTitle: { flex: 1, fontSize: 14, color: UPT.ink, fontWeight: "900" },
  sectionDetail: { fontSize: 11, color: UPT.muted, fontWeight: "700" },

  card: {
    backgroundColor: UPT.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 13,
  },
  cardDimmed: { opacity: 0.52 },
  settingRow: {
    minHeight: 75,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  settingDivider: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  settingDisabled: { opacity: 0.7 },
  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  settingContent: { flex: 1, minWidth: 0, marginLeft: 11, marginRight: 6 },
  settingTitle: { fontSize: 13, fontWeight: "800", color: UPT.ink },
  settingSubtitle: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: UPT.muted,
  },
  openNotifications: {
    backgroundColor: UPT.white,
    borderRadius: 17,
    minHeight: 75,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: UPT.border,
  },
  openNotificationsIcon: { backgroundColor: UPT.mist },
  note: {
    marginTop: 17,
    backgroundColor: "#E4F4EE",
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  noteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 18,
    color: UPT.navy,
    marginLeft: 9,
  },
  footerBrand: {
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: "700",
    textAlign: "center",
    color: UPT.muted,
    marginTop: 21,
  },

  modalRoot: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10,26,41,0.48)",
  },
  modalSheet: {
    backgroundColor: UPT.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 11,
    paddingBottom: 30,
    alignItems: "center",
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#D5DFE0",
    marginBottom: 20,
  },
  sheetIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: UPT.ink,
    marginTop: 13,
  },
  sheetDescription: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    color: UPT.muted,
    textAlign: "center",
    marginBottom: 18,
  },
  sheetPrimaryButton: {
    backgroundColor: UPT.navy,
    borderRadius: 13,
    height: 49,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  sheetPrimaryText: { color: UPT.white, fontSize: 14, fontWeight: "800" },
  sheetCancelButton: {
    height: 45,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetCancelText: { color: UPT.muted, fontSize: 13, fontWeight: "700" },
});
