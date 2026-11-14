import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getSchoolNews, type SchoolNews } from "../../services/api";
import { getCurrentUser } from "../../services/auth";

// UPT Life · Campus Hub — cùng hệ màu với Trang chủ, Sinh viên và CLB.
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

type NewsCategory = {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const CATEGORIES: NewsCategory[] = [
  { title: "Tất cả", icon: "grid-outline" },
  { title: "Tuyển sinh", icon: "school-outline" },
  { title: "Thông báo", icon: "megaphone-outline" },
  { title: "Tin hoạt động", icon: "sparkles-outline" },
  { title: "Việc làm", icon: "briefcase-outline" },
];

function normalizeText(value?: string | null) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function formatNewsDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getCategoryTone(value?: string | null) {
  const normalized = normalizeText(value);
  if (normalized.includes("tuyen sinh")) {
    return { icon: "school-outline" as const, bg: "#FFF4D8", fg: "#936A1F" };
  }
  if (normalized.includes("thong bao")) {
    return { icon: "megaphone-outline" as const, bg: UPT.mist, fg: UPT.navy };
  }
  if (normalized.includes("viec lam")) {
    return { icon: "briefcase-outline" as const, bg: "#E4F4EE", fg: UPT.jade };
  }
  if (normalized.includes("hoat dong")) {
    return { icon: "sparkles-outline" as const, bg: "#E4F4EE", fg: UPT.jade };
  }
  return { icon: "newspaper-outline" as const, bg: UPT.mist, fg: UPT.navy };
}

function NewsCard({ item }: { item: SchoolNews }) {
  const tone = getCategoryTone(item.category);
  const publishedDate = formatNewsDate(item.publishedAt);

  return (
    <TouchableOpacity
      style={styles.newsCard}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`Xem bản tin: ${item.title}`}
      onPress={() =>
        router.push({
          pathname: "/school-news/[id]",
          params: { id: String(item.id) },
        })
      }
    >
      <View style={styles.newsTopRow}>
        <View style={[styles.categoryBadge, { backgroundColor: tone.bg }]}>
          <Ionicons name={tone.icon} size={12} color={tone.fg} />
          <Text
            style={[styles.categoryBadgeText, { color: tone.fg }]}
            numberOfLines={1}
          >
            {item.category || "Bản tin UPT"}
          </Text>
        </View>
        {!!publishedDate && (
          <View style={styles.newsDateWrap}>
            <Ionicons name="calendar-outline" size={12} color={UPT.muted} />
            <Text style={styles.newsDate}>{publishedDate}</Text>
          </View>
        )}
      </View>

      <Text style={styles.newsTitle} numberOfLines={3}>
        {item.title}
      </Text>
      {!!item.summary && (
        <Text style={styles.newsSummary} numberOfLines={3}>
          {item.summary}
        </Text>
      )}

      <View style={styles.newsFooter}>
        <View style={styles.newsFooterIdentity}>
          <View style={styles.publisherDot} />
          <Text style={styles.publisherText}>Bản tin nhà trường</Text>
        </View>
        <View style={styles.readMore}>
          <Text style={styles.readMoreText}>Xem chi tiết</Text>
          <Ionicons name="arrow-forward" size={14} color={UPT.jade} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function SchoolPortalScreen() {
  const [activeTab, setActiveTab] = useState("Tất cả");
  const [searchText, setSearchText] = useState("");
  const [news, setNews] = useState<SchoolNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Giữ nguyên kiểm tra phiên đăng nhập như màn hình gốc.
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
          [{ text: "Đăng nhập", onPress: () => router.replace("/login") }],
          { cancelable: false },
        );
        return;
      }
      console.error("CHECK ACCOUNT STATUS ERROR:", error);
    }
  }, []);

  const loadNews = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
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
      if (showLoading) setLoading(false);
    }
  }, []);

  const refreshNews = useCallback(async () => {
    if (refreshing) return;
    try {
      setRefreshing(true);
      await loadNews(false);
    } finally {
      setRefreshing(false);
    }
  }, [loadNews, refreshing]);

  useFocusEffect(
    useCallback(() => {
      void checkAccountStatus();
      void loadNews();
    }, [checkAccountStatus, loadNews]),
  );

  const filteredData = useMemo(() => {
    const keyword = normalizeText(searchText);
    return news.filter((item) => {
      if (
        activeTab !== "Tất cả" &&
        !normalizeText(item.category).includes(normalizeText(activeTab))
      ) {
        return false;
      }
      if (!keyword) return true;
      return normalizeText(
        [item.title, item.summary, item.category].join(" "),
      ).includes(keyword);
    });
  }, [activeTab, news, searchText]);

  const hasFilters = activeTab !== "Tất cả" || !!searchText.trim();
  const clearFilters = () => {
    setActiveTab("Tất cả");
    setSearchText("");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER: chủ động bỏ chuông thông báo theo yêu cầu. */}
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <View style={styles.brandDot} />
          <Text style={styles.brandText}>UPT LIFE / CAMPUS HUB</Text>
        </View>
        <View style={styles.headerMain}>
          <View style={styles.headerHeading}>
            <Text style={styles.headerTitle}>Cổng thông tin UPT</Text>
            <Text style={styles.headerSubtitle}>
              Tin tức và hoạt động nhà trường
            </Text>
          </View>
          <View style={styles.headerBadge}>
            <Ionicons name="school-outline" size={23} color={UPT.navy} />
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshNews()}
            tintColor={UPT.jade}
            colors={[UPT.jade]}
          />
        }
      >
        {/* BANNER — nội dung nằm trực tiếp trong View, không phủ tuyệt đối. */}
        <View style={styles.hero}>
          <View style={styles.heroEyebrow}>
            <Ionicons name="megaphone-outline" size={15} color={UPT.gold} />
            <Text style={styles.heroEyebrowText}>
              BẢN TIN ĐẠI HỌC PHAN THIẾT
            </Text>
          </View>
          <Text style={styles.heroTitle}>Cập nhật nhịp sống UPT</Text>
          <Text style={styles.heroDescription}>
            Theo dõi thông báo, tuyển sinh, hoạt động và cơ hội dành cho sinh
            viên.
          </Text>
          <View style={styles.heroFooter}>
            <View style={styles.heroCount}>
              <Ionicons name="newspaper-outline" size={15} color={UPT.navy} />
              <Text style={styles.heroCountText}>
                {loading ? "Đang cập nhật" : `${news.length} bản tin`}
              </Text>
            </View>
            <View style={styles.heroDecoration}>
              <Ionicons name="sparkles-outline" size={16} color={UPT.mint} />
              <Text style={styles.heroDecorationText}>UPT Campus</Text>
            </View>
          </View>
        </View>

        <View style={styles.contactCard}>
          <View style={styles.contactHeader}>
            <View style={styles.contactIcon}>
              <Ionicons
                name="information-circle-outline"
                size={17}
                color={UPT.jade}
              />
            </View>
            <Text style={styles.contactHeading}>KÊNH THÔNG TIN NHÀ TRƯỜNG</Text>
          </View>
          <View style={styles.contactDetails}>
            <View style={styles.contactRow}>
              <Ionicons name="call-outline" size={15} color={UPT.navySoft} />
              <Text style={styles.contactValue}>076 253 8686</Text>
            </View>
            <View style={styles.contactRow}>
              <Ionicons name="mail-outline" size={15} color={UPT.navySoft} />
              <Text style={styles.contactValue} selectable>
                dhphanthiet@upt.edu.vn
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Khám phá bản tin</Text>
            <Text style={styles.sectionSubtitle}>Chọn chủ đề bạn quan tâm</Text>
          </View>
          {!loading && !errorMessage && (
            <View style={styles.resultBadge}>
              <Text style={styles.resultBadgeText}>
                {filteredData.length} tin
              </Text>
            </View>
          )}
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color={UPT.muted} />
          <TextInput
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Tìm tin tức, thông báo..."
            placeholderTextColor={UPT.muted}
            autoCorrect={false}
            returnKeyType="search"
          />
          {!!searchText && (
            <TouchableOpacity
              onPress={() => setSearchText("")}
              accessibilityRole="button"
              accessibilityLabel="Xóa nội dung tìm kiếm"
              style={styles.clearSearch}
            >
              <Ionicons name="close-circle" size={19} color={UPT.muted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.categoryList}
        >
          {CATEGORIES.map((category) => {
            const active = activeTab === category.title;
            return (
              <TouchableOpacity
                key={category.title}
                style={[
                  styles.categoryChip,
                  active && styles.categoryChipActive,
                ]}
                activeOpacity={0.78}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setActiveTab(category.title)}
              >
                <Ionicons
                  name={category.icon}
                  size={15}
                  color={active ? UPT.white : UPT.navySoft}
                />
                <Text
                  style={[
                    styles.categoryText,
                    active && styles.categoryTextActive,
                  ]}
                >
                  {category.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.stateText}>Đang tải bản tin trường...</Text>
          </View>
        ) : !!errorMessage ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Ionicons
                name="cloud-offline-outline"
                size={29}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.stateTitle}>Không tải được bản tin</Text>
            <Text style={styles.stateDescription}>{errorMessage}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadNews()}
            >
              <Ionicons name="refresh-outline" size={17} color={UPT.white} />
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : filteredData.length === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Ionicons name="newspaper-outline" size={29} color={UPT.navy} />
            </View>
            <Text style={styles.stateTitle}>
              {hasFilters ? "Không tìm thấy bản tin" : "Chưa có bản tin"}
            </Text>
            <Text style={styles.stateDescription}>
              {hasFilters
                ? "Thử từ khóa hoặc danh mục khác để xem thêm thông tin."
                : "Tin tức mới từ nhà trường sẽ xuất hiện tại đây."}
            </Text>
            {hasFilters && (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={clearFilters}
              >
                <Text style={styles.resetText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.newsList}>
            {filteredData.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <View style={styles.footerDot} />
          <Text style={styles.footerText}>UPT LIFE</Text>
          <Text style={styles.footerSub}>
            Kết nối sinh viên · Cập nhật mỗi ngày
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  scroll: { flex: 1 },
  header: {
    paddingHorizontal: 19,
    paddingTop: 15,
    paddingBottom: 20,
    backgroundColor: UPT.navy,
  },
  headerBrand: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  brandText: {
    color: UPT.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  headerMain: { flexDirection: "row", alignItems: "center" },
  headerHeading: { flex: 1, paddingRight: 10 },
  headerTitle: {
    color: UPT.white,
    fontSize: 22,
    lineHeight: 29,
    fontWeight: "900",
  },
  headerSubtitle: {
    color: "#D2E6E7",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  headerBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 16, paddingTop: 15, paddingBottom: 28 },
  hero: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: UPT.navy,
  },
  heroEyebrow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  heroEyebrowText: {
    color: UPT.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginLeft: 7,
  },
  heroTitle: {
    color: UPT.white,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "900",
  },
  heroDescription: {
    marginTop: 7,
    fontSize: 12,
    lineHeight: 19,
    color: "#E4F0EC",
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 15,
  },
  heroCount: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: UPT.gold,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
  },
  heroCountText: {
    color: UPT.navy,
    fontSize: 11,
    fontWeight: "800",
    marginLeft: 6,
  },
  heroDecoration: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 6,
  },
  heroDecorationText: {
    color: UPT.mint,
    fontSize: 10,
    marginLeft: 5,
    fontWeight: "700",
  },
  contactCard: {
    marginTop: 12,
    padding: 14,
    borderRadius: 17,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  contactHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  contactIcon: {
    width: 29,
    height: 29,
    borderRadius: 10,
    backgroundColor: "#E4F4EE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  contactHeading: {
    flex: 1,
    color: UPT.jade,
    fontWeight: "800",
    letterSpacing: 0.5,
    fontSize: 10,
  },
  contactDetails: { gap: 7 },
  contactRow: { flexDirection: "row", alignItems: "center", minHeight: 18 },
  contactValue: {
    marginLeft: 9,
    color: UPT.ink,
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    marginBottom: 10,
  },
  sectionHeading: { flex: 1 },
  sectionTitle: { color: UPT.ink, fontSize: 16, fontWeight: "900" },
  sectionSubtitle: { color: UPT.muted, fontSize: 11, marginTop: 3 },
  resultBadge: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#E4F4EE",
  },
  resultBadgeText: { color: UPT.jade, fontSize: 10, fontWeight: "800" },
  searchBox: {
    height: 47,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: 9,
    color: UPT.ink,
    fontSize: 13,
    paddingVertical: 0,
  },
  clearSearch: { padding: 3 },
  categoryList: { paddingTop: 11, paddingBottom: 2, paddingRight: 12, gap: 8 },
  categoryChip: {
    height: 37,
    paddingHorizontal: 12,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: UPT.border,
    backgroundColor: UPT.white,
  },
  categoryChipActive: { backgroundColor: UPT.navy, borderColor: UPT.navy },
  categoryText: {
    color: UPT.navySoft,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 6,
  },
  categoryTextActive: { color: UPT.white },
  newsList: { marginTop: 15, gap: 11 },
  newsCard: {
    borderRadius: 18,
    padding: 15,
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
  },
  newsTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 7,
  },
  categoryBadge: {
    maxWidth: "59%",
    minHeight: 26,
    paddingHorizontal: 9,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  categoryBadgeText: { fontSize: 10, fontWeight: "800", flexShrink: 1 },
  newsDateWrap: { flexDirection: "row", alignItems: "center" },
  newsDate: { color: UPT.muted, fontSize: 10, marginLeft: 4 },
  newsTitle: {
    marginTop: 12,
    color: UPT.ink,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 22,
  },
  newsSummary: { marginTop: 7, color: UPT.muted, fontSize: 12, lineHeight: 19 },
  newsFooter: {
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
  },
  newsFooterIdentity: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
  },
  publisherDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.jade,
    marginRight: 6,
  },
  publisherText: { fontSize: 10, color: UPT.muted },
  readMore: { flexDirection: "row", alignItems: "center", marginLeft: 6 },
  readMoreText: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.jade,
    marginRight: 5,
  },
  stateBox: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },
  stateText: { marginTop: 12, color: UPT.muted, fontSize: 12 },
  stateCard: {
    marginTop: 15,
    padding: 22,
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
    borderRadius: 18,
    alignItems: "center",
  },
  stateIcon: {
    width: 66,
    height: 66,
    borderRadius: 22,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  stateTitle: {
    marginTop: 13,
    color: UPT.ink,
    fontWeight: "900",
    fontSize: 15,
  },
  stateDescription: {
    marginTop: 6,
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 16,
    height: 40,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.navy,
  },
  retryText: {
    color: UPT.white,
    fontWeight: "800",
    fontSize: 12,
    marginLeft: 7,
  },
  resetButton: {
    marginTop: 16,
    height: 40,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  resetText: { color: UPT.navy, fontWeight: "800", fontSize: 12 },
  footer: {
    marginTop: 26,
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
  footerText: {
    fontSize: 10,
    fontWeight: "900",
    color: UPT.navy,
    letterSpacing: 0.7,
  },
  footerSub: { fontSize: 10, color: UPT.muted, flexShrink: 1 },
});
