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

// UPT Life · Campus Hub: cùng hệ thiết kế với Cài đặt, Bảo mật và Trợ giúp.
const UPT = {
  navy: "#103B63",
  jade: "#188978",
  mint: "#CDECE3",
  gold: "#F7C554",
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  muted: "#718296",
  border: "#E5EBED",
  mist: "#EEF3F4",
};

type FeatureProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
};

function Feature({ icon, title, description }: FeatureProps) {
  return (
    <View style={styles.featureCard}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={21} color={UPT.jade} />
      </View>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.featureDescription}>{description}</Text>
    </View>
  );
}

type InfoRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
};

function InfoRow({ icon, label, value, last = false }: InfoRowProps) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={UPT.navy} />
      </View>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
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
      Alert.alert("Lỗi", "Không thể mở website Đại học Phan Thiết.");
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* HEADER CÙNG KIỂU VỚI CÁC MÀN HÌNH CAMPUS HUB */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.75}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={22} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerEyebrow}>
              UPT LIFE · CỘNG ĐỒNG SINH VIÊN
            </Text>
            <Text style={styles.headerTitle}>Về UPT Life</Text>
          </View>
          <View style={styles.headerEmblem}>
            <Ionicons
              name="information-circle-outline"
              size={23}
              color={UPT.gold}
            />
          </View>
        </View>
        <View style={styles.goldStripe} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* KHỐI THƯƠNG HIỆU */}
          <View style={styles.brandHero}>
            <View style={styles.heroTop}>
              <View style={styles.logoWrapper}>
                <Image
                  source={require("../../assets/images/upt-logo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                  accessibilityLabel="Logo Đại học Phan Thiết"
                />
              </View>
              <View style={styles.heroTag}>
                <View style={styles.heroTagDot} />
                <Text style={styles.heroTagText}>DÀNH CHO SINH VIÊN UPT</Text>
              </View>
            </View>

            <Text style={styles.appName}>
              UPT Life<Text style={styles.appNameDot}>.</Text>
            </Text>
            <Text style={styles.slogan}>Kết nối · Chia sẻ · Trải nghiệm</Text>
            <View style={styles.heroDivider} />
            <View style={styles.heroBottom}>
              <View style={styles.versionBadge}>
                <Ionicons name="layers-outline" size={14} color={UPT.navy} />
                <Text style={styles.versionText}>Phiên bản {version}</Text>
              </View>
              <Ionicons name="school-outline" size={24} color={UPT.mint} />
            </View>
          </View>

          {/* GIỚI THIỆU */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingIcon}>
              <Ionicons name="sparkles-outline" size={18} color={UPT.navy} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Không gian UPT Life</Text>
              <Text style={styles.sectionDescription}>
                Một cộng đồng, nhiều kết nối
              </Text>
            </View>
          </View>

          <View style={styles.descriptionCard}>
            <View style={styles.descriptionHeader}>
              <View style={styles.descriptionAccent} />
              <Text style={styles.descriptionEyebrow}>
                CÂU CHUYỆN CỦA CHÚNG MÌNH
              </Text>
            </View>
            <Text style={styles.descriptionTitle}>
              Cùng nhau tạo nên cuộc sống sinh viên năng động.
            </Text>
            <Text style={styles.descriptionText}>
              UPT Life là ứng dụng di động hỗ trợ kết nối và tương tác giữa sinh
              viên trong Đại học Phan Thiết.
            </Text>
            <Text style={styles.descriptionText}>
              Ứng dụng hướng tới một không gian chung để sinh viên kết nối, chia
              sẻ bài viết, trao đổi thông tin và giao tiếp với nhau thuận tiện
              hơn.
            </Text>
          </View>

          {/* 6 TÍNH NĂNG CHÍNH */}
          <View style={styles.sectionHeading}>
            <View
              style={[styles.sectionHeadingIcon, styles.sectionHeadingIconMint]}
            >
              <Ionicons name="grid-outline" size={18} color={UPT.jade} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Khám phá tính năng</Text>
              <Text style={styles.sectionDescription}>
                6 tiện ích đồng hành cùng sinh viên
              </Text>
            </View>
          </View>

          <View style={styles.featureGrid}>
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
              description="Hỗ trợ kết nối sinh viên với nội dung trong môi trường Đại học Phan Thiết."
            />
          </View>

          {/* THÔNG TIN ỨNG DỤNG */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingIcon}>
              <Ionicons
                name="phone-portrait-outline"
                size={18}
                color={UPT.navy}
              />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Thông tin ứng dụng</Text>
              <Text style={styles.sectionDescription}>
                Các thông tin cơ bản về UPT Life
              </Text>
            </View>
          </View>

          <View style={styles.infoCard}>
            <InfoRow
              icon="apps-outline"
              label="Tên ứng dụng"
              value="UPT Life"
            />
            <InfoRow
              icon="phone-portrait-outline"
              label="Nền tảng"
              value="Android & iOS"
            />
            <InfoRow
              icon="code-slash-outline"
              label="Công nghệ"
              value="React Native"
            />
            <InfoRow
              icon="git-branch-outline"
              label="Phiên bản"
              value={version}
              last
            />
          </View>

          {/* WEBSITE TRƯỜNG */}
          <View style={styles.sectionHeading}>
            <View
              style={[styles.sectionHeadingIcon, styles.sectionHeadingIconMint]}
            >
              <Ionicons name="globe-outline" size={18} color={UPT.jade} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Kết nối với nhà trường</Text>
              <Text style={styles.sectionDescription}>
                Thông tin chính thức từ Đại học Phan Thiết
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.websiteCard}
            activeOpacity={0.8}
            onPress={() => void openWebsite()}
            accessibilityRole="link"
            accessibilityLabel="Mở website Đại học Phan Thiết"
          >
            <View style={styles.websiteIcon}>
              <Ionicons name="school-outline" size={24} color={UPT.navy} />
            </View>
            <View style={styles.websiteInfo}>
              <Text style={styles.websiteEyebrow}>
                TRANG THÔNG TIN CHÍNH THỨC
              </Text>
              <Text style={styles.websiteTitle}>Đại học Phan Thiết</Text>
              <Text style={styles.websiteSubtitle}>upt.edu.vn</Text>
            </View>
            <View style={styles.websiteArrow}>
              <Ionicons name="open-outline" size={18} color={UPT.navy} />
            </View>
          </TouchableOpacity>

          <View style={styles.footer}>
            <View style={styles.footerBrand}>
              <View style={styles.footerDot} />
              <Text style={styles.footerTitle}>UPT LIFE · CAMPUS HUB</Text>
            </View>
            <Text style={styles.footerText}>Made for the UPT community</Text>
            <Text style={styles.footerCopyright}>© 2026 UPT Life</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  header: {
    minHeight: 72,
    backgroundColor: UPT.navy,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerText: { flex: 1, marginHorizontal: 12 },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: UPT.mint,
    marginBottom: 4,
  },
  headerTitle: { color: UPT.white, fontSize: 19, fontWeight: "900" },
  headerEmblem: {
    width: 39,
    height: 39,
    alignItems: "center",
    justifyContent: "center",
  },
  goldStripe: { height: 3, backgroundColor: UPT.gold },
  content: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 34 },

  brandHero: {
    backgroundColor: UPT.navy,
    borderRadius: 21,
    paddingHorizontal: 19,
    paddingVertical: 18,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  logoWrapper: {
    width: 70,
    height: 70,
    borderRadius: 18,
    backgroundColor: UPT.white,
    justifyContent: "center",
    alignItems: "center",
    padding: 5,
  },
  logo: { width: 59, height: 59 },
  heroTag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,255,255,0.10)",
    gap: 6,
    flexShrink: 1,
  },
  heroTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
  },
  heroTagText: {
    color: UPT.mint,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  appName: {
    fontSize: 29,
    lineHeight: 36,
    fontWeight: "900",
    color: UPT.white,
    marginTop: 13,
  },
  appNameDot: { color: UPT.gold },
  slogan: { marginTop: 2, color: "#E2ECEF", fontSize: 12, fontWeight: "500" },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.20)",
    marginTop: 16,
    marginBottom: 12,
  },
  heroBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  versionBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: UPT.mint,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  versionText: { fontSize: 11, fontWeight: "800", color: UPT.navy },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 23,
    marginBottom: 11,
    gap: 10,
  },
  sectionHeadingIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeadingIconMint: { backgroundColor: "#E4F4EE" },
  sectionHeadingText: { flex: 1 },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  sectionDescription: { fontSize: 10, color: UPT.muted, marginTop: 2 },

  descriptionCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    padding: 16,
  },
  descriptionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 10,
  },
  descriptionAccent: {
    width: 17,
    height: 4,
    borderRadius: 3,
    backgroundColor: UPT.gold,
  },
  descriptionEyebrow: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.8,
    color: UPT.jade,
  },
  descriptionTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "900",
    color: UPT.navy,
    marginBottom: 7,
  },
  descriptionText: {
    fontSize: 12,
    lineHeight: 19,
    color: UPT.muted,
    marginTop: 6,
  },

  featureGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 9,
  },
  featureCard: {
    width: "48.6%",
    minHeight: 143,
    padding: 13,
    backgroundColor: UPT.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#E4F4EE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  featureTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: UPT.ink,
    lineHeight: 17,
  },
  featureDescription: {
    fontSize: 10,
    lineHeight: 15,
    color: UPT.muted,
    marginTop: 5,
  },

  infoCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    paddingHorizontal: 14,
  },
  infoRow: { minHeight: 63, flexDirection: "row", alignItems: "center" },
  infoRowBorder: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: UPT.mist,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  infoLabel: { flex: 1, minWidth: 0, fontSize: 12, color: UPT.muted },
  infoValue: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "800",
    color: UPT.ink,
    textAlign: "right",
  },

  websiteCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 90,
    backgroundColor: "#E4F4EE",
    borderWidth: 1,
    borderColor: "#CCE7DC",
    borderRadius: 18,
    padding: 13,
  },
  websiteIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: UPT.white,
    justifyContent: "center",
    alignItems: "center",
  },
  websiteInfo: { flex: 1, minWidth: 0 },
  websiteEyebrow: {
    fontSize: 8,
    fontWeight: "900",
    color: UPT.jade,
    letterSpacing: 0.6,
  },
  websiteTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: UPT.navy,
    marginTop: 4,
  },
  websiteSubtitle: { fontSize: 11, color: UPT.jade, marginTop: 3 },
  websiteArrow: {
    width: 30,
    height: 30,
    backgroundColor: UPT.white,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  footer: { alignItems: "center", paddingTop: 26, paddingBottom: 8 },
  footerBrand: { flexDirection: "row", alignItems: "center", gap: 6 },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.jade,
  },
  footerTitle: {
    fontSize: 10,
    letterSpacing: 1.0,
    fontWeight: "900",
    color: UPT.navy,
  },
  footerText: { fontSize: 10, color: UPT.muted, marginTop: 7 },
  footerCopyright: { fontSize: 10, color: UPT.muted, marginTop: 3 },
});
