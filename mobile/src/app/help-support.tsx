import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// UPT Life Campus Hub: đồng bộ với Trang chủ, Cài đặt và các màn hình chi tiết.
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

type FAQCategory = "Tất cả" | "Tài khoản" | "Kết nối" | "Bài viết" | "Kỹ thuật";

type FAQ = {
  id: number;
  question: string;
  answer: string;
  keywords: string;
  category: Exclude<FAQCategory, "Tất cả">;
};

const FAQS: FAQ[] = [
  {
    id: 1,
    category: "Tài khoản",
    question: "Làm sao chỉnh sửa thông tin cá nhân?",
    answer:
      "Vào tab Cá nhân → Chỉnh sửa hồ sơ. Bạn có thể cập nhật tên, ảnh đại diện, khoa/ngành, lớp, số điện thoại và các thông tin cá nhân khác.",
    keywords: "hồ sơ thông tin cá nhân avatar ảnh đại diện",
  },
  {
    id: 2,
    category: "Kết nối",
    question: "Làm sao kết nối với sinh viên khác?",
    answer:
      "Vào tab Sinh viên, tìm người bạn muốn kết nối và gửi lời mời. Khi người nhận chấp nhận, hai tài khoản sẽ trở thành kết nối của nhau.",
    keywords: "kết nối bạn bè sinh viên lời mời",
  },
  {
    id: 3,
    category: "Kết nối",
    question: "Tôi có thể nhắn tin cho ai?",
    answer:
      "Bạn có thể mở cuộc trò chuyện từ trang cá nhân của sinh viên hoặc tab Tin nhắn. UPT Life hỗ trợ cả trò chuyện cá nhân và trò chuyện nhóm.",
    keywords: "nhắn tin chat nhóm tin nhắn",
  },
  {
    id: 4,
    category: "Bài viết",
    question: "Confession có thật sự ẩn danh không?",
    answer:
      "Trên giao diện UPT Life, Confession và bình luận ẩn danh không hiển thị danh tính thật của người đăng. Người dùng khác không thể xem tác giả thật từ ứng dụng.",
    keywords: "confession ẩn danh bình luận danh tính",
  },
  {
    id: 5,
    category: "Bài viết",
    question: "Làm sao lưu một bài viết?",
    answer:
      "Tại bài viết, mở menu bài viết và chọn Lưu bài viết. Sau đó vào Cá nhân → Bài viết đã lưu để xem lại.",
    keywords: "lưu bookmark bài viết saved",
  },
  {
    id: 6,
    category: "Tài khoản",
    question: "Làm sao đổi mật khẩu?",
    answer:
      "Vào Cá nhân → Bảo mật, nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới. Sau khi đổi thành công, bạn cần đăng nhập lại. Nếu quên mật khẩu, chọn Quên mật khẩu để xác minh bằng OTP qua email.",
    keywords: "đổi mật khẩu password otp email bảo mật",
  },
  {
    id: 7,
    category: "Tài khoản",
    question: "Tại sao tôi không nhận được OTP?",
    answer:
      "Hãy kiểm tra lại email, thư rác và kết nối mạng. Nếu vừa yêu cầu OTP, đợi một lúc trước khi gửi lại. OTP chỉ có hiệu lực trong thời gian giới hạn.",
    keywords: "otp không nhận email thư rác",
  },
  {
    id: 8,
    category: "Kỹ thuật",
    question: "Tại sao ảnh không tải lên được?",
    answer:
      "Kiểm tra quyền truy cập thư viện ảnh, kết nối mạng và đảm bảo máy chủ UPT Life đang hoạt động. Sau đó thử chọn ảnh lại.",
    keywords: "ảnh upload hình thư viện quyền",
  },
];

const FILTERS: {
  key: FAQCategory;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "Tất cả", icon: "apps-outline" },
  { key: "Tài khoản", icon: "person-circle-outline" },
  { key: "Kết nối", icon: "people-outline" },
  { key: "Bài viết", icon: "document-text-outline" },
  { key: "Kỹ thuật", icon: "construct-outline" },
];

