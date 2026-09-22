import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AuthUser,
  getCurrentUser,
  logout,
} from "../../services/auth";

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);

  if (words.length === 0) {
    return "??";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (
    words[0].charAt(0) +
    words[words.length - 1].charAt(0)
  ).toUpperCase();
}

function formatBirthDate(
  birthDate: string | null
) {
  if (!birthDate) {
    return "Chưa cập nhật";
  }

  const date = new Date(birthDate);

  if (Number.isNaN(date.getTime())) {
    return "Chưa cập nhật";
  }

  return date.toLocaleDateString("vi-VN");
}

export default function ProfileScreen() {
  const [profile, setProfile] =
    useState<AuthUser | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const loadProfile = useCallback(
  async () => {
    try {
      setLoading(true);

      const user = await getCurrentUser();

      setProfile(user);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "";

      if (
        message ===
        "Phiên đăng nhập đã hết hạn."
      ) {
        router.replace("/login");
        return;
      }

      console.error(
        "Load profile error:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể tải thông tin tài khoản. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  },
  []
);

  /*
   * Mỗi lần quay lại tab Cá nhân,
   * lấy thông tin mới nhất từ /api/auth/me.
   */
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const handleLogout = () => {
    Alert.alert(
      "Đăng xuất",
      "Bạn có chắc muốn đăng xuất khỏi tài khoản?",
      [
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
              console.error(
                "Logout error:",
                error
              );

              Alert.alert(
                "Lỗi",
                "Không thể đăng xuất. Vui lòng thử lại."
              );
            } finally {
              setLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  const openEditProfile = () => {
    router.push("/edit-profile");
  };

  if (loading || !profile) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={["top"]}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color="#2563EB"
          />

          <Text style={styles.loadingText}>
            Đang tải thông tin cá nhân...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>
              Cá nhân
            </Text>

            <Text style={styles.subtitle}>
              Quản lý thông tin tài khoản của bạn
            </Text>
          </View>

          <TouchableOpacity
            style={styles.settingsButton}
            activeOpacity={0.7}
            onPress={() =>
              Alert.alert(
                "Cài đặt",
                "Các tùy chọn cài đặt sẽ được bổ sung ở bước sau."
              )
            }
          >
            <Ionicons
              name="settings-outline"
              size={21}
              color="#2563EB"
            />
          </TouchableOpacity>
        </View>

        {/* Profile card */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatarWrapper}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getInitials(
                    profile.fullName
                  )}
                </Text>
              </View>

              <View
                style={[
                  styles.onlineDot,
                  !profile.isOnline &&
                    styles.offlineDot,
                ]}
              />
            </View>

            <View style={styles.profileInfo}>
              <Text style={styles.name}>
                {profile.fullName}
              </Text>

              <Text style={styles.studentId}>
                {profile.studentId}
              </Text>

              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    !profile.isOnline &&
                      styles.statusDotOffline,
                  ]}
                />

                <Text
                  style={[
                    styles.statusText,
                    !profile.isOnline &&
                      styles.statusTextOffline,
                  ]}
                >
                  {profile.isOnline
                    ? "Đang hoạt động"
                    : "Ngoại tuyến"}
                </Text>
              </View>
            </View>

            {/* EDIT ICON */}
            <TouchableOpacity
              style={styles.editButton}
              activeOpacity={0.7}
              onPress={openEditProfile}
            >
              <Ionicons
                name="create-outline"
                size={19}
                color="#2563EB"
              />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <Text style={styles.bio}>
            {profile.bio ||
              "Chưa cập nhật giới thiệu."}
          </Text>

          {/* EDIT PROFILE BUTTON */}
          <TouchableOpacity
            style={styles.editProfileButton}
            activeOpacity={0.8}
            onPress={openEditProfile}
          >
            <Ionicons
              name="create-outline"
              size={18}
              color="#2563EB"
            />

            <Text style={styles.editProfileText}>
              Chỉnh sửa hồ sơ
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stats */}{/* Statistics */}
          <View style={styles.statsCard}>
            <View style={styles.stat}>
              <Text style={styles.statNumber}>
                {profile.stats.posts}
              </Text>

              <Text style={styles.statLabel}>
                Bài viết
              </Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.stat}>
              <Text style={styles.statNumber}>
                {profile.stats.connections}
              </Text>

              <Text style={styles.statLabel}>
                Kết nối
              </Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.stat}>
              <Text style={styles.statNumber}>
                {profile.stats.following}
              </Text>

              <Text style={styles.statLabel}>
                Đang theo dõi
              </Text>
            </View>
          </View>

        {/* Academic information */}
        <Text style={styles.sectionTitle}>
          Thông tin sinh viên
        </Text>

        <View style={styles.infoCard}>
          <InfoRow
            icon="school-outline"
            label="Ngành học"
            value={
              profile.major ||
              "Chưa cập nhật"
            }
          />

          <InfoRow
            icon="people-outline"
            label="Lớp"
            value={
              profile.className ||
              "Chưa cập nhật"
            }
          />

          <InfoRow
            icon="mail-outline"
            label="Email"
            value={
              profile.email ||
              "Chưa cập nhật"
            }
          />

          <InfoRow
            icon="call-outline"
            label="Số điện thoại"
            value={
              profile.phone ||
              "Chưa cập nhật"
            }
            last
          />
        </View>

        {/* Additional student information */}
        <Text style={styles.sectionTitle}>
          Thông tin bổ sung
        </Text>

        <View style={styles.infoCard}>
          <InfoRow
            icon="calendar-outline"
            label="Ngày sinh"
            value={formatBirthDate(
              profile.birthDate
            )}
          />

          <InfoRow
            icon="school-outline"
            label="Hệ đào tạo"
            value={
              profile.educationType ||
              "Chưa cập nhật"
            }
          />

          <InfoRow
            icon="ribbon-outline"
            label="Khóa"
            value={
              profile.cohort ||
              "Chưa cập nhật"
            }
          />

          <InfoRow
            icon="location-outline"
            label="Nơi sinh"
            value={
              profile.placeOfBirth ||
              "Chưa cập nhật"
            }
          />

          <InfoRow
            icon="home-outline"
            label="Địa chỉ"
            value={
              profile.address ||
              "Chưa cập nhật"
            }
            last
          />
        </View>

        {/* Activity */}
        <Text style={styles.sectionTitle}>
          Hoạt động
        </Text>

        <View style={styles.menuCard}>
          <MenuItem
            icon="document-text-outline"
            title="Bài viết của tôi"
            subtitle="Xem các bài viết đã đăng"
          />

          <MenuItem
            icon="people-outline"
            title="Kết nối của tôi"
            subtitle="Quản lý danh sách kết nối"
          />

          <MenuItem
            icon="bookmark-outline"
            title="Đã lưu"
            subtitle="Các bài viết bạn đã lưu"
          />

          <MenuItem
            icon="calendar-outline"
            title="Sự kiện của tôi"
            subtitle="Sự kiện bạn đã tham gia"
            last
          />
        </View>

        {/* Account */}
        <Text style={styles.sectionTitle}>
          Tài khoản
        </Text>

        <View style={styles.menuCard}>
          <MenuItem
            icon="notifications-outline"
            title="Thông báo"
            subtitle="Quản lý thông báo"
          />

          <MenuItem
            icon="lock-closed-outline"
            title="Bảo mật"
            subtitle="Mật khẩu và quyền riêng tư"
          />

          <MenuItem
            icon="help-circle-outline"
            title="Trợ giúp"
            subtitle="Câu hỏi thường gặp và hỗ trợ"
            last
          />
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={[
            styles.logoutButton,
            loggingOut &&
              styles.logoutButtonDisabled,
          ]}
          activeOpacity={0.7}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <ActivityIndicator
              size="small"
              color="#DC2626"
            />
          ) : (
            <Ionicons
              name="log-out-outline"
              size={21}
              color="#DC2626"
            />
          )}

          <Text style={styles.logoutText}>
            {loggingOut
              ? "Đang đăng xuất..."
              : "Đăng xuất"}
          </Text>
        </TouchableOpacity>

        <Text style={styles.version}>
          UPT Life v1.0.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.infoRow,
        !last && styles.infoRowBorder,
      ]}
    >
      <View style={styles.infoIcon}>
        <Ionicons
          name={icon}
          size={19}
          color="#2563EB"
        />
      </View>

      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>
          {label}
        </Text>

        <Text style={styles.infoValue}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function MenuItem({
  icon,
  title,
  subtitle,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.menuItem,
        !last && styles.menuItemBorder,
      ]}
      activeOpacity={0.7}
      onPress={() =>
        Alert.alert(
          title,
          "Chức năng này sẽ được kết nối với API ở bước backend."
        )
      }
    >
      <View style={styles.menuIcon}>
        <Ionicons
          name={icon}
          size={20}
          color="#2563EB"
        />
      </View>

      <View style={styles.menuContent}>
        <Text style={styles.menuTitle}>
          {title}
        </Text>

        <Text style={styles.menuSubtitle}>
          {subtitle}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={19}
        color="#AAAAAA"
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  content: {
    padding: 16,
    paddingBottom: 35,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 10,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#222",
  },

  subtitle: {
    fontSize: 12,
    color: "#777",
    marginTop: 4,
  },

  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
  },

  profileTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatarWrapper: {
    position: "relative",
  },

  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "800",
  },

  onlineDot: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#22C55E",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    right: 0,
    bottom: 2,
  },

  offlineDot: {
    backgroundColor: "#9CA3AF",
  },

  profileInfo: {
    flex: 1,
    marginLeft: 13,
  },

  name: {
    fontSize: 17,
    fontWeight: "800",
    color: "#222",
  },

  studentId: {
    fontSize: 11,
    color: "#888",
    marginTop: 4,
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#22C55E",
    marginRight: 5,
  },

  statusDotOffline: {
    backgroundColor: "#9CA3AF",
  },

  statusText: {
    fontSize: 10,
    color: "#16A34A",
    fontWeight: "600",
  },

  statusTextOffline: {
    color: "#9CA3AF",
  },

  editButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },

  divider: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 14,
  },

  bio: {
    fontSize: 12,
    color: "#666",
    lineHeight: 19,
  },

  editProfileButton: {
    height: 43,
    borderRadius: 11,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    gap: 7,
  },

  editProfileText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700",
  },

  statsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginTop: 12,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
  },

  stat: {
    flex: 1,
    alignItems: "center",
  },

  statNumber: {
    fontSize: 18,
    fontWeight: "800",
    color: "#2563EB",
  },

  statLabel: {
    fontSize: 10,
    color: "#888",
    marginTop: 3,
  },

  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: "#EEEEEE",
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#222",
    marginTop: 22,
    marginBottom: 11,
  },

  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 14,
  },

  infoRow: {
    minHeight: 65,
    flexDirection: "row",
    alignItems: "center",
  },

  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },

  infoIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  infoContent: {
    flex: 1,
  },

  infoLabel: {
    fontSize: 10,
    color: "#999",
    marginBottom: 3,
  },

  infoValue: {
    fontSize: 13,
    color: "#333",
    fontWeight: "600",
  },

  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 14,
  },

  menuItem: {
    minHeight: 67,
    flexDirection: "row",
    alignItems: "center",
  },

  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },

  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: "#EFF6FF",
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
    color: "#333",
  },

  menuSubtitle: {
    fontSize: 10,
    color: "#999",
    marginTop: 3,
  },

  logoutButton: {
    height: 50,
    borderRadius: 13,
    backgroundColor: "#FEF2F2",
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  logoutButtonDisabled: {
    opacity: 0.7,
  },

  logoutText: {
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 7,
  },

  version: {
    textAlign: "center",
    color: "#AAAAAA",
    fontSize: 10,
    marginTop: 18,
  },
});