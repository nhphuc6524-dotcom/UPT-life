import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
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

import {
  getPrivacySettings,
  type PrivacySettings,
  updatePrivacySettings,
} from "../services/api";
import { getAuthSession } from "../services/auth";

// Bộ nhận diện UPT Life Campus Hub: thống nhất với Cài đặt và Bảo mật.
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
};

type Tone = "navy" | "jade" | "gold";

type BooleanPrivacyKey =
  | "showOnlineStatus"
  | "allowMessages"
  | "allowConnectionRequests";

const DEFAULT_SETTINGS: PrivacySettings = {
  showOnlineStatus: true,
  allowMessages: true,
  allowConnectionRequests: true,
  defaultPostPrivacy: "PUBLIC",
};

function toneColors(tone: Tone) {
  if (tone === "jade") return { bg: "#E4F4EE", color: UPT.jade };
  if (tone === "gold") return { bg: "#FFF4D4", color: "#98701D" };
  return { bg: UPT.mist, color: UPT.navy };
}

function SectionHeading({
  icon,
  title,
  tone = "navy",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  tone?: Tone;
}) {
  const palette = toneColors(tone);
  return (
    <View style={styles.sectionHeading}>
      <View
        style={[styles.sectionHeadingIcon, { backgroundColor: palette.bg }]}
      >
        <Ionicons name={icon} size={17} color={palette.color} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function PrivacySwitch({
  icon,
  title,
  description,
  value,
  disabled,
  onChange,
  tone = "navy",
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  value: boolean;
  disabled: boolean;
  onChange: (nextValue: boolean) => void;
  tone?: Tone;
  last?: boolean;
}) {
  const palette = toneColors(tone);
  return (
    <View style={[styles.settingRow, !last && styles.rowDivider]}>
      <View style={[styles.settingIcon, { backgroundColor: palette.bg }]}>
        <Ionicons name={icon} size={20} color={palette.color} />
      </View>
      <View style={styles.settingInfo}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingDescription}>{description}</Text>
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityHint={description}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: "#DCE4E6", true: UPT.mint }}
        thumbColor={value ? UPT.jade : UPT.white}
        ios_backgroundColor="#DCE4E6"
      />
    </View>
  );
}

