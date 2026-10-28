import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getSchoolNews, type SchoolNews } from "../../services/api";
import { getCurrentUser } from "../../services/auth";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const isSmallScreen = SCREEN_WIDTH < 380;

const categories = [
  "Tất cả",
  "Tuyển sinh",
  "Thông báo",
  "Tin hoạt động",
  "Việc làm",
];

function formatNewsDate(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export default function SchoolPortalScreen() {
  const [activeTab, setActiveTab] = useState("Tất cả");
  const [news, setNews] = useState<SchoolNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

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

  const loadNews = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      setErrorMessage("");

      const data = await getSchoolNews();

      setNews(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("LOAD SCHOOL NEWS ERROR:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Không thể tải bản tin trường.",
      );
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, []);

  const refreshNews = useCallback(async () => {
    try {
      setRefreshing(true);
      await loadNews(false);
    } finally {
      setRefreshing(false);
    }
  }, [loadNews]);

  useFocusEffect(
    useCallback(() => {
      checkAccountStatus();
      loadNews();

      return undefined;
    }, [checkAccountStatus, loadNews]),
  );

  const filteredData = useMemo(() => {
    if (activeTab === "Tất cả") {
      return news;
    }

    if (activeTab === "Tuyển sinh") {
      return news.filter((item) =>
        item.category.toLowerCase().includes("tuyển sinh"),
      );
    }

    if (activeTab === "Thông báo") {
      return news.filter((item) =>
        item.category.toLowerCase().includes("thông báo"),
      );
    }

    if (activeTab === "Tin hoạt động") {
      return news.filter((item) =>
        item.category.toLowerCase().includes("tin hoạt động"),
      );
    }

    if (activeTab === "Việc làm") {
      return news.filter((item) =>
        item.category.toLowerCase().includes("việc làm"),
      );
    }

    return news;
  }, [activeTab, news]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refreshNews} />
        }
      >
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

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" />
            <Text style={styles.stateText}>Đang tải bản tin...</Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.stateBox}>
            <Ionicons name="cloud-offline-outline" size={34} color="#6B7280" />
            <Text style={styles.errorText}>{errorMessage}</Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => loadNews()}
            >
              <Text style={styles.retryButtonText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : filteredData.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="newspaper-outline" size={34} color="#6B7280" />
            <Text style={styles.stateText}>
              Chưa có bản tin trong danh mục này.
            </Text>
          </View>
        ) : (
          <View style={styles.newsList}>
            {filteredData.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.newsCard}
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: "/school-news/[id]",
                    params: {
                      id: item.id,
                    },
                  })
                }
              >
                <View style={styles.newsHeaderRow}>
                  <View
                    style={[
                      styles.categoryBadge,
                      {
                        backgroundColor: (item.tagColor || "#2563EB") + "20",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryText,
                        {
                          color: item.tagColor || "#2563EB",
                        },
                      ]}
                    >
                      {item.category}
                    </Text>
                  </View>

                  <Text style={styles.newsDate}>
                    {formatNewsDate(item.publishedAt)}
                  </Text>
                </View>

                <Text style={styles.newsTitle}>{item.title}</Text>

                {!!item.summary && (
                  <Text style={styles.newsSummary} numberOfLines={2}>
                    {item.summary}
                  </Text>
                )}

                <View style={styles.newsFooter}>
                  <Text style={styles.readMoreText}>Xem chi tiết</Text>
                  <Ionicons name="chevron-forward" size={14} color="#2563EB" />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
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
    marginBottom: 8,
  },
  newsSummary: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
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
  stateBox: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  stateText: {
    marginTop: 12,
    color: "#6B7280",
    textAlign: "center",
  },
  errorText: {
    marginTop: 12,
    color: "#B91C1C",
    textAlign: "center",
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 14,
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
});
