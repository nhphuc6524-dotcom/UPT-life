import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";

import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

const UPT_WEBSITE = "https://upt.edu.vn/";
const UPT_EMAIL = "dhphanthiet@upt.edu.vn";
const UPT_PHONE_1 = "0762538686";
const UPT_PHONE_2 = "02526283838";

const UPT_MAP =
  "https://www.google.com/maps/search/?api=1&query=Trường+Đại+học+Phan+Thiết";

export default function EventsScreen() {
  // ==========================================================
  // OPEN URL
  // ==========================================================

  const openUrl = async (
    url: string,
    errorMessage = "Không thể mở liên kết.",
  ) => {
    try {
      const supported = await Linking.canOpenURL(url);

      if (!supported) {
        Alert.alert("Không thể mở", errorMessage);

        return;
      }

      await Linking.openURL(url);
    } catch (error) {
      console.error("OPEN LINK ERROR:", error);

      Alert.alert("Lỗi", errorMessage);
    }
  };

  // ==========================================================
  // PHONE
  // ==========================================================

  const handleCall = (phone: string) => {
    void openUrl(`tel:${phone}`, "Không thể thực hiện cuộc gọi.");
  };

  // ==========================================================
  // EMAIL
  // ==========================================================

  const handleEmail = () => {
    void openUrl(`mailto:${UPT_EMAIL}`, "Không thể mở ứng dụng email.");
  };

  // ==========================================================
  // WEBSITE
  // ==========================================================

  const handleWebsite = () => {
    void openUrl(UPT_WEBSITE, "Không thể mở website Đại học Phan Thiết.");
  };

  // ==========================================================
  // MAP
  // ==========================================================

  const handleMap = () => {
    void openUrl(UPT_MAP, "Không thể mở bản đồ.");
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Liên hệ UPT</Text>

            <Text style={styles.headerSubtitle}>Trường Đại học Phan Thiết</Text>
          </View>

          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={handleWebsite}
          >
            <Ionicons name="globe-outline" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* HERO */}

          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons name="school" size={40} color={COLORS.primary} />
            </View>

            <Text style={styles.heroTitle}>Trường Đại học Phan Thiết</Text>

            <Text style={styles.heroDescription}>
              Thông tin liên hệ chính thức dành cho sinh viên UPT.
            </Text>
          </View>

          {/* CONTACT */}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Liên hệ nhanh</Text>

            {/* PHONE 1 */}

            <TouchableOpacity
              style={styles.actionCard}
              activeOpacity={0.8}
              onPress={() => handleCall(UPT_PHONE_1)}
            >
              <View
                style={[
                  styles.actionIcon,
                  {
                    backgroundColor: "#EFF6FF",
                  },
                ]}
              >
                <Ionicons name="call-outline" size={24} color="#2563EB" />
              </View>

              <View style={styles.actionContent}>
                <Text style={styles.actionLabel}>Hotline</Text>

                <Text style={styles.actionValue}>076 253 8686</Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={20}
                color={COLORS.textLight}
              />
            </TouchableOpacity>

            {/* PHONE 2 */}

            <TouchableOpacity
              style={styles.actionCard}
              activeOpacity={0.8}
              onPress={() => handleCall(UPT_PHONE_2)}
            >
              <View
                style={[
                  styles.actionIcon,
                  {
                    backgroundColor: "#F0FDF4",
                  },
                ]}
              >
                <Ionicons name="call" size={23} color="#16A34A" />
              </View>

              <View style={styles.actionContent}>
                <Text style={styles.actionLabel}>Điện thoại</Text>

                <Text style={styles.actionValue}>0252 628 3838</Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={20}
                color={COLORS.textLight}
              />
            </TouchableOpacity>

            {/* EMAIL */}

            <TouchableOpacity
              style={styles.actionCard}
              activeOpacity={0.8}
              onPress={handleEmail}
            >
              <View
                style={[
                  styles.actionIcon,
                  {
                    backgroundColor: "#FFF7ED",
                  },
                ]}
              >
                <Ionicons name="mail-outline" size={24} color="#EA580C" />
              </View>

              <View style={styles.actionContent}>
                <Text style={styles.actionLabel}>Email</Text>

                <Text style={styles.actionValue} numberOfLines={1}>
                  {UPT_EMAIL}
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={20}
                color={COLORS.textLight}
              />
            </TouchableOpacity>
          </View>

          {/* ONLINE */}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Trực tuyến</Text>

            {/* WEBSITE */}

            <TouchableOpacity
              style={styles.actionCard}
              activeOpacity={0.8}
              onPress={handleWebsite}
            >
              <View
                style={[
                  styles.actionIcon,
                  {
                    backgroundColor: "#EEF2FF",
                  },
                ]}
              >
                <Ionicons name="globe-outline" size={24} color="#4F46E5" />
              </View>

              <View style={styles.actionContent}>
                <Text style={styles.actionLabel}>Website</Text>

                <Text style={styles.actionValue}>upt.edu.vn</Text>
              </View>

              <Ionicons name="open-outline" size={20} color={COLORS.primary} />
            </TouchableOpacity>

            {/* MAP */}

            <TouchableOpacity
              style={styles.actionCard}
              activeOpacity={0.8}
              onPress={handleMap}
            >
              <View
                style={[
                  styles.actionIcon,
                  {
                    backgroundColor: "#FEF2F2",
                  },
                ]}
              >
                <Ionicons name="location-outline" size={24} color="#DC2626" />
              </View>

              <View style={styles.actionContent}>
                <Text style={styles.actionLabel}>Bản đồ</Text>

                <Text style={styles.actionValue}>
                  Trường Đại học Phan Thiết
                </Text>
              </View>

              <Ionicons name="navigate-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>

          {/* INFO */}

          <View style={styles.infoBox}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#2563EB"
            />

            <Text style={styles.infoText}>
              Các thông tin trên được sử dụng để hỗ trợ sinh viên liên hệ nhanh
              với Trường Đại học Phan Thiết.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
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

  header: {
    height: 62,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,

    borderBottomWidth: StyleSheet.hairlineWidth,

    borderBottomColor: COLORS.border,

    elevation: 2,
  },

  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  headerCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },

  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
  },

  headerSubtitle: {
    marginTop: 2,
    fontSize: 10,
    color: COLORS.textSecondary,
  },

  content: {
    flex: 1,
  },

  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },

  // HERO

  hero: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: COLORS.white,

    borderWidth: 1,
    borderColor: COLORS.border,
  },

  heroIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
    marginBottom: 17,
  },

  heroTitle: {
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
    color: COLORS.text,
  },

  heroDescription: {
    marginTop: 9,
    maxWidth: 310,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    color: COLORS.textSecondary,
  },

  // SECTION

  section: {
    marginTop: 24,
  },

  sectionTitle: {
    marginBottom: 12,
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
  },

  // ACTION CARD

  actionCard: {
    minHeight: 76,
    marginBottom: 10,
    paddingHorizontal: 14,
    borderRadius: 15,

    flexDirection: "row",
    alignItems: "center",

    backgroundColor: COLORS.white,

    borderWidth: 1,
    borderColor: COLORS.border,
  },

  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  actionContent: {
    flex: 1,
    marginLeft: 13,
    marginRight: 8,
  },

  actionLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  actionValue: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },

  // INFO

  infoBox: {
    marginTop: 15,
    padding: 15,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "flex-start",

    backgroundColor: "#EFF6FF",
  },

  infoText: {
    flex: 1,
    marginLeft: 9,
    fontSize: 12,
    lineHeight: 19,
    color: "#475569",
  },
});
