import { Ionicons } from "@expo/vector-icons";

import * as ImagePicker from "expo-image-picker";

import { Stack, router } from "expo-router";

import { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL, createPost, uploadPostImages } from "../services/api";

import { AuthUser, getCurrentUser, getCurrentUserId } from "../services/auth";

// Hệ màu thống nhất với UPT Life – Campus Hub và màn hình Thông báo.
const UPT = {
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  navy: "#103B63",
  navySoft: "#EAF1F7",
  jade: "#188978",
  mint: "#CDECE3",
  mintSoft: "#E6F5F1",
  gold: "#F7C554",
  goldSoft: "#FFF5D8",
  muted: "#718296",
  border: "#E5EBED",
  soft: "#EEF3F4",
  red: "#D95359",
} as const;

function getAvatarUri(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  return `${API_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "UP";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[words.length - 2][0]}${words[words.length - 1][0]}`.toUpperCase();
}

const MAX_IMAGES = 10;

const MAX_LENGTH = 2000;

type SelectedImage = {
  uri: string;

  name?: string;

  type?: string;
};

export default function CreatePostScreen() {
  const [content, setContent] = useState("");

  const [user, setUser] = useState<AuthUser | null>(null);

  const [loadingUser, setLoadingUser] = useState(true);

  const [posting, setPosting] = useState(false);

  const [images, setImages] = useState<SelectedImage[]>([]);

  // ============================================================

  // LOAD USER

  // ============================================================

  useEffect(() => {
    loadCurrentUser();
  }, []);

  const loadCurrentUser = async () => {
    try {
      const currentUser = await getCurrentUser();

      setUser(currentUser);
    } catch (error) {
      console.error("LOAD CURRENT USER ERROR:", error);

      router.replace("/login");
    } finally {
      setLoadingUser(false);
    }
  };

  // ============================================================

  // PICK IMAGES

  // ============================================================

  const handlePickImages = async () => {
    try {
      if (posting) {
        return;
      }

      if (images.length >= MAX_IMAGES) {
        Alert.alert(
          "Đã đạt giới hạn",

          `Bạn chỉ có thể chọn tối đa ${MAX_IMAGES} ảnh cho một bài viết.`,
        );

        return;
      }

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Cần quyền truy cập",

          "Vui lòng cho phép UPT Life truy cập thư viện ảnh để chọn ảnh.",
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

      if (result.canceled) {
        return;
      }

      const selectedImages: SelectedImage[] = result.assets.map((asset) => ({
        uri: asset.uri,

        name: asset.fileName || `post-${Date.now()}.jpg`,

        type: asset.mimeType || "image/jpeg",
      }));

      setImages((current) => [...current, ...selectedImages]);
    } catch (error) {
      console.error("PICK IMAGES ERROR:", error);

      Alert.alert("Lỗi", "Không thể chọn ảnh. Vui lòng thử lại.");
    }
  };

  // ============================================================

  // REMOVE IMAGE

  // ============================================================

  const handleRemoveImage = (index: number) => {
    if (posting) {
      return;
    }

    setImages((current) =>
      current.filter((_, imageIndex) => imageIndex !== index),
    );
  };

  // ============================================================

  // CREATE POST

  // ============================================================

  const handlePost = async () => {
    const text = content.trim();

    if (!text) {
      Alert.alert("Chưa có nội dung", "Vui lòng nhập nội dung bài viết.");

      return;
    }

    if (text.length > MAX_LENGTH) {
      Alert.alert(
        "Nội dung quá dài",

        `Nội dung không được vượt quá ${MAX_LENGTH} ký tự.`,
      );

      return;
    }

    try {
      setPosting(true);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      // ========================================================

      // 1. TẠO BÀI VIẾT

      // ========================================================

      /**
       * Không truyền privacy tại đây.
       *
       * Backend sẽ tự lấy User.defaultPostPrivacy:
       * - PUBLIC
       * - FRIENDS
       *
       * Nếu sau này cho phép chọn privacy riêng cho từng bài,
       * lúc đó mới truyền data.privacy vào createPost().
       */
      const post = await createPost(
        {
          content: text,
        },

        userId,
      );

      console.log("CREATED POST:", post);

      // ========================================================

      // 2. UPLOAD ẢNH

      // ========================================================

      if (images.length > 0) {
        try {
          const uploadedImages = await uploadPostImages(post.id, images);

          console.log("UPLOADED POST IMAGES:", uploadedImages);
        } catch (imageError) {
          console.error("UPLOAD POST IMAGES ERROR:", imageError);

          /**

           * Bài viết đã được tạo rồi.

           * Vì vậy không báo "đăng bài thất bại",

           * tránh người dùng bấm đăng lại gây duplicate post.

           */

          Alert.alert(
            "Bài viết đã được đăng",

            imageError instanceof Error
              ? `Bài viết đã được tạo nhưng tải ảnh thất bại.\n\n${imageError.message}`
              : "Bài viết đã được tạo nhưng một số ảnh không thể tải lên.",

            [
              {
                text: "OK",

                onPress: () => {
                  setContent("");

                  setImages([]);

                  router.back();
                },
              },
            ],
          );

          return;
        }
      }

      // ========================================================

      // 3. THÀNH CÔNG

      // ========================================================

      Alert.alert(
        "Đăng bài thành công 🎉",

        images.length > 0
          ? `Bài viết cùng ${images.length} ảnh đã được đăng thành công.`
          : "Bài viết của bạn đã được đăng thành công.",

        [
          {
            text: "OK",

            onPress: () => {
              setContent("");

              setImages([]);

              router.back();
            },
          },
        ],
      );
    } catch (error) {
      console.error("CREATE POST ERROR:", error);

      Alert.alert(
        "Đăng bài thất bại",

        error instanceof Error
          ? error.message
          : "Không thể kết nối đến máy chủ. Vui lòng thử lại.",
      );
    } finally {
      setPosting(false);
    }
  };

  // ============================================================

  // COMPUTED

  // ============================================================

  const remaining = MAX_LENGTH - content.length;

  // Backend hiện chưa hỗ trợ bài chỉ có ảnh.

  const canPost = content.trim().length > 0;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* Thanh điều hướng chung của UPT Life */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              activeOpacity={0.75}
              disabled={posting}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={21} color={UPT.navy} />
            </TouchableOpacity>

            <View style={styles.headerCenter}>
              <Text style={styles.headerEyebrow}>UPT LIFE</Text>
              <Text style={styles.headerTitle}>Tạo bài viết</Text>
            </View>

            <View style={styles.headerRight}>
              <Ionicons name="school-outline" size={21} color={UPT.navy} />
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {/* Hero nhỏ, giữ nội dung hiển thị ổn định trên Android */}
            <View style={styles.hero}>
              <View style={styles.heroTop}>
                <View style={styles.heroTag}>
                  <View style={styles.heroTagDot} />
                  <Text style={styles.heroTagText}>GÓC SINH VIÊN UPT</Text>
                </View>
                <Ionicons name="sparkles" size={21} color={UPT.gold} />
              </View>

              <Text style={styles.heroTitle}>
                Một câu chuyện.{"\n"}Một kết nối mới.
              </Text>
              <Text style={styles.heroDescription}>
                Chia sẻ khoảnh khắc học tập, hoạt động và cuộc sống của bạn tại
                UPT.
              </Text>

              <View style={styles.heroBottom}>
                <Ionicons name="people-outline" size={15} color={UPT.mint} />
                <Text style={styles.heroBottomText}>
                  Cộng đồng sinh viên UPT Life
                </Text>
              </View>
            </View>

            {/* Tài khoản đang đăng bài */}
            <View style={styles.identityCard}>
              <View style={styles.avatar}>
                {user?.avatarUrl ? (
                  <Image
                    source={{ uri: getAvatarUri(user.avatarUrl) }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarInitials}>
                    {getInitials(user?.fullName || "UPT Life")}
                  </Text>
                )}
              </View>

              <View style={styles.identityInfo}>
                <Text style={styles.identityHint}>ĐĂNG VỚI TƯ CÁCH</Text>
                <Text style={styles.userName} numberOfLines={1}>
                  {loadingUser
                    ? "Đang tải tài khoản..."
                    : user?.fullName || "Sinh viên UPT"}
                </Text>
                <Text style={styles.studentInfo} numberOfLines={1}>
                  {user?.studentId
                    ? `${user.studentId}${user.major ? ` · ${user.major}` : ""}`
                    : "Thành viên cộng đồng UPT"}
                </Text>
              </View>

              <View style={styles.verifiedIcon}>
                <Ionicons name="checkmark-circle" size={20} color={UPT.jade} />
              </View>
            </View>

            {/* Vùng soạn nội dung */}
            <View style={styles.editorCard}>
              <View style={styles.editorTop}>
                <View style={styles.editorTitleRow}>
                  <View style={styles.editorAccent} />
                  <Text style={styles.sectionTitle}>Bạn muốn chia sẻ gì?</Text>
                </View>
                <View style={styles.draftChip}>
                  <Ionicons name="create-outline" size={13} color={UPT.jade} />
                  <Text style={styles.draftChipText}>Đang soạn</Text>
                </View>
              </View>

              <TextInput
                style={styles.input}
                placeholder={
                  "Hôm nay ở UPT có gì thú vị?\nKể một điều bạn vừa trải nghiệm..."
                }
                placeholderTextColor={UPT.muted}
                multiline
                maxLength={MAX_LENGTH}
                value={content}
                onChangeText={setContent}
                textAlignVertical="top"
                editable={!posting}
                accessibilityLabel="Nội dung bài viết"
              />

              <View style={styles.editorFooter}>
                <View style={styles.editorFooterHint}>
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={16}
                    color={UPT.jade}
                  />
                  <Text style={styles.editorFooterHintText}>
                    Lan tỏa điều tích cực
                  </Text>
                </View>
                <Text
                  style={[
                    styles.characterCount,
                    remaining < 50 && styles.characterCountWarning,
                  ]}
                >
                  {content.length}/{MAX_LENGTH}
                </Text>
              </View>
            </View>

            {/* Bộ chọn ảnh */}
            <View style={styles.mediaHeading}>
              <View style={styles.editorTitleRow}>
                <View style={[styles.editorAccent, styles.goldAccent]} />
                <View>
                  <Text style={styles.sectionTitle}>Khoảnh khắc đính kèm</Text>
                  <Text style={styles.sectionSubtitle}>
                    Thêm hình ảnh cho câu chuyện
                  </Text>
                </View>
              </View>
              <View style={styles.imageCountChip}>
                <Text style={styles.imageCountText}>
                  {images.length}/{MAX_IMAGES} ảnh
                </Text>
              </View>
            </View>

            <View style={styles.mediaCard}>
              {images.length === 0 ? (
                <TouchableOpacity
                  style={styles.pickArea}
                  activeOpacity={0.8}
                  disabled={posting}
                  onPress={handlePickImages}
                  accessibilityRole="button"
                  accessibilityLabel="Chọn hình ảnh cho bài viết"
                >
                  <View style={styles.pickIcon}>
                    <Ionicons
                      name="images-outline"
                      size={27}
                      color={UPT.navy}
                    />
                  </View>
                  <Text style={styles.pickTitle}>Thêm ảnh từ thư viện</Text>
                  <Text style={styles.pickSubtitle}>
                    Chọn tối đa {MAX_IMAGES} ảnh để kể câu chuyện của bạn
                  </Text>
                  <View style={styles.pickAction}>
                    <Ionicons name="add" size={17} color={UPT.navy} />
                    <Text style={styles.pickActionText}>Chọn hình ảnh</Text>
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
                          style={styles.removeImageButton}
                          activeOpacity={0.8}
                          disabled={posting}
                          onPress={() => handleRemoveImage(index)}
                          accessibilityRole="button"
                          accessibilityLabel={`Xóa ảnh số ${index + 1}`}
                        >
                          <Ionicons name="close" size={17} color={UPT.white} />
                        </TouchableOpacity>

                        {index === 0 && (
                          <View style={styles.mainImageBadge}>
                            <Text style={styles.mainImageText}>Ảnh đầu</Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>

                  {images.length < MAX_IMAGES && (
                    <TouchableOpacity
                      style={styles.addMoreButton}
                      activeOpacity={0.75}
                      disabled={posting}
                      onPress={handlePickImages}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={20}
                        color={UPT.navy}
                      />
                      <Text style={styles.addMoreText}>Thêm ảnh khác</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>

            {/* Thông tin quyền riêng tư: do Backend quyết định */}
            <View style={styles.privacyNote}>
              <View style={styles.privacyIcon}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={UPT.jade}
                />
              </View>
              <View style={styles.privacyTextBox}>
                <Text style={styles.privacyTitle}>Chia sẻ có trách nhiệm</Text>
                <Text style={styles.privacyText}>
                  Nội dung nên phù hợp với cộng đồng sinh viên UPT. Quyền xem
                  bài viết sẽ theo cài đặt mặc định của tài khoản.
                </Text>
              </View>
            </View>
          </ScrollView>

          {/* Nút đăng cố định, dễ thao tác trên điện thoại */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[
                styles.submitButton,
                (!canPost || posting) && styles.submitButtonDisabled,
              ]}
              activeOpacity={0.85}
              disabled={!canPost || posting}
              onPress={handlePost}
              accessibilityRole="button"
              accessibilityLabel="Đăng bài viết lên UPT Life"
            >
              {posting ? (
                <>
                  <ActivityIndicator size="small" color={UPT.white} />
                  <Text style={styles.submitText}>Đang đăng bài...</Text>
                </>
              ) : (
                <>
                  <Ionicons
                    name="paper-plane-outline"
                    size={19}
                    color={UPT.white}
                  />
                  <Text style={styles.submitText}>Đăng bài lên UPT Life</Text>
                  <Ionicons name="arrow-forward" size={18} color={UPT.white} />
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

/* ============================================================
   UPT LIFE – CAMPUS HUB DESIGN SYSTEM
============================================================ */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: UPT.paper,
  },
  keyboard: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  header: {
    height: 68,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 17,
    backgroundColor: UPT.white,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.navySoft,
  },
  headerCenter: {
    flex: 1,
    marginLeft: 13,
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    color: UPT.jade,
  },
  headerTitle: {
    marginTop: 1,
    fontSize: 20,
    letterSpacing: -0.4,
    fontWeight: "800",
    color: UPT.ink,
  },
  headerRight: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: UPT.goldSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 17,
    paddingBottom: 25,
  },
  hero: {
    paddingHorizontal: 20,
    paddingVertical: 17,
    backgroundColor: UPT.navy,
    borderRadius: 24,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroTag: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    flexDirection: "row",
    alignItems: "center",
  },
  heroTagDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  heroTagText: {
    color: UPT.white,
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: "800",
  },
  heroTitle: {
    color: UPT.white,
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.6,
    lineHeight: 30,
    marginTop: 13,
  },
  heroDescription: {
    marginTop: 7,
    fontSize: 12,
    lineHeight: 18,
    color: "#D6E6F2",
  },
  heroBottom: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
  },
  heroBottomText: {
    color: UPT.mint,
    marginLeft: 7,
    fontSize: 11,
    fontWeight: "700",
  },
  identityCard: {
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 13,
    marginTop: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 17,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 17,
  },
  avatarInitials: {
    color: UPT.navy,
    fontSize: 16,
    fontWeight: "800",
  },
  identityInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 5,
  },
  identityHint: {
    color: UPT.jade,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  userName: {
    marginTop: 3,
    color: UPT.ink,
    fontSize: 15,
    fontWeight: "800",
  },
  studentInfo: {
    marginTop: 3,
    color: UPT.muted,
    fontSize: 11,
  },
  verifiedIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: UPT.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  editorCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 22,
    marginTop: 13,
    padding: 17,
  },
  editorTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  editorTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  editorAccent: {
    height: 19,
    width: 4,
    borderRadius: 2,
    backgroundColor: UPT.jade,
    marginRight: 10,
  },
  goldAccent: {
    backgroundColor: UPT.gold,
  },
  sectionTitle: {
    color: UPT.ink,
    fontSize: 15,
    fontWeight: "800",
  },
  sectionSubtitle: {
    marginTop: 3,
    color: UPT.muted,
    fontSize: 11,
  },
  draftChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: UPT.mintSoft,
  },
  draftChipText: {
    color: UPT.jade,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 4,
  },
  input: {
    minHeight: 153,
    marginTop: 17,
    paddingTop: 0,
    paddingHorizontal: 0,
    paddingBottom: 0,
    color: UPT.ink,
    fontSize: 16,
    lineHeight: 25,
  },
  editorFooter: {
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    marginTop: 15,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  editorFooterHint: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  editorFooterHintText: {
    color: UPT.muted,
    fontSize: 11,
    marginLeft: 6,
  },
  characterCount: {
    color: UPT.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  characterCountWarning: {
    color: UPT.red,
  },
  mediaHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 21,
    marginBottom: 11,
  },
  imageCountChip: {
    backgroundColor: UPT.goldSoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
  },
  imageCountText: {
    color: UPT.navy,
    fontSize: 11,
    fontWeight: "700",
  },
  mediaCard: {
    backgroundColor: UPT.white,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: UPT.border,
    padding: 13,
  },
  pickArea: {
    backgroundColor: "#F4FAF8",
    borderWidth: 1.5,
    borderColor: UPT.mint,
    borderStyle: "dashed",
    borderRadius: 17,
    paddingVertical: 23,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  pickIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  pickTitle: {
    marginTop: 10,
    color: UPT.ink,
    fontSize: 14,
    fontWeight: "800",
  },
  pickSubtitle: {
    marginTop: 5,
    color: UPT.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
  },
  pickAction: {
    marginTop: 14,
    paddingHorizontal: 15,
    paddingVertical: 9,
    backgroundColor: UPT.gold,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  pickActionText: {
    color: UPT.navy,
    fontSize: 12,
    fontWeight: "800",
    marginLeft: 5,
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  imageItem: {
    width: "31%",
    aspectRatio: 1,
    borderRadius: 14,
    backgroundColor: UPT.soft,
    overflow: "hidden",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  removeImageButton: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 27,
    height: 27,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,38,56,0.79)",
  },
  mainImageBadge: {
    position: "absolute",
    left: 5,
    bottom: 5,
    backgroundColor: UPT.navy,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  mainImageText: {
    color: UPT.white,
    fontSize: 9,
    fontWeight: "700",
  },
  addMoreButton: {
    minHeight: 45,
    borderRadius: 13,
    marginTop: 12,
    backgroundColor: UPT.navySoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  addMoreText: {
    marginLeft: 7,
    fontSize: 12,
    color: UPT.navy,
    fontWeight: "800",
  },
  privacyNote: {
    flexDirection: "row",
    padding: 14,
    borderRadius: 18,
    marginTop: 17,
    backgroundColor: UPT.mintSoft,
  },
  privacyIcon: {
    width: 35,
    height: 35,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    marginRight: 11,
  },
  privacyTextBox: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: 12,
    color: UPT.navy,
    fontWeight: "800",
  },
  privacyText: {
    fontSize: 11,
    color: UPT.muted,
    lineHeight: 17,
    marginTop: 4,
  },
  footer: {
    backgroundColor: UPT.white,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 7,
  },
  submitButton: {
    minHeight: 52,
    borderRadius: 17,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  submitButtonDisabled: {
    opacity: 0.43,
  },
  submitText: {
    color: UPT.white,
    fontSize: 14,
    fontWeight: "800",
  },
});
