import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../services/api";
import { getAuthToken, getCurrentUser, logout } from "../services/auth";

// UPT Life Campus Hub: dùng chung bảng màu với Trang chủ và Cài đặt.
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

type PasswordFieldProps = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  visible: boolean;
  onToggleVisible: () => void;
  disabled?: boolean;
  hint?: string;
};

function PasswordField({
  label,
  icon,
  placeholder,
  value,
  onChangeText,
  visible,
  onToggleVisible,
  disabled = false,
  hint,
}: PasswordFieldProps) {
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.fieldInputRow, disabled && styles.disabled]}>
        <View style={styles.fieldIcon}>
          <Ionicons name={icon} size={18} color={UPT.navy} />
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          style={styles.fieldInput}
          placeholder={placeholder}
          placeholderTextColor={UPT.muted}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
          maxLength={128}
          selectionColor={UPT.jade}
        />
        <TouchableOpacity
          style={styles.eyeButton}
          onPress={onToggleVisible}
          disabled={disabled}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={
            visible
              ? `Ẩn ${label.toLowerCase()}`
              : `Hiện ${label.toLowerCase()}`
          }
        >
          <Ionicons
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={20}
            color={UPT.muted}
          />
        </TouchableOpacity>
      </View>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
  tone = "navy",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  tone?: "navy" | "jade" | "gold";
}) {
  const palette =
    tone === "jade"
      ? { backgroundColor: "#E4F4EE", color: UPT.jade }
      : tone === "gold"
        ? { backgroundColor: "#FFF4D4", color: "#98701D" }
        : { backgroundColor: UPT.mist, color: UPT.navy };

  return (
    <View style={styles.sectionHeader}>
      <View
        style={[
          styles.sectionIcon,
          { backgroundColor: palette.backgroundColor },
        ]}
      >
        <Ionicons name={icon} size={17} color={palette.color} />
      </View>
      <View style={styles.sectionTitleBox}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? (
          <Text style={styles.sectionSubtitle}>{subtitle}</Text>
        ) : null}
      </View>
    </View>
  );
}