export default function PrivacySettingsScreen() {
  const [settings, setSettings] = useState<PrivacySettings>({
    ...DEFAULT_SETTINGS,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [savingKey, setSavingKey] = useState<keyof PrivacySettings | null>(
    null,
  );
  const [privacyPickerVisible, setPrivacyPickerVisible] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);

      const session = await getAuthSession();
      if (!session?.token) {
        router.replace("/login");
        return;
      }

      const data = await getPrivacySettings(session.token);
      setSettings(data);
    } catch (error) {
      console.error("LOAD PRIVACY SETTINGS ERROR:", error);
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

  const updateSetting = async <K extends keyof PrivacySettings>(
    key: K,
    value: PrivacySettings[K],
  ) => {
    if (savingKey) return;

    const previous = settings;
    const next: PrivacySettings = { ...settings, [key]: value };
    setSettings(next);
    setSavingKey(key);

    try {
      const session = await getAuthSession();
      if (!session?.token) {
        setSettings(previous);
        router.replace("/login");
        return;
      }

      const updated = await updatePrivacySettings(
        { [key]: value } as Partial<PrivacySettings>,
        session.token,
      );
      setSettings(updated);
    } catch (error) {
      console.error("UPDATE PRIVACY SETTINGS ERROR:", error);
      setSettings(previous);
      Alert.alert(
        "Không thể lưu cài đặt",
        error instanceof Error
          ? error.message
          : "Vui lòng kiểm tra kết nối và thử lại.",
      );
    } finally {
      setSavingKey(null);
    }
  };

  const selectPostPrivacy = (next: PrivacySettings["defaultPostPrivacy"]) => {
    if (savingKey) return;
    setPrivacyPickerVisible(false);
    if (next !== settings.defaultPostPrivacy) {
      void updateSetting("defaultPostPrivacy", next);
    }
  };

  const changeBooleanSetting = (key: BooleanPrivacyKey, value: boolean) => {
    void updateSetting(key, value);
  };

  const isFriendsOnly = settings.defaultPostPrivacy === "FRIENDS";
  const privacyTitle = isFriendsOnly ? "Bạn bè" : "Mọi người";
  const privacyDescription = isFriendsOnly
    ? "Mặc định chỉ bạn bè được xem bài viết mới"
    : "Mặc định mọi người được xem bài viết mới";
  const isSaving = savingKey !== null;

  if (loading) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
          <View style={styles.center}>
            <ActivityIndicator size="large" color={UPT.navy} />
            <Text style={styles.centerText}>Đang tải cài đặt riêng tư...</Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              accessibilityLabel="Quay lại"
              accessibilityRole="button"
            >
              <Ionicons name="arrow-back" size={22} color={UPT.white} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, styles.headerErrorTitle]}>
              Quyền riêng tư
            </Text>
            <View style={styles.headerSide} />
          </View>
          <View style={styles.center}>
            <View style={styles.errorIcon}>
              <Ionicons
                name="cloud-offline-outline"
                size={32}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.errorTitle}>Không tải được cài đặt</Text>
            <Text style={styles.errorSubtitle}>
              Kiểm tra kết nối mạng hoặc thử lại sau.
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadSettings()}
              accessibilityRole="button"
            >
              <Ionicons name="refresh-outline" size={18} color={UPT.white} />
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.8}
            onPress={() => router.back()}
            accessibilityLabel="Quay lại"
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={22} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerTextBlock}>
            <Text style={styles.headerEyebrow}>UPT LIFE · CÀI ĐẶT</Text>
            <Text style={styles.headerTitle}>Quyền riêng tư</Text>
          </View>
          <View style={styles.headerSide}>
            {isSaving ? (
              <ActivityIndicator size="small" color={UPT.gold} />
            ) : (
              <Ionicons
                name="shield-checkmark-outline"
                size={23}
                color={UPT.gold}
              />
            )}
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroMark}>
                <Ionicons name="shield-checkmark" size={23} color={UPT.navy} />
              </View>
              <View style={styles.heroTag}>
                <View style={styles.heroTagDot} />
                <Text style={styles.heroTagText}>KHÔNG GIAN CỦA BẠN</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>
              Bạn quyết định ai được kết nối.
            </Text>
            <Text style={styles.heroDescription}>
              Tùy chỉnh cách sinh viên khác xem hoạt động, nhắn tin và kết nối
              với bạn.
            </Text>
            <View style={styles.heroFooter}>
              <Ionicons name="lock-closed-outline" size={14} color={UPT.mint} />
              <Text style={styles.heroFooterText}>
                Cài đặt được lưu theo tài khoản
              </Text>
            </View>
          </View>

          <SectionHeading
            icon="earth-outline"
            title="Ai có thể xem bài viết?"
            tone="navy"
          />
          <TouchableOpacity
            style={styles.privacyCard}
            activeOpacity={0.75}
            disabled={isSaving}
            onPress={() => setPrivacyPickerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Quyền riêng tư mặc định: ${privacyTitle}`}
          >
            <View style={styles.privacyIconBox}>
              <Ionicons
                name={isFriendsOnly ? "people-outline" : "earth-outline"}
                size={24}
                color={UPT.navy}
              />
            </View>
            <View style={styles.privacyContent}>
              <Text style={styles.privacyLabel}>QUYỀN XEM BÀI VIẾT MỚI</Text>
              <Text style={styles.privacyValue}>{privacyTitle}</Text>
              <Text style={styles.privacyHint}>{privacyDescription}</Text>
            </View>
            {savingKey === "defaultPostPrivacy" ? (
              <ActivityIndicator size="small" color={UPT.jade} />
            ) : (
              <View style={styles.privacyChevron}>
                <Ionicons name="chevron-forward" size={18} color={UPT.navy} />
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.helperText}>
            Lựa chọn này áp dụng mặc định cho bài viết mới. Các bài đã đăng
            không tự động thay đổi.
          </Text>

          <SectionHeading
            icon="radio-outline"
            title="Hoạt động và kết nối"
            tone="jade"
          />
          <View style={styles.settingsCard}>
            <PrivacySwitch
              icon="ellipse-outline"
              title="Trạng thái hoạt động"
              description="Cho phép người khác biết khi bạn trực tuyến"
              value={settings.showOnlineStatus}
              disabled={isSaving}
              onChange={(value) =>
                changeBooleanSetting("showOnlineStatus", value)
              }
              tone="jade"
            />
            <PrivacySwitch
              icon="chatbubble-ellipses-outline"
              title="Cho phép nhắn tin"
              description="Sinh viên khác có thể gửi tin nhắn cho bạn"
              value={settings.allowMessages}
              disabled={isSaving}
              onChange={(value) => changeBooleanSetting("allowMessages", value)}
              tone="navy"
            />
            <PrivacySwitch
              icon="person-add-outline"
              title="Lời mời kết nối"
              description="Sinh viên khác có thể gửi lời mời kết bạn"
              value={settings.allowConnectionRequests}
              disabled={isSaving}
              onChange={(value) =>
                changeBooleanSetting("allowConnectionRequests", value)
              }
              tone="gold"
              last
            />
          </View>

          <View style={styles.note}>
            <View style={styles.noteIcon}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={UPT.jade}
              />
            </View>
            <Text style={styles.noteText}>
              Thay đổi sẽ được lưu tự động qua tài khoản UPT Life. Trạng thái
              thực tế phụ thuộc vào việc máy chủ áp dụng cài đặt này.
            </Text>
          </View>
          <View style={styles.bottomBrand}>
            <Ionicons name="school-outline" size={14} color={UPT.muted} />
            <Text style={styles.bottomBrandText}>
              UPT Life · Không gian sinh viên số
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>

      <Modal
        visible={privacyPickerVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setPrivacyPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setPrivacyPickerVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Đóng tùy chọn quyền riêng tư"
          />
          <SafeAreaView style={styles.sheet} edges={["bottom"]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeadingText}>
                <Text style={styles.sheetEyebrow}>UPT LIFE · BÀI VIẾT</Text>
                <Text style={styles.sheetTitle}>Chọn quyền riêng tư</Text>
                <Text style={styles.sheetSubtitle}>
                  Ai được xem bài viết mới theo cài đặt mặc định?
                </Text>
              </View>
              <TouchableOpacity
                style={styles.sheetClose}
                onPress={() => setPrivacyPickerVisible(false)}
                accessibilityLabel="Đóng"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={20} color={UPT.navy} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[
                styles.sheetOption,
                !isFriendsOnly && styles.sheetOptionActive,
              ]}
              activeOpacity={0.75}
              onPress={() => selectPostPrivacy("PUBLIC")}
              accessibilityRole="button"
              accessibilityLabel="Mọi người"
            >
              <View style={styles.sheetOptionIcon}>
                <Ionicons name="earth-outline" size={22} color={UPT.navy} />
              </View>
              <View style={styles.sheetOptionContent}>
                <Text style={styles.sheetOptionTitle}>Mọi người</Text>
                <Text style={styles.sheetOptionDescription}>
                  Mọi sinh viên có quyền truy cập bài viết công khai
                </Text>
              </View>
              <Ionicons
                name={!isFriendsOnly ? "checkmark-circle" : "ellipse-outline"}
                size={23}
                color={!isFriendsOnly ? UPT.jade : "#B7C3CC"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sheetOption,
                isFriendsOnly && styles.sheetOptionActive,
              ]}
              activeOpacity={0.75}
              onPress={() => selectPostPrivacy("FRIENDS")}
              accessibilityRole="button"
              accessibilityLabel="Bạn bè"
            >
              <View style={styles.sheetOptionIcon}>
                <Ionicons name="people-outline" size={22} color={UPT.navy} />
              </View>
              <View style={styles.sheetOptionContent}>
                <Text style={styles.sheetOptionTitle}>Bạn bè</Text>
                <Text style={styles.sheetOptionDescription}>
                  Chỉ những sinh viên đã kết nối với bạn
                </Text>
              </View>
              <Ionicons
                name={isFriendsOnly ? "checkmark-circle" : "ellipse-outline"}
                size={23}
                color={isFriendsOnly ? UPT.jade : "#B7C3CC"}
              />
            </TouchableOpacity>
            <View style={styles.sheetNote}>
              <Ionicons
                name="information-circle-outline"
                size={17}
                color={UPT.jade}
              />
              <Text style={styles.sheetNoteText}>
                Quyền riêng tư cho từng bài viết hiện được áp dụng theo cài đặt
                mặc định này.
              </Text>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  centerText: { marginTop: 12, fontSize: 13, color: UPT.muted },
  errorIcon: {
    width: 74,
    height: 74,
    borderRadius: 24,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  errorTitle: { fontSize: 18, fontWeight: "800", color: UPT.ink },
  errorSubtitle: {
    textAlign: "center",
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: UPT.muted,
  },
  retryButton: {
    marginTop: 19,
    height: 44,
    backgroundColor: UPT.navy,
    borderRadius: 13,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 21,
  },
  retryText: { fontSize: 13, fontWeight: "800", color: UPT.white },
  header: {
    minHeight: 66,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: UPT.navySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextBlock: { flex: 1, marginLeft: 13 },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    color: UPT.mint,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: UPT.white,
    marginTop: 2,
  },
  headerErrorTitle: { flex: 1, marginLeft: 10, textAlign: "center" },
  headerSide: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 16, paddingTop: 15, paddingBottom: 36 },
  hero: {
    backgroundColor: UPT.navy,
    borderRadius: 22,
    padding: 19,
    marginBottom: 15,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heroMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: UPT.navySoft,
  },
  heroTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
  },
  heroTagText: {
    fontSize: 9,
    color: UPT.mint,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "900",
    color: UPT.white,
  },
  heroDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: "#D8E7EF",
    marginTop: 7,
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 15,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#3A617E",
  },
  heroFooterText: { fontSize: 11, color: UPT.mint, fontWeight: "600" },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 10,
  },
  sectionHeadingIcon: {
    width: 33,
    height: 33,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: UPT.ink },
  privacyCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    padding: 15,
    minHeight: 110,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: UPT.border,
  },
  privacyIconBox: {
    width: 48,
    height: 48,
    backgroundColor: UPT.mint,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  privacyContent: { flex: 1, paddingHorizontal: 12 },
  privacyLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: UPT.jade,
  },
  privacyValue: {
    fontSize: 17,
    fontWeight: "900",
    color: UPT.navy,
    marginTop: 3,
  },
  privacyHint: { fontSize: 11, color: UPT.muted, lineHeight: 16, marginTop: 3 },
  privacyChevron: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: UPT.mist,
    justifyContent: "center",
    alignItems: "center",
  },
  helperText: {
    fontSize: 11,
    color: UPT.muted,
    lineHeight: 17,
    paddingHorizontal: 4,
    marginTop: 9,
  },
  settingsCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    paddingHorizontal: 14,
  },
  settingRow: {
    minHeight: 83,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: UPT.border,
  },
  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  settingInfo: { flex: 1, marginLeft: 11, marginRight: 5 },
  settingTitle: { fontSize: 13, fontWeight: "800", color: UPT.ink },
  settingDescription: {
    fontSize: 11,
    color: UPT.muted,
    lineHeight: 16,
    marginTop: 4,
  },
  note: {
    flexDirection: "row",
    backgroundColor: "#E4F4EE",
    borderRadius: 16,
    padding: 13,
    marginTop: 18,
    borderWidth: 1,
    borderColor: "#D4EAE0",
  },
  noteIcon: { width: 26, paddingTop: 1, alignItems: "center" },
  noteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 18,
    color: UPT.navy,
    marginLeft: 7,
  },
  bottomBrand: {
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    marginTop: 23,
  },
  bottomBrandText: { fontSize: 10, fontWeight: "600", color: UPT.muted },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(8,21,35,0.45)",
  },
  modalBackdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    backgroundColor: UPT.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 10,
  },
  sheetHandle: {
    width: 45,
    height: 5,
    borderRadius: 4,
    backgroundColor: "#D6DEE4",
    alignSelf: "center",
    marginBottom: 17,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingBottom: 16,
  },
  sheetHeadingText: { flex: 1 },
  sheetEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: UPT.jade,
  },
  sheetTitle: { fontSize: 19, fontWeight: "900", color: UPT.ink, marginTop: 3 },
  sheetSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    color: UPT.muted,
    marginTop: 5,
  },
  sheetClose: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  sheetOption: {
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 16,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  sheetOptionActive: { borderColor: "#B7DCD3", backgroundColor: "#F0F8F5" },
  sheetOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  sheetOptionContent: { flex: 1, marginRight: 8 },
  sheetOptionTitle: { fontSize: 14, fontWeight: "800", color: UPT.ink },
  sheetOptionDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: UPT.muted,
  },
  sheetNote: {
    borderRadius: 13,
    backgroundColor: UPT.mist,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  sheetNoteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    color: UPT.muted,
    marginLeft: 8,
  },
});
