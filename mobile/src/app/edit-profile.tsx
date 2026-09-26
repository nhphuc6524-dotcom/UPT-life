import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import {
  AuthUser,
  getAuthToken,
  getCurrentUser,
} from "../services/auth";

import { COLORS } from "../constants/colors";
import {
  API_URL,
  updateProfile,
  uploadAvatar,
} from "../services/api";

export default function EditProfileScreen() {
  const router = useRouter();

  // ============================================================
  // STATE
  // ============================================================

  const [profile, setProfile] = useState<AuthUser | null>(null);

  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [major, setMajor] = useState("");
  const [className, setClassName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handlePickAvatar = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Cần quyền truy cập",
          "Vui lòng cho phép ứng dụng truy cập thư viện ảnh."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) {
        return;
      }

      const selectedUri = result.assets?.[0]?.uri;

      if (!selectedUri) {
        return;
      }

      // Hiển thị ảnh vừa chọn ngay lập tức
      setAvatarUri(selectedUri);

      const token = await getAuthToken();

      if (!token) {
        Alert.alert(
          "Phiên đăng nhập",
          "Vui lòng đăng nhập lại."
        );
        return;
      }

      setUploadingAvatar(true);

      await uploadAvatar(selectedUri, token);

      // Lấy lại thông tin user từ server
      const updatedUser = await getCurrentUser();

      setProfile(updatedUser);

      // Dùng URL server làm ảnh chính thức
      setAvatarUri(null);

      Alert.alert(
        "Thành công",
        "Đã cập nhật ảnh đại diện."
      );
    } catch (error) {
      console.error("UPLOAD AVATAR ERROR:", error);

      setAvatarUri(null);

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể cập nhật ảnh đại diện."
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  // ============================================================
  // LOAD PROFILE
  // ============================================================

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);

      const user = await getCurrentUser();

      setProfile(user);

      setFullName(user.fullName || "");
      setStudentId(user.studentId || "");
      setMajor(user.major || "");
      setClassName(user.className || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setBio(user.bio || "");
    } catch (error) {
      console.error("EDIT PROFILE LOAD ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Không thể tải thông tin hồ sơ.";

      if (
        message === "Phiên đăng nhập đã hết hạn." ||
        message === "Chưa đăng nhập."
      ) {
        router.replace("/login");
        return;
      }

      Alert.alert(
        "Lỗi",
        "Không thể tải thông tin hồ sơ. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // ============================================================
  // SAVE PROFILE
  // ============================================================

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert("Thông báo", "Vui lòng nhập họ và tên.");
      return;
    }

    if (fullName.trim().length < 2) {
      Alert.alert("Thông báo", "Họ và tên phải có ít nhất 2 ký tự.");
      return;
    }

    if (phone.trim()) {
      const phoneRegex = /^[0-9+\-\s()]{9,15}$/;

      if (!phoneRegex.test(phone.trim())) {
        Alert.alert("Thông báo", "Số điện thoại không hợp lệ.");
        return;
      }
    }

    if (bio.length > 150) {
      Alert.alert(
        "Thông báo",
        "Giới thiệu không được vượt quá 150 ký tự."
      );
      return;
    }

    try {
      setSaving(true);

      const token = await getAuthToken();

      if (!token) {
        Alert.alert(
          "Phiên đăng nhập",
          "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
          [
            {
              text: "OK",
              onPress: () => router.replace("/login"),
            },
          ]
        );
        return;
      }

      const updatedUser = await updateProfile(
        {
          fullName: fullName.trim(),
          major: major.trim(),
          className: className.trim(),
          phone: phone.trim(),
          bio: bio.trim(),
        },
        token
      );

      console.log("PROFILE UPDATED:", updatedUser);

      Alert.alert(
        "Lưu thành công",
        "Thông tin hồ sơ của bạn đã được cập nhật.",
        [
          {
            text: "OK",
            onPress: () => {
              router.back();
            },
          },
        ]
      );
    } catch (error) {
      console.error("UPDATE PROFILE ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Không thể cập nhật hồ sơ.";

      Alert.alert("Lỗi cập nhật", message);
    } finally {
      setSaving(false);
    }
  };

  // ============================================================
  // LOADING
  // ============================================================

  if (loading || !profile) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={["top", "bottom"]}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={COLORS.primary}
          />
          <Text style={styles.loadingText}>
            Đang tải thông tin hồ sơ...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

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

      <SafeAreaView
        style={styles.container}
        edges={["top", "bottom"]}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* HEADER */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerButton}
              activeOpacity={0.7}
              disabled={saving}
              onPress={() => router.back()}
            >
              <Ionicons
                name="arrow-back"
                size={24}
                color={COLORS.text}
              />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Chỉnh sửa hồ sơ</Text>

            <TouchableOpacity
              style={styles.saveHeaderButton}
              activeOpacity={0.7}
              disabled={saving}
              onPress={handleSave}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Text style={styles.saveHeaderText}>Lưu</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* CONTENT */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {/* AVATAR */}
            <View style={styles.avatarSection}>
              <View style={styles.avatarWrapper}>
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                  />
                ) : profile?.avatarUrl ? (
                  <Image
                    source={{ uri: `${API_URL}${profile.avatarUrl}` }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {profile?.fullName
                        ?.trim()
                        .split(/\s+/)
                        .slice(-2)
                        .map((name) => name[0])
                        .join("")
                        .toUpperCase() || "U"}
                    </Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.changeAvatarButton}
                onPress={handlePickAvatar}
                disabled={uploadingAvatar}
              >
                <Text style={styles.changeAvatarText}>
                  {uploadingAvatar ? "Đang tải ảnh..." : "Đổi ảnh đại diện"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* BASIC INFORMATION */}
            <Text style={styles.sectionTitle}>Thông tin cá nhân</Text>

            <View style={styles.card}>
              <InputField
                label="Họ và tên"
                value={fullName}
                onChangeText={setFullName}
                placeholder="Nhập họ và tên"
                icon="person-outline"
                editable={!saving}
              />

              <InputField
                label="Mã sinh viên"
                value={studentId}
                onChangeText={setStudentId}
                placeholder="Mã sinh viên"
                icon="id-card-outline"
                editable={false}
              />

              <InputField
                label="Ngành học"
                value={major}
                onChangeText={setMajor}
                placeholder="Nhập ngành học"
                icon="school-outline"
                editable={!saving}
              />

              <InputField
                label="Lớp"
                value={className}
                onChangeText={setClassName}
                placeholder="Nhập lớp"
                icon="people-outline"
                editable={!saving}
              />
            </View>

            {/* CONTACT */}
            <Text style={styles.sectionTitle}>Thông tin liên hệ</Text>

            <View style={styles.card}>
              <InputField
                label="Email sinh viên"
                value={email}
                onChangeText={setEmail}
                placeholder="Email sinh viên"
                icon="mail-outline"
                keyboardType="email-address"
                editable={false}
              />

              <InputField
                label="Số điện thoại"
                value={phone}
                onChangeText={setPhone}
                placeholder="Nhập số điện thoại"
                icon="call-outline"
                keyboardType="phone-pad"
                editable={!saving}
              />
            </View>

            {/* BIO */}
            <Text style={styles.sectionTitle}>Giới thiệu</Text>

            <View style={styles.card}>
              <View style={styles.bioHeader}>
                <View style={styles.labelWithIcon}>
                  <Ionicons
                    name="chatbox-ellipses-outline"
                    size={19}
                    color={COLORS.primary}
                  />
                  <Text style={styles.label}>Giới thiệu bản thân</Text>
                </View>

                <Text style={styles.counter}>{bio.length}/150</Text>
              </View>

              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Viết vài dòng giới thiệu về bạn..."
                placeholderTextColor={COLORS.textLight}
                multiline
                maxLength={150}
                textAlignVertical="top"
                editable={!saving}
                style={[
                  styles.bioInput,
                  saving && styles.disabledInput,
                ]}
              />
            </View>

            {/* INFO */}
            <View style={styles.infoBox}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={COLORS.primary}
              />
              <Text style={styles.infoText}>
                Mã sinh viên và email trường được khóa để bảo vệ thông tin
                tài khoản. Các thông tin còn lại có thể được cập nhật.
              </Text>
            </View>

            {/* SAVE */}
            <TouchableOpacity
              style={[
                styles.saveButton,
                saving && styles.saveButtonDisabled,
              ]}
              activeOpacity={0.8}
              disabled={saving}
              onPress={handleSave}
            >
              {saving ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>Đang lưu...</Text>
                </>
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={20}
                    color="#FFFFFF"
                  />
                  <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
                </>
              )}
            </TouchableOpacity>

            {/* CANCEL */}
            <TouchableOpacity
              style={styles.cancelButton}
              activeOpacity={0.7}
              disabled={saving}
              onPress={() => router.back()}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