export default function SecurityScreen() {
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadUser = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const user = await getCurrentUser();
      setEmail(user.email || "");
    } catch (error) {
      console.error("LOAD SECURITY USER ERROR:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  const passwordChecks = useMemo(
    () => ({
      longEnough: newPassword.length >= 6,
      different: newPassword.length > 0 && newPassword !== currentPassword,
      matches: confirmPassword.length > 0 && newPassword === confirmPassword,
    }),
    [currentPassword, newPassword, confirmPassword],
  );

  const handleChangePassword = async () => {
    if (saving) return;

    if (!currentPassword.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (!newPassword) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập mật khẩu mới.");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Mật khẩu quá ngắn", "Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword === currentPassword) {
      Alert.alert(
        "Mật khẩu không hợp lệ",
        "Mật khẩu mới phải khác mật khẩu hiện tại.",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(
        "Mật khẩu không khớp",
        "Xác nhận mật khẩu mới chưa chính xác.",
      );
      return;
    }

    try {
      setSaving(true);
      const token = await getAuthToken();
      if (!token) {
        router.replace("/login");
        return;
      }

      // Giữ nguyên API và luồng đăng xuất sau khi đổi mật khẩu thành công.
      const response = await fetch(`${API_URL}/api/auth/password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const result: { success?: boolean; message?: string } | null =
        await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Không thể đổi mật khẩu.");
      }

      // Backend cập nhật sessionVersion: cần xóa token local và đăng nhập lại.
      await logout();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      Alert.alert(
        "Đổi mật khẩu thành công",
        "Mật khẩu đã được cập nhật. Vui lòng đăng nhập lại bằng mật khẩu mới.",
        [{ text: "Đăng nhập", onPress: () => router.replace("/login") }],
      );
    } catch (error) {
      console.error("CHANGE PASSWORD ERROR:", error);
      Alert.alert(
        "Không thể đổi mật khẩu",
        error instanceof Error ? error.message : "Đã xảy ra lỗi.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={UPT.navy} />
            <Text style={styles.loadingText}>
              Đang tải thông tin bảo mật...
            </Text>
          </View>
        ) : loadError ? (
          <View style={styles.center}>
            <View style={styles.errorIcon}>
              <Ionicons name="shield-outline" size={32} color={UPT.navy} />
            </View>
            <Text style={styles.errorTitle}>
              Chưa tải được thông tin tài khoản
            </Text>
            <Text style={styles.errorText}>Kiểm tra kết nối và thử lại.</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadUser()}
            >
              <Ionicons name="refresh" size={17} color={UPT.white} />
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backLink}
            >
              <Text style={styles.backLinkText}>Quay lại</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={0}
            enabled
          >
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => router.back()}
                activeOpacity={0.7}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
              >
                <Ionicons name="arrow-back" size={22} color={UPT.white} />
              </TouchableOpacity>

              <View style={styles.headerInfo}>
                <Text style={styles.headerEyebrow}>UPT LIFE • TÀI KHOẢN</Text>
                <Text style={styles.headerTitle}>Bảo mật</Text>
              </View>
              <View style={styles.headerShield}>
                <Ionicons name="shield-checkmark" size={20} color={UPT.navy} />
              </View>
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <View style={styles.hero}>
                <View style={styles.heroTop}>
                  <View style={styles.heroEmblem}>
                    <Ionicons name="lock-closed" size={23} color={UPT.navy} />
                  </View>
                  <View style={styles.heroPill}>
                    <Ionicons
                      name="checkmark-circle"
                      size={13}
                      color={UPT.mint}
                    />
                    <Text style={styles.heroPillText}>QUẢN LÝ BẢO MẬT</Text>
                  </View>
                </View>
                <Text style={styles.heroTitle}>
                  Tài khoản vững chắc, kết nối an tâm.
                </Text>
                <Text style={styles.heroText}>
                  Cập nhật mật khẩu để bảo vệ thông tin và những kết nối của bạn
                  tại UPT Life.
                </Text>
                <View style={styles.heroFooter}>
                  <View style={styles.heroGoldDot} />
                  <Text style={styles.heroFooterText}>
                    KHÔNG GIAN SINH VIÊN SỐ
                  </Text>
                </View>
              </View>

              <SectionHeading
                icon="person-circle-outline"
                title="Tài khoản của bạn"
              />
              <View style={styles.emailCard}>
                <View style={styles.emailIcon}>
                  <Ionicons name="mail-outline" size={20} color={UPT.navy} />
                </View>
                <View style={styles.emailTextBox}>
                  <Text style={styles.emailLabel}>Email đăng nhập</Text>
                  <Text style={styles.emailValue} numberOfLines={2}>
                    {email}
                  </Text>
                </View>
                <Ionicons
                  name="lock-closed-outline"
                  size={17}
                  color={UPT.muted}
                />
              </View>

              <SectionHeading
                icon="key-outline"
                title="Đổi mật khẩu"
                subtitle="Bảo vệ tài khoản UPT Life"
                tone="jade"
              />
              <View style={styles.passwordCard}>
                <PasswordField
                  label="Mật khẩu hiện tại"
                  icon="lock-closed-outline"
                  placeholder="Nhập mật khẩu hiện tại"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  visible={showCurrentPassword}
                  onToggleVisible={() => setShowCurrentPassword((v) => !v)}
                  disabled={saving}
                />
                <View style={styles.fieldDivider} />
                <PasswordField
                  label="Mật khẩu mới"
                  icon="key-outline"
                  placeholder="Nhập mật khẩu mới"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  visible={showNewPassword}
                  onToggleVisible={() => setShowNewPassword((v) => !v)}
                  disabled={saving}
                />
                <PasswordField
                  label="Xác nhận mật khẩu mới"
                  icon="shield-checkmark-outline"
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  visible={showConfirmPassword}
                  onToggleVisible={() => setShowConfirmPassword((v) => !v)}
                  disabled={saving}
                />

                <View style={styles.rulesBox}>
                  <View style={styles.rulesHeading}>
                    <Ionicons
                      name="sparkles-outline"
                      size={15}
                      color={UPT.jade}
                    />
                    <Text style={styles.rulesTitle}>Kiểm tra mật khẩu mới</Text>
                  </View>
                  <View style={styles.ruleRow}>
                    <Ionicons
                      name={
                        passwordChecks.longEnough
                          ? "checkmark-circle"
                          : "ellipse-outline"
                      }
                      size={16}
                      color={passwordChecks.longEnough ? UPT.jade : UPT.muted}
                    />
                    <Text style={styles.ruleText}>Có ít nhất 6 ký tự</Text>
                  </View>
                  <View style={styles.ruleRow}>
                    <Ionicons
                      name={
                        passwordChecks.different
                          ? "checkmark-circle"
                          : "ellipse-outline"
                      }
                      size={16}
                      color={passwordChecks.different ? UPT.jade : UPT.muted}
                    />
                    <Text style={styles.ruleText}>Khác mật khẩu hiện tại</Text>
                  </View>
                  <View style={styles.ruleRow}>
                    <Ionicons
                      name={
                        passwordChecks.matches
                          ? "checkmark-circle"
                          : "ellipse-outline"
                      }
                      size={16}
                      color={passwordChecks.matches ? UPT.jade : UPT.muted}
                    />
                    <Text style={styles.ruleText}>
                      Hai lần nhập mật khẩu mới trùng nhau
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.changeButton, saving && styles.disabled]}
                  onPress={() => void handleChangePassword()}
                  disabled={saving}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  {saving ? (
                    <ActivityIndicator size="small" color={UPT.white} />
                  ) : (
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={19}
                      color={UPT.white}
                    />
                  )}
                  <Text style={styles.changeButtonText}>
                    {saving ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                  </Text>
                </TouchableOpacity>
              </View>

              <SectionHeading
                icon="refresh-circle-outline"
                title="Khôi phục tài khoản"
                tone="gold"
              />
              <TouchableOpacity
                style={styles.recoveryCard}
                activeOpacity={0.8}
                onPress={() => router.push("/forgot-password")}
              >
                <View style={styles.recoveryIcon}>
                  <Ionicons
                    name="mail-unread-outline"
                    size={21}
                    color={UPT.jade}
                  />
                </View>
                <View style={styles.recoveryTextBox}>
                  <Text style={styles.recoveryTitle}>Quên mật khẩu?</Text>
                  <Text style={styles.recoveryDescription}>
                    Xác minh email bằng OTP để tạo mật khẩu mới.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={19} color={UPT.muted} />
              </TouchableOpacity>

              <View style={styles.note}>
                <Ionicons
                  name="information-circle-outline"
                  size={19}
                  color={UPT.jade}
                />
                <Text style={styles.noteText}>
                  Sau khi đổi mật khẩu thành công, bạn sẽ cần đăng nhập lại bằng
                  mật khẩu mới.
                </Text>
              </View>
              <Text style={styles.footerBrand}>UPT LIFE / CAMPUS HUB</Text>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  flex: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  loadingText: { marginTop: 12, fontSize: 13, color: UPT.muted },
  errorIcon: {
    width: 74,
    height: 74,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.mint,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: UPT.ink,
    textAlign: "center",
    marginTop: 15,
  },
  errorText: {
    fontSize: 12,
    color: UPT.muted,
    textAlign: "center",
    marginTop: 7,
  },
  retryButton: {
    height: 43,
    paddingHorizontal: 20,
    borderRadius: 13,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 19,
  },
  retryText: { color: UPT.white, fontSize: 13, fontWeight: "800" },
  backLink: { marginTop: 12, padding: 8 },
  backLinkText: { color: UPT.navy, fontSize: 13, fontWeight: "700" },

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
    alignItems: "center",
    justifyContent: "center",
  },
  headerInfo: { flex: 1, minWidth: 0, marginHorizontal: 12 },
  headerEyebrow: {
    color: UPT.gold,
    fontWeight: "800",
    letterSpacing: 1.1,
    fontSize: 9,
  },
  headerTitle: {
    color: UPT.white,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 3,
  },
  headerShield: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 36 },

  hero: { backgroundColor: UPT.navySoft, borderRadius: 20, padding: 18 },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroEmblem: {
    height: 44,
    width: 44,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 7,
    paddingHorizontal: 10,
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
  },
  heroPillText: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.white,
    letterSpacing: 0.4,
  },
  heroTitle: {
    color: UPT.white,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "900",
    marginTop: 12,
  },
  heroText: { color: "#D9EBF1", fontSize: 12, lineHeight: 19, marginTop: 7 },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 13,
  },
  heroGoldDot: {
    backgroundColor: UPT.gold,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroFooterText: {
    color: UPT.gold,
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 0.8,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 10,
  },
  sectionIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  sectionTitleBox: { flex: 1 },
  sectionTitle: { fontSize: 14, color: UPT.ink, fontWeight: "900" },
  sectionSubtitle: { marginTop: 2, color: UPT.muted, fontSize: 10 },

  emailCard: {
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
    borderRadius: 17,
    minHeight: 75,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  emailIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  emailTextBox: { flex: 1, minWidth: 0, marginLeft: 12, marginRight: 8 },
  emailLabel: { fontSize: 11, color: UPT.muted },
  emailValue: { fontSize: 13, fontWeight: "700", color: UPT.ink, marginTop: 4 },

  passwordCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    borderColor: UPT.border,
    borderWidth: 1,
    padding: 15,
  },
  fieldBlock: { marginBottom: 15 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: UPT.ink,
    marginBottom: 8,
  },
  fieldInputRow: {
    minHeight: 49,
    backgroundColor: "#F7FAF9",
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 13,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldIcon: { width: 23, alignItems: "center", justifyContent: "center" },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: UPT.ink,
    marginLeft: 7,
    paddingVertical: 8,
  },
  eyeButton: {
    width: 36,
    height: 42,
    justifyContent: "center",
    alignItems: "center",
  },
  fieldHint: { marginTop: 5, color: UPT.muted, fontSize: 10 },
  fieldDivider: { height: 1, backgroundColor: UPT.border, marginBottom: 14 },
  disabled: { opacity: 0.6 },

  rulesBox: {
    backgroundColor: "#E4F4EE",
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 13,
    marginBottom: 16,
  },
  rulesHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  rulesTitle: { color: UPT.navy, fontSize: 12, fontWeight: "800" },
  ruleRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 6 },
  ruleText: { color: UPT.navy, fontSize: 11, flex: 1 },
  changeButton: {
    minHeight: 49,
    backgroundColor: UPT.navy,
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  changeButtonText: { color: UPT.white, fontSize: 14, fontWeight: "800" },

  recoveryCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 17,
    minHeight: 77,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  recoveryIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  recoveryTextBox: { flex: 1, minWidth: 0, marginHorizontal: 11 },
  recoveryTitle: { fontSize: 13, fontWeight: "800", color: UPT.ink },
  recoveryDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: UPT.muted,
  },

  note: {
    marginTop: 17,
    borderRadius: 13,
    backgroundColor: "#E4F4EE",
    flexDirection: "row",
    padding: 13,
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
    marginTop: 21,
    textAlign: "center",
    letterSpacing: 1,
    color: UPT.muted,
    fontSize: 10,
    fontWeight: "700",
  },
});
