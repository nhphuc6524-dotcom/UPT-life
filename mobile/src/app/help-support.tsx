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

import { COLORS } from "@/constants/colors";

type FAQ = {
  id: number;
  question: string;
  answer: string;
  keywords: string;
};

const FAQS: FAQ[] = [
  {
    id: 1,

    question: "Làm sao chỉnh sửa thông tin cá nhân?",

    answer:
      "Vào tab Cá nhân → Chỉnh sửa hồ sơ. Bạn có thể cập nhật tên, ảnh đại diện, khoa/ngành, lớp, số điện thoại và các thông tin cá nhân khác.",

    keywords: "hồ sơ thông tin cá nhân avatar ảnh đại diện",
  },

  {
    id: 2,

    question: "Làm sao kết nối với sinh viên khác?",

    answer:
      "Vào tab Sinh viên, tìm người bạn muốn kết nối và gửi lời mời. Khi người nhận chấp nhận, hai tài khoản sẽ trở thành kết nối của nhau.",

    keywords: "kết nối bạn bè sinh viên lời mời",
  },

  {
    id: 3,

    question: "Tôi có thể nhắn tin cho ai?",

    answer:
      "Bạn có thể mở cuộc trò chuyện từ trang cá nhân của sinh viên hoặc tab Tin nhắn. UPT Life hỗ trợ cả trò chuyện cá nhân và trò chuyện nhóm.",

    keywords: "nhắn tin chat nhóm tin nhắn",
  },

  {
    id: 4,

    question: "Confession có thật sự ẩn danh không?",

    answer:
      "Trên giao diện UPT Life, Confession và bình luận ẩn danh không hiển thị danh tính thật của người đăng. Người dùng khác không thể xem tác giả thật từ ứng dụng.",

    keywords: "confession ẩn danh bình luận danh tính",
  },

  {
    id: 5,

    question: "Làm sao lưu một bài viết?",

    answer:
      "Tại bài viết, mở menu bài viết và chọn Lưu bài viết. Sau đó vào Cá nhân → Bài viết đã lưu để xem lại.",

    keywords: "lưu bookmark bài viết saved",
  },

  {
    id: 6,

    question: "Làm sao đổi mật khẩu?",

    answer:
      "Vào Cá nhân → Bảo mật. UPT Life sẽ xác minh tài khoản bằng mã OTP gửi tới email UPT trước khi cho phép tạo mật khẩu mới.",

    keywords: "đổi mật khẩu password otp email",
  },

  {
    id: 7,

    question: "Tại sao tôi không nhận được OTP?",

    answer:
      "Hãy kiểm tra lại email, thư rác và kết nối mạng. Nếu vừa yêu cầu OTP, đợi một lúc trước khi gửi lại. OTP chỉ có hiệu lực trong thời gian giới hạn.",

    keywords: "otp không nhận email thư rác",
  },

  {
    id: 8,

    question: "Tại sao ảnh không tải lên được?",

    answer:
      "Kiểm tra quyền truy cập thư viện ảnh, kết nối mạng và đảm bảo máy chủ UPT Life đang hoạt động. Sau đó thử chọn ảnh lại.",

    keywords: "ảnh upload hình thư viện quyền",
  },
];

