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

export default function EventsScreen() {
  const handleOpenWebsite = async () => {
    try {
      const supported = await Linking.canOpenURL(UPT_WEBSITE);

      if (!supported) {
        Alert.alert(
          "Không thể mở liên kết",
          "Thiết bị không hỗ trợ mở trang web này.",
        );

        return;
      }

      await Linking.openURL(UPT_WEBSITE);
    } catch (error) {
      console.error("OPEN UPT WEBSITE ERROR:", error);

      Alert.alert("Lỗi", "Không thể mở trang web Đại học Phan Thiết.");
    }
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
            <Text style={styles.headerTitle}>Sự kiện UPT</Text>

            <Text style={styles.headerSubtitle}>Đại học Phan Thiết</Text>
          </View>

          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={handleOpenWebsite}
          >
            <Ionicons name="open-outline" size={22} color={COLORS.primary} />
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
              <Ionicons name="calendar" size={38} color={COLORS.primary} />
            </View>

            <Text style={styles.heroTitle}>Sự kiện Đại học Phan Thiết</Text>

            <Text style={styles.heroDescription}>
              Theo dõi thông báo, hoạt động và các sự kiện mới nhất từ Đại học
              Phan Thiết.
            </Text>

            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.8}
              onPress={handleOpenWebsite}
            >
              <Ionicons name="globe-outline" size={20} color="#FFFFFF" />

              <Text style={styles.primaryButtonText}>
                Xem sự kiện trên website UPT
              </Text>

              <Ionicons name="open-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* INFORMATION */}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin sự kiện</Text>

            <View style={styles.infoCard}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="notifications-outline"
                  size={23}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Thông báo mới</Text>

                <Text style={styles.infoDescription}>
                  Cập nhật các chương trình, hoạt động và thông báo mới từ nhà
                  trường.
                </Text>
              </View>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="people-outline"
                  size={23}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Hoạt động sinh viên</Text>

                <Text style={styles.infoDescription}>
                  Theo dõi các hoạt động học thuật, văn hóa, thể thao và phong
                  trào sinh viên.
                </Text>
              </View>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="school-outline"
                  size={23}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Website chính thức</Text>

                <Text style={styles.infoDescription}>
                  Nội dung được cập nhật trực tiếp tại website chính thức của
                  Đại học Phan Thiết.
                </Text>
              </View>
            </View>
          </View>

          {/* WEBSITE */}

          <TouchableOpacity
            style={styles.websiteCard}
            activeOpacity={0.8}
            onPress={handleOpenWebsite}
          >
            <View style={styles.websiteLeft}>
              <View style={styles.websiteIcon}>
                <Ionicons name="lock-closed" size={18} color="#16A34A" />
              </View>

              <View>
                <Text style={styles.websiteTitle}>upt.edu.vn</Text>

                <Text style={styles.websiteSubtitle}>
                  Website Đại học Phan Thiết
                </Text>
              </View>
            </View>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={COLORS.textLight}
            />
          </TouchableOpacity>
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

    paddingBottom: 30,
  },

  hero: {
    alignItems: "center",

    paddingVertical: 30,

    paddingHorizontal: 20,

    borderRadius: 20,

    backgroundColor: COLORS.white,

    borderWidth: 1,

    borderColor: COLORS.border,
  },

  heroIcon: {
    width: 76,

    height: 76,

    borderRadius: 38,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#EFF6FF",

    marginBottom: 18,
  },

  heroTitle: {
    fontSize: 21,

    fontWeight: "800",

    textAlign: "center",

    color: COLORS.text,
  },

  heroDescription: {
    marginTop: 10,

    maxWidth: 320,

    fontSize: 13,

    lineHeight: 20,

    textAlign: "center",

    color: COLORS.textSecondary,
  },

  primaryButton: {
    minHeight: 48,

    marginTop: 22,

    paddingHorizontal: 18,

    borderRadius: 14,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 9,

    backgroundColor: COLORS.primary,
  },

  primaryButtonText: {
    fontSize: 13,

    fontWeight: "700",

    color: "#FFFFFF",
  },

  section: {
    marginTop: 24,
  },

  sectionTitle: {
    marginBottom: 12,

    fontSize: 17,

    fontWeight: "800",

    color: COLORS.text,
  },

  infoCard: {
    marginBottom: 10,

    padding: 15,

    borderRadius: 15,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: COLORS.white,

    borderWidth: 1,

    borderColor: COLORS.border,
  },

  infoIcon: {
    width: 44,

    height: 44,

    borderRadius: 13,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#EFF6FF",
  },

  infoContent: {
    flex: 1,

    marginLeft: 13,
  },

  infoTitle: {
    fontSize: 14,

    fontWeight: "700",

    color: COLORS.text,
  },

  infoDescription: {
    marginTop: 4,

    fontSize: 11,

    lineHeight: 17,

    color: COLORS.textSecondary,
  },

  websiteCard: {
    marginTop: 14,

    padding: 15,

    borderRadius: 15,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    backgroundColor: COLORS.white,

    borderWidth: 1,

    borderColor: COLORS.border,
  },

  websiteLeft: {
    flexDirection: "row",

    alignItems: "center",
  },

  websiteIcon: {
    width: 40,

    height: 40,

    borderRadius: 12,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#F0FDF4",

    marginRight: 12,
  },

  websiteTitle: {
    fontSize: 13,

    fontWeight: "700",

    color: COLORS.text,
  },

  websiteSubtitle: {
    marginTop: 3,

    fontSize: 10,

    color: COLORS.textSecondary,
  },
});
