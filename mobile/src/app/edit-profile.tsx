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

import { API_URL, updateProfile, uploadAvatar } from "../services/api";
import { type AuthUser, getAuthToken, getCurrentUser } from "../services/auth";

// Đồng bộ bảng màu với UPT Life – Campus Hub (Trang chủ / Cài đặt).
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
  red: "#C94C55",
};

const MAX_BIO = 150;

type InputFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
  keyboardType?: "default" | "email-address" | "phone-pad";
  locked?: boolean;
  editable?: boolean;
  last?: boolean;
};

function getInitials(name: string) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getMediaUrl(value?: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

function SectionHeading({
  title,
  caption,
  icon,
  tone = "navy",
}: {
  title: string;
  caption: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: "navy" | "jade" | "gold";
}) {
  const bg =
    tone === "jade" ? "#E4F4EE" : tone === "gold" ? "#FFF5D9" : UPT.mist;
  const fg =
    tone === "jade" ? UPT.jade : tone === "gold" ? "#996C22" : UPT.navy;
  return (
    <View style={styles.sectionHeading}>
      <View style={[styles.sectionIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={17} color={fg} />
      </View>
      <View style={styles.sectionHeadingText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionCaption}>{caption}</Text>
      </View>
    </View>
  );
}

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  keyboardType = "default",
  locked = false,
  editable = true,
  last = false,
}: InputFieldProps) {
  return (
    <View style={[styles.field, !last && styles.fieldDivider]}>
      <View style={styles.fieldHeading}>
        <Ionicons name={icon} size={17} color={locked ? UPT.muted : UPT.jade} />
        <Text style={styles.fieldLabel}>{label}</Text>
        {locked && (
          <View style={styles.lockedTag}>
            <Ionicons name="lock-closed-outline" size={11} color={UPT.muted} />
            <Text style={styles.lockedTagText}>Cố định</Text>
          </View>
        )}
      </View>
      <TextInput
        style={[styles.fieldInput, locked && styles.fieldInputLocked]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#96A5AF"
        keyboardType={keyboardType}
        editable={!locked && editable}
        autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
        selectionColor={UPT.jade}
        returnKeyType="next"
      />
    </View>
  );
}

export default function EditProfileScreen() {
  const router = useRouter();

  const [profile, setProfile] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [major, setMajor] = useState("");
  const [className, setClassName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const user = await getCurrentUser();
      if (!user) {
        router.replace("/login");
        return;
      }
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
      const message = error instanceof Error ? error.message : "";
      if (
        message === "Phiên đăng nhập đã hết hạn." ||
        message === "Chưa đăng nhập."
      ) {
        router.replace("/login");
        return;
      }
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handlePickAvatar = async () => {
    if (uploadingAvatar || saving) return;
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Cần quyền truy cập",
          "Vui lòng cho phép UPT Life truy cập thư viện ảnh.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;

      const token = await getAuthToken();
      if (!token) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
        return;
      }

      const selectedUri = result.assets[0].uri;
      setAvatarUri(selectedUri); // Xem trước trong khi tải ảnh.
      setUploadingAvatar(true);
      await uploadAvatar(selectedUri, token);
      const updatedUser = await getCurrentUser();
      setProfile(updatedUser);
      setAvatarUri(null);
      Alert.alert("Đã cập nhật", "Ảnh đại diện của bạn đã được thay đổi.");
    } catch (error) {
      console.error("UPLOAD AVATAR ERROR:", error);
      setAvatarUri(null);
      Alert.alert(
        "Không thể đổi ảnh",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    if (saving || uploadingAvatar) return;
    const name = fullName.trim();
    if (name.length < 2) {
      Alert.alert("Kiểm tra họ tên", "Họ và tên phải có ít nhất 2 ký tự.");
      return;
    }
    const phoneText = phone.trim();
    if (phoneText && !/^[0-9+\-()\s]{9,15}$/.test(phoneText)) {
      Alert.alert("Số điện thoại", "Số điện thoại không hợp lệ.");
      return;
    }
    if (bio.length > MAX_BIO) {
      Alert.alert(
        "Giới thiệu",
        `Giới thiệu không được vượt quá ${MAX_BIO} ký tự.`,
      );
      return;
    }

    try {
      setSaving(true);
      const token = await getAuthToken();
      if (!token) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.", [
          { text: "Đăng nhập", onPress: () => router.replace("/login") },
        ]);
        return;
      }

      await updateProfile(
        {
          fullName: name,
          major: major.trim(),
          className: className.trim(),
          phone: phoneText,
          bio: bio.trim(),
        },
        token,
      );

      Alert.alert("Lưu thành công", "Thông tin hồ sơ đã được cập nhật.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      console.error("UPDATE PROFILE ERROR:", error);
      Alert.alert(
        "Không thể lưu",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || uploadingAvatar;

  if (loading && !profile) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.loadingScreen} edges={["top", "bottom"]}>
          <ActivityIndicator color={UPT.navy} size="large" />
          <Text style={styles.loadingText}>Đang tải hồ sơ sinh viên...</Text>
        </SafeAreaView>
      </>
    );
  }

  if (!profile) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.loadingScreen} edges={["top", "bottom"]}>
          <View style={styles.errorIcon}>
            <Ionicons name="cloud-offline-outline" size={28} color={UPT.navy} />
          </View>
          <Text style={styles.errorTitle}>Không tải được hồ sơ</Text>
          <Text style={styles.errorMessage}>
            Vui lòng kiểm tra kết nối và thử lại.
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => void loadProfile()}
          >
            <Ionicons name="refresh-outline" size={17} color={UPT.white} />
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.backError}
            onPress={() => router.back()}
          >
            <Text style={styles.backErrorText}>Quay lại</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </>
    );
  }

  const avatar = avatarUri || getMediaUrl(profile.avatarUrl);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          {/* Header nhận diện Campus Hub, không dùng overlay gây che chữ trên Android. */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => router.back()}
                disabled={busy}
                activeOpacity={0.7}
                accessibilityLabel="Quay lại"
              >
                <Ionicons name="arrow-back" size={21} color={UPT.white} />
              </TouchableOpacity>
              <View style={styles.headerBrand}>
                <View style={styles.brandDot} />
                <Text style={styles.brandLabel}>UPT LIFE / CAMPUS HUB</Text>
              </View>
              <TouchableOpacity
                style={[styles.headerSave, busy && styles.buttonDisabled]}
                onPress={() => void handleSave()}
                disabled={busy}
                activeOpacity={0.7}
                accessibilityLabel="Lưu hồ sơ"
              >
                {saving ? (
                  <ActivityIndicator size="small" color={UPT.navy} />
                ) : (
                  <Ionicons name="checkmark" size={16} color={UPT.navy} />
                )}
                <Text style={styles.headerSaveText}>Lưu</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.headerTitle}>Chỉnh sửa hồ sơ</Text>
            <Text style={styles.headerSubtitle}>
              Cập nhật dấu ấn của bạn trong cộng đồng UPT
            </Text>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {/* Thẻ sinh viên / ảnh đại diện. */}
            <View style={styles.identityCard}>
              <View style={styles.identityTitleRow}>
                <Ionicons name="school-outline" size={15} color={UPT.jade} />
                <Text style={styles.identityEyebrow}>THẺ SINH VIÊN UPT</Text>
                <View style={styles.identityTag}>
                  <Text style={styles.identityTagText}>Hồ sơ của tôi</Text>
                </View>
              </View>
              <View style={styles.identityBody}>
                <View style={styles.avatarOuter}>
                  {avatar ? (
                    <Image source={{ uri: avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <Text style={styles.avatarText}>
                        {getInitials(profile.fullName)}
                      </Text>
                    </View>
                  )}
                  {uploadingAvatar && (
                    <View style={styles.avatarUploading}>
                      <ActivityIndicator size="small" color={UPT.white} />
                    </View>
                  )}
                </View>
                <View style={styles.identityInfo}>
                  <Text style={styles.identityName} numberOfLines={2}>
                    {fullName.trim() || profile.fullName || "Sinh viên UPT"}
                  </Text>
                  <Text style={styles.identityId} numberOfLines={1}>
                    {studentId || "Sinh viên UPT"}
                  </Text>
                  <Text style={styles.identityMajor} numberOfLines={2}>
                    {major.trim() || "Đại học Phan Thiết"}
                    {className.trim() ? ` · ${className.trim()}` : ""}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={[
                  styles.changeAvatarButton,
                  busy && styles.buttonDisabled,
                ]}
                onPress={() => void handlePickAvatar()}
                disabled={busy}
                activeOpacity={0.75}
              >
                <Ionicons name="camera-outline" size={18} color={UPT.navy} />
                <Text style={styles.changeAvatarText}>
                  {uploadingAvatar
                    ? "Đang cập nhật ảnh..."
                    : "Thay ảnh đại diện"}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={UPT.navy} />
              </TouchableOpacity>
            </View>

            {loadError && (
              <TouchableOpacity
                style={styles.refreshNote}
                onPress={() => void loadProfile()}
              >
                <Ionicons name="refresh-outline" size={17} color={UPT.navy} />
                <Text style={styles.refreshNoteText}>
                  Dữ liệu có thể chưa mới nhất. Nhấn để tải lại.
                </Text>
              </TouchableOpacity>
            )}

            <SectionHeading
              title="Thông tin cá nhân"
              caption="Tên hiển thị trong cộng đồng sinh viên"
              icon="person-outline"
            />
            <View style={styles.formCard}>
              <InputField
                icon="person-outline"
                label="Họ và tên"
                value={fullName}
                onChangeText={setFullName}
                placeholder="Nhập họ và tên"
                editable={!busy}
              />
              <InputField
                icon="id-card-outline"
                label="Mã sinh viên"
                value={studentId}
                onChangeText={setStudentId}
                placeholder="Mã sinh viên"
                locked
                last
              />
            </View>

            <SectionHeading
              title="Học tập tại UPT"
              caption="Ngành học và lớp của bạn"
              icon="school-outline"
              tone="jade"
            />
            <View style={styles.formCard}>
              <InputField
                icon="library-outline"
                label="Ngành học"
                value={major}
                onChangeText={setMajor}
                placeholder="Nhập ngành học"
                editable={!busy}
              />
              <InputField
                icon="people-outline"
                label="Lớp"
                value={className}
                onChangeText={setClassName}
                placeholder="Nhập lớp"
                editable={!busy}
                last
              />
            </View>

            <SectionHeading
              title="Thông tin liên hệ"
              caption="Thông tin dùng để kết nối và xác thực"
              icon="call-outline"
              tone="gold"
            />
            <View style={styles.formCard}>
              <InputField
                icon="mail-outline"
                label="Email sinh viên"
                value={email}
                onChangeText={setEmail}
                placeholder="Email trường"
                locked
                keyboardType="email-address"
              />
              <InputField
                icon="call-outline"
                label="Số điện thoại"
                value={phone}
                onChangeText={setPhone}
                placeholder="Nhập số điện thoại"
                keyboardType="phone-pad"
                editable={!busy}
                last
              />
            </View>

            <SectionHeading
              title="Giới thiệu bản thân"
              caption="Một vài dòng để bạn bè hiểu thêm về bạn"
              icon="chatbubble-ellipses-outline"
              tone="jade"
            />
            <View style={styles.formCard}>
              <View style={styles.bioHeading}>
                <View style={styles.bioTitleGroup}>
                  <Ionicons name="create-outline" size={17} color={UPT.jade} />
                  <Text style={styles.fieldLabel}>Lời giới thiệu</Text>
                </View>
                <Text
                  style={[
                    styles.bioCounter,
                    bio.length >= 145 && styles.bioCounterWarning,
                  ]}
                >
                  {bio.length}/{MAX_BIO}
                </Text>
              </View>
              <TextInput
                style={styles.bioInput}
                value={bio}
                onChangeText={setBio}
                maxLength={MAX_BIO}
                placeholder="Bạn yêu thích điều gì? Đang học ngành nào? ..."
                placeholderTextColor="#96A5AF"
                multiline
                textAlignVertical="top"
                editable={!busy}
                selectionColor={UPT.jade}
              />
            </View>

            <View style={styles.infoBox}>
              <Ionicons
                name="shield-checkmark-outline"
                size={19}
                color={UPT.jade}
              />
              <Text style={styles.infoText}>
                Mã sinh viên và email trường được giữ cố định để bảo vệ tài
                khoản. Bạn có thể cập nhật các thông tin khác.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.primarySaveButton, busy && styles.buttonDisabled]}
              onPress={() => void handleSave()}
              disabled={busy}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator size="small" color={UPT.white} />
              ) : (
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color={UPT.white}
                />
              )}
              <Text style={styles.primarySaveText}>
                {saving ? "Đang lưu hồ sơ..." : "Lưu thay đổi"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => router.back()}
              disabled={busy}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelText}>Hủy và quay lại</Text>
            </TouchableOpacity>
            <View style={styles.footer}>
              <View style={styles.footerDot} />
              <Text style={styles.footerText}>UPT LIFE · CAMPUS HUB</Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: UPT.paper },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 15, paddingBottom: 28 },
  loadingScreen: {
    flex: 1,
    backgroundColor: UPT.paper,
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
  },
  loadingText: { marginTop: 13, fontSize: 13, color: UPT.muted },
  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 19,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  errorTitle: { fontSize: 17, fontWeight: "800", color: UPT.ink },
  errorMessage: {
    marginTop: 6,
    fontSize: 12,
    textAlign: "center",
    color: UPT.muted,
  },
  retryButton: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 18,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 20,
  },
  retryText: { fontSize: 13, fontWeight: "800", color: UPT.white },
  backError: { padding: 12, marginTop: 6 },
  backErrorText: { fontSize: 13, fontWeight: "700", color: UPT.navy },

  header: {
    backgroundColor: UPT.navy,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 19,
  },
  headerTop: { flexDirection: "row", alignItems: "center" },
  backButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.navySoft,
  },
  headerBrand: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 12,
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  brandLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.mint,
    letterSpacing: 1,
  },
  headerSave: {
    height: 37,
    minWidth: 71,
    borderRadius: 12,
    backgroundColor: UPT.gold,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
  },
  headerSaveText: { fontSize: 12, fontWeight: "900", color: UPT.navy },
  headerTitle: {
    marginTop: 14,
    fontSize: 22,
    fontWeight: "900",
    color: UPT.white,
  },
  headerSubtitle: {
    marginTop: 5,
    fontSize: 12,
    color: "#D2E6E7",
    lineHeight: 18,
  },

  identityCard: {
    backgroundColor: UPT.white,
    borderRadius: 19,
    padding: 15,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  identityTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  identityEyebrow: {
    color: UPT.jade,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    marginLeft: 6,
  },
  identityTag: {
    marginLeft: "auto",
    borderRadius: 12,
    backgroundColor: "#FFF5D9",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  identityTagText: { color: "#926625", fontSize: 9, fontWeight: "800" },
  identityBody: { flexDirection: "row", alignItems: "center" },
  avatarOuter: {
    width: 70,
    height: 70,
    borderRadius: 22,
    position: "relative",
  },
  avatar: { width: 70, height: 70, borderRadius: 22 },
  avatarFallback: {
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: UPT.navy, fontSize: 22, fontWeight: "900" },
  avatarUploading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 22,
    backgroundColor: "rgba(16,59,99,0.62)",
    alignItems: "center",
    justifyContent: "center",
  },
  identityInfo: { flex: 1, minWidth: 0, marginLeft: 13 },
  identityName: {
    fontSize: 16,
    fontWeight: "800",
    color: UPT.ink,
    lineHeight: 22,
  },
  identityId: {
    marginTop: 4,
    color: UPT.navySoft,
    fontSize: 11,
    fontWeight: "700",
  },
  identityMajor: {
    marginTop: 4,
    color: UPT.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  changeAvatarButton: {
    height: 43,
    borderRadius: 12,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: UPT.mint,
  },
  changeAvatarText: { color: UPT.navy, fontSize: 12, fontWeight: "800" },
  buttonDisabled: { opacity: 0.55 },
  refreshNote: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FFF5D9",
  },
  refreshNoteText: { flex: 1, fontSize: 11, color: UPT.navy },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
    marginBottom: 9,
  },
  sectionIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeadingText: { flex: 1, marginLeft: 10 },
  sectionTitle: { color: UPT.ink, fontSize: 15, fontWeight: "800" },
  sectionCaption: { color: UPT.muted, fontSize: 11, marginTop: 2 },
  formCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  field: { paddingTop: 14, paddingBottom: 13 },
  fieldDivider: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  fieldHeading: { flexDirection: "row", alignItems: "center", marginBottom: 9 },
  fieldLabel: {
    color: UPT.ink,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 7,
  },
  lockedTag: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 9,
    backgroundColor: UPT.mist,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  lockedTagText: { color: UPT.muted, fontSize: 10, fontWeight: "700" },
  fieldInput: {
    minHeight: 43,
    borderRadius: 11,
    backgroundColor: UPT.paper,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: UPT.ink,
  },
  fieldInputLocked: { backgroundColor: "#F0F2F2", color: UPT.muted },
  bioHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  bioTitleGroup: { flexDirection: "row", alignItems: "center" },
  bioCounter: { fontSize: 11, fontWeight: "700", color: UPT.muted },
  bioCounterWarning: { color: UPT.red },
  bioInput: {
    minHeight: 116,
    marginTop: 12,
    marginBottom: 14,
    borderRadius: 11,
    backgroundColor: UPT.paper,
    padding: 12,
    fontSize: 14,
    lineHeight: 21,
    color: UPT.ink,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: "#E4F4EE",
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 14,
    marginTop: 18,
  },
  infoText: { flex: 1, fontSize: 12, color: UPT.navySoft, lineHeight: 18 },
  primarySaveButton: {
    marginTop: 19,
    minHeight: 51,
    borderRadius: 14,
    backgroundColor: UPT.jade,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  primarySaveText: { color: UPT.white, fontSize: 14, fontWeight: "800" },
  cancelButton: {
    height: 45,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 3,
  },
  cancelText: { color: UPT.muted, fontSize: 12, fontWeight: "700" },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
  },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 6,
  },
  footerText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: UPT.muted,
  },
});