export default function HelpSupportScreen() {
  const [search, setSearch] = useState("");

  const [openedId, setOpenedId] = useState<number | null>(null);

  const filteredFaqs = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) {
      return FAQS;
    }

    return FAQS.filter(
      (item) =>
        item.question.toLowerCase().includes(keyword) ||
        item.answer.toLowerCase().includes(keyword) ||
        item.keywords.toLowerCase().includes(keyword),
    );
  }, [search]);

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

          <Text style={styles.headerTitle}>Trợ giúp & hỗ trợ</Text>

          <View style={styles.headerButton} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* INTRO */}

          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons
                name="help-buoy-outline"
                size={29}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.heroTitle}>UPT Life Support</Text>

            <Text style={styles.heroDescription}>
              Tìm câu trả lời cho những vấn đề thường gặp khi sử dụng UPT Life.
            </Text>
          </View>

          {/* SEARCH */}

          <View style={styles.searchBox}>
            <Ionicons
              name="search-outline"
              size={20}
              color={COLORS.textSecondary}
            />

            <TextInput
              style={styles.searchInput}
              placeholder="Tìm câu hỏi..."
              placeholderTextColor={COLORS.textSecondary}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
            />

            {!!search && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons
                  name="close-circle"
                  size={20}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* FAQ */}

          <Text style={styles.sectionTitle}>Câu hỏi thường gặp</Text>

          {filteredFaqs.length === 0 ? (
            <View style={styles.noResult}>
              <Ionicons name="search-outline" size={32} color="#94A3B8" />

              <Text style={styles.noResultTitle}>Không tìm thấy câu hỏi</Text>

              <Text style={styles.noResultText}>
                Thử tìm bằng từ khóa khác.
              </Text>
            </View>
          ) : (
            <View style={styles.faqCard}>
              {filteredFaqs.map((item, index) => {
                const opened = openedId === item.id;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.faqItem,
                      index === filteredFaqs.length - 1 && styles.faqItemLast,
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.faqQuestion}
                      activeOpacity={0.75}
                      onPress={() => setOpenedId(opened ? null : item.id)}
                    >
                      <View style={styles.questionIcon}>
                        <Ionicons
                          name="help-circle-outline"
                          size={19}
                          color={COLORS.primary}
                        />
                      </View>

                      <Text style={styles.questionText}>{item.question}</Text>

                      <Ionicons
                        name={opened ? "chevron-up" : "chevron-down"}
                        size={19}
                        color={COLORS.textSecondary}
                      />
                    </TouchableOpacity>

                    {opened && (
                      <View style={styles.answer}>
                        <Text style={styles.answerText}>{item.answer}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* QUICK SUPPORT */}

          <Text style={styles.sectionTitle}>Hỗ trợ thêm</Text>

          <TouchableOpacity
            style={styles.supportCard}
            activeOpacity={0.8}
            onPress={openUptWebsite}
          >
            <View style={styles.supportIcon}>
              <Ionicons name="globe-outline" size={22} color={COLORS.primary} />
            </View>

            <View style={styles.supportInfo}>
              <Text style={styles.supportTitle}>
                Website Đại học Phan Thiết
              </Text>

              <Text style={styles.supportDescription}>
                Truy cập website chính thức để tìm thêm thông tin.
              </Text>
            </View>

            <Ionicons
              name="open-outline"
              size={18}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>

          <View style={styles.tip}>
            <Ionicons
              name="information-circle-outline"
              size={19}
              color={COLORS.primary}
            />

            <Text style={styles.tipText}>
              Khi báo lỗi UPT Life, hãy mô tả màn hình đang sử dụng, thao tác
              trước khi lỗi xảy ra và ảnh chụp lỗi nếu có.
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

  hero: {
    alignItems: "center",
    paddingVertical: 22,
  },

  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  heroTitle: {
    marginTop: 13,
    fontSize: 20,
    fontWeight: "900",
    color: COLORS.text,
  },

  heroDescription: {
    marginTop: 7,
    maxWidth: 300,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },

  searchBox: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  searchInput: {
    flex: 1,
    marginHorizontal: 9,
    fontSize: 14,
    color: COLORS.text,
  },

  sectionTitle: {
    marginTop: 24,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  faqCard: {
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  faqItem: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  faqItemLast: {
    borderBottomWidth: 0,
  },

  faqQuestion: {
    minHeight: 65,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
  },

  questionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  questionText: {
    flex: 1,
    marginHorizontal: 11,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    color: COLORS.text,
  },

  answer: {
    paddingLeft: 58,
    paddingRight: 16,
    paddingBottom: 16,
  },

  answerText: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },

  supportCard: {
    minHeight: 74,
    borderRadius: 17,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  supportIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
  },

  supportInfo: {
    flex: 1,
    marginHorizontal: 11,
  },

  supportTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },

  supportDescription: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },

  tip: {
    marginTop: 16,
    borderRadius: 14,
    padding: 13,
    flexDirection: "row",
    backgroundColor: COLORS.primaryLight,
  },

  tipText: {
    flex: 1,
    marginLeft: 9,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },

  noResult: {
    alignItems: "center",
    paddingVertical: 38,
  },

  noResultTitle: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },

  noResultText: {
    marginTop: 5,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
