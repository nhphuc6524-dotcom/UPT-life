import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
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
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } =
  Dimensions.get("window");

const isSmallScreen = SCREEN_WIDTH < 380;
const isShortScreen = SCREEN_HEIGHT < 700;

export default function RegisterScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = () => {
    // Sau này gọi API đăng ký.
    router.replace("/login");
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={
          Platform.OS === "ios" ? "padding" : "height"
        }
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.wrapper}>

            {/* Back button */}
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Ionicons
                name="arrow-back"
                size={22}
                color="#222"
              />
            </TouchableOpacity>

            {/* Logo */}
            <View style={styles.logo}>
              <Ionicons
                name="person-add"
                size={isSmallScreen ? 29 : 32}
                color="#fff"
              />
            </View>

            {/* Title */}
            <Text style={styles.title}>
              Tạo tài khoản
            </Text>

            <Text style={styles.description}>
              Tham gia cộng đồng sinh viên Đại học Phan Thiết
            </Text>

            {/* Họ và tên */}
            <Text style={styles.label}>
              Họ và tên
            </Text>

            <View style={styles.inputContainer}>
              <Ionicons
                name="person-outline"
                size={19}
                color="#777"
              />

              <TextInput
                style={styles.input}
                placeholder="Nhập họ và tên"
                placeholderTextColor="#999"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            {/* Mã sinh viên */}
            <Text style={styles.label}>
              Mã sinh viên
            </Text>

            <View style={styles.inputContainer}>
              <Ionicons
                name="card-outline"
                size={19}
                color="#777"
              />

              <TextInput
                style={styles.input}
                placeholder="Nhập mã sinh viên"
                placeholderTextColor="#999"
                value={studentId}
                onChangeText={setStudentId}
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>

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
              />
            </View>

            {/* Mật khẩu */}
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
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Register button */}
            <TouchableOpacity
              style={styles.button}
              onPress={handleRegister}
              activeOpacity={0.8}
            >
              <Text style={styles.buttonText}>
                Đăng ký
              </Text>

              <Ionicons
                name="arrow-forward"
                size={19}
                color="#fff"
                style={styles.arrow}
              />
            </TouchableOpacity>

            {/* Login */}
            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>
                Đã có tài khoản?
              </Text>

              <TouchableOpacity
                onPress={() => router.replace("/login")}
                activeOpacity={0.7}
              >
                <Text style={styles.loginLink}>
                  Đăng nhập
                </Text>
              </TouchableOpacity>
            </View>

            {/* Footer */}
            <Text style={styles.footer}>
              UPT Life • Đại học Phan Thiết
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
    paddingVertical: isShortScreen ? 16 : 24,
  },

  wrapper: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    flexGrow: 1,
  },

  /* =========================
     BACK BUTTON
  ========================= */

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: isShortScreen ? 16 : 20,
  },

  /* =========================
     LOGO
  ========================= */

  logo: {
    width: isSmallScreen ? 58 : 64,
    height: isSmallScreen ? 58 : 64,
    borderRadius: isSmallScreen ? 17 : 18,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: isShortScreen ? 13 : 16,
  },

  /* =========================
     TITLE
  ========================= */

  title: {
    fontSize: isSmallScreen ? 24 : 27,
    fontWeight: "800",
    color: "#222",
  },

  description: {
    color: "#777",
    fontSize: isSmallScreen ? 11 : 12,
    marginTop: 5,
    marginBottom: isShortScreen ? 16 : 19,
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
    marginTop: 9,
  },

  inputContainer: {
    width: "100%",
    height: isSmallScreen ? 48 : 50,
    borderWidth: 1,
    borderColor: "#E2E5EA",
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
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

  /* =========================
     BUTTON
  ========================= */

  button: {
    width: "100%",
    height: isSmallScreen ? 49 : 51,
    backgroundColor: "#2563EB",
    borderRadius: 11,
    marginTop: isShortScreen ? 19 : 23,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  arrow: {
    marginLeft: 7,
  },

  /* =========================
     LOGIN
  ========================= */

  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
    flexWrap: "wrap",
  },

  loginText: {
    color: "#777",
    fontSize: 12,
  },

  loginLink: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 12,
    marginLeft: 5,
  },

  /* =========================
     FOOTER
  ========================= */

  footer: {
    textAlign: "center",
    color: "#AAAAAA",
    fontSize: 10,
    marginTop: isShortScreen ? 15 : 20,
  },
});