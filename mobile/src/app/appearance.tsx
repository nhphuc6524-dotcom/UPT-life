import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, router } from "expo-router";
import { useEffect, useState } from "react";

import {
    ActivityIndicator,
    Appearance,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

type ThemeMode = "system" | "light" | "dark";

type SystemTheme = "light" | "dark";

function applyColorScheme(mode: ThemeMode) {
  const scheme: SystemTheme | null = mode === "system" ? null : mode;

  (Appearance.setColorScheme as (colorScheme: SystemTheme | null) => void)(
    scheme,
  );
}
const THEME_STORAGE_KEY = "@upt-life/theme-mode";

type ThemeOption = {
  value: ThemeMode;
  title: string;
  description: string;
  icon: "phone-portrait-outline" | "sunny-outline" | "moon-outline";
};

const OPTIONS: ThemeOption[] = [
  {
    value: "system",
    title: "Theo hệ thống",
    description: "Tự động theo chế độ sáng hoặc tối của thiết bị.",
    icon: "phone-portrait-outline",
  },

  {
    value: "light",
    title: "Sáng",
    description: "Luôn sử dụng giao diện sáng.",
    icon: "sunny-outline",
  },

  {
    value: "dark",
    title: "Tối",
    description: "Ưu tiên giao diện tối khi ứng dụng hỗ trợ.",
    icon: "moon-outline",
  },
];

export default function AppearanceScreen() {
  const [mode, setMode] = useState<ThemeMode>("system");

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [systemScheme, setSystemScheme] = useState<SystemTheme>(
    Appearance.getColorScheme() === "dark" ? "dark" : "light",
  );

  // ============================================================
  // LOAD
  // ============================================================

  useEffect(() => {
    const loadPreference = async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);

        if (stored === "system" || stored === "light" || stored === "dark") {
          setMode(stored);

          applyColorScheme(stored);
        }
      } catch (error) {
        console.error("LOAD THEME ERROR:", error);
      } finally {
        setLoading(false);
      }
    };

    loadPreference();

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme === "dark" ? "dark" : "light");
    });

    return () => subscription.remove();
  }, []);

  // ============================================================
  // CHANGE MODE
  // ============================================================

  const handleSelect = async (nextMode: ThemeMode) => {
    if (saving) {
      return;
    }

    try {
      setSaving(true);

      setMode(nextMode);

      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode);

      applyColorScheme(nextMode);
    } catch (error) {
      console.error("SAVE THEME ERROR:", error);
    } finally {
      setSaving(false);
    }
  };

  const effectiveTheme = mode === "system" ? systemScheme || "light" : mode;

  // ============================================================
  // UI
  // ============================================================

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Giao diện</Text>

          <View style={styles.headerButton} />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            {/* PREVIEW */}

            <Text style={styles.sectionTitle}>Xem trước</Text>

            <View
              style={[
                styles.preview,
                effectiveTheme === "dark" && styles.previewDark,
              ]}
            >
              <View style={styles.previewHeader}>
                <View style={styles.previewLogo}>
                  <Text style={styles.previewLogoText}>U</Text>
                </View>

                <View>
                  <Text
                    style={[
                      styles.previewTitle,
                      effectiveTheme === "dark" && styles.previewTextDark,
                    ]}
                  >
                    UPT Life
                  </Text>

                  <Text
                    style={[
                      styles.previewSubtitle,
                      effectiveTheme === "dark" && styles.previewSubTextDark,
                    ]}
                  >
                    Kết nối – Chia sẻ – Trải nghiệm
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.previewCard,
                  effectiveTheme === "dark" && styles.previewCardDark,
                ]}
              >
                <View style={styles.previewAvatar} />

                <View style={styles.previewLines}>
                  <View
                    style={[
                      styles.lineLarge,
                      effectiveTheme === "dark" && styles.lineDark,
                    ]}
                  />

                  <View
                    style={[
                      styles.lineSmall,
                      effectiveTheme === "dark" && styles.lineDark,
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* THEME OPTIONS */}

            <Text style={styles.sectionTitle}>Chế độ hiển thị</Text>

            <View style={styles.card}>
              {OPTIONS.map((option, index) => {
                const selected = option.value === mode;

                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.option,
                      index === OPTIONS.length - 1 && styles.optionLast,
                    ]}
                    activeOpacity={0.75}
                    disabled={saving}
                    onPress={() => handleSelect(option.value)}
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
                        color={selected ? COLORS.primary : COLORS.textSecondary}
                      />
                    </View>

                    <View style={styles.optionInfo}>
                      <Text style={styles.optionTitle}>{option.title}</Text>

                      <Text style={styles.optionDescription}>
                        {option.description}
                      </Text>
                    </View>

                    <View
                      style={[styles.radio, selected && styles.radioSelected]}
                    >
                      {selected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.note}>
              <Ionicons
                name="information-circle-outline"
                size={19}
                color={COLORS.primary}
              />

              <Text style={styles.noteText}>
                Lựa chọn của bạn được lưu trên thiết bị. Những màn hình UPT Life
                sử dụng giao diện theo hệ thống sẽ tự động nhận chế độ này.
              </Text>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    paddingBottom: 40,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionTitle: {
    marginTop: 8,
    marginBottom: 9,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  preview: {
    borderRadius: 18,
    padding: 15,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 22,
  },

  previewDark: {
    backgroundColor: "#111827",
    borderColor: "#374151",
  },

  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  previewLogo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  previewLogoText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "900",
  },

  previewTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },

  previewTextDark: {
    color: "#FFFFFF",
  },

  previewSubtitle: {
    marginTop: 3,
    fontSize: 10,
    color: "#64748B",
  },

  previewSubTextDark: {
    color: "#9CA3AF",
  },

  previewCard: {
    marginTop: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  previewCardDark: {
    backgroundColor: "#1F2937",
  },

  previewAvatar: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
  },

  previewLines: {
    flex: 1,
    marginLeft: 10,
  },

  lineLarge: {
    height: 8,
    width: "55%",
    borderRadius: 5,
    backgroundColor: "#CBD5E1",
  },

  lineSmall: {
    marginTop: 7,
    height: 7,
    width: "80%",
    borderRadius: 5,
    backgroundColor: "#E2E8F0",
  },

  lineDark: {
    backgroundColor: "#4B5563",
  },

  card: {
    overflow: "hidden",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },

  option: {
    minHeight: 78,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  optionLast: {
    borderBottomWidth: 0,
  },

  optionIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },

  optionIconSelected: {
    backgroundColor: COLORS.primaryLight,
  },

  optionInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
  },

  optionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },

  optionDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },

  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  radioSelected: {
    borderColor: COLORS.primary,
  },

  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },

  note: {
    marginTop: 18,
    padding: 13,
    flexDirection: "row",
    borderRadius: 14,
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
