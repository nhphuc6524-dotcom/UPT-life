import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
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

import { getSchoolNewsById, type SchoolNews } from "../../services/api";

// ============================================================
// FORMAT DATE
// ============================================================

function formatDate(value?: string) {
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

// ============================================================
// SCREEN
// ============================================================

export default function SchoolNewsDetailScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
  }>();

  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [news, setNews] = useState<SchoolNews | null>(null);

  const [loading, setLoading] = useState(true);

  const [errorMessage, setErrorMessage] = useState("");

  // ==========================================================
  // LOAD NEWS DETAIL
  // ==========================================================

  const loadDetail = useCallback(async () => {
    if (!id) {
      setErrorMessage("Thiếu mã bản tin.");

      setLoading(false);

      return;
    }

    try {
      setLoading(true);

      setErrorMessage("");

      const data = await getSchoolNewsById(id);

      setNews(data);
    } catch (error) {
      console.error("LOAD SCHOOL NEWS DETAIL ERROR:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Không thể tải chi tiết bản tin.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  // ==========================================================
  // OPEN ORIGINAL UPT ARTICLE
  // ==========================================================

  const openSourceUrl = async () => {
    const sourceUrl = news?.sourceUrl?.trim();

    if (!sourceUrl) {
      Alert.alert("Thông báo", "Bản tin này chưa có liên kết bài viết gốc.");

      return;
    }

    try {
      const supported = await Linking.canOpenURL(sourceUrl);

      if (!supported) {
        Alert.alert(
          "Không thể mở liên kết",
          "Thiết bị không hỗ trợ liên kết này.",
        );

        return;
      }

      await Linking.openURL(sourceUrl);
    } catch (error) {
      console.error("OPEN SCHOOL NEWS SOURCE ERROR:", error);

      Alert.alert("Có lỗi xảy ra", "Không thể mở bài viết trên website UPT.");
    }
  };

  // ==========================================================
  // CONTENT
  // ==========================================================

  const renderContent = () => {
    const content = news?.content?.trim();

    if (!content) {
      return (
        <Text style={styles.contentText}>
          Bản tin chưa có nội dung chi tiết.
        </Text>
      );
    }

    const paragraphs = content
      .split(/\n{2,}/)
      .map((item) => item.trim())
      .filter(Boolean);

    return paragraphs.map((paragraph, index) => (
      <Text
        key={`${index}-${paragraph.slice(0, 20)}`}
        style={styles.contentText}
      >
        {paragraph}
      </Text>
    ));
  };

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER */}

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.7}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={23} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Bản tin trường</Text>

        <View style={styles.headerSpacer} />
      </View>

      {/* LOADING */}

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#2563EB" />

          <Text style={styles.stateText}>Đang tải bản tin...</Text>
        </View>
      ) : errorMessage ? (
        // ERROR

        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={42} color="#B91C1C" />

          <Text style={styles.errorText}>{errorMessage}</Text>

          <TouchableOpacity
            style={styles.retryButton}
            activeOpacity={0.8}
            onPress={() => void loadDetail()}
          >
            <Ionicons name="refresh" size={17} color="#FFFFFF" />

            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : news ? (
        // NEWS

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* COVER IMAGE */}

          {!!news.imageUrl && (
            <View style={styles.imageContainer}>
              <Image
                source={{
                  uri: news.imageUrl,
                }}
                style={styles.image}
                resizeMode="cover"
              />
            </View>
          )}

          {/* CATEGORY */}

          <View
            style={[
              styles.categoryBadge,
              {
                backgroundColor: `${news.tagColor || "#2563EB"}20`,
              },
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                {
                  color: news.tagColor || "#2563EB",
                },
              ]}
            >
              {news.category}
            </Text>
          </View>

          {/* TITLE */}

          <Text style={styles.title}>{news.title}</Text>

          {/* META */}

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="calendar-outline" size={15} color="#6B7280" />

              <Text style={styles.metaText}>
                {formatDate(news.publishedAt)}
              </Text>
            </View>

            <View style={styles.metaSeparator} />

            <View style={styles.metaItem}>
              <Ionicons name="school-outline" size={15} color="#6B7280" />

              <Text style={styles.metaText}>UPT</Text>
            </View>
          </View>

          {/* SUMMARY */}

          {!!news.summary && (
            <View style={styles.summaryBox}>
              <Text style={styles.summary}>{news.summary}</Text>
            </View>
          )}

          <View style={styles.divider} />

          {/* CONTENT */}

          <View style={styles.articleContent}>{renderContent()}</View>

          {/* SOURCE */}

          {!!news.sourceUrl && (
            <>
              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.sourceButton}
                activeOpacity={0.85}
                onPress={openSourceUrl}
              >
                <View style={styles.sourceIcon}>
                  <Ionicons name="globe-outline" size={20} color="#FFFFFF" />
                </View>

                <View style={styles.sourceContent}>
                  <Text style={styles.sourceTitle}>Xem bài viết gốc</Text>

                  <Text style={styles.sourceSubtitle} numberOfLines={1}>
                    Website Trường Đại học Phan Thiết
                  </Text>
                </View>

                <Ionicons name="open-outline" size={21} color="#2563EB" />
              </TouchableOpacity>
            </>
          )}

          {/* SOURCE LABEL */}

          <View style={styles.sourceLabel}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color="#9CA3AF"
            />

            <Text style={styles.sourceLabelText}>
              Nguồn: Trường Đại học Phan Thiết
            </Text>
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  // HEADER

  header: {
    height: 56,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E7EB",
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },

  headerSpacer: {
    width: 40,
  },

  // CONTENT

  content: {
    paddingBottom: 40,
  },

  // IMAGE

  imageContainer: {
    width: "100%",
    height: 230,
    backgroundColor: "#E5E7EB",
    marginBottom: 20,
  },

  image: {
    width: "100%",
    height: "100%",
  },

  // CATEGORY

  categoryBadge: {
    alignSelf: "flex-start",
    marginHorizontal: 18,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 14,
  },

  categoryText: {
    fontSize: 12,
    fontWeight: "700",
  },

  // TITLE

  title: {
    marginHorizontal: 18,
    fontSize: 24,
    lineHeight: 33,
    fontWeight: "800",
    color: "#111827",
  },

  // META

  metaRow: {
    marginTop: 14,
    marginHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
  },

  metaItem: {
    flexDirection: "row",
    alignItems: "center",
  },

  metaText: {
    marginLeft: 5,
    fontSize: 12,
    color: "#6B7280",
  },

  metaSeparator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D5DB",
    marginHorizontal: 10,
  },

  // SUMMARY

  summaryBox: {
    marginTop: 20,
    marginHorizontal: 18,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderLeftWidth: 4,
    borderLeftColor: "#2563EB",
  },

  summary: {
    fontSize: 15,
    lineHeight: 24,
    color: "#374151",
    fontWeight: "500",
  },

  // DIVIDER

  divider: {
    height: 1,
    marginHorizontal: 18,
    backgroundColor: "#E5E7EB",
    marginVertical: 22,
  },

  // ARTICLE

  articleContent: {
    paddingHorizontal: 18,
  },

  contentText: {
    marginBottom: 16,
    fontSize: 15.5,
    lineHeight: 26,
    color: "#1F2937",
    textAlign: "left",
  },

  // SOURCE BUTTON

  sourceButton: {
    marginHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    borderRadius: 14,
    padding: 14,

    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 2,
    },

    elevation: 2,
  },

  sourceIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },

  sourceContent: {
    flex: 1,
    marginLeft: 12,
  },

  sourceTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },

  sourceSubtitle: {
    marginTop: 3,
    fontSize: 12,
    color: "#6B7280",
  },

  // SOURCE LABEL

  sourceLabel: {
    marginTop: 20,
    marginHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  sourceLabelText: {
    marginLeft: 5,
    fontSize: 11,
    color: "#9CA3AF",
  },

  // STATES

  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  stateText: {
    marginTop: 12,
    color: "#6B7280",
  },

  errorText: {
    marginTop: 12,
    color: "#B91C1C",
    textAlign: "center",
    lineHeight: 21,
  },

  retryButton: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },

  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
