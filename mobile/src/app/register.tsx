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

const OTP_LENGTH = 6;
const OTP_COUNTDOWN = 60;

// ======================================================
// UPT LIFE COLORS
// ======================================================

const COLORS = {
  primary: "#1238F5",
  primaryDark: "#0A2CC7",
  primaryLight: "#E8EDFF",

  yellow: "#FFE51C",
  yellowLight: "#FFFBE6",

  red: "#C91F2E",
  redLight: "#FFF0F1",

  green: "#16A34A",
  greenLight: "#F0FDF4",

  background: "#FFFDF2",
  white: "#FFFFFF",

  text: "#171717",
  textSecondary: "#6B7280",
  textLight: "#9CA3AF",

  border: "#E5E7EB",
};

export default function RegisterScreen() {
  // ======================================================
  // FORM
  // ======================================================

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");

  // ======================================================
  // OTP
  // ======================================================

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);

  const [countdown, setCountdown] = useState(0);

  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [registering, setRegistering] = useState(false);

  // ======================================================
  // COUNTDOWN
  // ======================================================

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

  // ======================================================
  // VALIDATE EMAIL
  // ======================================================

  const isValidUptEmail = (value: string) => {
    return /^[a-zA-Z0-9._%+-]+@stu\.upt\.edu\.vn$/i.test(
      value.trim()
    );
  };

  // ======================================================
  // VALIDATE FORM
  // ======================================================

  const validateRegisterForm = () => {
    const trimmedName = name.trim();
    const trimmedStudentId = studentId.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập họ và tên."
      );
      return false;
    }

    if (trimmedName.length < 2) {
      Alert.alert(
        "Họ tên không hợp lệ",
        "Vui lòng nhập họ và tên đầy đủ."
      );
      return false;
    }

    if (!trimmedStudentId) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập mã sinh viên."
      );
      return false;
    }

    if (!trimmedEmail) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập email sinh viên."
      );
      return false;
    }

    if (!isValidUptEmail(trimmedEmail)) {
      Alert.alert(
        "Email không hợp lệ",
        "Vui lòng sử dụng email sinh viên có dạng @stu.upt.edu.vn."
      );
      return false;
    }

    if (!password) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập mật khẩu."
      );
      return false;
    }

    if (password.length < 6) {
      Alert.alert(
        "Mật khẩu quá ngắn",
        "Mật khẩu phải có ít nhất 6 ký tự."
      );
      return false;
    }

    return true;
  };

  // ======================================================
  // SEND OTP
  // ======================================================

  const handleSendOtp = async () => {
    if (!validateRegisterForm()) {
      return;
    }

    if (sendingOtp) {
      return;
    }

    const normalizedEmail =
      email.trim().toLowerCase();

    try {
      setSendingOtp(true);

      const response = await fetch(
        `${API_URL}/api/auth/send-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            studentId: studentId.trim(),
            email: normalizedEmail,
            purpose: "REGISTER",
          }),
        }
      );

      const result = await response.json();

      console.log(
        "========== SEND OTP RESPONSE =========="
      );
      console.log(
        "URL:",
        `${API_URL}/api/auth/send-otp`
      );
      console.log("STATUS:", response.status);
      console.log("OK:", response.ok);
      console.log(
        "RESULT:",
        JSON.stringify(result, null, 2)
      );
      console.log(
        "========================================"
      );

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            "Không thể gửi mã OTP."
        );
      }

      setOtp("");
      setOtpSent(true);
      setOtpVerified(false);
      setCountdown(OTP_COUNTDOWN);

      Alert.alert(
        "Đã gửi mã OTP",
        `Mã xác nhận đã được gửi đến ${normalizedEmail}. Vui lòng kiểm tra hộp thư.`
      );
    } catch (error) {
      console.error(
        "Send OTP error:",
        error
      );

      Alert.alert(
        "Gửi OTP thất bại",
        error instanceof Error
          ? error.message
          : "Không thể gửi mã OTP. Vui lòng thử lại."
      );
    } finally {
      setSendingOtp(false);
    }
  };

  // ======================================================
  // VERIFY OTP + REGISTER
  // ======================================================

  const handleVerifyOtp = async () => {
    const normalizedEmail =
      email.trim().toLowerCase();

    const normalizedOtp = otp.trim();

    if (!normalizedOtp) {
      Alert.alert(
        "Thiếu mã OTP",
        "Vui lòng nhập mã OTP được gửi đến email."
      );
      return;
    }

    if (normalizedOtp.length !== OTP_LENGTH) {
      Alert.alert(
        "Mã OTP không hợp lệ",
        "Mã OTP phải gồm 6 chữ số."
      );
      return;
    }

    if (!/^\d{6}$/.test(normalizedOtp)) {
      Alert.alert(
        "Mã OTP không hợp lệ",
        "Mã OTP chỉ được chứa 6 chữ số."
      );
      return;
    }

    if (verifyingOtp || registering) {
      return;
    }

    try {
      setVerifyingOtp(true);

      // ==================================================
      // 1. VERIFY OTP
      // ==================================================

      const verifyResponse = await fetch(
        `${API_URL}/api/auth/verify-otp`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            studentId: studentId.trim(),
            email: normalizedEmail,
            code: normalizedOtp,
            purpose: "REGISTER",
          }),
        }
      );

      const verifyResult =
        await verifyResponse.json();

      console.log(
        "========== VERIFY OTP RESPONSE =========="
      );

      console.log(
        "URL:",
        `${API_URL}/api/auth/verify-otp`
      );

      console.log(
        "STATUS:",
        verifyResponse.status
      );

      console.log(
        "RESULT:",
        JSON.stringify(
          verifyResult,
          null,
          2
        )
      );

      console.log(
        "=========================================="
      );

      if (
        !verifyResponse.ok ||
        !verifyResult.success
      ) {
        throw new Error(
          verifyResult.message ||
            "Mã OTP không chính xác."
        );
      }

      // ==================================================
      // 2. OTP ĐÚNG
      // ==================================================

      setOtpVerified(true);

      // ==================================================
      // 3. TẠO TÀI KHOẢN NGAY
      // ==================================================

      setRegistering(true);

      const registerResponse =
        await fetch(
          `${API_URL}/api/auth/register`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              fullName: name.trim(),
              studentId:
                studentId.trim(),
              email: normalizedEmail,
              password,
            }),
          }
        );

      const registerResult =
        await registerResponse.json();

      console.log(
        "========== REGISTER RESPONSE =========="
      );

      console.log(
        "URL:",
        `${API_URL}/api/auth/register`
      );

      console.log(
        "STATUS:",
        registerResponse.status
      );

      console.log(
        "RESULT:",
        JSON.stringify(
          registerResult,
          null,
          2
        )
      );

      console.log(
        "========================================"
      );

      if (
        !registerResponse.ok ||
        !registerResult.success
      ) {
        throw new Error(
          registerResult.message ||
            "Không thể tạo tài khoản."
        );
      }

      // ==================================================
      // 4. THÀNH CÔNG
      // ==================================================

      Alert.alert(
        "Đăng ký thành công 🎉",
        "Tài khoản của bạn đã được tạo. Đang chuyển đến trang đăng nhập...",
        [
          {
            text: "Đăng nhập",
            onPress: () => {
              router.replace("/login");
            },
          },
        ]
      );

      setTimeout(() => {
        router.replace("/login");
      }, 1000);
    } catch (error) {
      console.error(
        "Verify/Register error:",
        error
      );

      setOtpVerified(false);

      Alert.alert(
        "Đăng ký thất bại",
        error instanceof Error
          ? error.message
          : "Không thể xác nhận OTP hoặc tạo tài khoản."
      );
    } finally {
      setVerifyingOtp(false);
      setRegistering(false);
    }
  };

  // ======================================================
  // RESET OTP / CHANGE EMAIL
  // ======================================================

  const handleChangeEmail = (
    value: string
  ) => {
    setEmail(value);

    setOtpSent(false);
    setOtpVerified(false);
    setOtp("");
    setCountdown(0);
  };

  // ======================================================
  // BACK
  // ======================================================

  const handleBack = () => {
    if (otpSent) {
      setOtpSent(false);
      setOtpVerified(false);
      setOtp("");
      setCountdown(0);
      return;
    }

    router.back();
  };

  // ======================================================
  // UI
  // ======================================================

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
          contentContainerStyle={
            styles.scrollContent
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.wrapper}>

            {/* ======================================
                HEADER
            ====================================== */}

            <View style={styles.header}>

              <TouchableOpacity
                style={styles.backButton}
                onPress={handleBack}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="arrow-back"
                  size={21}
                  color={COLORS.text}
                />
              </TouchableOpacity>

              <View style={styles.headerLogo}>
                <Image
                  source={require("../../assets/images/upt-logo.png")}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>

              <View style={styles.headerSpacer} />

            </View>

            {/* ======================================
                BRAND
            ====================================== */}

            <View style={styles.brandSection}>

              <Text style={styles.appName}>
                UPT Life
              </Text>

              <Text style={styles.tagline}>
                Kết nối – Chia sẻ – Trải nghiệm
              </Text>

              <View style={styles.brandLine}>

                <View
                  style={
                    styles.brandLineBlue
                  }
                />

                <View
                  style={
                    styles.brandLineYellow
                  }
                />

                <View
                  style={
                    styles.brandLineRed
                  }
                />

              </View>

            </View>

            {/* ======================================
                REGISTER CARD
            ====================================== */}

            <View style={styles.card}>

              {/* ==================================
                  FORM
              ================================== */}

              {!otpSent ? (
                <>
                  <View style={styles.titleRow}>

                    <View
                      style={
                        styles.titleIcon
                      }
                    >
                      <Ionicons
                        name="person-add-outline"
                        size={21}
                        color={
                          COLORS.primary
                        }
                      />
                    </View>

                    <View
                      style={
                        styles.titleContent
                      }
                    >
                      <Text
                        style={styles.title}
                      >
                        Tạo tài khoản
                      </Text>

                      <Text
                        style={
                          styles.description
                        }
                      >
                        Tham gia cộng đồng sinh viên Đại học Phan Thiết
                      </Text>
                    </View>

                  </View>

                  {/* HỌ TÊN */}

                  <Text style={styles.label}>
                    Họ và tên
                  </Text>

                  <View
                    style={
                      styles.inputContainer
                    }
                  >
                    <Ionicons
                      name="person-outline"
                      size={19}
                      color={
                        COLORS.primary
                      }
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Nhập họ và tên"
                      placeholderTextColor="#A0A0A0"
                      value={name}
                      onChangeText={
                        setName
                      }
                      autoCapitalize="words"
                      autoCorrect={false}
                    />
                  </View>

                  {/* MSSV */}

                  <Text style={styles.label}>
                    Mã sinh viên
                  </Text>

                  <View
                    style={
                      styles.inputContainer
                    }
                  >
                    <Ionicons
                      name="card-outline"
                      size={19}
                      color={
                        COLORS.primary
                      }
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Nhập mã sinh viên"
                      placeholderTextColor="#A0A0A0"
                      value={studentId}
                      onChangeText={
                        setStudentId
                      }
                      autoCapitalize="characters"
                      autoCorrect={false}
                    />
                  </View>

                  {/* EMAIL */}

                  <Text style={styles.label}>
                    Email sinh viên
                  </Text>

                  <View
                    style={[
                      styles.inputContainer,
                      email.length > 0 &&
                        !isValidUptEmail(
                          email
                        ) &&
                        styles.inputError,
                      isValidUptEmail(
                        email
                      ) &&
                        styles.inputSuccess,
                    ]}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={19}
                      color={
                        isValidUptEmail(
                          email
                        )
                          ? COLORS.green
                          : COLORS.primary
                      }
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="MãSV@stu.upt.edu.vn"
                      placeholderTextColor="#A0A0A0"
                      value={email}
                      onChangeText={
                        handleChangeEmail
                      }
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />

                    {isValidUptEmail(
                      email
                    ) && (
                      <Ionicons
                        name="checkmark-circle"
                        size={19}
                        color={
                          COLORS.green
                        }
                      />
                    )}
                  </View>

                  <Text
                    style={
                      styles.helperText
                    }
                  >
                    Chỉ sử dụng email sinh viên @stu.upt.edu.vn
                  </Text>

                  {/* PASSWORD */}

                  <Text style={styles.label}>
                    Mật khẩu
                  </Text>

                  <View
                    style={
                      styles.inputContainer
                    }
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={19}
                      color={
                        COLORS.primary
                      }
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Nhập mật khẩu"
                      placeholderTextColor="#A0A0A0"
                      value={password}
                      onChangeText={
                        setPassword
                      }
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>

                  {/* PASSWORD NOTE */}

                  <View
                    style={
                      styles.passwordHint
                    }
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={14}
                      color={
                        COLORS.primary
                      }
                    />

                    <Text
                      style={
                        styles.passwordHintText
                      }
                    >
                      Mật khẩu tối thiểu 6 ký tự
                    </Text>
                  </View>

                  {/* SEND OTP */}

                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      sendingOtp &&
                        styles.buttonDisabled,
                    ]}
                    onPress={
                      handleSendOtp
                    }
                    activeOpacity={0.85}
                    disabled={
                      sendingOtp
                    }
                  >
                    {sendingOtp ? (
                      <ActivityIndicator
                        size="small"
                        color={
                          COLORS.white
                        }
                      />
                    ) : (
                      <>
                        <Text
                          style={
                            styles.buttonText
                          }
                        >
                          Gửi mã OTP
                        </Text>

                        <Ionicons
                          name="mail-outline"
                          size={19}
                          color={
                            COLORS.white
                          }
                          style={
                            styles.arrow
                          }
                        />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  {/* ==================================
                      OTP
                  ================================== */}

                  <View
                    style={
                      styles.titleRow
                    }
                  >
                    <View
                      style={[
                        styles.titleIcon,
                        styles.otpTitleIcon,
                      ]}
                    >
                      <Ionicons
                        name={
                          otpVerified
                            ? "checkmark-circle-outline"
                            : "mail-open-outline"
                        }
                        size={21}
                        color={
                          otpVerified
                            ? COLORS.green
                            : COLORS.primary
                        }
                      />
                    </View>

                    <View
                      style={
                        styles.titleContent
                      }
                    >
                      <Text
                        style={styles.title}
                      >
                        Xác nhận email
                      </Text>

                      <Text
                        style={
                          styles.description
                        }
                      >
                        Kiểm tra email và nhập mã OTP để hoàn tất đăng ký.
                      </Text>
                    </View>
                  </View>

                  {/* EMAIL BOX */}

                  <View
                    style={
                      styles.emailBox
                    }
                  >
                    <View
                      style={
                        styles.emailIcon
                      }
                    >
                      <Ionicons
                        name="mail"
                        size={17}
                        color={
                          COLORS.primary
                        }
                      />
                    </View>

                    <View
                      style={
                        styles.emailBoxContent
                      }
                    >
                      <Text
                        style={
                          styles.emailBoxLabel
                        }
                      >
                        Mã OTP được gửi đến
                      </Text>

                      <Text
                        style={
                          styles.emailText
                        }
                        numberOfLines={1}
                      >
                        {email
                          .trim()
                          .toLowerCase()}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={
                      styles.otpDescription
                    }
                  >
                    Nhập mã OTP gồm 6 chữ số được gửi đến email sinh viên của bạn.
                  </Text>

                  {/* OTP INPUT */}

                  <Text style={styles.label}>
                    Mã OTP
                  </Text>

                  <View
                    style={[
                      styles.inputContainer,
                      styles.otpContainer,
                      otpVerified &&
                        styles.inputSuccess,
                    ]}
                  >
                    <Ionicons
                      name={
                        otpVerified
                          ? "checkmark-circle"
                          : "keypad-outline"
                      }
                      size={20}
                      color={
                        otpVerified
                          ? COLORS.green
                          : COLORS.primary
                      }
                    />

                    <TextInput
                      style={
                        styles.otpInput
                      }
                      placeholder="000000"
                      placeholderTextColor="#B5B5B5"
                      value={otp}
                      onChangeText={(
                        value
                      ) => {
                        const numericValue =
                          value.replace(
                            /\D/g,
                            ""
                          );

                        setOtp(
                          numericValue.slice(
                            0,
                            OTP_LENGTH
                          )
                        );

                        setOtpVerified(
                          false
                        );
                      }}
                      keyboardType="number-pad"
                      maxLength={
                        OTP_LENGTH
                      }
                      autoCorrect={false}
                      editable={
                        !otpVerified &&
                        !verifyingOtp
                      }
                    />

                    {otpVerified && (
                      <View
                        style={
                          styles.verifiedBadge
                        }
                      >
                        <Ionicons
                          name="checkmark"
                          size={13}
                          color={
                            COLORS.green
                          }
                        />

                        <Text
                          style={
                            styles.verifiedText
                          }
                        >
                          Đã xác nhận
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* VERIFY */}

                  {!otpVerified && (
                    <TouchableOpacity
                      style={[
                        styles.primaryButton,
                        verifyingOtp &&
                          styles.buttonDisabled,
                      ]}
                      onPress={
                        handleVerifyOtp
                      }
                      activeOpacity={0.85}
                      disabled={
                        verifyingOtp
                      }
                    >
                      {verifyingOtp ? (
                        <ActivityIndicator
                          size="small"
                          color={
                            COLORS.white
                          }
                        />
                      ) : (
                        <>
                          <Text
                            style={
                              styles.buttonText
                            }
                          >
                            Xác nhận OTP
                          </Text>

                          <Ionicons
                            name="checkmark-circle-outline"
                            size={19}
                            color={
                              COLORS.white
                            }
                            style={
                              styles.arrow
                            }
                          />
                        </>
                      )}
                    </TouchableOpacity>
                  )}

                  {/* SUCCESS STATUS */}

                  {otpVerified && (
                    <View
                      style={
                        styles.successBox
                      }
                    >
                      <View
                        style={
                          styles.successIcon
                        }
                      >
                        <Ionicons
                          name="checkmark"
                          size={17}
                          color={
                            COLORS.green
                          }
                        />
                      </View>

                      <View
                        style={
                          styles.successContent
                        }
                      >
                        <Text
                          style={
                            styles.successTitle
                          }
                        >
                          Email đã được xác nhận
                        </Text>

                        <Text
                          style={
                            styles.successText
                          }
                        >
                          Đang tạo tài khoản của bạn...
                        </Text>
                      </View>

                      {registering && (
                        <ActivityIndicator
                          size="small"
                          color={
                            COLORS.green
                          }
                        />
                      )}
                    </View>
                  )}

                  {/* RESEND */}

                  <View
                    style={
                      styles.resendContainer
                    }
                  >
                    {countdown > 0 ? (
                      <View
                        style={
                          styles.countdownBox
                        }
                      >
                        <Ionicons
                          name="time-outline"
                          size={14}
                          color={
                            COLORS.textSecondary
                          }
                        />

                        <Text
                          style={
                            styles.resendDisabled
                          }
                        >
                          Gửi lại mã sau{" "}
                          {countdown}s
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={
                          handleSendOtp
                        }
                        disabled={
                          sendingOtp
                        }
                        activeOpacity={
                          0.7
                        }
                        style={
                          styles.resendButton
                        }
                      >
                        <Ionicons
                          name="refresh-outline"
                          size={15}
                          color={
                            COLORS.primary
                          }
                        />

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

                  {/* CHANGE INFORMATION */}

                  {!otpVerified && (
                    <TouchableOpacity
                      style={
                        styles.changeEmailButton
                      }
                      onPress={() => {
                        setOtpSent(
                          false
                        );
                        setOtpVerified(
                          false
                        );
                        setOtp("");
                        setCountdown(0);
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="create-outline"
                        size={15}
                        color={
                          COLORS.textSecondary
                        }
                      />

                      <Text
                        style={
                          styles.changeEmailText
                        }
                      >
                        Thay đổi thông tin đăng ký
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              )}

              {/* ==================================
                  LOGIN
              ================================== */}

              {!otpVerified && (
                <View
                  style={
                    styles.loginContainer
                  }
                >
                  <Text
                    style={
                      styles.loginText
                    }
                  >
                    Đã có tài khoản?
                  </Text>

                  <TouchableOpacity
                    onPress={() =>
                      router.replace(
                        "/login"
                      )
                    }
                    activeOpacity={0.7}
                  >
                    <Text
                      style={
                        styles.loginLink
                      }
                    >
                      Đăng nhập
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

            </View>

            {/* ======================================
                FOOTER
            ====================================== */}

            <View
              style={
                styles.footerContainer
              }
            >
              <Ionicons
                name="school-outline"
                size={14}
                color={
                  COLORS.primary
                }
              />

              <Text
                style={styles.footer}
              >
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

  // ====================================================
  // CONTAINER
  // ====================================================

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  keyboard: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal:
      isSmallScreen ? 16 : 20,
    paddingVertical:
      isShortScreen ? 14 : 22,
  },

  wrapper: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    flexGrow: 1,
  },

  // ====================================================
  // HEADER
  // ====================================================

  header: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom:
      isShortScreen ? 7 : 10,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,

    backgroundColor:
      COLORS.white,

    justifyContent: "center",
    alignItems: "center",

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

  headerLogo: {
    width: 48,
    height: 48,

    borderRadius: 24,

    backgroundColor:
      COLORS.white,

    justifyContent: "center",
    alignItems: "center",

    overflow: "hidden",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.08,
    shadowRadius: 5,

    elevation: 3,
  },

  headerSpacer: {
    width: 42,
  },

  logoImage: {
    width: "100%",
    height: "100%",
  },

  // ====================================================
  // BRAND
  // ====================================================

  brandSection: {
    alignItems: "center",
    marginBottom:
      isShortScreen ? 13 : 18,
  },

  appName: {
    fontSize:
      isSmallScreen ? 24 : 27,

    fontWeight: "900",

    color: COLORS.primary,

    letterSpacing: 0.2,
  },

  tagline: {
    fontSize:
      isSmallScreen ? 10 : 11,

    color: COLORS.textSecondary,

    marginTop: 3,

    textAlign: "center",
  },

  brandLine: {
    flexDirection: "row",

    width:
      isSmallScreen ? 90 : 105,

    height: 4,

    borderRadius: 10,

    overflow: "hidden",

    marginTop: 8,
  },

  brandLineBlue: {
    flex: 2,
    backgroundColor:
      COLORS.primary,
  },

  brandLineYellow: {
    flex: 2,
    backgroundColor:
      COLORS.yellow,
  },

  brandLineRed: {
    flex: 1,
    backgroundColor:
      COLORS.red,
  },

  // ====================================================
  // CARD
  // ====================================================

  card: {
    width: "100%",

    backgroundColor:
      COLORS.white,

    borderRadius: 20,

    paddingHorizontal:
      isSmallScreen ? 18 : 21,

    paddingVertical:
      isShortScreen ? 17 : 20,

    borderWidth: 1,
    borderColor: "#F0F0F0",

    shadowColor: "#000",

    shadowOffset: {
      width: 0,
      height: 5,
    },

    shadowOpacity: 0.08,

    shadowRadius: 12,

    elevation: 4,
  },

  // ====================================================
  // TITLE
  // ====================================================

  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  titleIcon: {
    width: 42,
    height: 42,

    borderRadius: 13,

    backgroundColor:
      COLORS.primaryLight,

    alignItems: "center",
    justifyContent: "center",

    marginRight: 11,
  },

  otpTitleIcon: {
    backgroundColor:
      COLORS.primaryLight,
  },

  titleContent: {
    flex: 1,
    minWidth: 0,
  },

  title: {
    fontSize:
      isSmallScreen ? 22 : 24,

    fontWeight: "800",

    color: COLORS.text,
  },

  description: {
    color: COLORS.textSecondary,

    fontSize:
      isSmallScreen ? 10.5 : 11.5,

    marginTop: 4,

    lineHeight: 17,

    marginBottom: 0,
  },

  // ====================================================
  // LABEL
  // ====================================================

  label: {
    fontSize: 12,

    fontWeight: "700",

    color: COLORS.text,

    marginBottom: 6,

    marginTop: 14,
  },

  // ====================================================
  // INPUT
  // ====================================================

  inputContainer: {
    width: "100%",

    height:
      isSmallScreen ? 48 : 50,

    borderWidth: 1,

    borderColor:
      COLORS.border,

    borderRadius: 12,

    backgroundColor:
      "#FAFAFA",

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

  inputError: {
    borderColor:
      "#EF4444",

    backgroundColor:
      "#FFF8F8",
  },

  inputSuccess: {
    borderColor:
      "#22C55E",

    backgroundColor:
      "#F7FFF9",
  },

  helperText: {
    color:
      COLORS.textSecondary,

    fontSize: 10,

    marginTop: 5,

    marginLeft: 2,
  },

  // ====================================================
  // PASSWORD HINT
  // ====================================================

  passwordHint: {
    flexDirection: "row",

    alignItems: "center",

    marginTop: 6,

    marginLeft: 2,
  },

  passwordHintText: {
    color:
      COLORS.textSecondary,

    fontSize: 10,

    marginLeft: 5,
  },

  // ====================================================
  // BUTTON
  // ====================================================

  primaryButton: {
    width: "100%",

    height:
      isSmallScreen ? 49 : 51,

    borderRadius: 12,

    backgroundColor:
      COLORS.primary,

    marginTop:
      isShortScreen ? 18 : 21,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    shadowColor:
      COLORS.primary,

    shadowOffset: {
      width: 0,
      height: 4,
    },

    shadowOpacity: 0.20,

    shadowRadius: 7,

    elevation: 4,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  buttonText: {
    color:
      COLORS.white,

    fontSize: 14,

    fontWeight: "800",
  },

  arrow: {
    marginLeft: 7,
  },

  // ====================================================
  // OTP EMAIL
  // ====================================================

  emailBox: {
    minHeight: 58,

    borderRadius: 13,

    backgroundColor:
      COLORS.primaryLight,

    borderWidth: 1,

    borderColor:
      "#D8E1FF",

    flexDirection: "row",

    alignItems: "center",

    paddingHorizontal: 11,

    marginTop: 17,
  },

  emailIcon: {
    width: 36,
    height: 36,

    borderRadius: 11,

    backgroundColor:
      COLORS.white,

    justifyContent: "center",
    alignItems: "center",
  },

  emailBoxContent: {
    flex: 1,

    marginLeft: 9,

    minWidth: 0,
  },

  emailBoxLabel: {
    color:
      COLORS.textSecondary,

    fontSize: 9.5,

    marginBottom: 2,
  },

  emailText: {
    color:
      COLORS.primary,

    fontSize: 12.5,

    fontWeight: "800",
  },

  otpDescription: {
    color:
      COLORS.textSecondary,

    fontSize: 10.5,

    lineHeight: 17,

    marginTop: 9,
  },

  // ====================================================
  // OTP INPUT
  // ====================================================

  otpContainer: {
    height:
      isSmallScreen ? 54 : 57,
  },

  otpInput: {
    flex: 1,

    fontSize: 22,

    fontWeight: "900",

    color:
      COLORS.text,

    letterSpacing: 7,

    marginLeft: 10,

    paddingVertical: 0,
  },

  verifiedBadge: {
    flexDirection: "row",

    alignItems: "center",

    backgroundColor:
      COLORS.greenLight,

    borderRadius: 8,

    paddingHorizontal: 7,

    paddingVertical: 5,
  },

  verifiedText: {
    color:
      COLORS.green,

    fontSize: 9,

    fontWeight: "800",

    marginLeft: 2,
  },

  // ====================================================
  // SUCCESS BOX
  // ====================================================

  successBox: {
    flexDirection: "row",

    alignItems: "center",

    backgroundColor:
      COLORS.greenLight,

    borderWidth: 1,

    borderColor:
      "#BBF7D0",

    borderRadius: 12,

    paddingHorizontal: 11,

    paddingVertical: 10,

    marginTop: 16,
  },

  successIcon: {
    width: 31,
    height: 31,

    borderRadius: 10,

    backgroundColor:
      "#DCFCE7",

    alignItems: "center",
    justifyContent: "center",
  },

  successContent: {
    flex: 1,

    marginLeft: 8,
  },

  successTitle: {
    color:
      "#15803D",

    fontSize: 11,

    fontWeight: "800",
  },

  successText: {
    color:
      COLORS.textSecondary,

    fontSize: 9.5,

    marginTop: 2,
  },

  // ====================================================
  // RESEND OTP
  // ====================================================

  resendContainer: {
    minHeight: 38,

    justifyContent:
      "center",

    alignItems:
      "center",

    marginTop: 8,
  },

  countdownBox: {
    flexDirection: "row",

    alignItems: "center",

    gap: 5,
  },

  resendDisabled: {
    color:
      COLORS.textSecondary,

    fontSize: 11,
  },

  resendButton: {
    flexDirection: "row",

    alignItems: "center",

    paddingVertical: 6,
    paddingHorizontal: 8,
  },

  resendLink: {
    color:
      COLORS.primary,

    fontSize: 12,

    fontWeight: "800",

    marginLeft: 4,
  },

  // ====================================================
  // CHANGE EMAIL
  // ====================================================

  changeEmailButton: {
    flexDirection: "row",

    justifyContent:
      "center",

    alignItems: "center",

    marginTop: 4,

    paddingVertical: 6,
  },

  changeEmailText: {
    color:
      COLORS.textSecondary,

    fontSize: 10.5,

    marginLeft: 5,
  },

  // ====================================================
  // LOGIN
  // ====================================================

  loginContainer: {
    flexDirection: "row",

    justifyContent:
      "center",

    alignItems: "center",

    marginTop: 20,

    paddingTop: 16,

    borderTopWidth: 1,

    borderTopColor:
      "#F1F1F1",

    flexWrap: "wrap",
  },

  loginText: {
    color:
      COLORS.textSecondary,

    fontSize: 11.5,
  },

  loginLink: {
    color:
      COLORS.primary,

    fontWeight: "800",

    fontSize: 11.5,

    marginLeft: 5,
  },

  // ====================================================
  // FOOTER
  // ====================================================

  footerContainer: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent:
      "center",

    marginTop:
      isShortScreen ? 14 : 18,

    paddingHorizontal: 10,
  },

  footer: {
    textAlign: "center",

    color:
      COLORS.textLight,

    fontSize: 9.5,

    marginLeft: 5,
  },
});