function normalizeSearch(value: string) {
  return value
    .toLocaleLowerCase("vi-VN")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

export default function HelpSupportScreen() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FAQCategory>("Tất cả");
  const [openedId, setOpenedId] = useState<number | null>(null);

  const filteredFaqs = useMemo(() => {
    const keyword = normalizeSearch(search);
    return FAQS.filter((item) => {
      if (category !== "Tất cả" && item.category !== category) return false;
      if (!keyword) return true;
      return normalizeSearch(
        `${item.question} ${item.answer} ${item.keywords}`,
      ).includes(keyword);
    });
  }, [category, search]);

  const resetFilters = () => {
    setSearch("");
    setCategory("Tất cả");
    setOpenedId(null);
  };

  const openUptWebsite = async () => {
    const url = "https://upt.edu.vn";
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert("Không thể mở", "Thiết bị không thể mở website.");
        return;
      }
      await Linking.openURL(url);
    } catch (error) {
      console.error("OPEN UPT WEBSITE ERROR:", error);
      Alert.alert("Lỗi", "Không thể mở website Đại học Phan Thiết.");
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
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
            <Text style={styles.headerEyebrow}>UPT LIFE · ĐỒNG HÀNH</Text>
            <Text style={styles.headerTitle}>Trợ giúp & hỗ trợ</Text>
          </View>
          <View style={styles.headerEmblem}>
            <Ionicons name="help-buoy-outline" size={23} color={UPT.gold} />
          </View>
        </View>
        <View style={styles.goldStripe} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
        >
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroIcon}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={24}
                  color={UPT.navy}
                />
              </View>
              <View style={styles.heroTag}>
                <View style={styles.heroTagDot} />
                <Text style={styles.heroTagText}>GÓC GIẢI ĐÁP UPT</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>Có câu hỏi? Bắt đầu từ đây.</Text>
            <Text style={styles.heroDescription}>
              Tìm hướng dẫn nhanh để kết nối, đăng bài và sử dụng UPT Life dễ
              dàng hơn.
            </Text>
            <View style={styles.heroFooter}>
              <Ionicons name="book-outline" size={15} color={UPT.mint} />
              <Text style={styles.heroFooterText}>
                {FAQS.length} câu hỏi thường gặp đã được tổng hợp
              </Text>
            </View>
          </View>

          <View style={styles.searchCard}>
            <View style={styles.searchIcon}>
              <Ionicons name="search-outline" size={19} color={UPT.jade} />
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Bạn đang cần tìm điều gì?"
              placeholderTextColor={UPT.muted}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Tìm kiếm câu hỏi thường gặp"
            />
            {search.length > 0 ? (
              <TouchableOpacity
                style={styles.searchClear}
                onPress={() => setSearch("")}
                accessibilityRole="button"
                accessibilityLabel="Xóa từ khóa tìm kiếm"
              >
                <Ionicons name="close-circle" size={20} color={UPT.muted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingIcon}>
              <Ionicons name="help-circle-outline" size={18} color={UPT.navy} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Câu hỏi thường gặp</Text>
              <Text style={styles.sectionDescription}>
                Chọn chủ đề hoặc tìm kiếm câu trả lời
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.filterContent}
            style={styles.filterScroll}
          >
            {FILTERS.map((filter) => {
              const active = category === filter.key;
              return (
                <TouchableOpacity
                  key={filter.key}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setCategory(filter.key);
                    setOpenedId(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Chủ đề ${filter.key}`}
                >
                  <Ionicons
                    name={filter.icon}
                    size={15}
                    color={active ? UPT.white : UPT.navy}
                  />
                  <Text
                    style={[
                      styles.filterLabel,
                      active && styles.filterLabelActive,
                    ]}
                  >
                    {filter.key}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.resultHeader}>
            <Text style={styles.resultText}>
              {filteredFaqs.length} câu hỏi phù hợp
            </Text>
            {(search.trim().length > 0 || category !== "Tất cả") && (
              <TouchableOpacity
                onPress={resetFilters}
                accessibilityRole="button"
                accessibilityLabel="Xóa bộ lọc"
              >
                <Text style={styles.resetText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            )}
          </View>

          {filteredFaqs.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="search-outline" size={29} color={UPT.navy} />
              </View>
              <Text style={styles.emptyTitle}>Chưa tìm thấy câu trả lời</Text>
              <Text style={styles.emptyDescription}>
                Thử từ khóa khác hoặc xem tất cả câu hỏi thường gặp.
              </Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={resetFilters}
                activeOpacity={0.8}
              >
                <Ionicons name="refresh-outline" size={17} color={UPT.white} />
                <Text style={styles.emptyButtonText}>Xem tất cả câu hỏi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.faqList}>
              {filteredFaqs.map((item, index) => {
                const opened = openedId === item.id;
                return (
                  <View
                    key={item.id}
                    style={[styles.faqCard, opened && styles.faqCardOpen]}
                  >
                    <TouchableOpacity
                      style={styles.questionRow}
                      activeOpacity={0.77}
                      onPress={() => setOpenedId(opened ? null : item.id)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: opened }}
                      accessibilityLabel={item.question}
                    >
                      <View
                        style={[
                          styles.questionNumber,
                          opened && styles.questionNumberOpen,
                        ]}
                      >
                        <Text
                          style={[
                            styles.questionNumberText,
                            opened && styles.questionNumberTextOpen,
                          ]}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </Text>
                      </View>
                      <View style={styles.questionBody}>
                        <Text style={styles.questionText}>{item.question}</Text>
                        <Text style={styles.questionCategory}>
                          {item.category}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.chevronBox,
                          opened && styles.chevronBoxOpen,
                        ]}
                      >
                        <Ionicons
                          name={opened ? "remove" : "add"}
                          size={19}
                          color={opened ? UPT.white : UPT.navy}
                        />
                      </View>
                    </TouchableOpacity>
                    {opened && (
                      <View style={styles.answerBlock}>
                        <Text style={styles.answerText}>{item.answer}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          <View style={styles.sectionHeading}>
            <View
              style={[styles.sectionHeadingIcon, styles.sectionHeadingIconJade]}
            >
              <Ionicons name="globe-outline" size={18} color={UPT.jade} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Kênh hỗ trợ khác</Text>
              <Text style={styles.sectionDescription}>
                Thông tin chính thức từ nhà trường
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.supportCard}
            activeOpacity={0.8}
            onPress={() => void openUptWebsite()}
            accessibilityRole="link"
            accessibilityLabel="Mở website Đại học Phan Thiết"
          >
            <View style={styles.supportIcon}>
              <Ionicons name="school-outline" size={23} color={UPT.navy} />
            </View>
            <View style={styles.supportDetails}>
              <Text style={styles.supportEyebrow}>KÊNH CHÍNH THỨC</Text>
              <Text style={styles.supportTitle}>Đại học Phan Thiết</Text>
              <Text style={styles.supportUrl}>upt.edu.vn</Text>
              <Text style={styles.supportDescription}>
                Truy cập website trường để tra cứu thông tin và thông báo.
              </Text>
            </View>
            <View style={styles.externalIcon}>
              <Ionicons name="open-outline" size={18} color={UPT.navy} />
            </View>
          </TouchableOpacity>

          <View style={styles.note}>
            <View style={styles.noteIcon}>
              <Ionicons
                name="information-circle-outline"
                size={22}
                color={UPT.jade}
              />
            </View>
            <Text style={styles.noteText}>
              Khi báo lỗi UPT Life, hãy ghi rõ màn hình, thao tác vừa thực hiện
              và kèm ảnh chụp lỗi nếu có.
            </Text>
          </View>

          <View style={styles.footerBrand}>
            <Ionicons name="leaf-outline" size={15} color={UPT.muted} />
            <Text style={styles.footerText}>
              UPT Life · Không gian sinh viên số
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: UPT.paper,
  },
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
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
    marginHorizontal: 12,
  },
  headerEyebrow: {
    color: UPT.mint,
    fontSize: 9,
    letterSpacing: 1.3,
    fontWeight: "800",
    marginBottom: 4,
  },
  headerTitle: {
    color: UPT.white,
    fontSize: 19,
    fontWeight: "900",
  },
  headerEmblem: {
    width: 39,
    height: 39,
    alignItems: "center",
    justifyContent: "center",
  },
  goldStripe: {
    height: 3,
    backgroundColor: UPT.gold,
  },
  content: {
    paddingHorizontal: 15,
    paddingTop: 15,
    paddingBottom: 38,
  },
  hero: {
    borderRadius: 21,
    backgroundColor: UPT.navy,
    paddingHorizontal: 19,
    paddingVertical: 18,
    marginBottom: 15,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 10,
    gap: 6,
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
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: "900",
    color: UPT.white,
    marginBottom: 6,
  },
  heroDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: "#DBE8EA",
    marginBottom: 14,
  },
  heroFooter: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroFooterText: {
    color: UPT.mint,
    fontSize: 11,
    fontWeight: "600",
    flexShrink: 1,
  },
  searchCard: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 16,
    backgroundColor: UPT.white,
    paddingHorizontal: 10,
  },
  searchIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#E4F4EE",
    alignItems: "center",
    justifyContent: "center",
  },
  searchInput: {
    flex: 1,
    minHeight: 49,
    color: UPT.ink,
    fontSize: 13,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  searchClear: {
    width: 30,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 23,
    marginBottom: 12,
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
  sectionHeadingIconJade: {
    backgroundColor: "#E4F4EE",
  },
  sectionHeadingText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: UPT.ink,
  },
  sectionDescription: {
    marginTop: 2,
    fontSize: 10,
    color: UPT.muted,
  },
  filterScroll: {
    marginHorizontal: -15,
  },
  filterContent: {
    paddingHorizontal: 15,
    paddingRight: 20,
    alignItems: "center",
    gap: 8,
  },
  filterChip: {
    minHeight: 37,
    paddingHorizontal: 13,
    borderRadius: 13,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterChipActive: {
    backgroundColor: UPT.navy,
    borderColor: UPT.navy,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: UPT.navy,
  },
  filterLabelActive: {
    color: UPT.white,
  },
  resultHeader: {
    minHeight: 30,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 6,
  },
  resultText: {
    fontSize: 11,
    fontWeight: "600",
    color: UPT.muted,
  },
  resetText: {
    fontSize: 11,
    fontWeight: "800",
    color: UPT.jade,
  },
  faqList: {
    gap: 9,
  },
  faqCard: {
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 16,
    backgroundColor: UPT.white,
  },
  faqCardOpen: {
    borderColor: "#BEDFD7",
  },
  questionRow: {
    minHeight: 74,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  questionNumber: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  questionNumberOpen: {
    backgroundColor: UPT.mint,
  },
  questionNumberText: {
    color: UPT.navy,
    fontWeight: "900",
    fontSize: 12,
  },
  questionNumberTextOpen: {
    color: UPT.jade,
  },
  questionBody: {
    flex: 1,
    minWidth: 0,
  },
  questionText: {
    fontSize: 13,
    lineHeight: 19,
    color: UPT.ink,
    fontWeight: "800",
  },
  questionCategory: {
    fontSize: 10,
    color: UPT.jade,
    marginTop: 4,
    fontWeight: "600",
  },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
  },
  chevronBoxOpen: {
    backgroundColor: UPT.jade,
  },
  answerBlock: {
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    marginHorizontal: 12,
    paddingTop: 12,
    paddingHorizontal: 3,
    paddingBottom: 15,
  },
  answerText: {
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 20,
  },
  emptyCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 22,
    paddingVertical: 29,
    alignItems: "center",
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 15,
    color: UPT.ink,
    fontWeight: "800",
    marginTop: 12,
  },
  emptyDescription: {
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 7,
  },
  emptyButton: {
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: UPT.jade,
    paddingVertical: 12,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  emptyButtonText: {
    fontSize: 12,
    fontWeight: "800",
    color: UPT.white,
  },
  supportCard: {
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    backgroundColor: UPT.white,
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    gap: 11,
  },
  supportIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  supportDetails: {
    flex: 1,
    minWidth: 0,
  },
  supportEyebrow: {
    fontSize: 9,
    letterSpacing: 0.7,
    fontWeight: "800",
    color: UPT.jade,
  },
  supportTitle: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: "800",
    color: UPT.ink,
  },
  supportUrl: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    color: UPT.navy,
  },
  supportDescription: {
    marginTop: 6,
    color: UPT.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  externalIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#CDE6DF",
    borderRadius: 15,
    backgroundColor: "#EAF6F1",
    padding: 13,
    marginTop: 14,
    gap: 9,
  },
  noteIcon: {
    width: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  noteText: {
    flex: 1,
    fontSize: 11,
    color: UPT.ink,
    lineHeight: 17,
  },
  footerBrand: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  footerText: {
    fontSize: 10,
    color: UPT.muted,
    fontWeight: "600",
  },
});
