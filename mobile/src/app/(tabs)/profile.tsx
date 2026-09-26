import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthUser, getCurrentUser, logout } from "../../services/auth";

import { API_URL } from "../../services/api";

import { COLORS } from "@/constants/colors";

// ============================================================
// HELPERS
// ============================================================

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "SV";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function getMediaUrl(url: string | null) {
  if (!url) {
    return "";
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return `${API_URL}${url}`;
}

// ============================================================
// SCREEN
// ============================================================

export default function ProfileScreen() {
  const [profile, setProfile] = useState<AuthUser | null>(null);

  const [loading, setLoading] = useState(true);

  const [loggingOut, setLoggingOut] = useState(false);

  // ============================================================
  // LOAD CURRENT USER
  // ============================================================

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);

      const user = await getCurrentUser();

      setProfile(user);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";

      if (message === "Phiên đăng nhập đã hết hạn.") {
        router.replace("/login");
        return;
      }

      console.error("LOAD PROFILE ERROR:", error);

      Alert.alert("Lỗi", "Không thể tải thông tin tài khoản.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  // ============================================================
  // LOGOUT
  // ============================================================

  const handleLogout = () => {
    Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất khỏi UPT Life?", [
      {
        text: "Hủy",
        style: "cancel",
      },

      {
        text: "Đăng xuất",
        style: "destructive",

        onPress: async () => {
          try {
            setLoggingOut(true);

            await logout();

            router.replace("/login");
          } catch (error) {
            console.error("LOGOUT ERROR:", error);

            Alert.alert("Lỗi", "Không thể đăng xuất. Vui lòng thử lại.");
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  // ============================================================
  // LOADING
  // ============================================================

  if (loading || !profile) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />

          <Text style={styles.loadingText}>Đang tải cài đặt...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ============================================================
  // UI
  // ============================================================

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* ================================================= */}
        {/* HEADER */}
        {/* ================================================= */}

        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Cài đặt</Text>

            <Text style={styles.subtitle}>Quản lý tài khoản và ứng dụng</Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="settings-outline"
              size={23}
              color={COLORS.primary}
            />
          </View>
        </View>

        {/* ================================================= */}
        {/* ACCOUNT CARD */}
        {/* ================================================= */}

        <View style={styles.profileCard}>
          <TouchableOpacity
            style={styles.profileMain}
            activeOpacity={0.8}
            onPress={() =>
              router.push({
                pathname: "/students/[id]",
                params: {
                  id: String(profile.id),
                },
              })
            }
          >
            <View style={styles.avatarWrapper}>
              {profile.avatarUrl ? (
                <Image
                  source={{
                    uri: getMediaUrl(profile.avatarUrl),
                  }}
                  style={styles.avatar}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>
                    {getInitials(profile.fullName)}
                  </Text>
                </View>
              )}

              {profile.isOnline && <View style={styles.onlineDot} />}
            </View>

            <View style={styles.profileInfo}>
              <Text style={styles.name} numberOfLines={1}>
                {profile.fullName}
              </Text>

              <Text style={styles.studentId}>{profile.studentId}</Text>

              <Text style={styles.major} numberOfLines={1}>
                {profile.major || "Sinh viên UPT"}

                {profile.className ? ` • ${profile.className}` : ""}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <View style={styles.profileDivider} />

          <View style={styles.profileActions}>
            {/* XEM TRANG CÁ NHÂN */}
            <TouchableOpacity
              style={styles.viewProfileButton}
              activeOpacity={0.8}
              onPress={() =>
                router.push({
                  pathname: "/students/[id]",
                  params: {
                    id: String(profile.id),
                  },
                })
              }
            >
              <Ionicons
                name="person-circle-outline"
                size={18}
                color={COLORS.primary}
              />

              <Text style={styles.viewProfileText}>Xem trang cá nhân</Text>
            </TouchableOpacity>

            {/* CHỈNH SỬA */}
            <TouchableOpacity
              style={styles.editProfileButton}
              activeOpacity={0.8}
              onPress={() => router.push("/edit-profile")}
            >
              <Ionicons name="create-outline" size={17} color="#FFFFFF" />

              <Text style={styles.editProfileText}>Chỉnh sửa</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ================================================= */}
        {/* ACCOUNT */}
        {/* ================================================= */}

        <Text style={styles.sectionTitle}>Tài khoản</Text>

        <View style={styles.menuCard}>
          <SettingItem
            icon="person-outline"
            title="Chỉnh sửa hồ sơ"
            subtitle="Tên, ảnh đại diện và thông tin cá nhân"
            onPress={() => router.push("/edit-profile")}
          />

          <SettingItem
            icon="notifications-outline"
            title="Thông báo"
            subtitle="Xem và quản lý thông báo"
            onPress={() => router.push("/notifications")}
          />

          <SettingItem
            icon="lock-closed-outline"
            title="Bảo mật"
            subtitle="Mật khẩu và bảo vệ tài khoản"
            onPress={() =>
              Alert.alert(
                "Bảo mật",
                "Chức năng đổi mật khẩu sẽ được phát triển tiếp.",
              )
            }
          />

          <SettingItem
            icon="shield-checkmark-outline"
            title="Quyền riêng tư"
            subtitle="Kiểm soát quyền riêng tư của tài khoản"
            onPress={() =>
              Alert.alert(
                "Quyền riêng tư",
                "Chức năng này sẽ được phát triển tiếp.",
              )
            }
            last
          />
        </View>

        {/* ================================================= */}
        {/* ACTIVITY */}
        {/* ================================================= */}

        <Text style={styles.sectionTitle}>Hoạt động của tôi</Text>

        <View style={styles.menuCard}>
          <SettingItem
            icon="document-text-outline"
            title="Bài viết của tôi"
            subtitle={`${profile.stats.posts} bài viết đã đăng`}
            onPress={() =>
              Alert.alert(
                "Bài viết của tôi",
                "Tiếp theo chúng ta sẽ làm màn hình danh sách bài viết của chính bạn.",
              )
            }
          />

          <SettingItem
            icon="people-outline"
            title="Kết nối của tôi"
            subtitle={`${profile.stats.connections} kết nối`}
            onPress={() => router.push("/(tabs)/students")}
          />

          <SettingItem
            icon="bookmark-outline"
            title="Bài viết đã lưu"
            subtitle="Xem những bài viết bạn đã lưu"
            onPress={() =>
              Alert.alert(
                "Đã lưu",
                "Chức năng lưu bài viết sẽ được phát triển tiếp.",
              )
            }
            last
          />
        </View>

        {/* ================================================= */}
        {/* APP */}
        {/* ================================================= */}

        <Text style={styles.sectionTitle}>Ứng dụng</Text>

        <View style={styles.menuCard}>
          <SettingItem
            icon="color-palette-outline"
            title="Giao diện"
            subtitle="Tùy chỉnh giao diện ứng dụng"
            onPress={() =>
              Alert.alert(
                "Giao diện",
                "Tính năng tùy chỉnh giao diện sẽ được phát triển sau.",
              )
            }
          />

          <SettingItem
            icon="help-circle-outline"
            title="Trợ giúp & hỗ trợ"
            subtitle="Câu hỏi thường gặp và hỗ trợ"
            onPress={() =>
              Alert.alert("Trợ giúp", "Trung tâm hỗ trợ UPT Life.")
            }
          />

          <SettingItem
            icon="information-circle-outline"
            title="Về UPT Life"
            subtitle="Thông tin về ứng dụng"
            onPress={() =>
              Alert.alert(
                "UPT Life",
                "Ứng dụng kết nối sinh viên trong trường.",
              )
            }
            last
          />
        </View>

        {/* ================================================= */}
        {/* LOGOUT */}
        {/* ================================================= */}

        <TouchableOpacity
          style={[
            styles.logoutButton,

            loggingOut && styles.logoutButtonDisabled,
          ]}
          activeOpacity={0.8}
          disabled={loggingOut}
          onPress={handleLogout}
        >
          {loggingOut ? (
            <ActivityIndicator size="small" color="#DC2626" />
          ) : (
            <Ionicons name="log-out-outline" size={21} color="#DC2626" />
          )}

          <Text style={styles.logoutText}>
            {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
          </Text>
        </TouchableOpacity>

        <Text style={styles.version}>UPT Life v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// SETTING ITEM
// ============================================================

function SettingItem({
  icon,
  title,
  subtitle,
  onPress,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;

  title: string;

  subtitle: string;

  onPress: () => void;

  last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.menuItem, !last && styles.menuItemBorder]}
      activeOpacity={0.7}
      onPress={onPress}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={20} color={COLORS.primary} />
      </View>

      <View style={styles.menuContent}>
        <Text style={styles.menuTitle}>{title}</Text>

        <Text style={styles.menuSubtitle}>{subtitle}</Text>
      </View>

      <Ionicons name="chevron-forward" size={19} color="#9CA3AF" />
    </TouchableOpacity>
  );
}

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },

  // LOADING

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: COLORS.textSecondary,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    paddingTop: 4,
  },

  title: {
    fontSize: 24,
    fontWeight: "900",
    color: COLORS.text,
  },

  subtitle: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textSecondary,
  },

  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  // PROFILE

  profileCard: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 7,
    elevation: 2,
  },
  profileMain: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
  },

  profileDivider: {
    height: 1,
    backgroundColor: "#EEF1F5",
    marginTop: 14,
    marginBottom: 12,
  },

  profileActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  viewProfileButton: {
    flex: 1,
    height: 42,
    borderRadius: 12,

    backgroundColor: COLORS.primaryLight,

    borderWidth: 1,
    borderColor: COLORS.border,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    gap: 6,
  },

  viewProfileText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },

  editProfileButton: {
    flex: 1,
    height: 42,
    borderRadius: 12,

    backgroundColor: COLORS.primary,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    gap: 6,
  },

  editProfileText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  avatarWrapper: {
    width: 62,
    height: 62,
    position: "relative",
  },

  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },

  avatarFallback: {
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.primary,
  },

  onlineDot: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    right: 0,
    bottom: 1,
    backgroundColor: "#22C55E",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  profileInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },

  name: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
  },

  studentId: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  major: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  // SECTION

  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    marginTop: 22,
    marginBottom: 9,
  },

  // MENU

  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    paddingHorizontal: 14,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },

  menuItem: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
  },

  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#EEF1F5",
  },

  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  menuContent: {
    flex: 1,
  },

  menuTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },

  menuSubtitle: {
    marginTop: 4,
    fontSize: 10,
    color: "#94A3B8",
  },

  // LOGOUT

  logoutButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",

    marginTop: 23,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  logoutButtonDisabled: {
    opacity: 0.65,
  },

  logoutText: {
    marginLeft: 7,
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "700",
  },

  version: {
    textAlign: "center",
    marginTop: 18,
    fontSize: 10,
    color: "#94A3B8",
  },
});
