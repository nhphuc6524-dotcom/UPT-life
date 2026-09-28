import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";

import { useEffect, useState } from "react";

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

import { COLORS } from "@/constants/colors";

export default function SecurityScreen() {
  const [email, setEmail] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");

  const [newPassword, setNewPassword] = useState("");

  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);

  const [showNewPassword, setShowNewPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  // ============================================================
  // LOAD USER
  // ============================================================

  useEffect(() => {
    const loadUser = async () => {
      try {
        const user = await getCurrentUser();

        setEmail(user.email || "");
      } catch (error) {
        console.error("LOAD SECURITY USER ERROR:", error);

        Alert.alert("Phiên đăng nhập", "Không thể tải thông tin tài khoản.");
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, []);

  // ============================================================
  // CHANGE PASSWORD
  // ============================================================

  const handleChangePassword = async () => {
    if (saving) {
      return;
    }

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

      const response = await fetch(`${API_URL}/api/auth/password`, {
        method: "PATCH",

        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể đổi mật khẩu.");
      }

      /*
       * Backend tăng sessionVersion
       * nên token hiện tại sẽ không còn hợp lệ.
       * Xóa token local và đăng nhập lại.
       */
      await logout();

      Alert.alert(
        "Đổi mật khẩu thành công",
        "Mật khẩu đã được cập nhật. Vui lòng đăng nhập lại bằng mật khẩu mới.",
        [
          {
            text: "Đăng nhập",
            onPress: () => router.replace("/login"),
          },
        ],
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

  // ============================================================
  // UI
  // ============================================================

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />

          <Text style={styles.loadingText}>Đang tải...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        <KeyboardAvoidingView
          style={{
            flex: 1,
          }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* HEADER */}

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerButton}
              activeOpacity={0.7}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={23} color={COLORS.text} />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Bảo mật</Text>

            <View style={styles.headerButton} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {/* SECURITY INTRO */}

            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={30}
                  color={COLORS.primary}
                />
              </View>

              <Text style={styles.heroTitle}>Bảo vệ tài khoản</Text>

              <Text style={styles.heroDescription}>
                Thay đổi mật khẩu thường xuyên để tăng tính bảo mật cho tài
                khoản UPT Life.
              </Text>
            </View>

            {/* ACCOUNT */}

            <Text style={styles.sectionTitle}>Tài khoản</Text>

            <View style={styles.card}>
              <View style={styles.accountRow}>
                <View style={styles.iconBox}>
                  <Ionicons
                    name="mail-outline"
                    size={20}
                    color={COLORS.primary}
                  />
                </View>

                <View style={styles.accountContent}>
                  <Text style={styles.accountLabel}>Email</Text>

                  <Text style={styles.accountValue} numberOfLines={1}>
                    {email}
                  </Text>
                </View>

                <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
              </View>
            </View>

            {/* CHANGE PASSWORD */}

            <Text style={styles.sectionTitle}>Đổi mật khẩu</Text>

            <View style={styles.passwordCard}>
              <Text style={styles.inputLabel}>Mật khẩu hiện tại</Text>

              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color={COLORS.textSecondary}
                />

                <TextInput
                  style={styles.input}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Nhập mật khẩu hiện tại"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showCurrentPassword}
                  autoCapitalize="none"
                  editable={!saving}
                />

                <TouchableOpacity
                  onPress={() => setShowCurrentPassword((value) => !value)}
                >
                  <Ionicons
                    name={
                      showCurrentPassword ? "eye-off-outline" : "eye-outline"
                    }
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>

              <Text style={[styles.inputLabel, styles.nextInputLabel]}>
                Mật khẩu mới
              </Text>

              <View style={styles.inputWrapper}>
                <Ionicons
                  name="key-outline"
                  size={19}
                  color={COLORS.textSecondary}
                />

                <TextInput
                  style={styles.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Nhập mật khẩu mới"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showNewPassword}
                  autoCapitalize="none"
                  editable={!saving}
                />

                <TouchableOpacity
                  onPress={() => setShowNewPassword((value) => !value)}
                >
                  <Ionicons
                    name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.passwordHint}>
                Mật khẩu phải có ít nhất 6 ký tự.
              </Text>

              <Text style={[styles.inputLabel, styles.nextInputLabel]}>
                Xác nhận mật khẩu mới
              </Text>

              <View style={styles.inputWrapper}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={19}
                  color={COLORS.textSecondary}
                />

                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Nhập lại mật khẩu mới"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  editable={!saving}
                />

                <TouchableOpacity
                  onPress={() => setShowConfirmPassword((value) => !value)}
                >
                  <Ionicons
                    name={
                      showConfirmPassword ? "eye-off-outline" : "eye-outline"
                    }
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[
                  styles.changeButton,
                  saving && styles.changeButtonDisabled,
                ]}
                activeOpacity={0.8}
                disabled={saving}
                onPress={handleChangePassword}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={19}
                      color="#FFFFFF"
                    />

                    <Text style={styles.changeButtonText}>Đổi mật khẩu</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* FORGOT PASSWORD */}

            <Text style={styles.sectionTitle}>Khôi phục tài khoản</Text>

            <TouchableOpacity
              style={styles.recoveryCard}
              activeOpacity={0.8}
              onPress={() => router.push("/forgot-password")}
            >
              <View style={styles.iconBox}>
                <Ionicons
                  name="mail-unread-outline"
                  size={20}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.recoveryContent}>
                <Text style={styles.recoveryTitle}>Quên mật khẩu?</Text>

                <Text style={styles.recoverySubtitle}>
                  Xác minh email bằng OTP để tạo mật khẩu mới.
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
                Sau khi đổi mật khẩu thành công, bạn sẽ được đăng xuất và cần
                đăng nhập lại bằng mật khẩu mới.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  center: {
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
    alignItems: "center",
    paddingVertical: 18,
  },

  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  heroTitle: {
    marginTop: 12,
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.text,
  },

  heroDescription: {
    maxWidth: 310,
    marginTop: 6,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },

  sectionTitle: {
    marginTop: 18,
    marginBottom: 9,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  card: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },

  accountRow: {
    minHeight: 72,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  accountContent: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
  },

  accountLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  accountValue: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },

  passwordCard: {
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },

  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 7,
  },

  nextInputLabel: {
    marginTop: 15,
  },

  inputWrapper: {
    height: 50,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },

  input: {
    flex: 1,
    marginHorizontal: 9,
    fontSize: 13,
    color: COLORS.text,
  },

  passwordHint: {
    marginTop: 6,
    fontSize: 10,
    color: COLORS.textSecondary,
  },

  changeButton: {
    marginTop: 20,
    height: 48,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },

  changeButtonDisabled: {
    opacity: 0.65,
  },

  changeButtonText: {
    marginLeft: 7,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },

  recoveryCard: {
    minHeight: 74,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
  },

  recoveryContent: {
    flex: 1,
    marginHorizontal: 12,
  },

  recoveryTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },

  recoverySubtitle: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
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
