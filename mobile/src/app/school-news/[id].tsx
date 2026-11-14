import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  getSchoolNewsById,
  type SchoolNews,
} from "../../services/api";

// UPT Life · Campus Hub — đồng bộ với màn Cổng thông tin UPT.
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

function formatDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function normalizeText(value?: string | null) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function getCategoryTone(value?: string | null) {
  const text = normalizeText(value);
  if (text.includes("tuyen sinh")) {
    return { icon: "school-outline" as const, bg: "#FFF4D8", fg: "#936A1F" };
  }
  if (text.includes("thong bao")) {
    return { icon: "megaphone-outline" as const, bg: UPT.mist, fg: UPT.navy };
  }
  if (text.includes("viec lam")) {
    return { icon: "briefcase-outline" as const, bg: "#E4F4EE", fg: UPT.jade };
  }
  if (text.includes("hoat dong")) {
    return { icon: "sparkles-outline" as const, bg: "#E4F4EE", fg: UPT.jade };
  }
  return { icon: "newspaper-outline" as const, bg: UPT.mist, fg: UPT.navy };
}

function getMediaUrl(value?: string | null): string | null {
  const uri = value?.trim();
  if (!uri) return null;
  if (/^https?:\/\//i.test(uri)) return uri;
  return `${API_URL.replace(/\/$/, "")}/${uri.replace(/^\//, "")}`;
}

function NewsHeader() {
  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Quay lại Cổng thông tin"
        onPress={() => router.back()}
      >
        <Ionicons name="arrow-back" size={22} color={UPT.white} />
      </TouchableOpacity>

      <View style={styles.headerCenter}>
        <Text style={styles.headerEyebrow}>UPT LIFE / CAMPUS HUB</Text>
        <Text style={styles.headerTitle}>Chi tiết bản tin</Text>
      </View>

      <View style={styles.headerIcon}>
        <Ionicons name="newspaper-outline" size={21} color={UPT.navy} />
      </View>
    </View>
  );
}

