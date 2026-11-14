import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";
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

// UPT Life · Campus Hub — đồng bộ hệ màu với các màn hình Cài đặt / CLB.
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
};

// Giữ nguyên thông tin và liên kết từ màn hình gốc.
const UPT_WEBSITE = "https://upt.edu.vn/";
const UPT_EMAIL = "dhphanthiet@upt.edu.vn";
const UPT_PHONE_1 = "0762538686";
const UPT_PHONE_2 = "02526283838";
const UPT_MAP =
  "https://www.google.com/maps/search/?api=1&query=Trường+Đại+học+Phan+Thiết";

type ContactActionProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  helper?: string;
  tone: "navy" | "jade" | "gold";
  external?: boolean;
  onPress: () => void;
};

function ContactAction({
  icon,
  label,
  value,
  helper,
  tone,
  external = false,
  onPress,
}: ContactActionProps) {
  const iconBackground =
    tone === "jade" ? "#E4F4EE" : tone === "gold" ? "#FFF4D7" : UPT.mist;
  const iconColor =
    tone === "jade" ? UPT.jade : tone === "gold" ? "#996C22" : UPT.navy;

  return (
    <TouchableOpacity
      style={styles.actionCard}
      activeOpacity={0.75}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={[styles.actionIcon, { backgroundColor: iconBackground }]}>
        <Ionicons name={icon} size={22} color={iconColor} />
      </View>

      <View style={styles.actionContent}>
        <Text style={styles.actionLabel}>{label}</Text>
        <Text style={styles.actionValue} numberOfLines={2}>
          {value}
        </Text>
        {!!helper && <Text style={styles.actionHelper}>{helper}</Text>}
      </View>

      <View style={styles.actionArrow}>
        <Ionicons
          name={external ? "open-outline" : "chevron-forward"}
          size={18}
          color={UPT.navySoft}
        />
      </View>
    </TouchableOpacity>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionIcon}>
        <Ionicons name={icon} size={17} color={UPT.jade} />
      </View>
      <View style={styles.sectionHeadingText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

// Tên component được giữ nguyên để không ảnh hưởng route hiện tại.
export default function EventsScreen() {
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
      console.error("OPEN UPT CONTACT LINK ERROR:", error);
      Alert.alert("Lỗi", errorMessage);
    }
  };

  const handleCall = (phone: string) => {
    void openUrl(`tel:${phone}`, "Không thể thực hiện cuộc gọi.");
  };

  const handleEmail = () => {
    void openUrl(`mailto:${UPT_EMAIL}`, "Không thể mở ứng dụng email.");
  };

  const handleWebsite = () => {
    void openUrl(UPT_WEBSITE, "Không thể mở website Đại học Phan Thiết.");
  };

  const handleMap = () => {
    void openUrl(UPT_MAP, "Không thể mở bản đồ.");
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {/* Header dùng chung với các màn Campus Hub */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.75}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={23} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Liên hệ UPT</Text>
            <Text style={styles.headerSubtitle}>Kết nối với nhà trường</Text>
          </View>
          <TouchableOpacity
            style={styles.headerWebsite}
            activeOpacity={0.75}
            onPress={handleWebsite}
            accessibilityRole="button"
            accessibilityLabel="Mở website UPT"
          >
            <Ionicons name="globe-outline" size={22} color={UPT.navy} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Banner thông tin: cấu trúc đơn giản để tránh lỗi clip trên Android */}
          <View style={styles.hero} collapsable={false}>
            <View style={styles.heroTop}>
              <View style={styles.heroEyebrow}>
                <View style={styles.heroDot} />
                <Text style={styles.heroEyebrowText}>
                  UPT LIFE · CAMPUS HUB
                </Text>
              </View>
              <View style={styles.heroSchoolIcon}>
                <Ionicons name="school-outline" size={23} color={UPT.navy} />
              </View>
            </View>

            <Text style={styles.heroTitle}>Kết nối với nhà trường</Text>
            <Text style={styles.heroDescription}>
              Gọi điện, gửi email hoặc tìm đường đến Trường Đại học Phan Thiết.
            </Text>

            <View style={styles.heroTag}>
              <Ionicons name="heart-outline" size={14} color={UPT.mint} />
              <Text style={styles.heroTagText}>
                UPT luôn đồng hành cùng sinh viên
              </Text>
            </View>
          </View>

          {/* Giới thiệu */}
          <View style={styles.schoolCard}>
            <View style={styles.schoolIcon}>
              <Ionicons name="business-outline" size={24} color={UPT.jade} />
            </View>
            <View style={styles.schoolInfo}>
              <Text style={styles.schoolCaption}>THÔNG TIN NHÀ TRƯỜNG</Text>
              <Text style={styles.schoolName}>Trường Đại học Phan Thiết</Text>
              <Text style={styles.schoolDescription}>
                Chọn một kênh phù hợp để liên hệ hoặc tìm đường đến trường.
              </Text>
            </View>
          </View>

          {/* Liên hệ nhanh */}
          <SectionHeading
            icon="call-outline"
            title="Liên hệ nhanh"
            subtitle="Gọi điện hoặc gửi email"
          />
          <ContactAction
            icon="headset-outline"
            label="Hotline"
            value="076 253 8686"
            helper="Nhấn để gọi"
            tone="navy"
            onPress={() => handleCall(UPT_PHONE_1)}
          />
          <ContactAction
            icon="call-outline"
            label="Điện thoại"
            value="0252 628 3838"
            helper="Nhấn để gọi"
            tone="jade"
            onPress={() => handleCall(UPT_PHONE_2)}
          />
          <ContactAction
            icon="mail-outline"
            label="Email"
            value={UPT_EMAIL}
            helper="Soạn thư bằng ứng dụng email"
            tone="gold"
            onPress={handleEmail}
          />

          {/* Trực tuyến */}
          <SectionHeading
            icon="globe-outline"
            title="Trực tuyến & bản đồ"
            subtitle="Website và hướng dẫn đường đi"
          />
          <ContactAction
            icon="globe-outline"
            label="Website Đại học Phan Thiết"
            value="upt.edu.vn"
            helper="Mở trang web của trường"
            tone="navy"
            external
            onPress={handleWebsite}
          />
          <ContactAction
            icon="location-outline"
            label="Vị trí trên bản đồ"
            value="Trường Đại học Phan Thiết"
            helper="Mở Google Maps"
            tone="jade"
            external
            onPress={handleMap}
          />

          <View style={styles.tip}>
            <View style={styles.tipIcon}>
              <Ionicons
                name="information-circle-outline"
                size={19}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.tipText}>
              Khi cần hỗ trợ, hãy chọn số điện thoại, email hoặc website phù
              hợp. Các liên kết sẽ mở bằng ứng dụng tương ứng trên thiết bị.
            </Text>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerDot} />
            <Text style={styles.footerBrand}>UPT LIFE</Text>
            <Text style={styles.footerText}>Campus Hub</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  scroll: { flex: 1 },
  header: {
    minHeight: 66,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
  },
  headerButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1, alignItems: "center", paddingHorizontal: 5 },
  headerTitle: { color: UPT.white, fontSize: 17, fontWeight: "900" },
  headerSubtitle: {
    marginTop: 3,
    color: "#CDE1E6",
    fontSize: 10,
    fontWeight: "600",
  },
  headerWebsite: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 15, paddingTop: 16, paddingBottom: 35 },
  // Không dùng overflow: hidden trên View nền xanh: một số Android
  // có thể clip toàn bộ phần chữ/biểu tượng dù vẫn chiếm chiều cao.
  hero: {
    borderRadius: 20,
    backgroundColor: UPT.navy,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  heroEyebrow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
    backgroundColor: UPT.gold,
  },
  heroEyebrowText: {
    color: UPT.mint,
    fontSize: 10,
    letterSpacing: 0.65,
    fontWeight: "800",
  },
  heroSchoolIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.gold,
    marginLeft: 12,
  },
  heroTitle: {
    marginTop: 6,
    color: UPT.white,
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "900",
  },
  heroDescription: {
    marginTop: 6,
    color: "#E0EFF1",
    fontSize: 12,
    lineHeight: 18,
  },
  heroTag: {
    alignSelf: "flex-start",
    marginTop: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navySoft,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroTagText: {
    color: UPT.mint,
    fontSize: 10,
    fontWeight: "700",
    marginLeft: 6,
  },
  schoolCard: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    backgroundColor: UPT.white,
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
  },
  schoolIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E4F4EE",
    marginRight: 12,
  },
  schoolInfo: { flex: 1 },
  schoolCaption: {
    color: UPT.jade,
    fontSize: 9,
    letterSpacing: 0.6,
    fontWeight: "900",
  },
  schoolName: {
    marginTop: 4,
    color: UPT.ink,
    fontSize: 14,
    fontWeight: "900",
  },
  schoolDescription: {
    marginTop: 5,
    color: UPT.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  sectionHeading: {
    marginTop: 22,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#E4F4EE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  sectionHeadingText: { flex: 1 },
  sectionTitle: { color: UPT.ink, fontSize: 15, fontWeight: "900" },
  sectionSubtitle: { color: UPT.muted, fontSize: 11, marginTop: 2 },
  actionCard: {
    minHeight: 82,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 17,
    marginBottom: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: UPT.white,
    flexDirection: "row",
    alignItems: "center",
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionContent: { flex: 1, marginHorizontal: 12 },
  actionLabel: { color: UPT.muted, fontSize: 10, fontWeight: "700" },
  actionValue: {
    color: UPT.ink,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 3,
    lineHeight: 19,
  },
  actionHelper: { marginTop: 3, color: UPT.muted, fontSize: 10 },
  actionArrow: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  tip: {
    marginTop: 13,
    borderRadius: 15,
    padding: 13,
    backgroundColor: "#E5F4EE",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  tipIcon: {
    width: 27,
    height: 27,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  tipText: { flex: 1, fontSize: 11, lineHeight: 17, color: UPT.navySoft },
  footer: {
    marginTop: 25,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
  },
  footerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
  },
  footerBrand: {
    color: UPT.navy,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  footerText: { color: UPT.muted, fontSize: 10 },
});
