import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";
import { useState } from "react";

import {
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

export default function PrivacySettingsScreen() {
  const [allowMessages, setAllowMessages] = useState(true);

  const [showOnlineStatus, setShowOnlineStatus] = useState(true);

  const [allowConnectionRequests, setAllowConnectionRequests] = useState(true);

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
            <TouchableOpacity style={styles.row} activeOpacity={0.75}>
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
                  Chọn ai có thể xem bài viết mới của bạn
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={19} color="#9CA3AF" />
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
                value={showOnlineStatus}
                onValueChange={setShowOnlineStatus}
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

              <Switch value={allowMessages} onValueChange={setAllowMessages} />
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
                value={allowConnectionRequests}
                onValueChange={setAllowConnectionRequests}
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
              Các thiết lập này hiện đang được lưu trong ứng dụng. Phần đồng bộ
              đầy đủ với tài khoản có thể nối backend sau.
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