export default function SchoolNewsDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [news, setNews] = useState<SchoolNews | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  const loadDetail = useCallback(
    async (isRefresh = false) => {
      if (!id) {
        setNews(null);
        setErrorMessage("Thiếu mã bản tin.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setErrorMessage("");

        const data = await getSchoolNewsById(id);
        setNews(data);
        setImageFailed(false);
      } catch (error) {
        console.error("LOAD SCHOOL NEWS DETAIL ERROR:", error);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Không thể tải chi tiết bản tin.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const openSourceUrl = async () => {
    const sourceUrl = news?.sourceUrl?.trim();
    if (!sourceUrl) {
      Alert.alert("Thông báo", "Bản tin này chưa có liên kết bài viết gốc.");
      return;
    }

    try {
      const supported = await Linking.canOpenURL(sourceUrl);
      if (!supported) {
        Alert.alert("Không thể mở", "Thiết bị không hỗ trợ liên kết này.");
        return;
      }
      await Linking.openURL(sourceUrl);
    } catch (error) {
      console.error("OPEN SCHOOL NEWS SOURCE ERROR:", error);
      Alert.alert("Có lỗi xảy ra", "Không thể mở bài viết trên website UPT.");
    }
  };

  const content = news?.content?.trim() || "";
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const imageUrl = getMediaUrl(news?.imageUrl);
  const tone = getCategoryTone(news?.category);
  const date = formatDate(news?.publishedAt);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top"]}>
        <NewsHeader />

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={UPT.navy} />
            <Text style={styles.stateText}>Đang tải bản tin UPT...</Text>
          </View>
        ) : errorMessage && !news ? (
          <View style={styles.centerState}>
            <View style={styles.stateIcon}>
              <Ionicons
                name="cloud-offline-outline"
                size={30}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.stateTitle}>Chưa tải được bản tin</Text>
            <Text style={styles.stateText}>{errorMessage}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadDetail()}
              activeOpacity={0.8}
            >
              <Ionicons name="refresh-outline" size={18} color={UPT.white} />
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : news ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void loadDetail(true)}
                tintColor={UPT.jade}
                colors={[UPT.jade]}
              />
            }
          >
            {/* Banner là bố cục thông thường; không dùng lớp phủ tuyệt đối trên Android. */}
            <View style={styles.hero}>
              <View style={styles.heroTextBlock}>
                <View style={styles.heroEyebrowRow}>
                  <View style={styles.heroDot} />
                  <Text style={styles.heroEyebrow}>THÔNG TIN NHÀ TRƯỜNG</Text>
                </View>
                <Text style={styles.heroTitle}>Bản tin Đại học Phan Thiết</Text>
                <Text style={styles.heroSubtitle}>
                  Cập nhật thông tin, hoạt động và sự kiện UPT
                </Text>
              </View>
              <View style={styles.heroSymbol}>
                <Ionicons name="school-outline" size={28} color={UPT.navy} />
              </View>
            </View>

            {errorMessage ? (
              <View style={styles.warningBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color="#9B6A19"
                />
                <Text style={styles.warningText}>
                  Không thể cập nhật bản tin. Đang hiển thị nội dung đã tải
                  trước đó.
                </Text>
              </View>
            ) : null}

            {!!imageUrl && (
              <View style={styles.coverCard}>
                {imageFailed ? (
                  <View style={styles.imageFallback}>
                    <Ionicons
                      name="image-outline"
                      size={27}
                      color={UPT.muted}
                    />
                    <Text style={styles.imageFallbackText}>
                      Không tải được ảnh bản tin
                    </Text>
                  </View>
                ) : (
                  <Image
                    source={{ uri: imageUrl }}
                    style={styles.coverImage}
                    resizeMode="cover"
                    onError={() => setImageFailed(true)}
                  />
                )}
              </View>
            )}

            <View style={styles.articleCard}>
              <View style={styles.articleMetaTop}>
                <View
                  style={[styles.categoryBadge, { backgroundColor: tone.bg }]}
                >
                  <Ionicons name={tone.icon} size={13} color={tone.fg} />
                  <Text style={[styles.categoryText, { color: tone.fg }]}>
                    {news.category || "Bản tin UPT"}
                  </Text>
                </View>
                {!!date && (
                  <View style={styles.dateWrap}>
                    <Ionicons
                      name="calendar-outline"
                      size={13}
                      color={UPT.muted}
                    />
                    <Text style={styles.dateText}>{date}</Text>
                  </View>
                )}
              </View>

              <Text style={styles.articleTitle}>{news.title}</Text>
              <View style={styles.publisherRow}>
                <View style={styles.publisherIcon}>
                  <Ionicons name="school-outline" size={16} color={UPT.jade} />
                </View>
                <View style={styles.publisherTextBox}>
                  <Text style={styles.publisherName}>
                    Trường Đại học Phan Thiết
                  </Text>
                  <Text style={styles.publisherSub}>Bản tin nhà trường</Text>
                </View>
              </View>

              {!!news.summary && (
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryCaption}>TÓM TẮT</Text>
                  <Text style={styles.summaryText}>{news.summary}</Text>
                </View>
              )}
            </View>

            <View style={styles.contentCard}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionMark} />
                <Text style={styles.sectionTitle}>Nội dung bản tin</Text>
              </View>
              {paragraphs.length > 0 ? (
                paragraphs.map((paragraph, index) => (
                  <Text key={index} style={styles.paragraph}>
                    {paragraph}
                  </Text>
                ))
              ) : (
                <Text style={styles.noContent}>
                  Bản tin chưa có nội dung chi tiết.
                </Text>
              )}
            </View>

            {!!news.sourceUrl && (
              <TouchableOpacity
                style={styles.sourceCard}
                activeOpacity={0.78}
                onPress={() => void openSourceUrl()}
                accessibilityRole="link"
                accessibilityLabel="Xem bài viết gốc trên website UPT"
              >
                <View style={styles.sourceIcon}>
                  <Ionicons name="globe-outline" size={21} color={UPT.jade} />
                </View>
                <View style={styles.sourceInfo}>
                  <Text style={styles.sourceTitle}>Xem bài viết gốc</Text>
                  <Text style={styles.sourceDescription} numberOfLines={1}>
                    Mở trên website Trường Đại học Phan Thiết
                  </Text>
                </View>
                <Ionicons name="open-outline" size={19} color={UPT.navy} />
              </TouchableOpacity>
            )}

            <View style={styles.footer}>
              <View style={styles.footerDot} />
              <Text style={styles.footerBrand}>UPT LIFE</Text>
              <Text style={styles.footerSource}>Nguồn: Đại học Phan Thiết</Text>
            </View>
          </ScrollView>
        ) : (
          <View style={styles.centerState}>
            <Text style={styles.stateTitle}>Không tìm thấy bản tin</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadDetail()}
            >
              <Text style={styles.retryText}>Tải lại</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  scroll: { flex: 1 },
  header: {
    height: 62,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  headerCenter: { flex: 1, alignItems: "center", paddingHorizontal: 8 },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: UPT.mint,
  },
  headerTitle: {
    marginTop: 3,
    color: UPT.white,
    fontSize: 16,
    fontWeight: "900",
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 40 },
  hero: {
    minHeight: 120,
    backgroundColor: UPT.navy,
    borderRadius: 19,
    paddingHorizontal: 16,
    paddingVertical: 18,
    flexDirection: "row",
    alignItems: "center",
  },
  heroTextBlock: { flex: 1, paddingRight: 10 },
  heroEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 9,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  heroEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    color: UPT.mint,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: UPT.white,
    lineHeight: 23,
  },
  heroSubtitle: {
    marginTop: 6,
    fontSize: 11,
    lineHeight: 16,
    color: "#D4E8E9",
  },
  heroSymbol: {
    width: 48,
    height: 48,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.gold,
  },
  warningBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF5D9",
  },
  warningText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 11,
    lineHeight: 16,
    color: "#8E6418",
  },
  coverCard: {
    marginTop: 13,
    overflow: "hidden",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
    backgroundColor: UPT.white,
  },
  coverImage: { width: "100%", height: 220, backgroundColor: UPT.mist },
  imageFallback: {
    height: 145,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
  },
  imageFallbackText: { marginTop: 7, color: UPT.muted, fontSize: 11 },
  articleCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    padding: 16,
    marginTop: 13,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  articleMetaTop: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 4,
  },
  categoryText: { marginLeft: 5, fontSize: 11, fontWeight: "800" },
  dateWrap: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  dateText: { marginLeft: 5, fontSize: 10, color: UPT.muted },
  articleTitle: {
    marginTop: 12,
    color: UPT.ink,
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 30,
  },
  publisherRow: { flexDirection: "row", alignItems: "center", marginTop: 16 },
  publisherIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E4F4EE",
  },
  publisherTextBox: { flex: 1, marginLeft: 9 },
  publisherName: { fontSize: 12, color: UPT.navy, fontWeight: "800" },
  publisherSub: { fontSize: 10, color: UPT.muted, marginTop: 2 },
  summaryBox: {
    backgroundColor: "#EAF5F0",
    borderRadius: 13,
    borderLeftWidth: 3,
    borderLeftColor: UPT.jade,
    marginTop: 16,
    padding: 13,
  },
  summaryCaption: {
    color: UPT.jade,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  summaryText: { marginTop: 7, fontSize: 13, lineHeight: 21, color: UPT.ink },
  contentCard: {
    marginTop: 13,
    backgroundColor: UPT.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 17,
  },
  sectionMark: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: UPT.gold,
    marginRight: 9,
  },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  paragraph: { fontSize: 14, lineHeight: 24, color: UPT.ink, marginBottom: 13 },
  noContent: { fontSize: 13, lineHeight: 20, color: UPT.muted },
  sourceCard: {
    marginTop: 13,
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#BBE0D5",
    backgroundColor: UPT.white,
  },
  sourceIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#E4F4EE",
  },
  sourceInfo: { flex: 1, marginLeft: 11, marginRight: 6 },
  sourceTitle: { fontSize: 13, fontWeight: "800", color: UPT.navy },
  sourceDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: UPT.muted,
  },
  footer: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
  },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  footerBrand: {
    fontSize: 10,
    fontWeight: "900",
    color: UPT.navy,
    letterSpacing: 1,
  },
  footerSource: { marginLeft: 9, fontSize: 10, color: UPT.muted },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 26,
  },
  stateIcon: {
    width: 67,
    height: 67,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  stateTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: "900",
    color: UPT.ink,
    textAlign: "center",
  },
  stateText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 19,
    color: UPT.muted,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 17,
    height: 43,
    borderRadius: 12,
    paddingHorizontal: 19,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.jade,
  },
  retryText: {
    color: UPT.white,
    fontSize: 12,
    fontWeight: "800",
    marginLeft: 7,
  },
});
