import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { Stack, router } from "expo-router";

import {
    Alert,
    Image,
    Linking,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

type FeatureProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
};

function Feature({ icon, title, description }: FeatureProps) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={21} color={COLORS.primary} />
      </View>

      <View style={styles.featureInfo}>
        <Text style={styles.featureTitle}>{title}</Text>

        <Text style={styles.featureDescription}>{description}</Text>
      </View>
    </View>
  );
}

export default function AboutScreen() {
  const version = Constants.expoConfig?.version || "1.0.0";

  const openWebsite = async () => {
    const url = "https://upt.edu.vn";

    try {
      const supported = await Linking.canOpenURL(url);

      if (!supported) {
        Alert.alert("Không thể mở", "Thiết bị không hỗ trợ liên kết này.");

        return;
      }

      await Linking.openURL(url);
    } catch (error) {
      console.error("OPEN WEBSITE ERROR:", error);

      Alert.alert("Lỗi", "Không thể mở website.");
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Về UPT Life</Text>

          <View style={styles.headerButton} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* BRAND */}

          <View style={styles.brand}>
            <View style={styles.logoWrapper}>
              <Image
                source={require("../../assets/images/upt-logo.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.appName}>UPT Life</Text>

            <Text style={styles.slogan}>Kết nối – Chia sẻ – Trải nghiệm</Text>

            <View style={styles.versionBadge}>
              <Text style={styles.versionText}>Phiên bản {version}</Text>
            </View>
          </View>

          {/* DESCRIPTION */}

          <View style={styles.descriptionCard}>
            <Text style={styles.descriptionTitle}>UPT Life là gì?</Text>

            <Text style={styles.descriptionText}>
              UPT Life là ứng dụng di động hỗ trợ kết nối và tương tác giữa sinh
              viên trong Đại học Phan Thiết.
            </Text>

            <Text style={[styles.descriptionText, styles.descriptionSecond]}>
              Ứng dụng hướng tới một không gian chung để sinh viên kết nối, chia
              sẻ bài viết, trao đổi thông tin và giao tiếp với nhau thuận tiện
              hơn.
            </Text>
          </View>

          {/* FEATURES */}

          <Text style={styles.sectionTitle}>Tính năng chính</Text>

          <View style={styles.featuresCard}>
            <Feature
              icon="people-outline"
              title="Kết nối sinh viên"
              description="Tìm kiếm, xem hồ sơ và kết nối với sinh viên trong trường."
            />

            <Feature
              icon="newspaper-outline"
              title="Bảng tin"
              description="Đăng bài, hình ảnh, thích và bình luận nội dung."
            />

            <Feature
              icon="chatbubbles-outline"
              title="Tin nhắn"
              description="Trò chuyện cá nhân và tạo nhóm trao đổi."
            />

            <Feature
              icon="lock-closed-outline"
              title="Confession"
              description="Không gian chia sẻ ẩn danh dành cho cộng đồng UPT."
            />

            <Feature
              icon="notifications-outline"
              title="Thông báo"
              description="Theo dõi các hoạt động và tương tác liên quan đến tài khoản."
            />

            <Feature
              icon="school-outline"
              title="Thông tin UPT"
              description="Hỗ trợ kết nối sinh viên với các nội dung trong môi trường Đại học Phan Thiết."
            />
          </View>

          {/* PROJECT */}

          <Text style={styles.sectionTitle}>Thông tin ứng dụng</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Tên ứng dụng</Text>

              <Text style={styles.infoValue}>UPT Life</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Nền tảng</Text>

              <Text style={styles.infoValue}>Android & iOS</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Công nghệ</Text>

              <Text style={styles.infoValue}>React Native</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Phiên bản</Text>

              <Text style={styles.infoValue}>{version}</Text>
            </View>
          </View>

          {/* WEBSITE */}

          <TouchableOpacity
            style={styles.websiteButton}
            activeOpacity={0.8}
            onPress={openWebsite}
          >
            <Ionicons name="globe-outline" size={20} color={COLORS.primary} />

            <View style={styles.websiteInfo}>
              <Text style={styles.websiteTitle}>Đại học Phan Thiết</Text>

              <Text style={styles.websiteSubtitle}>
                Truy cập website chính thức
              </Text>
            </View>

            <Ionicons
              name="open-outline"
              size={18}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerTitle}>UPT Life</Text>

            <Text style={styles.footerText}>Made for the UPT community</Text>

            <Text style={styles.footerCopyright}>© 2026 UPT Life</Text>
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
    paddingBottom: 45,
  },

  brand: {
    alignItems: "center",
    paddingTop: 18,
    paddingBottom: 22,
  },

  logoWrapper: {
    width: 92,
    height: 92,
    borderRadius: 26,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  logo: {
    width: 75,
    height: 75,
  },

  appName: {
    marginTop: 14,
    fontSize: 26,
    fontWeight: "900",
    color: COLORS.primary,
  },

  slogan: {
    marginTop: 5,
    fontSize: 12,
    color: COLORS.textSecondary,
  },

  versionBadge: {
    marginTop: 11,
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 11,
    backgroundColor: COLORS.primaryLight,
  },

  versionText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.primary,
  },

  descriptionCard: {
    borderRadius: 17,
    padding: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  descriptionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
  },

  descriptionText: {
    marginTop: 9,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },

  descriptionSecond: {
    marginTop: 7,
  },

  sectionTitle: {
    marginTop: 24,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  featuresCard: {
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  feature: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  featureIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  featureInfo: {
    flex: 1,
    marginLeft: 12,
  },

  featureTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },

  featureDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },

  infoCard: {
    borderRadius: 17,
    paddingHorizontal: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  infoRow: {
    minHeight: 51,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  infoLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },

  infoValue: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
  },

  websiteButton: {
    marginTop: 18,
    minHeight: 66,
    borderRadius: 17,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  websiteInfo: {
    flex: 1,
    marginLeft: 11,
  },

  websiteTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },

  websiteSubtitle: {
    marginTop: 3,
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  footer: {
    alignItems: "center",
    paddingTop: 36,
    paddingBottom: 10,
  },

  footerTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.primary,
  },

  footerText: {
    marginTop: 5,
    fontSize: 10,
    color: COLORS.textSecondary,
  },

  footerCopyright: {
    marginTop: 4,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
});
