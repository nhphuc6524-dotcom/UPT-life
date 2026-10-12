import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { useCallback, useState } from "react";
import {
  Alert,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getCurrentUser } from "../../services/auth";
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const isSmallScreen = SCREEN_WIDTH < 380;

// Kiểu dữ liệu cho bản tin trường
type SchoolNews = {
  id: string;
  category: string;
  title: string;
  date?: string;
  tagColor: string;
};

// Dữ liệu mẫu mô phỏng từ website upt.edu.vn
const schoolNewsData: SchoolNews[] = [
  {
    id: "1",
    category: "Tuyển sinh Đại học",
    title:
      "ĐỢT XÉT TUYỂN CUỐI RỒI 2K8 ƠI! Học bạ trong tay – Đại học trong tầm tay!",
    date: "07/09/2026",
    tagColor: "#EF4444", // Đỏ nổi bật cho tuyển sinh
  },
  {
    id: "2",
    category: "Thông báo",
    title:
      "THƯ MỜI THAM GIA NGÀY HỘI KẾT NỐI DOANH NGHIỆP VÀ VIỆC LÀM SINH VIÊN NĂM 2026",
    date: "2026",
    tagColor: "#2563EB", // Xanh dương cho thông báo chung
  },
  {
    id: "3",
    category: "Tin hoạt động",
    title:
      "Trường Đại học Phan Thiết ký kết thỏa thuận hợp tác với Sở Giáo dục và Thể thao 04 tỉnh nước CHDCND Lào",
    date: "11/09/2026",
    tagColor: "#16A34A", // Xanh lá cho tin hoạt động
  },
  {
    id: "4",
    category: "Tin hoạt động",
    title:
      "Trường Đại học Phan Thiết vinh dự được ARES (Vương quốc Bỉ) phê duyệt 01 dự án ươm mầm năm 2026",
    date: "2026",
    tagColor: "#16A34A",
  },
  {
    id: "5",
    category: "Việc làm sinh viên",
    title:
      "Thông báo tuyển dụng Phó trưởng Khoa Tài chính – Kế toán – Ngân hàng",
    date: "2026",
    tagColor: "#D97706", // Vàng cam cho việc làm
  },
];

export default function SchoolPortalScreen() {
  const [activeTab, setActiveTab] = useState<string>("Tất cả");

  // ============================================================
  // KIỂM TRA SESSION / TÀI KHOẢN
  // ============================================================

  const checkAccountStatus = useCallback(async () => {
    try {
      await getCurrentUser();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Phiên đăng nhập không hợp lệ.";

      const normalized = message.toLowerCase();

      const isLocked = normalized.includes("tài khoản đã bị khóa");

      const sessionExpired =
        normalized.includes("phiên đăng nhập") ||
        normalized.includes("chưa đăng nhập");

      if (isLocked || sessionExpired) {
        Alert.alert(
          isLocked ? "Tài khoản bị khóa" : "Phiên đăng nhập hết hạn",

          isLocked
            ? "Tài khoản của bạn đã bị quản trị viên khóa."
            : "Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.",

          [
            {
              text: "Đăng nhập",

              onPress: () => {
                router.replace("/login");
              },
            },
          ],

          {
            cancelable: false,
          },
        );

        return;
      }

      console.error("CHECK ACCOUNT STATUS ERROR:", error);
    }
  }, []);

  // ============================================================
  // CHECK KHI VÀO TAB + POLLING
  // ============================================================

  useFocusEffect(
    useCallback(() => {
      checkAccountStatus();

      const interval = setInterval(() => {
        checkAccountStatus();
      }, 5000);

      return () => {
        clearInterval(interval);
      };
    }, [checkAccountStatus]),
  );

  useFocusEffect(
    useCallback(() => {
      checkAccountStatus();
    }, [checkAccountStatus]),
  );

  const categories = [
    "Tất cả",
    "Tuyển sinh",
    "Thông báo",
    "Tin hoạt động",
    "Việc làm",
  ];

  // Lọc dữ liệu theo tab
  const filteredData = schoolNewsData.filter((item) => {
    if (activeTab === "Tất cả") return true;
    if (activeTab === "Tuyển sinh") return item.category.includes("Tuyển sinh");
    if (activeTab === "Thông báo") return item.category.includes("Thông báo");
    if (activeTab === "Tin hoạt động")
      return item.category.includes("Tin hoạt động");
    if (activeTab === "Việc làm") return item.category.includes("Việc làm");
    return true;
  });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* HEADER TRƯỜNG */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoText}>UPT</Text>
            </View>
            <View>
              <Text style={styles.schoolName}>Đại học Phan Thiết</Text>
              <Text style={styles.schoolSub}>Cổng thông tin chính thức</Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/notifications")}
            style={styles.bellBtn}
          >
            <Ionicons name="notifications-outline" size={22} color="#333" />
          </TouchableOpacity>
        </View>

        {/* LIÊN HỆ NHANH / HOTLINE */}
        <View style={styles.contactBar}>
          <View style={styles.contactItem}>
            <Ionicons name="call-outline" size={14} color="#2563EB" />
            <Text style={styles.contactText}>076 253 8686</Text>
          </View>
          <View style={styles.contactItem}>
            <Ionicons name="mail-outline" size={14} color="#2563EB" />
            <Text style={styles.contactText}>dhphanthiet@upt.edu.vn</Text>
          </View>
        </View>

        {/* THANH DANH MỤC (TABS) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabContainer}
        >
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.tabButton,
                activeTab === cat && styles.tabButtonActive,
              ]}
              onPress={() => setActiveTab(cat)}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === cat && styles.tabTextActive,
                ]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* DANH SÁCH BẢN TIN */}
        <View style={styles.newsList}>
          {filteredData.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.newsCard}
              activeOpacity={0.8}
              onPress={() =>
                router.push({
                  pathname: "/post/[id]",
                  params: { id: item.id },
                })
              }
            >
              <View style={styles.newsHeaderRow}>
                <View
                  style={[
                    styles.categoryBadge,
                    { backgroundColor: item.tagColor + "20" },
                  ]}
                >
                  <Text style={[styles.categoryText, { color: item.tagColor }]}>
                    {item.category}
                  </Text>
                </View>
                {item.date && <Text style={styles.newsDate}>{item.date}</Text>}
              </View>

              <Text style={styles.newsTitle}>{item.title}</Text>

              <View style={styles.newsFooter}>
                <Text style={styles.readMoreText}>Xem chi tiết</Text>
                <Ionicons name="chevron-forward" size={14} color="#2563EB" />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },
  content: {
    paddingHorizontal: isSmallScreen ? 12 : 16,
    paddingTop: 8,
    paddingBottom: 30,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  logoText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 15,
  },
  schoolName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111",
  },
  schoolSub: {
    fontSize: 11,
    color: "#666",
    marginTop: 2,
  },
  bellBtn: {
    padding: 8,
    backgroundColor: "#fff",
    borderRadius: 10,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  contactBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  contactText: {
    fontSize: 11,
    color: "#2563EB",
    marginLeft: 5,
    fontWeight: "500",
  },
  tabContainer: {
    flexDirection: "row",
    marginBottom: 14,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: "#fff",
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tabButtonActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  tabText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#555",
  },
  tabTextActive: {
    color: "#fff",
  },
  newsList: {
    gap: 12,
  },
  newsCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  newsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: "700",
  },
  newsDate: {
    fontSize: 11,
    color: "#999",
  },
  newsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#222",
    lineHeight: 20,
    marginBottom: 10,
  },
  newsFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 8,
  },
  readMoreText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563EB",
    marginRight: 4,
  },
});
