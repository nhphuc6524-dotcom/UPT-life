import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

import {
  getPrivacySettings,
  PrivacySettings,
  updatePrivacySettings,
} from "../services/api";

import { getAuthSession } from "../services/auth";

const DEFAULT_SETTINGS: PrivacySettings = {
  showOnlineStatus: true,
  allowMessages: true,
  allowConnectionRequests: true,
  defaultPostPrivacy: "PUBLIC",
};

export default function PrivacySettingsScreen() {
  const [settings, setSettings] = useState<PrivacySettings>(DEFAULT_SETTINGS);

  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<keyof PrivacySettings | null>(
    null,
  );

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);

      const session = await getAuthSession();

      if (!session?.token) {
        router.replace("/login");
        return;
      }

      const data = await getPrivacySettings(session.token);

      setSettings(data);
    } catch (error) {
      console.error("LOAD PRIVACY SETTINGS ERROR:", error);

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể tải cài đặt quyền riêng tư.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSettings();
    }, [loadSettings]),
  );

  const updateSetting = async <K extends keyof PrivacySettings>(
    key: K,
    value: PrivacySettings[K],
  ) => {
    if (savingKey) {
      return;
    }

    const previous = settings;

    const next: PrivacySettings = {
      ...settings,
      [key]: value,
    };

    setSettings(next);
    setSavingKey(key);

    try {
      const session = await getAuthSession();

      if (!session?.token) {
        router.replace("/login");
        return;
      }

      const updated = await updatePrivacySettings(
        {
          [key]: value,
        } as Partial<PrivacySettings>,
        session.token,
      );

      setSettings(updated);
    } catch (error) {
      console.error("UPDATE PRIVACY SETTINGS ERROR:", error);

      setSettings(previous);

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể lưu cài đặt quyền riêng tư.",
      );
    } finally {
      setSavingKey(null);
    }
  };

  const openDefaultPrivacyPicker = () => {
    if (savingKey) {
      return;
    }

    Alert.alert(
      "Quyền riêng tư mặc định",
      "Chọn đối tượng mặc định có thể xem bài viết mới của bạn.",
      [
        {
          text:
            settings.defaultPostPrivacy === "PUBLIC"
              ? "✓ Mọi người"
              : "Mọi người",
          onPress: () => void updateSetting("defaultPostPrivacy", "PUBLIC"),
        },
        {
          text:
            settings.defaultPostPrivacy === "FRIENDS" ? "✓ Bạn bè" : "Bạn bè",
          onPress: () => void updateSetting("defaultPostPrivacy", "FRIENDS"),
        },
        {
          text: "Hủy",
          style: "cancel",
        },
      ],
    );
  };

  const getPrivacyLabel = (privacy: PrivacySettings["defaultPostPrivacy"]) => {
    return privacy === "FRIENDS" ? "Bạn bè" : "Mọi người";
  };

  if (loading) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container} edges={["top"]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />

            <Text style={styles.loadingText}>
              Đang tải cài đặt quyền riêng tư...
            </Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Quyền riêng tư</Text>

          <View style={styles.headerButton} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <Text style={styles.sectionTitle}>Bài viết</Text>

          <View style={styles.card}>
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.75}
              disabled={savingKey === "defaultPostPrivacy"}
              onPress={openDefaultPrivacyPicker}
            >
              <View style={styles.iconBox}>
                <Ionicons
                  name="earth-outline"
                  size={20}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Quyền riêng tư mặc định</Text>

                <Text style={styles.rowSubtitle}>
                  Bài viết mới mặc định:{" "}
                  {getPrivacyLabel(settings.defaultPostPrivacy)}
                </Text>
              </View>

              {savingKey === "defaultPostPrivacy" ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Ionicons name="chevron-forward" size={19} color="#9CA3AF" />
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Hoạt động</Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="ellipse-outline"
                  size={20}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>
                  Hiển thị trạng thái hoạt động
                </Text>

                <Text style={styles.rowSubtitle}>
                  Cho phép người khác biết khi bạn đang online
                </Text>
              </View>

              <Switch
                value={settings.showOnlineStatus}
                disabled={savingKey !== null}
                onValueChange={(value) =>
                  void updateSetting("showOnlineStatus", value)
                }
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="chatbubble-outline"
                  size={20}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Cho phép nhắn tin</Text>

                <Text style={styles.rowSubtitle}>
                  Cho phép sinh viên khác gửi tin nhắn cho bạn
                </Text>
              </View>

              <Switch
                value={settings.allowMessages}
                disabled={savingKey !== null}
                onValueChange={(value) =>
                  void updateSetting("allowMessages", value)
                }
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="person-add-outline"
                  size={20}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Lời mời kết nối</Text>

                <Text style={styles.rowSubtitle}>
                  Cho phép người khác gửi lời mời kết nối
                </Text>
              </View>

              <Switch
                value={settings.allowConnectionRequests}
                disabled={savingKey !== null}
                onValueChange={(value) =>
                  void updateSetting("allowConnectionRequests", value)
                }
              />
            </View>
          </View>

          <View style={styles.note}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={COLORS.primary}
            />

            <Text style={styles.noteText}>
              Các thay đổi được lưu vào tài khoản UPT Life và được áp dụng khi
              người khác xem trạng thái, gửi tin nhắn hoặc gửi lời mời kết nối
              cho bạn.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: COLORS.textSecondary,
  },

  header: {
    height: 60,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  headerButton: {
    width: 42,
    height: 42,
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

  content: {
    padding: 16,
    paddingBottom: 40,
  },

  sectionTitle: {
    marginTop: 12,
    marginBottom: 9,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  card: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    overflow: "hidden",
  },

  row: {
    minHeight: 76,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  rowContent: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
    marginRight: 10,
  },

  rowTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },

  rowSubtitle: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginLeft: 68,
  },

  note: {
    marginTop: 18,
    padding: 13,
    borderRadius: 14,
    flexDirection: "row",
    backgroundColor: COLORS.primaryLight,
  },

  noteText: {
    flex: 1,
    marginLeft: 9,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
});
