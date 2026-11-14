import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL, getUserPosts } from "../../services/api";
import { type AuthUser, getCurrentUser, logout } from "../../services/auth";

// Bảng màu dùng chung: UPT Life – Campus Hub.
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
  redLight: "#FFF0F0",
};

type Tone = "navy" | "jade" | "gold" | "red";

type SettingItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  tone?: Tone;
  last?: boolean;
  onPress: () => void;
};

function getInitials(name: string) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
}

function toneColors(tone: Tone) {
  if (tone === "jade") return { bg: "#E4F4EE", fg: UPT.jade };
  if (tone === "gold") return { bg: "#FFF5D9", fg: "#996C22" };
  if (tone === "red") return { bg: UPT.redLight, fg: UPT.red };
  return { bg: UPT.mist, fg: UPT.navy };
}

function SettingItem({
  icon,
  title,
  subtitle,
  tone = "navy",
  last = false,
  onPress,
}: SettingItemProps) {
  const palette = toneColors(tone);
  return (
    <TouchableOpacity
      style={[styles.menuItem, !last && styles.menuDivider]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={[styles.menuIcon, { backgroundColor: palette.bg }]}>
        <Ionicons name={icon} size={19} color={palette.fg} />
      </View>
      <View style={styles.menuBody}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color="#98A8B5" />
    </TouchableOpacity>
  );
}

function SectionHeading({
  icon,
  title,
  caption,
  tone = "navy",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  caption?: string;
  tone?: Tone;
}) {
  const palette = toneColors(tone);
  return (
    <View style={styles.sectionHeading}>
      <View
        style={[styles.sectionHeadingIcon, { backgroundColor: palette.bg }]}
      >
        <Ionicons name={icon} size={16} color={palette.fg} />
      </View>
      <View style={styles.sectionHeadingText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {caption ? <Text style={styles.sectionCaption}>{caption}</Text> : null}
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const [profile, setProfile] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  // Cùng nguồn dữ liệu với màn hình "Bài viết của tôi", không dùng stats.posts.
  const [postCount, setPostCount] = useState<number | null>(null);
  const [postCountLoading, setPostCountLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogout, setShowLogout] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      setPostCount(null);
      setPostCountLoading(true);

      const user = await getCurrentUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      setProfile(user);

      // Đếm đúng những bài mà chính màn hình /my-posts đang hiển thị.
      // stats.posts từ getCurrentUser() có thể không cùng cách tính hoặc chưa cập nhật.
      try {
        const userPosts = await getUserPosts(user.id, user.id);
        if (!Array.isArray(userPosts)) {
          throw new Error("Dữ liệu bài viết không hợp lệ.");
        }
        setPostCount(userPosts.length);
      } catch (error) {
        console.error("LOAD PROFILE POST COUNT ERROR:", error);
        // Không hiển thị số cũ hoặc mặc định 0 khi request thực sự thất bại.
        setPostCount(null);
        setLoadError(true);
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Phiên đăng nhập đã hết hạn."
      ) {
        router.replace("/login");
        return;
      }
      console.error("LOAD PROFILE ERROR:", error);
      setLoadError(true);
      // Giữ dữ liệu hồ sơ cũ nếu mạng lỗi; hiện dải nhắc tải lại trên giao diện.
    } finally {
      setLoading(false);
      setPostCountLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
    }, [loadProfile]),
  );

  const handleLogout = async () => {
    if (loggingOut) return;
    try {
      setLoggingOut(true);
      await logout();
      setShowLogout(false);
      router.replace("/login");
    } catch (error) {
      console.error("LOGOUT ERROR:", error);
      Alert.alert("Lỗi", "Không thể đăng xuất. Vui lòng thử lại.");
    } finally {
      setLoggingOut(false);
    }
  };

  const openProfile = () => {
    if (!profile) return;
    router.push({
      pathname: "/students/[id]",
      params: { id: String(profile.id) },
    });
  };

  if (loading && !profile) {
    return (
      <SafeAreaView style={styles.loadingScreen} edges={["top"]}>
        <ActivityIndicator size="large" color={UPT.navy} />
        <Text style={styles.loadingText}>Đang tải cài đặt UPT Life...</Text>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.loadingScreen} edges={["top"]}>
        <View style={styles.errorIcon}>
          <Ionicons name="cloud-offline-outline" size={29} color={UPT.navy} />
        </View>
        <Text style={styles.errorTitle}>Chưa tải được hồ sơ</Text>
        <Text style={styles.errorMessage}>Kiểm tra kết nối và thử lại.</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => void loadProfile()}
        >
          <Ionicons name="refresh-outline" size={18} color={UPT.white} />
          <Text style={styles.retryText}>Thử lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const avatarUrl = getMediaUrl(profile.avatarUrl);
  const postCountText = postCountLoading
    ? "…"
    : postCount === null
      ? "—"
      : String(postCount);
  const postCountSubtitle = postCountLoading
    ? "Đang cập nhật số bài viết"
    : postCount === null
      ? "Chưa thể tải số bài viết"
      : `${postCount} bài viết đã đăng`;
  const friendCount = profile.stats?.connections ?? 0;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header đơn giản, không dùng lớp phủ tuyệt đối để tránh lỗi che chữ trên Android. */}
        <View style={styles.header}>
          <View style={styles.headerTextBlock}>
            <View style={styles.brandRow}>
              <View style={styles.brandMark} />
              <Text style={styles.brandText}>UPT LIFE / CAMPUS HUB</Text>
            </View>
            <Text style={styles.headerTitle}>Không gian của bạn</Text>
            <Text style={styles.headerSubtitle}>
              Cài đặt tài khoản và hành trình tại UPT
            </Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="settings-outline" size={23} color={UPT.navy} />
          </View>
        </View>

        <View style={styles.body}>
          {/* Thẻ hồ sơ */}
          <View style={styles.profileCard}>
            <View style={styles.profileEyebrowRow}>
              <Ionicons name="school-outline" size={15} color={UPT.jade} />
              <Text style={styles.profileEyebrow}>THẺ SINH VIÊN UPT</Text>
              <View style={styles.profileTag}>
                <View style={styles.profileTagDot} />
                <Text style={styles.profileTagText}>Thành viên</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.profileMain}
              onPress={openProfile}
              activeOpacity={0.75}
            >
              <View style={styles.avatarWrap}>
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarInitials}>
                      {getInitials(profile.fullName)}
                    </Text>
                  </View>
                )}
                {profile.isOnline && <View style={styles.onlineDot} />}
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {profile.fullName}
                </Text>
                <Text style={styles.profileStudentId} numberOfLines={1}>
                  {profile.studentId || "Sinh viên UPT"}
                </Text>
                <Text style={styles.profileMajor} numberOfLines={2}>
                  {profile.major || "Sinh viên UPT"}
                  {profile.className ? `  ·  ${profile.className}` : ""}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={19} color={UPT.muted} />
            </TouchableOpacity>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <View style={styles.statIcon}>
                  <Ionicons
                    name="document-text-outline"
                    size={17}
                    color={UPT.navy}
                  />
                </View>
                <View>
                  <Text style={styles.statNumber}>{postCountText}</Text>
                  <Text style={styles.statLabel}>Bài viết</Text>
                </View>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <View style={[styles.statIcon, styles.statIconJade]}>
                  <Ionicons name="people-outline" size={17} color={UPT.jade} />
                </View>
                <View>
                  <Text style={styles.statNumber}>{friendCount}</Text>
                  <Text style={styles.statLabel}>Kết nối</Text>
                </View>
              </View>
            </View>

            <View style={styles.profileActions}>
              <TouchableOpacity
                style={styles.viewProfileButton}
                onPress={openProfile}
                activeOpacity={0.75}
              >
                <Ionicons name="person-outline" size={17} color={UPT.navy} />
                <Text style={styles.viewProfileText}>Trang cá nhân</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editProfileButton}
                onPress={() => router.push("/edit-profile")}
                activeOpacity={0.75}
              >
                <Ionicons name="create-outline" size={17} color={UPT.white} />
                <Text style={styles.editProfileText}>Chỉnh sửa</Text>
              </TouchableOpacity>
            </View>
          </View>

          {loadError && (
            <TouchableOpacity
              style={styles.refreshNote}
              onPress={() => void loadProfile()}
            >
              <Ionicons name="refresh-outline" size={16} color={UPT.navy} />
              <Text style={styles.refreshNoteText}>
                Thông tin có thể chưa mới nhất. Nhấn để tải lại.
              </Text>
            </TouchableOpacity>
          )}

          {/* Tài khoản */}
          <SectionHeading
            icon="person-circle-outline"
            title="Tài khoản"
            caption="Quản lý hồ sơ, bảo mật và riêng tư"
          />
          <View style={styles.menuCard}>
            <SettingItem
              icon="create-outline"
              title="Chỉnh sửa hồ sơ"
              subtitle="Tên, ảnh đại diện và thông tin sinh viên"
              onPress={() => router.push("/edit-profile")}
            />
            <SettingItem
              icon="notifications-outline"
              title="Cài đặt thông báo"
              subtitle="Tùy chỉnh những thông báo bạn nhận"
              tone="jade"
              onPress={() => router.push("/notification-settings")}
            />
            <SettingItem
              icon="lock-closed-outline"
              title="Bảo mật"
              subtitle="Mật khẩu và bảo vệ tài khoản"
              tone="gold"
              onPress={() => router.push("/security")}
            />
            <SettingItem
              icon="shield-checkmark-outline"
              title="Quyền riêng tư"
              subtitle="Ai có thể xem bài viết của bạn"
              tone="jade"
              onPress={() => router.push("/privacy-settings")}
              last
            />
          </View>

          {/* Hoạt động */}
          <SectionHeading
            icon="sparkles-outline"
            title="Hoạt động của tôi"
            caption="Những dấu ấn của bạn trong cộng đồng UPT"
            tone="jade"
          />
          <View style={styles.menuCard}>
            <SettingItem
              icon="newspaper-outline"
              title="Bài viết của tôi"
              subtitle={postCountSubtitle}
              onPress={() => router.push("/my-posts")}
            />
            <SettingItem
              icon="people-outline"
              title="Kết nối của tôi"
              subtitle={`${friendCount} kết nối`}
              tone="jade"
              onPress={() => router.push("/my-connections")}
            />
            <SettingItem
              icon="bookmark-outline"
              title="Bài viết đã lưu"
              subtitle="Xem những bài viết bạn muốn đọc lại"
              tone="gold"
              onPress={() => router.push("/saved-posts")}
              last
            />
          </View>

          {/* Ứng dụng */}
          <SectionHeading
            icon="apps-outline"
            title="UPT Life"
            caption="Thông tin và hỗ trợ ứng dụng"
            tone="gold"
          />
          <View style={styles.menuCard}>
            <SettingItem
              icon="help-circle-outline"
              title="Trợ giúp & hỗ trợ"
              subtitle="Giải đáp thắc mắc và liên hệ hỗ trợ"
              onPress={() => router.push("/help-support")}
            />
            <SettingItem
              icon="information-circle-outline"
              title="Về UPT Life"
              subtitle="Giới thiệu ứng dụng dành cho sinh viên"
              tone="jade"
              onPress={() => router.push("/about")}
              last
            />
          </View>

          {/* Đăng xuất */}
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => setShowLogout(true)}
            disabled={loggingOut}
            activeOpacity={0.75}
          >
            <View style={styles.logoutIcon}>
              <Ionicons name="log-out-outline" size={20} color={UPT.red} />
            </View>
            <Text style={styles.logoutText}>Đăng xuất</Text>
            <Ionicons name="chevron-forward" size={18} color={UPT.red} />
          </TouchableOpacity>

          <View style={styles.footer}>
            <View style={styles.footerMark} />
            <Text style={styles.footerBrand}>UPT LIFE</Text>
            <Text style={styles.footerVersion}>Phiên bản 1.0.0</Text>
          </View>
        </View>
      </ScrollView>

      {/* Xác nhận kiểu bottom sheet, đồng bộ các menu Campus Hub. */}
      <Modal
        transparent
        visible={showLogout}
        animationType="slide"
        onRequestClose={() => {
          if (!loggingOut) setShowLogout(false);
        }}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => {
              if (!loggingOut) setShowLogout(false);
            }}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetIcon}>
              <Ionicons name="log-out-outline" size={25} color={UPT.red} />
            </View>
            <Text style={styles.sheetTitle}>Đăng xuất UPT Life?</Text>
            <Text style={styles.sheetDescription}>
              Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng tài khoản.
            </Text>
            <TouchableOpacity
              style={styles.confirmLogoutButton}
              onPress={() => void handleLogout()}
              disabled={loggingOut}
              activeOpacity={0.75}
            >
              {loggingOut ? (
                <ActivityIndicator color={UPT.white} size="small" />
              ) : (
                <Ionicons name="log-out-outline" size={18} color={UPT.white} />
              )}
              <Text style={styles.confirmLogoutText}>
                {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelLogoutButton}
              onPress={() => setShowLogout(false)}
              disabled={loggingOut}
              activeOpacity={0.75}
            >
              <Text style={styles.cancelLogoutText}>Ở lại UPT Life</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  scrollContent: { paddingBottom: 28 },
  header: {
    backgroundColor: UPT.navy,
    paddingTop: 23,
    paddingBottom: 28,
    paddingHorizontal: 19,
    flexDirection: "row",
    alignItems: "center",
  },
  headerTextBlock: { flex: 1, paddingRight: 12 },
  brandRow: { flexDirection: "row", alignItems: "center", marginBottom: 11 },
  brandMark: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  brandText: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.mint,
    letterSpacing: 1.3,
  },
  headerTitle: {
    fontSize: 23,
    fontWeight: "900",
    color: UPT.white,
    lineHeight: 30,
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#D2E6E7",
    marginTop: 5,
    lineHeight: 18,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { paddingHorizontal: 16, paddingTop: 15 },
  profileCard: {
    backgroundColor: UPT.white,
    borderRadius: 19,
    padding: 15,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  profileEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
  },
  profileEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.jade,
    letterSpacing: 0.8,
    marginLeft: 6,
  },
  profileTag: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: "auto",
    backgroundColor: "#E4F4EE",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  profileTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.jade,
    marginRight: 5,
  },
  profileTagText: { fontSize: 10, fontWeight: "700", color: UPT.jade },
  profileMain: { flexDirection: "row", alignItems: "center" },
  avatarWrap: { width: 66, height: 66, position: "relative" },
  avatar: { width: 66, height: 66, borderRadius: 22 },
  avatarFallback: {
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { fontSize: 22, fontWeight: "900", color: UPT.navy },
  onlineDot: {
    position: "absolute",
    right: -2,
    bottom: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#35B985",
    borderColor: UPT.white,
    borderWidth: 2,
  },
  profileInfo: { flex: 1, marginLeft: 12, marginRight: 5 },
  profileName: {
    fontSize: 16,
    fontWeight: "800",
    color: UPT.ink,
    lineHeight: 22,
  },
  profileStudentId: {
    fontSize: 11,
    color: UPT.navySoft,
    fontWeight: "700",
    marginTop: 3,
  },
  profileMajor: {
    fontSize: 11,
    color: UPT.muted,
    marginTop: 4,
    lineHeight: 16,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.paper,
    borderRadius: 13,
    marginTop: 15,
    paddingVertical: 11,
  },
  statBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    marginRight: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
  },
  statIconJade: { backgroundColor: "#E4F4EE" },
  statNumber: { fontSize: 16, fontWeight: "900", color: UPT.ink },
  statLabel: { fontSize: 10, color: UPT.muted, marginTop: 1 },
  statDivider: { height: 30, width: 1, backgroundColor: UPT.border },
  profileActions: { flexDirection: "row", gap: 9, marginTop: 14 },
  viewProfileButton: {
    flex: 1,
    minWidth: 0,
    height: 43,
    borderRadius: 12,
    borderColor: "#C8D9E0",
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: UPT.white,
  },
  viewProfileText: { fontSize: 12, fontWeight: "800", color: UPT.navy },
  editProfileButton: {
    flex: 1,
    minWidth: 0,
    height: 43,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: UPT.jade,
  },
  editProfileText: { fontSize: 12, fontWeight: "800", color: UPT.white },
  refreshNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#FFF5D9",
    marginTop: 12,
  },
  refreshNoteText: { fontSize: 11, color: UPT.navy, flex: 1 },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 23,
    marginBottom: 10,
  },
  sectionHeadingIcon: {
    width: 33,
    height: 33,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  sectionHeadingText: { flex: 1 },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  sectionCaption: { fontSize: 11, color: UPT.muted, marginTop: 2 },
  menuCard: {
    backgroundColor: UPT.white,
    borderRadius: 17,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    minHeight: 70,
  },
  menuDivider: { borderBottomColor: "#ECF0F1", borderBottomWidth: 1 },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  menuBody: { flex: 1, minWidth: 0, paddingRight: 8 },
  menuTitle: { fontSize: 13, fontWeight: "800", color: UPT.ink },
  menuSubtitle: {
    fontSize: 11,
    lineHeight: 16,
    color: UPT.muted,
    marginTop: 3,
  },
  logoutButton: {
    height: 58,
    marginTop: 23,
    borderRadius: 15,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F5D3D4",
    backgroundColor: UPT.white,
  },
  logoutIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.redLight,
    marginRight: 11,
  },
  logoutText: { flex: 1, fontSize: 14, fontWeight: "800", color: UPT.red },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 24,
    marginBottom: 6,
  },
  footerMark: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
  },
  footerBrand: {
    fontSize: 11,
    fontWeight: "900",
    color: UPT.navy,
    letterSpacing: 1,
  },
  footerVersion: { fontSize: 10, color: UPT.muted },
  loadingScreen: {
    flex: 1,
    backgroundColor: UPT.paper,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  loadingText: { fontSize: 13, color: UPT.muted, marginTop: 12 },
  errorIcon: {
    width: 68,
    height: 68,
    borderRadius: 23,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: UPT.ink,
    marginTop: 16,
  },
  errorMessage: { fontSize: 13, color: UPT.muted, marginTop: 6 },
  retryButton: {
    marginTop: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: UPT.navy,
    paddingHorizontal: 19,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryText: { fontSize: 13, fontWeight: "800", color: UPT.white },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10,25,38,0.46)",
  },
  sheet: {
    backgroundColor: UPT.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 21,
    paddingTop: 11,
    paddingBottom: 29,
    alignItems: "center",
  },
  sheetHandle: {
    width: 43,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#D9E1E4",
    marginBottom: 21,
  },
  sheetIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: UPT.redLight,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: UPT.ink,
    marginTop: 14,
  },
  sheetDescription: {
    fontSize: 13,
    color: UPT.muted,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 21,
  },
  confirmLogoutButton: {
    height: 48,
    width: "100%",
    borderRadius: 13,
    backgroundColor: UPT.red,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  confirmLogoutText: { fontSize: 14, fontWeight: "800", color: UPT.white },
  cancelLogoutButton: {
    height: 45,
    width: "100%",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  cancelLogoutText: { fontSize: 13, fontWeight: "800", color: UPT.navy },
});
