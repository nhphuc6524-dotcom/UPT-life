import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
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
import { login } from "../services/auth";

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

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    // Kiểm tra dữ liệu
    if (!email.trim()) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập email sinh viên."
      );
      return;
    }

    if (!password) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập mật khẩu."
      );
      return;
    }

    try {
      setLoading(true);

      // Gọi API /api/auth/login
      const session = await login(email, password);

      console.log(
        "LOGIN SUCCESS:",
        session.user
      );

      // Đăng nhập thành công
      router.replace("/(tabs)");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Đăng nhập thất bại. Vui lòng thử lại.";

      Alert.alert(
        "Đăng nhập thất bại",
        message
      );
    } finally {
      setLoading(false);
    }
  };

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
                <View style={styles.brandLineBlue} />
                <View style={styles.brandLineYellow} />
                <View style={styles.brandLineRed} />
              </View>

            </View>

            {/* =========================
                LOGIN CARD
            ========================= */}

            <View style={styles.card}>

              <Text style={styles.title}>
                Đăng nhập
              </Text>

              <Text style={styles.description}>
                Đăng nhập để kết nối với cộng đồng sinh viên UPT
              </Text>

              {/* =========================
                  EMAIL
              ========================= */}

              <Text style={styles.label}>
                Email sinh viên
              </Text>

              <View style={styles.inputContainer}>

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
                  editable={!loading}
                />

              </View>

              {/* =========================
                  PASSWORD
              ========================= */}

              <Text style={styles.label}>
                Mật khẩu
              </Text>

              <View style={styles.inputContainer}>

                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color={COLORS.primary}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Nhập mật khẩu"
                  placeholderTextColor="#999"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />

                <TouchableOpacity
                  onPress={() =>
                    setShowPassword(!showPassword)
                  }
                  style={styles.eyeButton}
                  disabled={loading}
                >
                  <Ionicons
                    name={
                      showPassword
                        ? "eye-outline"
                        : "eye-off-outline"
                    }
                    size={19}
                    color={COLORS.textSecondary}
                  />
                </TouchableOpacity>

              </View>

              {/* =========================
                  FORGOT PASSWORD
              ========================= */}

              <TouchableOpacity
                style={styles.forgotButton}
                activeOpacity={0.7}
                disabled={loading}
                onPress={() =>
                  router.push("/forgot-password")
                }
              >
                <Text style={styles.forgotText}>
                  Quên mật khẩu?
                </Text>
              </TouchableOpacity>

              {/* =========================
                  LOGIN BUTTON
              ========================= */}

              <TouchableOpacity
                style={[
                  styles.loginButton,
                  loading &&
                    styles.loginButtonDisabled,
                ]}
                onPress={handleLogin}
                activeOpacity={0.8}
                disabled={loading}
              >
                {loading ? (
                  <Text style={styles.loginText}>
                    Đang đăng nhập...
                  </Text>
                ) : (
                  <>
                    <Text style={styles.loginText}>
                      Đăng nhập
                    </Text>

                    <Ionicons
                      name="arrow-forward"
                      size={19}
                      color={COLORS.white}
                      style={styles.arrow}
                    />
                  </>
                )}
              </TouchableOpacity>

              {/* =========================
                  REGISTER
              ========================= */}

              <View style={styles.registerContainer}>

                <Text style={styles.registerText}>
                  Chưa có tài khoản?
                </Text>

                <TouchableOpacity
                  onPress={() =>
                    router.push("/register")
                  }
                  activeOpacity={0.7}
                  disabled={loading}
                >
                  <Text style={styles.registerLink}>
                    Đăng ký ngay
                  </Text>
                </TouchableOpacity>

              </View>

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
    paddingVertical: isShortScreen ? 20 : 28,
  },

  wrapper: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    justifyContent: "center",
    flexGrow: 1,
  },

  // =========================
  // LOGO
  // =========================

  logoContainer: {
    alignItems: "center",
    marginBottom: isShortScreen ? 20 : 26,
  },

  logoWrapper: {
    width: isSmallScreen ? 100 : 115,
    height: isSmallScreen ? 100 : 115,

    borderRadius: isSmallScreen ? 50 : 57.5,

    backgroundColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 10,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.10,
    shadowRadius: 7,

    elevation: 4,
  },

  logoImage: {
    width: "100%",
    height: "100%",
  },

  appName: {
    fontSize: isSmallScreen ? 26 : 30,
    fontWeight: "900",
    color: COLORS.primary,
    letterSpacing: 0.3,
  },

  tagline: {
    fontSize: isSmallScreen ? 11 : 12,
    color: COLORS.textSecondary,
    marginTop: 5,
    textAlign: "center",
    paddingHorizontal: 10,
  },

  // =========================
  // BRAND LINE
  // =========================

  brandLine: {
    flexDirection: "row",
    height: 4,
    width: isSmallScreen ? 95 : 110,
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 10,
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
  // LOGIN CARD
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
      isShortScreen ? 17 : 21,

    lineHeight: 18,
  },

  // =========================
  // INPUT
  // =========================

  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,

    marginBottom: 6,
    marginTop: 10,
  },

  inputContainer: {
    width: "100%",

    height:
      isSmallScreen ? 48 : 50,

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

  eyeButton: {
    width: 30,
    height: 40,

    alignItems: "center",
    justifyContent: "center",

    marginLeft: 5,
  },

  // =========================
  // FORGOT PASSWORD
  // =========================

  forgotButton: {
    alignSelf: "flex-end",
    marginTop: 8,
  },

  forgotText: {
    color: COLORS.primary,

    fontSize: 12,

    fontWeight: "600",
  },

  // =========================
  // LOGIN BUTTON
  // =========================

  loginButton: {
    width: "100%",

    height:
      isSmallScreen ? 49 : 51,

    borderRadius: 12,

    backgroundColor: COLORS.primary,

    marginTop:
      isShortScreen ? 17 : 20,

    flexDirection: "row",

    alignItems: "center",
    justifyContent: "center",

    shadowColor: COLORS.primary,

    shadowOffset: {
      width: 0,
      height: 4,
    },

    shadowOpacity: 0.20,

    shadowRadius: 7,

    elevation: 4,
  },

  loginButtonDisabled: {
    opacity: 0.7,
  },

  loginText: {
    color: COLORS.white,

    fontSize: 14,

    fontWeight: "800",
  },

  arrow: {
    marginLeft: 7,
  },

  // =========================
  // REGISTER
  // =========================

  registerContainer: {
    flexDirection: "row",

    justifyContent: "center",
    alignItems: "center",

    marginTop: 18,

    flexWrap: "wrap",
  },

  registerText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },

  registerLink: {
    color: COLORS.primary,

    fontSize: 12,

    fontWeight: "800",

    marginLeft: 5,
  },

  // =========================
  // FOOTER
  // =========================

  footerContainer: {
    flexDirection: "row",

    alignItems: "center",
    justifyContent: "center",

    marginTop:
      isShortScreen ? 16 : 20,

    paddingHorizontal: 10,
  },

  footer: {
    textAlign: "center",

    color: COLORS.textLight,

    fontSize: 10,

    marginLeft: 5,
  },
});