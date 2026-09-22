
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Dimensions,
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

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Trạng thái đang đăng nhập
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

            {/* Logo */}
            <View style={styles.logoContainer}>
              <View style={styles.logo}>
                <Ionicons
                  name="people"
                  size={isSmallScreen ? 32 : 36}
                  color="#fff"
                />
              </View>

              <Text style={styles.appName}>
                UPT Life
              </Text>

              <Text style={styles.tagline}>
                Kết nối sinh viên Đại học Phan Thiết
              </Text>
            </View>

            {/* Login Card */}
            <View style={styles.card}>
              <Text style={styles.title}>
                Đăng nhập
              </Text>

              <Text style={styles.description}>
                Đăng nhập để kết nối với cộng đồng sinh viên UPT
              </Text>

              {/* Email */}
              <Text style={styles.label}>
                Email sinh viên
              </Text>

              <View style={styles.inputContainer}>
                <Ionicons
                  name="mail-outline"
                  size={19}
                  color="#777"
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

              {/* Password */}
              <Text style={styles.label}>
                Mật khẩu
              </Text>

              <View style={styles.inputContainer}>
                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color="#777"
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
                    color="#777"
                  />
                </TouchableOpacity>
              </View>

              {/* Forgot password */}
              <TouchableOpacity
                style={styles.forgotButton}
                activeOpacity={0.7}
                disabled={loading}
              >
                <Text style={styles.forgotText}>
                  Quên mật khẩu?
                </Text>
              </TouchableOpacity>

              {/* Login */}
              <TouchableOpacity
                style={[
                  styles.loginButton,
                  loading && styles.loginButtonDisabled,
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
                      color="#fff"
                      style={styles.arrow}
                    />
                  </>
                )}
              </TouchableOpacity>

              {/* Register */}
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

            {/* Footer */}
            <Text style={styles.footer}>
              Dành riêng cho sinh viên Đại học Phan Thiết
            </Text>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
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

  /* =========================
     LOGO
  ========================= */

  logoContainer: {
    alignItems: "center",
    marginBottom: isShortScreen ? 20 : 26,
  },

  logo: {
    width: isSmallScreen ? 64 : 70,
    height: isSmallScreen ? 64 : 70,
    borderRadius: isSmallScreen ? 19 : 21,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },

  appName: {
    fontSize: isSmallScreen ? 25 : 28,
    fontWeight: "800",
    color: "#2563EB",
  },

  tagline: {
    fontSize: isSmallScreen ? 11 : 12,
    color: "#777",
    marginTop: 5,
    textAlign: "center",
    paddingHorizontal: 10,
  },

  /* =========================
     LOGIN CARD
  ========================= */

  card: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingHorizontal: isSmallScreen ? 18 : 21,
    paddingVertical: isShortScreen ? 18 : 21,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.07,
    shadowRadius: 8,

    elevation: 3,
  },

  title: {
    fontSize: isSmallScreen ? 22 : 24,
    fontWeight: "700",
    color: "#222",
  },

  description: {
    fontSize: isSmallScreen ? 11 : 12,
    color: "#777",
    marginTop: 5,
    marginBottom: isShortScreen ? 17 : 21,
    lineHeight: 18,
  },

  /* =========================
     INPUT
  ========================= */

  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
    marginBottom: 6,
    marginTop: 10,
  },

  inputContainer: {
    width: "100%",
    height: isSmallScreen ? 48 : 50,
    borderWidth: 1,
    borderColor: "#E2E5EA",
    borderRadius: 11,

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 12,
  },

  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: "#222",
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

  /* =========================
     FORGOT PASSWORD
  ========================= */

  forgotButton: {
    alignSelf: "flex-end",
    marginTop: 8,
  },

  forgotText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "500",
  },

  /* =========================
     LOGIN BUTTON
  ========================= */

  loginButton: {
    width: "100%",
    height: isSmallScreen ? 49 : 51,
    borderRadius: 11,
    backgroundColor: "#2563EB",

    marginTop: isShortScreen ? 17 : 20,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  loginButtonDisabled: {
    opacity: 0.7,
  },

  loginText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  arrow: {
    marginLeft: 7,
  },

  /* =========================
     REGISTER
  ========================= */

  registerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
    flexWrap: "wrap",
  },

  registerText: {
    color: "#777",
    fontSize: 12,
  },

  registerLink: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 5,
  },

  /* =========================
     FOOTER
  ========================= */

  footer: {
    textAlign: "center",
    color: "#999",
    fontSize: 10,
    marginTop: isShortScreen ? 16 : 20,
    paddingHorizontal: 10,
  },
});
