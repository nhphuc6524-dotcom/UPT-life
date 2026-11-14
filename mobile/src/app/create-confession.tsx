import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Stack, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { createConfession, uploadPostImages } from "../services/api";
import { getCurrentUser } from "../services/auth";

// Hệ màu UPT Life – Campus Hub dùng chung các màn hình đã đồng bộ.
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
  red: "#C94C55",
};

const MAX_IMAGES = 10;
const MAX_CONTENT_LENGTH = 2000;

type SelectedImage = {
  uri: string;
  name?: string;
  type?: string;
};

function SectionTitle({
  icon,
  title,
  detail,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail?: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionTitleIcon}>
        <Ionicons name={icon} size={17} color={UPT.navy} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {detail ? <Text style={styles.sectionDetail}>{detail}</Text> : null}
    </View>
  );
}

export default function CreateConfessionScreen() {
  const [content, setContent] = useState("");
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [posting, setPosting] = useState(false);

  const canSubmit = content.trim().length > 0 && !posting;

  const showPrivacyInfo = () => {
    Alert.alert(
      "Ẩn danh trên UPT Life",
      "Tên, mã sinh viên, email và ảnh đại diện tài khoản không hiển thị công khai trên Confession. Hệ thống vẫn lưu thông tin tài khoản nhằm quản lý và bảo đảm an toàn cộng đồng. Lưu ý: nội dung hoặc hình ảnh bạn chia sẻ vẫn có thể tiết lộ danh tính của bạn.",
      [{ text: "Đã hiểu" }],
    );
  };

  const handleBack = () => {
    if (posting) return;
    if (!content.trim() && images.length === 0) {
      router.back();
      return;
    }
    Alert.alert(
      "Bỏ bản nháp?",
      "Nội dung và hình ảnh đang chọn sẽ không được lưu.",
      [
        { text: "Tiếp tục viết", style: "cancel" },
        {
          text: "Bỏ bản nháp",
          style: "destructive",
          onPress: () => router.back(),
        },
      ],
    );
  };

  const handlePickImages = async () => {
    if (posting) return;
    if (images.length >= MAX_IMAGES) {
      Alert.alert("Đã đạt giới hạn", `Chỉ được chọn tối đa ${MAX_IMAGES} ảnh.`);
      return;
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Cần quyền truy cập",
          "Vui lòng cho phép UPT Life truy cập thư viện ảnh.",
        );
        return;
      }

      const remaining = MAX_IMAGES - images.length;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.8,
      });
      if (result.canceled) return;

      const selected: SelectedImage[] = result.assets
        .slice(0, remaining)
        .map((asset) => ({
          uri: asset.uri,
          name: asset.fileName || undefined,
          type: asset.mimeType || "image/jpeg",
        }));

      setImages((current) => [...current, ...selected].slice(0, MAX_IMAGES));
    } catch (error) {
      console.error("PICK CONFESSION IMAGES ERROR:", error);
      Alert.alert("Không thể chọn ảnh", "Vui lòng thử lại.");
    }
  };

  const handleRemoveImage = (index: number) => {
    if (posting) return;
    setImages((current) => current.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (posting) return;
    const text = content.trim();
    if (!text) {
      Alert.alert(
        "Chưa có nội dung",
        "Vui lòng nhập nội dung chữ trước khi đăng Confession.",
      );
      return;
    }
    if (text.length > MAX_CONTENT_LENGTH) {
      Alert.alert("Nội dung quá dài", `Tối đa ${MAX_CONTENT_LENGTH} ký tự.`);
      return;
    }

    setPosting(true);
    try {
      const user = await getCurrentUser();
      if (!user?.id) {
        Alert.alert("Phiên đăng nhập hết hạn", "Vui lòng đăng nhập lại.", [
          { text: "Đăng nhập", onPress: () => router.replace("/login") },
        ]);
        return;
      }

      // Backend hiện có: tạo Confession thật, không giả lập bằng setTimeout.
      const created = await createConfession(text, user.id);

      if (images.length > 0) {
        try {
          // API ảnh bài viết dùng chung theo postId. Backend cần cho phép
          // upload vào post Confession và giữ nguyên cờ isAnonymous.
          await uploadPostImages(created.id, images);
        } catch (uploadError) {
          console.error("UPLOAD CONFESSION IMAGES ERROR:", uploadError);
          setContent("");
          setImages([]);
          Alert.alert(
            "Bài đã đăng, ảnh chưa tải lên",
            "Confession đã được tạo trên hệ thống nhưng tải ảnh thất bại. Đừng bấm đăng lại vì sẽ tạo bài trùng. Bạn có thể mở bài để kiểm tra.",
            [
              { text: "Về Confession", onPress: () => router.back() },
              {
                text: "Xem bài viết",
                onPress: () =>
                  router.replace({
                    pathname: "/post/[id]",
                    params: { id: String(created.id) },
                  }),
              },
            ],
          );
          return;
        }
      }

      setContent("");
      setImages([]);
      Alert.alert(
        "Đã đăng Confession",
        created.confessionNumber
          ? `#cfs${created.confessionNumber} đã được đăng thành công.`
          : "Confession của bạn đã được đăng thành công.",
        [
          { text: "Về Confession", onPress: () => router.back() },
          {
            text: "Xem bài viết",
            onPress: () =>
              router.replace({
                pathname: "/post/[id]",
                params: { id: String(created.id) },
              }),
          },
        ],
      );
    } catch (error) {
      console.error("CREATE CONFESSION ERROR:", error);
      Alert.alert(
        "Không thể đăng Confession",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setPosting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <StatusBar barStyle="light-content" backgroundColor={UPT.navy} />
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={handleBack}
            disabled={posting}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={23} color={UPT.white} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Tạo Confession</Text>
            <Text style={styles.headerSubtitle}>Góc chia sẻ ẩn danh</Text>
          </View>

          <TouchableOpacity
            style={styles.headerInfo}
            onPress={showPrivacyInfo}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Thông tin riêng tư"
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={22}
              color={UPT.navy}
            />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.content}
          >
            {/* HERO: không đặt chiều cao cố định / lớp phủ để tránh trống banner Android. */}
            <View style={styles.hero}>
              <View style={styles.heroTop}>
                <View style={styles.heroEyebrow}>
                  <View style={styles.heroDot} />
                  <Text style={styles.heroEyebrowText}>
                    UPT LIFE / CONFESSION
                  </Text>
                </View>
                <View style={styles.heroBadge}>
                  <Ionicons name="eye-off-outline" size={21} color={UPT.navy} />
                </View>
              </View>
              <Text style={styles.heroTitle}>Có điều muốn nói?</Text>
              <Text style={styles.heroDescription}>
                Viết câu chuyện của bạn và gửi đến cộng đồng sinh viên UPT theo
                chế độ ẩn danh.
              </Text>
              <View style={styles.heroFooter}>
                <Ionicons
                  name="lock-closed-outline"
                  size={14}
                  color={UPT.mint}
                />
                <Text style={styles.heroFooterText}>
                  Danh tính không hiển thị với sinh viên khác
                </Text>
              </View>
            </View>

            <View style={styles.composerCard}>
              <View style={styles.composerHeader}>
                <View style={styles.anonymousAvatar}>
                  <Ionicons name="eye-off-outline" size={21} color={UPT.navy} />
                </View>
                <View style={styles.authorInfo}>
                  <Text style={styles.anonymousName}>Sinh viên UPT</Text>
                  <View style={styles.authorMeta}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={13}
                      color={UPT.jade}
                    />
                    <Text style={styles.authorMetaText}>Ẩn danh khi đăng</Text>
                  </View>
                </View>
                <View style={styles.anonymousChip}>
                  <Text style={styles.anonymousChipText}>#CFS</Text>
                </View>
              </View>

              <Text style={styles.fieldLabel}>
                Nội dung chia sẻ <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                value={content}
                onChangeText={setContent}
                placeholder="Điều bạn muốn chia sẻ với sinh viên UPT là gì?..."
                placeholderTextColor={UPT.muted}
                multiline
                maxLength={MAX_CONTENT_LENGTH}
                textAlignVertical="top"
                editable={!posting}
                style={styles.contentInput}
                accessibilityLabel="Nội dung Confession"
              />
              <View style={styles.inputFooter}>
                <TouchableOpacity
                  style={styles.privacyLink}
                  activeOpacity={0.75}
                  onPress={showPrivacyInfo}
                >
                  <Ionicons
                    name="information-circle-outline"
                    size={15}
                    color={UPT.jade}
                  />
                  <Text style={styles.privacyLinkText}>
                    Tìm hiểu về ẩn danh
                  </Text>
                </TouchableOpacity>
                <Text
                  style={[
                    styles.counter,
                    content.length > 1800 && styles.counterWarning,
                  ]}
                >
                  {content.length}/{MAX_CONTENT_LENGTH}
                </Text>
              </View>
            </View>

            <SectionTitle
              icon="images-outline"
              title="Hình ảnh đính kèm"
              detail={`${images.length}/${MAX_IMAGES}`}
            />
            <View style={styles.imagesCard}>
              {images.length === 0 ? (
                <TouchableOpacity
                  style={styles.imagePicker}
                  onPress={() => void handlePickImages()}
                  disabled={posting}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <View style={styles.pickerIcon}>
                    <Ionicons
                      name="images-outline"
                      size={26}
                      color={UPT.navy}
                    />
                  </View>
                  <Text style={styles.pickerTitle}>Chọn hình ảnh</Text>
                  <Text style={styles.pickerSubtitle}>
                    Thêm tối đa 10 ảnh từ thư viện
                  </Text>
                  <View style={styles.pickerCTA}>
                    <Ionicons name="add" size={15} color={UPT.jade} />
                    <Text style={styles.pickerCTAText}>Thêm ảnh</Text>
                  </View>
                </TouchableOpacity>
              ) : (
                <>
                  <View style={styles.imageGrid}>
                    {images.map((image, index) => (
                      <View
                        key={`${image.uri}-${index}`}
                        style={styles.imageItem}
                      >
                        <Image
                          source={{ uri: image.uri }}
                          style={styles.previewImage}
                          resizeMode="cover"
                        />
                        <TouchableOpacity
                          style={styles.removeImage}
                          onPress={() => handleRemoveImage(index)}
                          disabled={posting}
                          accessibilityRole="button"
                          accessibilityLabel={`Xóa ảnh thứ ${index + 1}`}
                        >
                          <Ionicons name="close" size={17} color={UPT.white} />
                        </TouchableOpacity>
                        {index === 0 && (
                          <View style={styles.firstImageTag}>
                            <Text style={styles.firstImageText}>Ảnh đầu</Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                  {images.length < MAX_IMAGES && (
                    <TouchableOpacity
                      style={styles.addImagesButton}
                      onPress={() => void handlePickImages()}
                      disabled={posting}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={19}
                        color={UPT.navy}
                      />
                      <Text style={styles.addImagesText}>Thêm ảnh</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
              <View style={styles.imageTipRow}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color="#9A711F"
                />
                <Text style={styles.imageTipText}>
                  Nội dung ảnh có thể làm lộ danh tính. Hãy kiểm tra ảnh trước
                  khi đăng.
                </Text>
              </View>
            </View>

            <View style={styles.privacyCard}>
              <View style={styles.privacyIcon}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={21}
                  color={UPT.jade}
                />
              </View>
              <View style={styles.privacyTextBlock}>
                <Text style={styles.privacyTitle}>Riêng tư khi chia sẻ</Text>
                <Text style={styles.privacyText}>
                  Hồ sơ thật không hiện với sinh viên khác. Hệ thống vẫn lưu
                  thông tin tài khoản để quản lý nội dung và bảo vệ cộng đồng.
                </Text>
              </View>
            </View>

            <View style={styles.ruleCard}>
              <View style={styles.ruleHeading}>
                <Ionicons name="heart-outline" size={19} color="#91651A" />
                <Text style={styles.ruleTitle}>
                  Cùng xây dựng cộng đồng tích cực
                </Text>
              </View>
              <Text style={styles.ruleText}>
                Không công khai thông tin cá nhân của người khác, không quấy
                rối, xúc phạm hoặc chia sẻ hình ảnh khi chưa được phép.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.submitButton, !canSubmit && styles.submitDisabled]}
              disabled={!canSubmit}
              onPress={() => void handleSubmit()}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {posting ? (
                <ActivityIndicator size="small" color={UPT.white} />
              ) : (
                <Ionicons
                  name="paper-plane-outline"
                  size={19}
                  color={UPT.white}
                />
              )}
              <Text style={styles.submitText}>
                {posting ? "Đang đăng Confession..." : "Đăng Confession"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleBack}
              disabled={posting}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  keyboard: { flex: 1 },
  header: {
    minHeight: 62,
    paddingHorizontal: 13,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { fontSize: 17, fontWeight: "900", color: UPT.white },
  headerSubtitle: { fontSize: 10, marginTop: 3, color: "#CDE7E7" },
  headerInfo: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.gold,
  },
  content: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 36 },
  hero: {
    backgroundColor: UPT.navy,
    borderRadius: 19,
    padding: 18,
    // Không dùng height cố định / overflow hidden / position absolute.
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroEyebrow: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 8,
  },
  heroEyebrowText: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.mint,
    letterSpacing: 1.1,
  },
  heroBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 29,
    color: UPT.white,
    marginTop: 8,
  },
  heroDescription: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 19,
    color: "#D7E7EB",
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    gap: 7,
  },
  heroFooterText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 15,
    color: UPT.mint,
    fontWeight: "700",
  },
  composerCard: {
    marginTop: 13,
    borderRadius: 18,
    padding: 15,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  composerHeader: { flexDirection: "row", alignItems: "center" },
  anonymousAvatar: {
    height: 45,
    width: 45,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  authorInfo: { flex: 1, marginLeft: 10 },
  anonymousName: { fontSize: 14, fontWeight: "800", color: UPT.ink },
  authorMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  authorMetaText: { fontSize: 11, color: UPT.jade, fontWeight: "700" },
  anonymousChip: {
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: "#FFF5D8",
  },
  anonymousChipText: { fontSize: 10, fontWeight: "900", color: "#8A6618" },
  fieldLabel: {
    marginTop: 17,
    marginBottom: 9,
    fontSize: 12,
    fontWeight: "800",
    color: UPT.ink,
  },
  required: { color: UPT.red },
  contentInput: {
    minHeight: 159,
    maxHeight: 280,
    borderWidth: 1,
    borderColor: UPT.border,
    backgroundColor: "#F8FAF9",
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 14,
    lineHeight: 21,
    color: UPT.ink,
  },
  inputFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  privacyLink: { flexDirection: "row", alignItems: "center", gap: 5 },
  privacyLinkText: { fontSize: 11, fontWeight: "700", color: UPT.jade },
  counter: { fontSize: 11, color: UPT.muted, fontWeight: "700" },
  counterWarning: { color: "#B16D1D" },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitleIcon: {
    height: 32,
    width: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
    marginRight: 8,
  },
  sectionTitle: { flex: 1, fontSize: 14, fontWeight: "900", color: UPT.ink },
  sectionDetail: { fontSize: 11, fontWeight: "800", color: UPT.muted },
  imagesCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UPT.border,
    padding: 13,
  },
  imagePicker: {
    minHeight: 174,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#B8DCD4",
    backgroundColor: "#F1F9F5",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  pickerIcon: {
    height: 50,
    width: 50,
    borderRadius: 16,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  pickerTitle: { fontSize: 13, fontWeight: "800", color: UPT.navy },
  pickerSubtitle: { fontSize: 11, color: UPT.muted, marginTop: 4 },
  pickerCTA: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    backgroundColor: UPT.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 10,
  },
  pickerCTAText: {
    color: UPT.jade,
    fontSize: 11,
    fontWeight: "800",
    marginLeft: 3,
  },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  imageItem: {
    width: "31%",
    aspectRatio: 1,
    position: "relative",
    borderRadius: 12,
  },
  previewImage: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
    backgroundColor: UPT.mist,
  },
  removeImage: {
    position: "absolute",
    top: 5,
    right: 5,
    height: 28,
    width: 28,
    borderRadius: 14,
    backgroundColor: "rgba(16,36,52,0.82)",
    alignItems: "center",
    justifyContent: "center",
  },
  firstImageTag: {
    position: "absolute",
    bottom: 5,
    left: 5,
    borderRadius: 6,
    backgroundColor: UPT.navy,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  firstImageText: { fontSize: 9, color: UPT.white, fontWeight: "700" },
  addImagesButton: {
    marginTop: 11,
    minHeight: 43,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
  },
  addImagesText: {
    fontSize: 12,
    marginLeft: 7,
    fontWeight: "800",
    color: UPT.navy,
  },
  imageTipRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 11,
    gap: 7,
  },
  imageTipText: { flex: 1, fontSize: 10, lineHeight: 15, color: UPT.muted },
  privacyCard: {
    marginTop: 14,
    borderRadius: 16,
    padding: 13,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#E7F5EF",
    borderWidth: 1,
    borderColor: "#CFEBDF",
  },
  privacyIcon: {
    height: 40,
    width: 40,
    borderRadius: 12,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  privacyTextBlock: { flex: 1 },
  privacyTitle: { fontSize: 12, fontWeight: "900", color: UPT.jade },
  privacyText: { marginTop: 5, fontSize: 11, lineHeight: 17, color: "#44685B" },
  ruleCard: {
    marginTop: 11,
    padding: 14,
    backgroundColor: "#FFF8E9",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#F1E4BF",
  },
  ruleHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  ruleTitle: { fontSize: 12, fontWeight: "900", color: "#866219", flex: 1 },
  ruleText: { marginTop: 8, fontSize: 11, lineHeight: 17, color: "#826D48" },
  submitButton: {
    marginTop: 20,
    minHeight: 51,
    backgroundColor: UPT.jade,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  submitDisabled: { opacity: 0.48 },
  submitText: { color: UPT.white, fontSize: 13, fontWeight: "900" },
  cancelButton: { height: 47, justifyContent: "center", alignItems: "center" },
  cancelText: { fontSize: 12, fontWeight: "800", color: UPT.muted },
});
