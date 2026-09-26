import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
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

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } =
  Dimensions.get("window");

const isSmallScreen = SCREEN_WIDTH < 380;
const isShortScreen = SCREEN_HEIGHT < 700;

// =========================
// UPT LIFE COLORS
// =========================

const COLORS = {
  primary: "#1238F5",
  primaryDark: "#0A2CC7",
  primaryLight: "#E8EDFF",

  yellow: "#FFE51C",
  yellowLight: "#FFFBE6",

  red: "#C91F2E",

  background: "#FFFDF2",
  white: "#FFFFFF",

  text: "#171717",
  textSecondary: "#6B7280",
  textLight: "#9CA3AF",

  border: "#E5E7EB",
};

const OTP_LENGTH = 6;
const OTP_COUNTDOWN = 60;

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");

  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [countdown, setCountdown] = useState(0);

  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] =
    useState(false);
  const [resettingPassword, setResettingPassword] =
    useState(false);

  // =========================
  // COUNTDOWN
  // =========================

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setCountdown((current) => {
        if (current <= 1) {
          clearInterval(timer);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown]);

  // =========================
  // EMAIL VALIDATION
  // =========================

  const isValidUptEmail = (value: string) => {
    return /^[a-zA-Z0-9._%+-]+@stu\.upt\.edu\.vn$/i.test(
      value.trim()
    );
  };

  // =========================
  // SEND OTP
  // =========================

  const handleSendOtp = async () => {
    const normalizedEmail =
      email.trim().toLowerCase();

    if (!normalizedEmail) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập email sinh viên."
      );
      return;
    }

    if (!isValidUptEmail(normalizedEmail)) {
      Alert.alert(
        "Email không hợp lệ",
        "Vui lòng sử dụng email @stu.upt.edu.vn."
      );
      return;
    }

    if (sendingOtp) {
      return;
    }

    try {
      setSendingOtp(true);

      const response = await fetch(
        `${API_URL}/api/auth/forgot-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
          }),
        }
      );

      const result = await response.json();

      console.log(
        "========== FORGOT PASSWORD =========="
      );
      console.log("STATUS:", response.status);
      console.log(
        "RESULT:",
        JSON.stringify(result, null, 2)
      );
      console.log(
        "======================================"
      );

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            "Không thể gửi mã OTP."
        );
      }

      setEmail(normalizedEmail);
      setOtp("");
      setOtpSent(true);
      setOtpVerified(false);
      setCountdown(OTP_COUNTDOWN);

      Alert.alert(
        "Đã gửi OTP",
        `Mã xác nhận đã được gửi đến ${normalizedEmail}.`
      );
    } catch (error) {
      Alert.alert(
        "Gửi OTP thất bại",
        error instanceof Error
          ? error.message
          : "Không thể gửi OTP."
      );
    } finally {
      setSendingOtp(false);
    }
  };

  // =========================
  // VERIFY OTP
  // =========================

  const handleVerifyOtp = async () => {
    const normalizedEmail =
      email.trim().toLowerCase();

    const normalizedOtp = otp.trim();

    if (!/^\d{6}$/.test(normalizedOtp)) {
      Alert.alert(
        "OTP không hợp lệ",
        "Vui lòng nhập đủ 6 chữ số."
      );
      return;
    }

    if (verifyingOtp) {
      return;
    }

    try {
      setVerifyingOtp(true);

      const response = await fetch(
        `${API_URL}/api/auth/verify-reset-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
            code: normalizedOtp,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            "OTP không chính xác."
        );
      }

      setOtpVerified(true);

      Alert.alert(
        "Xác nhận thành công",
        "Bạn có thể tạo mật khẩu mới."
      );
    } catch (error) {
      Alert.alert(
        "Xác nhận thất bại",
        error instanceof Error
          ? error.message
          : "OTP không chính xác."
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  // =========================
  // RESET PASSWORD
  // =========================

  const handleResetPassword = async () => {
    if (!newPassword) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập mật khẩu mới."
      );
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert(
        "Mật khẩu quá ngắn",
        "Mật khẩu phải có ít nhất 6 ký tự."
      );
      return;
    }

    if (!confirmPassword) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập lại mật khẩu."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert(
        "Mật khẩu không khớp",
        "Vui lòng nhập lại mật khẩu chính xác."
      );
      return;
    }

    if (resettingPassword) {
      return;
    }

    try {
      setResettingPassword(true);

      const response = await fetch(
        `${API_URL}/api/auth/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            newPassword,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            "Không thể đổi mật khẩu."
        );
      }

      Alert.alert(
        "Đổi mật khẩu thành công 🎉",
        "Mật khẩu mới đã được cập nhật. Vui lòng đăng nhập lại.",
        [
          {
            text: "Đăng nhập",
            onPress: () => {
              router.replace("/login");
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        "Đổi mật khẩu thất bại",
        error instanceof Error
          ? error.message
          : "Không thể đổi mật khẩu."
      );
    } finally {
      setResettingPassword(false);
    }
  };

  // =========================
  // GET CURRENT STEP
  // =========================

  const getStepTitle = () => {
    if (otpVerified) {
      return "Tạo mật khẩu mới";
    }

    if (otpSent) {
      return "Xác nhận OTP";
    }

    return "Quên mật khẩu?";
  };

  const getStepDescription = () => {
    if (otpVerified) {
      return "Nhập mật khẩu mới cho tài khoản của bạn.";
    }

    if (otpSent) {
      return "Mã xác nhận đã được gửi đến email của bạn.";
    }

    return "Nhập email sinh viên để nhận mã OTP đặt lại mật khẩu.";
  };

  const getStepIcon = () => {
    if (otpVerified) {
      return "lock-open-outline";
    }

    if (otpSent) {
      return "mail-open-outline";
    }

    return "key-outline";
  };

  // =========================
  // UI
  // =========================

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : "height"
        }
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.wrapper}>

            {/* =========================
                BACK BUTTON
            ========================= */}

            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.replace("/login")}
              activeOpacity={0.7}
              disabled={
                sendingOtp ||
                verifyingOtp ||
                resettingPassword
              }
            >
              <Ionicons
                name="arrow-back"
                size={21}
                color={COLORS.text}
              />
            </TouchableOpacity>

            {/* =========================
                UPT LOGO
            ========================= */}

            <View style={styles.logoContainer}>

              <View style={styles.logoWrapper}>
                <Image
                  source={require("../../assets/images/upt-logo.png")}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>

              <Text style={styles.appName}>
                UPT Life
              </Text>

              <Text style={styles.tagline}>
                Kết nối – Chia sẻ – Trải nghiệm
              </Text>

              <View style={styles.brandLine}>
                <View
                  style={styles.brandLineBlue}
                />

                <View
                  style={styles.brandLineYellow}
                />

                <View
                  style={styles.brandLineRed}
                />
              </View>

            </View>

            {/* =========================
                FORGOT PASSWORD CARD
            ========================= */}

            <View style={styles.card}>

              {/* STEP ICON */}

              <View style={styles.stepIcon}>
                <Ionicons
                  name={getStepIcon()}
                  size={28}
                  color={COLORS.primary}
                />
              </View>

              {/* TITLE */}

              <Text style={styles.title}>
                {getStepTitle()}
              </Text>

              {/* DESCRIPTION */}

              <Text style={styles.description}>
                {getStepDescription()}
              </Text>

              {/* =========================
                  STEP 1
              ========================= */}

              {!otpSent && (
                <>
                  <Text style={styles.label}>
                    Email sinh viên
                  </Text>

                  <View
                    style={styles.inputContainer}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={19}
                      color={COLORS.primary}
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Nhập email sinh viên"
                      placeholderTextColor="#999"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!sendingOtp}
                    />
                  </View>

                  <Text style={styles.helperText}>
                    Chỉ sử dụng email @stu.upt.edu.vn
                  </Text>

                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      sendingOtp &&
                        styles.buttonDisabled,
                    ]}
                    onPress={handleSendOtp}
                    activeOpacity={0.8}
                    disabled={sendingOtp}
                  >
                    {sendingOtp ? (
                      <ActivityIndicator
                        size="small"
                        color={COLORS.white}
                      />
                    ) : (
                      <>
                        <Text
                          style={styles.buttonText}
                        >
                          Gửi mã OTP
                        </Text>

                        <Ionicons
                          name="arrow-forward"
                          size={19}
                          color={COLORS.white}
                          style={styles.buttonIcon}
                        />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}

              {/* =========================
                  STEP 2
              ========================= */}

              {otpSent && !otpVerified && (
                <>
                  <View style={styles.emailBox}>
                    <Ionicons
                      name="mail"
                      size={18}
                      color={COLORS.primary}
                    />

                    <Text
                      style={styles.emailText}
                      numberOfLines={1}
                    >
                      {email}
                    </Text>
                  </View>

                  <Text style={styles.label}>
                    Mã OTP
                  </Text>

                  <View
                    style={styles.inputContainer}
                  >
                    <Ionicons
                      name="keypad-outline"
                      size={20}
                      color={COLORS.primary}
                    />

                    <TextInput
                      style={styles.otpInput}
                      placeholder="Nhập 6 chữ số"
                      placeholderTextColor="#999"
                      value={otp}
                      onChangeText={(value) => {
                        setOtp(
                          value
                            .replace(/\D/g, "")
                            .slice(
                              0,
                              OTP_LENGTH
                            )
                        );
                      }}
                      keyboardType="number-pad"
                      maxLength={OTP_LENGTH}
                      editable={!verifyingOtp}
                    />
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      verifyingOtp &&
                        styles.buttonDisabled,
                    ]}
                    onPress={handleVerifyOtp}
                    activeOpacity={0.8}
                    disabled={verifyingOtp}
                  >
                    {verifyingOtp ? (
                      <ActivityIndicator
                        size="small"
                        color={COLORS.white}
                      />
                    ) : (
                      <>
                        <Text
                          style={styles.buttonText}
                        >
                          Xác nhận OTP
                        </Text>

                        <Ionicons
                          name="checkmark-circle-outline"
                          size={19}
                          color={COLORS.white}
                          style={styles.buttonIcon}
                        />
                      </>
                    )}
                  </TouchableOpacity>

                  <View
                    style={styles.resendContainer}
                  >
                    {countdown > 0 ? (
                      <Text
                        style={
                          styles.resendDisabled
                        }
                      >
                        Gửi lại mã sau{" "}
                        {countdown}s
                      </Text>
                    ) : (
                      <TouchableOpacity
                        onPress={handleSendOtp}
                        disabled={sendingOtp}
                      >
                        <Text
                          style={
                            styles.resendLink
                          }
                        >
                          Gửi lại mã OTP
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </>
              )}

              {/* =========================
                  STEP 3
              ========================= */}

              {otpVerified && (
                <>
                  <Text style={styles.label}>
                    Mật khẩu mới
                  </Text>

                  <View
                    style={styles.inputContainer}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={19}
                      color={COLORS.primary}
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Nhập mật khẩu mới"
                      placeholderTextColor="#999"
                      value={newPassword}
                      onChangeText={
                        setNewPassword
                      }
                      secureTextEntry={
                        !showPassword
                      }
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!resettingPassword}
                    />

                    <TouchableOpacity
                      onPress={() =>
                        setShowPassword(
                          !showPassword
                        )
                      }
                      style={styles.eyeButton}
                      disabled={resettingPassword}
                    >
                      <Ionicons
                        name={
                          showPassword
                            ? "eye-outline"
                            : "eye-off-outline"
                        }
                        size={19}
                        color={
                          COLORS.textSecondary
                        }
                      />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.label}>
                    Nhập lại mật khẩu
                  </Text>

                  <View
                    style={styles.inputContainer}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={19}
                      color={COLORS.primary}
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Nhập lại mật khẩu"
                      placeholderTextColor="#999"
                      value={confirmPassword}
                      onChangeText={
                        setConfirmPassword
                      }
                      secureTextEntry={
                        !showPassword
                      }
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!resettingPassword}
                    />
                  </View>

                  <Text style={styles.passwordHint}>
                    Mật khẩu phải có ít nhất 6 ký tự.
                  </Text>

                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      resettingPassword &&
                        styles.buttonDisabled,
                    ]}
                    onPress={
                      handleResetPassword
                    }
                    activeOpacity={0.8}
                    disabled={resettingPassword}
                  >
                    {resettingPassword ? (
                      <ActivityIndicator
                        size="small"
                        color={COLORS.white}
                      />
                    ) : (
                      <>
                        <Text
                          style={styles.buttonText}
                        >
                          Đổi mật khẩu
                        </Text>

                        <Ionicons
                          name="checkmark-circle-outline"
                          size={19}
                          color={COLORS.white}
                          style={styles.buttonIcon}
                        />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}

              {/* =========================
                  BACK TO LOGIN
              ========================= */}

              <TouchableOpacity
                style={styles.loginButton}
                onPress={() =>
                  router.replace("/login")
                }
                activeOpacity={0.7}
                disabled={
                  sendingOtp ||
                  verifyingOtp ||
                  resettingPassword
                }
              >
                <Ionicons
                  name="arrow-back"
                  size={15}
                  color={COLORS.textSecondary}
                />

                <Text style={styles.loginText}>
                  Quay lại đăng nhập
                </Text>
              </TouchableOpacity>

            </View>

            {/* =========================
                FOOTER
            ========================= */}

            <View style={styles.footerContainer}>

              <Ionicons
                name="school-outline"
                size={14}
                color={COLORS.primary}
              />

              <Text style={styles.footer}>
                Dành riêng cho sinh viên Đại học Phan Thiết
              </Text>

            </View>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ======================================================
// STYLES
// ======================================================

const styles = StyleSheet.create({

  // =========================
  // CONTAINER
  // =========================

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  keyboard: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: isSmallScreen ? 16 : 20,
    paddingVertical: isShortScreen ? 16 : 24,
  },

  wrapper: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    justifyContent: "center",
    flexGrow: 1,
  },

  // =========================
  // BACK BUTTON
  // =========================

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,

    backgroundColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    marginBottom: isShortScreen ? 12 : 16,

    borderWidth: 1,
    borderColor: "#F0F0F0",

    shadowColor: "#000",

    shadowOffset: {
      width: 0,
      height: 2,
    },

    shadowOpacity: 0.06,
    shadowRadius: 5,

    elevation: 2,
  },

  // =========================
  // LOGO
  // =========================

  logoContainer: {
    alignItems: "center",
    marginBottom: isShortScreen ? 18 : 24,
  },

  logoWrapper: {
    width: isSmallScreen ? 78 : 88,
    height: isSmallScreen ? 78 : 88,

    borderRadius: isSmallScreen ? 39 : 44,

    backgroundColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 8,

    shadowColor: "#000",

    shadowOffset: {
      width: 0,
      height: 3,
    },

    shadowOpacity: 0.1,
    shadowRadius: 7,

    elevation: 4,
  },

  logoImage: {
    width: "100%",
    height: "100%",
  },

  appName: {
    fontSize: isSmallScreen ? 25 : 29,

    fontWeight: "900",

    color: COLORS.primary,

    letterSpacing: 0.3,
  },

  tagline: {
    fontSize: isSmallScreen ? 10 : 11,

    color: COLORS.textSecondary,

    marginTop: 4,

    textAlign: "center",

    paddingHorizontal: 10,
  },

  // =========================
  // BRAND LINE
  // =========================

  brandLine: {
    flexDirection: "row",

    height: 4,

    width: isSmallScreen ? 90 : 105,

    borderRadius: 10,

    overflow: "hidden",

    marginTop: 9,
  },

  brandLineBlue: {
    flex: 2,
    backgroundColor: COLORS.primary,
  },

  brandLineYellow: {
    flex: 2,
    backgroundColor: COLORS.yellow,
  },

  brandLineRed: {
    flex: 1,
    backgroundColor: COLORS.red,
  },

  // =========================
  // CARD
  // =========================

  card: {
    width: "100%",

    backgroundColor: COLORS.white,

    borderRadius: 20,

    paddingHorizontal:
      isSmallScreen ? 18 : 21,

    paddingVertical:
      isShortScreen ? 18 : 21,

    borderWidth: 1,
    borderColor: "#F0F0F0",

    shadowColor: "#000",

    shadowOffset: {
      width: 0,
      height: 4,
    },

    shadowOpacity: 0.08,

    shadowRadius: 10,

    elevation: 4,
  },

  // =========================
  // STEP ICON
  // =========================

  stepIcon: {
    width: 50,
    height: 50,

    borderRadius: 16,

    backgroundColor: COLORS.primaryLight,

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 12,
  },

  // =========================
  // TITLE
  // =========================

  title: {
    fontSize: isSmallScreen ? 22 : 24,

    fontWeight: "800",

    color: COLORS.text,
  },

  description: {
    fontSize: isSmallScreen ? 11 : 12,

    color: COLORS.textSecondary,

    marginTop: 5,

    marginBottom:
      isShortScreen ? 15 : 19,

    lineHeight: 18,
  },

  // =========================
  // LABEL
  // =========================

  label: {
    fontSize: 12,

    fontWeight: "700",

    color: COLORS.text,

    marginBottom: 6,

    marginTop: 10,
  },

  // =========================
  // INPUT
  // =========================

  inputContainer: {
    width: "100%",

    height: isSmallScreen ? 48 : 50,

    borderWidth: 1,

    borderColor: COLORS.border,

    borderRadius: 12,

    backgroundColor: "#FAFAFA",

    flexDirection: "row",

    alignItems: "center",

    paddingHorizontal: 12,
  },

  input: {
    flex: 1,

    minWidth: 0,

    fontSize: 13,

    color: COLORS.text,

    marginLeft: 9,

    paddingVertical: 0,
  },

  // =========================
  // OTP INPUT
  // =========================

  otpInput: {
    flex: 1,

    minWidth: 0,

    fontSize: 20,

    fontWeight: "800",

    color: COLORS.text,

    letterSpacing: 6,

    marginLeft: 10,

    paddingVertical: 0,
  },

  // =========================
  // EYE
  // =========================

  eyeButton: {
    width: 30,

    height: 40,

    alignItems: "center",

    justifyContent: "center",

    marginLeft: 5,
  },

  // =========================
  // HELPER
  // =========================

  helperText: {
    color: COLORS.textLight,

    fontSize: 10,

    marginTop: 5,

    marginLeft: 2,
  },

  passwordHint: {
    color: COLORS.textLight,

    fontSize: 10,

    marginTop: 5,

    marginLeft: 2,
  },

  // =========================
  // EMAIL BOX
  // =========================

  emailBox: {
    minHeight: 45,

    borderRadius: 12,

    backgroundColor: COLORS.primaryLight,

    borderWidth: 1,

    borderColor: "#D8E1FF",

    flexDirection: "row",

    alignItems: "center",

    paddingHorizontal: 12,

    marginBottom: 5,
  },

  emailText: {
    flex: 1,

    color: COLORS.primary,

    fontSize: 12,

    fontWeight: "700",

    marginLeft: 8,
  },

  // =========================
  // PRIMARY BUTTON
  // =========================

  primaryButton: {
    width: "100%",

    height: isSmallScreen ? 49 : 51,

    borderRadius: 12,

    backgroundColor: COLORS.primary,

    marginTop: isShortScreen ? 17 : 20,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    shadowColor: COLORS.primary,

    shadowOffset: {
      width: 0,
      height: 4,
    },

    shadowOpacity: 0.2,

    shadowRadius: 7,

    elevation: 4,
  },

  buttonDisabled: {
    opacity: 0.7,
  },

  buttonText: {
    color: COLORS.white,

    fontSize: 14,

    fontWeight: "800",
  },

  buttonIcon: {
    marginLeft: 7,
  },

  // =========================
  // RESEND OTP
  // =========================

  resendContainer: {
    minHeight: 38,

    justifyContent: "center",

    alignItems: "center",

    marginTop: 8,
  },

  resendLink: {
    color: COLORS.primary,

    fontSize: 12,

    fontWeight: "700",
  },

  resendDisabled: {
    color: COLORS.textLight,

    fontSize: 12,
  },

  // =========================
  // BACK LOGIN
  // =========================

  loginButton: {
    flexDirection: "row",

    justifyContent: "center",

    alignItems: "center",

    marginTop: 18,

    paddingVertical: 8,
  },

  loginText: {
    color: COLORS.textSecondary,

    fontSize: 12,

    marginLeft: 5,

    fontWeight: "600",
  },

  // =========================
  // FOOTER
  // =========================

  footerContainer: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    marginTop: isShortScreen ? 15 : 20,

    paddingHorizontal: 10,
  },

  footer: {
    textAlign: "center",

    color: COLORS.textLight,

    fontSize: 10,

    marginLeft: 5,
  },
}); 