// ============================================================
// INPUT FIELD
// ============================================================

type InputFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
  keyboardType?: "default" | "email-address" | "phone-pad";
  editable?: boolean;
};

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  keyboardType = "default",
  editable = true,
}: InputFieldProps) {
  return (
    <View style={styles.field}>
      <View style={styles.labelWithIcon}>
        <Ionicons
            name={icon}
            size={19}
            color={COLORS.primary}
          />
        <Text style={styles.label}>{label}</Text>
        {!editable && (
          <Ionicons
            name="lock-closed-outline"
            size={13}
            color="#9CA3AF"
            style={styles.lockIcon}
          />
        )}
      </View>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        keyboardType={keyboardType}
        editable={editable}
        style={[
          styles.input,
          !editable && styles.readonlyInput,
        ]}
      />
    </View>
  );
}

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  // ============================================================
  // CONTAINER
  // ============================================================

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
  },

  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },

  // ============================================================
  // HEADER
  // ============================================================

  header: {
    height: 62,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 12,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,

    backgroundColor: COLORS.primaryLight,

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

  saveHeaderButton: {
    minWidth: 42,
    height: 38,

    paddingHorizontal: 8,

    borderRadius: 10,

    alignItems: "center",
    justifyContent: "center",
  },

  saveHeaderText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "800",
  },

  // ============================================================
  // CONTENT
  // ============================================================

  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },

  // ============================================================
  // AVATAR
  // ============================================================

  avatarSection: {
    alignItems: "center",
    paddingVertical: 20,
  },

  avatarWrapper: {
    width: 110,
    height: 110,
    borderRadius: 55,

    overflow: "hidden",

    marginBottom: 12,

    borderWidth: 4,
    borderColor: COLORS.primaryLight,

    backgroundColor: COLORS.primaryLight,
  },

  avatarImage: {
    width: "100%",
    height: "100%",
  },

  avatarPlaceholder: {
    width: "100%",
    height: "100%",

    alignItems: "center",
    justifyContent: "center",

    backgroundColor: COLORS.primary,
  },

  avatarText: {
    color: COLORS.white,
    fontSize: 30,
    fontWeight: "800",
  },

  changeAvatarButton: {
    minHeight: 38,

    paddingHorizontal: 15,
    paddingVertical: 8,

    borderRadius: 12,

    backgroundColor: COLORS.primaryLight,

    borderWidth: 1,
    borderColor: "#C7D2FE",

    alignItems: "center",
    justifyContent: "center",
  },

  changeAvatarText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },

  // ============================================================
  // SECTION
  // ============================================================

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,

    marginTop: 10,
    marginBottom: 11,
  },

  // ============================================================
  // CARD
  // ============================================================

  card: {
    backgroundColor: COLORS.white,

    borderRadius: 17,

    paddingHorizontal: 14,
    paddingVertical: 4,

    marginBottom: 10,

    borderWidth: 1,
    borderColor: COLORS.border,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },

  // ============================================================
  // INPUT FIELD
  // ============================================================

  field: {
    paddingVertical: 12,

    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },

  labelWithIcon: {
    flexDirection: "row",
    alignItems: "center",

    gap: 8,
  },

  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },

  lockIcon: {
    marginLeft: 2,
  },

  input: {
    height: 42,

    fontSize: 14,
    color: COLORS.text,

    marginTop: 4,

    paddingHorizontal: 0,
  },

  readonlyInput: {
    color: COLORS.textLight,
  },

  disabledInput: {
    opacity: 0.6,
  },

  // ============================================================
  // BIO
  // ============================================================

  bioHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",

    paddingTop: 12,
  },

  counter: {
    fontSize: 10,
    color: COLORS.textLight,
  },

  bioInput: {
    minHeight: 110,

    fontSize: 14,
    lineHeight: 21,

    color: COLORS.text,

    marginTop: 8,

    padding: 0,
    paddingBottom: 10,
  },

  // ============================================================
  // INFORMATION BOX
  // ============================================================

  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",

    backgroundColor: COLORS.primaryLight,

    borderRadius: 14,

    borderWidth: 1,
    borderColor: "#C7D2FE",

    padding: 13,

    marginTop: 8,
    marginBottom: 18,
  },

  infoText: {
    flex: 1,

    fontSize: 11,
    lineHeight: 17,

    color: COLORS.textSecondary,

    marginLeft: 9,
  },

  // ============================================================
  // SAVE BUTTON
  // ============================================================

  saveButton: {
    height: 50,

    borderRadius: 14,

    backgroundColor: COLORS.primary,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    gap: 8,

    shadowColor: COLORS.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.18,
    shadowRadius: 7,
    elevation: 3,
  },

  saveButtonDisabled: {
    opacity: 0.7,
  },

  saveButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },

  // ============================================================
  // CANCEL
  // ============================================================

  cancelButton: {
    height: 48,

    alignItems: "center",
    justifyContent: "center",

    marginTop: 4,
  },

  cancelButtonText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
});