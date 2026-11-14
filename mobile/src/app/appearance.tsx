import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Appearance,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// UPT Life · Campus Hub: đồng bộ với Cài đặt, Bảo mật và Về UPT Life.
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

type ThemeMode = "system" | "light" | "dark";
type SystemTheme = "light" | "dark";

const THEME_STORAGE_KEY = "@upt-life/theme-mode";

type ThemeOption = {
  value: ThemeMode;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const OPTIONS: ThemeOption[] = [
  {
    value: "system",
    title: "Theo hệ thống",
    description: "Dùng chế độ sáng hoặc tối theo cài đặt của thiết bị.",
    icon: "phone-portrait-outline",
  },
  {
    value: "light",
    title: "Giao diện sáng",
    description: "Ưu tiên nền sáng, nội dung rõ ràng và dễ theo dõi.",
    icon: "sunny-outline",
  },
  {
    value: "dark",
    title: "Giao diện tối",
    description: "Yêu cầu chế độ tối cho các màn hình có hỗ trợ.",
    icon: "moon-outline",
  },
];

function readDeviceTheme(): SystemTheme {
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
}

function applyColorScheme(mode: ThemeMode) {
  // Giữ nguyên API Appearance mà màn hình hiện tại đang sử dụng.
  const scheme: SystemTheme | null = mode === "system" ? null : mode;
  (Appearance.setColorScheme as (colorScheme: SystemTheme | null) => void)(
    scheme,
  );
}

function ModePreview({ dark }: { dark: boolean }) {
  return (
    <View style={[styles.preview, dark && styles.previewDark]}>
      <View style={styles.previewTopbar}>
        <View style={styles.previewBrandRow}>
          <View style={styles.previewBrandDot} />
          <Text style={styles.previewBrand}>UPT LIFE</Text>
        </View>
        <View style={styles.previewTopbarIcon}>
          <Ionicons name="notifications-outline" size={14} color={UPT.gold} />
        </View>
      </View>

      <View style={styles.previewBody}>
        <View style={styles.previewGreeting}>
          <View style={styles.previewGreetingText}>
            <Text style={[styles.previewEyebrow, dark && styles.darkMutedText]}>
              CAMPUS HUB
            </Text>
            <Text style={[styles.previewHeading, dark && styles.darkMainText]}>
              Xin chào, UPT!
            </Text>
          </View>
          <View style={styles.previewGreetingBadge}>
            <Ionicons name="sparkles" size={15} color={UPT.navy} />
          </View>
        </View>

        <View style={[styles.previewPost, dark && styles.previewPostDark]}>
          <View style={styles.previewAuthorRow}>
            <View style={styles.previewAvatar}>
              <Ionicons name="person" size={15} color={UPT.navy} />
            </View>
            <View style={styles.previewAuthorInfo}>
              <View
                style={[styles.previewLineName, dark && styles.previewLineDark]}
              />
              <View
                style={[styles.previewLineSub, dark && styles.previewLineDark]}
              />
            </View>
            <Ionicons
              name="ellipsis-horizontal"
              size={17}
              color={dark ? "#A4B5C6" : UPT.muted}
            />
          </View>
          <View
            style={[styles.previewLineBody, dark && styles.previewLineDark]}
          />
          <View
            style={[
              styles.previewLineBodyShort,
              dark && styles.previewLineDark,
            ]}
          />
          <View style={styles.previewActionRow}>
            <View style={styles.previewAction}>
              <Ionicons name="heart-outline" size={14} color={UPT.jade} />
              <Text
                style={[styles.previewActionText, dark && styles.darkMutedText]}
              >
                Thích
              </Text>
            </View>
            <View style={styles.previewAction}>
              <Ionicons
                name="chatbubble-outline"
                size={13}
                color={dark ? "#A4B5C6" : UPT.muted}
              />
              <Text
                style={[styles.previewActionText, dark && styles.darkMutedText]}
              >
                Bình luận
              </Text>
            </View>
            <View style={styles.previewAction}>
              <Ionicons
                name="bookmark-outline"
                size={13}
                color={dark ? "#A4B5C6" : UPT.muted}
              />
              <Text
                style={[styles.previewActionText, dark && styles.darkMutedText]}
              >
                Lưu
              </Text>
            </View>
          </View>
        </View>
      </View>
      <View style={[styles.previewFooter, dark && styles.previewFooterDark]}>
        <Ionicons name="home" size={15} color={UPT.jade} />
        <Ionicons
          name="people-outline"
          size={15}
          color={dark ? "#A4B5C6" : UPT.muted}
        />
        <Ionicons
          name="chatbubbles-outline"
          size={15}
          color={dark ? "#A4B5C6" : UPT.muted}
        />
        <Ionicons
          name="person-outline"
          size={15}
          color={dark ? "#A4B5C6" : UPT.muted}
        />
      </View>
    </View>
  );
}

export default function AppearanceScreen() {
  const [mode, setMode] = useState<ThemeMode>("system");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [systemScheme, setSystemScheme] =
    useState<SystemTheme>(readDeviceTheme);

  useEffect(() => {
    let mounted = true;

    const loadPreference = async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (!mounted) return;

        const nextMode: ThemeMode =
          stored === "light" || stored === "dark" || stored === "system"
            ? stored
            : "system";

        setMode(nextMode);
        applyColorScheme(nextMode);
        setSystemScheme(readDeviceTheme());
      } catch (error) {
        console.error("LOAD THEME ERROR:", error);
        if (mounted) {
          Alert.alert(
            "Không thể tải cài đặt",
            "Ứng dụng đang sử dụng chế độ mặc định.",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadPreference();

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      if (mounted) {
        setSystemScheme(colorScheme === "dark" ? "dark" : "light");
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const handleSelect = async (nextMode: ThemeMode) => {
    if (saving || nextMode === mode) return;

    const previousMode = mode;
    setMode(nextMode);
    setSaving(true);

    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode);
      applyColorScheme(nextMode);
      setSystemScheme(readDeviceTheme());
    } catch (error) {
      console.error("SAVE THEME ERROR:", error);
      setMode(previousMode);
      Alert.alert(
        "Chưa lưu được",
        "Không thể lưu chế độ hiển thị. Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  };

  const effectiveTheme = mode === "system" ? systemScheme : mode;
  const isDark = effectiveTheme === "dark";
  const modeLabel =
    OPTIONS.find((option) => option.value === mode)?.title || "Theo hệ thống";

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.75}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={22} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerEyebrow}>UPT LIFE · CÀI ĐẶT</Text>
            <Text style={styles.headerTitle}>Giao diện</Text>
          </View>
          <View style={styles.headerEmblem}>
            <Ionicons name="color-palette-outline" size={23} color={UPT.gold} />
          </View>
        </View>
        <View style={styles.goldStripe} />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={UPT.navy} />
            <Text style={styles.loadingText}>
              Đang tải tùy chọn giao diện...
            </Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            <View style={styles.hero}>
              <View style={styles.heroText}>
                <View style={styles.heroEyebrowRow}>
                  <View style={styles.heroDot} />
                  <Text style={styles.heroEyebrow}>CÁ NHÂN HÓA UPT LIFE</Text>
                </View>
                <Text style={styles.heroTitle}>Màu sắc theo cách của bạn</Text>
                <Text style={styles.heroDescription}>
                  Chọn chế độ hiển thị phù hợp khi học tập, kết nối và chia sẻ.
                </Text>
              </View>
              <View style={styles.heroIcon}>
                <Ionicons name="contrast-outline" size={30} color={UPT.navy} />
              </View>
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.sectionIcon}>
                <Ionicons name="eye-outline" size={17} color={UPT.navy} />
              </View>
              <View style={styles.sectionHeadingBody}>
                <Text style={styles.sectionTitle}>Xem trước giao diện</Text>
                <Text style={styles.sectionCaption}>
                  Minh họa bảng tin UPT Life
                </Text>
              </View>
              <View style={styles.statusPill}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>{isDark ? "Tối" : "Sáng"}</Text>
              </View>
            </View>

            <ModePreview dark={isDark} />

            <View style={styles.sectionHeading}>
              <View style={[styles.sectionIcon, styles.sectionIconJade]}>
                <Ionicons name="options-outline" size={17} color={UPT.jade} />
              </View>
              <View style={styles.sectionHeadingBody}>
                <Text style={styles.sectionTitle}>Chế độ hiển thị</Text>
                <Text style={styles.sectionCaption}>
                  Lựa chọn được lưu trên thiết bị
                </Text>
              </View>
            </View>

            <View style={styles.optionsCard}>
              {OPTIONS.map((option, index) => {
                const selected = option.value === mode;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.option,
                      index !== OPTIONS.length - 1 && styles.optionDivider,
                      selected && styles.optionSelected,
                    ]}
                    disabled={saving}
                    activeOpacity={0.75}
                    onPress={() => void handleSelect(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled: saving }}
                    accessibilityLabel={option.title}
                  >
                    <View
                      style={[
                        styles.optionIcon,
                        selected && styles.optionIconSelected,
                      ]}
                    >
                      <Ionicons
                        name={option.icon}
                        size={21}
                        color={selected ? UPT.jade : UPT.navySoft}
                      />
                    </View>
                    <View style={styles.optionInfo}>
                      <Text style={styles.optionTitle}>{option.title}</Text>
                      <Text style={styles.optionDescription}>
                        {option.description}
                      </Text>
                    </View>
                    {saving && selected ? (
                      <ActivityIndicator size="small" color={UPT.jade} />
                    ) : (
                      <View
                        style={[styles.radio, selected && styles.radioSelected]}
                      >
                        {selected && <View style={styles.radioDot} />}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.currentChoice}>
              <Ionicons name="checkmark-circle" size={17} color={UPT.jade} />
              <Text style={styles.currentChoiceText}>
                Đang chọn:{" "}
                <Text style={styles.currentChoiceStrong}>{modeLabel}</Text>
              </Text>
            </View>

            <View style={styles.note}>
              <View style={styles.noteIcon}>
                <Ionicons
                  name="information-circle-outline"
                  size={21}
                  color={UPT.navy}
                />
              </View>
              <Text style={styles.noteText}>
                Cài đặt này lưu lựa chọn sáng/tối và cập nhật chế độ màu của
                thiết bị trong ứng dụng. Các màn hình Campus Hub đang dùng màu
                cố định sẽ chưa chuyển sang giao diện tối hoàn toàn cho đến khi
                được bổ sung bộ giao diện tối dùng chung.
              </Text>
            </View>

            <View style={styles.footer}>
              <View style={styles.footerDot} />
              <Text style={styles.footerText}>UPT LIFE · CAMPUS HUB</Text>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  header: {
    minHeight: 72,
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 41,
    height: 41,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  headerText: { flex: 1, paddingHorizontal: 12 },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: UPT.mint,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: UPT.white,
    marginTop: 3,
  },
  headerEmblem: {
    width: 41,
    height: 41,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  goldStripe: { height: 3, backgroundColor: UPT.gold },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  loadingText: { marginTop: 12, color: UPT.muted, fontSize: 12 },
  content: { padding: 16, paddingBottom: 38 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    padding: 17,
    borderRadius: 19,
    backgroundColor: UPT.navy,
  },
  heroText: { flex: 1, paddingRight: 12 },
  heroEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
    backgroundColor: UPT.gold,
  },
  heroEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.9,
    color: UPT.mint,
  },
  heroTitle: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "900",
    color: UPT.white,
  },
  heroDescription: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 17,
    color: "#D5E4E8",
  },
  heroIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 23,
    marginBottom: 11,
  },
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  sectionIconJade: { backgroundColor: "#E4F4EE" },
  sectionHeadingBody: { flex: 1, paddingRight: 6 },
  sectionTitle: { fontSize: 14, fontWeight: "900", color: UPT.ink },
  sectionCaption: { fontSize: 10, marginTop: 2, color: UPT.muted },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    height: 27,
    borderRadius: 14,
    backgroundColor: "#E4F4EE",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.jade,
    marginRight: 5,
  },
  statusText: { fontSize: 10, fontWeight: "800", color: UPT.jade },
  preview: {
    overflow: "hidden",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UPT.border,
    backgroundColor: "#F8FAFA",
  },
  previewDark: { backgroundColor: "#141F2B", borderColor: "#2F4355" },
  previewTopbar: {
    paddingHorizontal: 13,
    height: 46,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  previewBrandRow: { flexDirection: "row", alignItems: "center" },
  previewBrandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  previewBrand: {
    color: UPT.white,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  previewTopbarIcon: {
    height: 27,
    width: 27,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  previewBody: { padding: 14 },
  previewGreeting: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  previewGreetingText: { flex: 1 },
  previewEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.jade,
    letterSpacing: 1,
  },
  previewHeading: {
    fontSize: 16,
    fontWeight: "900",
    color: UPT.ink,
    marginTop: 3,
  },
  previewGreetingBadge: {
    height: 33,
    width: 33,
    borderRadius: 11,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  previewPost: {
    padding: 13,
    borderRadius: 14,
    borderColor: UPT.border,
    borderWidth: 1,
    backgroundColor: UPT.white,
  },
  previewPostDark: { backgroundColor: "#213141", borderColor: "#34485C" },
  previewAuthorRow: { flexDirection: "row", alignItems: "center" },
  previewAvatar: {
    height: 35,
    width: 35,
    borderRadius: 12,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  previewAuthorInfo: { flex: 1, marginLeft: 9 },
  previewLineName: {
    width: "47%",
    height: 8,
    borderRadius: 5,
    backgroundColor: "#B9CDD5",
  },
  previewLineSub: {
    width: "31%",
    height: 6,
    borderRadius: 4,
    marginTop: 6,
    backgroundColor: "#DFE8EA",
  },
  previewLineBody: {
    width: "95%",
    height: 7,
    marginTop: 15,
    borderRadius: 5,
    backgroundColor: "#C9D9DD",
  },
  previewLineBodyShort: {
    width: "65%",
    height: 7,
    marginTop: 7,
    borderRadius: 5,
    backgroundColor: "#DFE8EA",
  },
  previewLineDark: { backgroundColor: "#4E6374" },
  previewActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 13,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: UPT.border,
  },
  previewAction: { flexDirection: "row", alignItems: "center", gap: 4 },
  previewActionText: { color: UPT.muted, fontSize: 9, fontWeight: "700" },
  darkMainText: { color: "#F4F6F7" },
  darkMutedText: { color: "#B5C8D5" },
  previewFooter: {
    height: 38,
    paddingHorizontal: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: UPT.white,
    borderTopColor: UPT.border,
    borderTopWidth: 1,
  },
  previewFooterDark: { backgroundColor: "#1C2A37", borderTopColor: "#34485C" },
  optionsCard: {
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: UPT.white,
  },
  option: {
    minHeight: 79,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
  },
  optionDivider: { borderBottomWidth: 1, borderBottomColor: "#EDF1F1" },
  optionSelected: { backgroundColor: "#F1FAF6" },
  optionIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    marginRight: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  optionIconSelected: { backgroundColor: UPT.mint },
  optionInfo: { flex: 1, paddingRight: 10 },
  optionTitle: { fontSize: 13, fontWeight: "800", color: UPT.ink },
  optionDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: UPT.muted,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#CED9DC",
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: { borderColor: UPT.jade },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: UPT.jade,
  },
  currentChoice: {
    marginTop: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#E6F4EF",
  },
  currentChoiceText: { color: UPT.navySoft, fontSize: 11 },
  currentChoiceStrong: { fontWeight: "800", color: UPT.jade },
  note: {
    marginTop: 18,
    padding: 13,
    borderRadius: 14,
    backgroundColor: "#FFF6DF",
    borderWidth: 1,
    borderColor: "#F4E5B3",
    flexDirection: "row",
    alignItems: "flex-start",
  },
  noteIcon: { marginRight: 9, marginTop: 1 },
  noteText: { flex: 1, fontSize: 11, lineHeight: 17, color: UPT.navySoft },
  footer: {
    marginTop: 25,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  footerText: {
    fontSize: 9,
    fontWeight: "900",
    color: UPT.navySoft,
    letterSpacing: 1,
  },
});
