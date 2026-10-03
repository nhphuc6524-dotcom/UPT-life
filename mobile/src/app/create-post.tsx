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

import { COLORS } from "../constants/colors";

import { API_URL, createPost, uploadPostImages } from "../services/api";

import { AuthUser, getCurrentUser, getCurrentUserId } from "../services/auth";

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

  // ============================================================

  // UI

  // ============================================================

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* ================================================== */}

          {/* HEADER */}

          {/* ================================================== */}

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              disabled={posting}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.text} />
            </TouchableOpacity>

            <View style={styles.headerTitleBox}>
              <Text style={styles.headerTitle}>Tạo bài viết</Text>
            </View>

            <TouchableOpacity
              style={[
                styles.postButton,

                (!canPost || posting) && styles.postButtonDisabled,
              ]}
              activeOpacity={0.8}
              disabled={!canPost || posting}
              onPress={handlePost}
            >
              {posting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text
                  style={[
                    styles.postButtonText,

                    !canPost && styles.postButtonTextDisabled,
                  ]}
                >
                  Đăng
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {/* ================================================== */}

            {/* USER */}

            {/* ================================================== */}

            <View style={styles.userSection}>
              <View style={styles.avatar}>
                {user?.avatarUrl ? (
                  <Image
                    source={{
                      uri: `${API_URL}${user.avatarUrl}`,
                    }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Ionicons
                    name="person"
                    size={22}
                    color={COLORS.textSecondary}
                  />
                )}
              </View>

              <View style={styles.userInfo}>
                <Text style={styles.userName}>
                  {loadingUser
                    ? "Đang tải..."
                    : user?.fullName || "Sinh viên UPT"}
                </Text>

                <Text style={styles.studentInfo}>
                  {user?.studentId
                    ? `${user.studentId}${user.major ? ` • ${user.major}` : ""}`
                    : "Sinh viên UPT"}
                </Text>
              </View>
            </View>

            {/* ================================================== */}

            {/* CONTENT */}

            {/* ================================================== */}

            <View style={styles.textCard}>
              <TextInput
                style={styles.input}
                placeholder="Bạn đang nghĩ gì?"
                placeholderTextColor={COLORS.textLight}
                multiline
                maxLength={MAX_LENGTH}
                value={content}
                onChangeText={setContent}
                textAlignVertical="top"
                editable={!posting}
                autoFocus
              />

              <View style={styles.inputFooter}>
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

            {/* ================================================== */}

            {/* IMAGE */}

            {/* ================================================== */}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Hình ảnh</Text>

              <Text style={styles.imageLimit}>
                {images.length}/{MAX_IMAGES}
              </Text>
            </View>

            <View style={styles.imageCard}>
              {images.length === 0 ? (
                <TouchableOpacity
                  style={styles.imagePicker}
                  activeOpacity={0.75}
                  disabled={posting}
                  onPress={handlePickImages}
                >
                  <View style={styles.imagePickerIcon}>
                    <Ionicons
                      name="images-outline"
                      size={28}
                      color={COLORS.primary}
                    />
                  </View>

                  <Text style={styles.imagePickerTitle}>Thêm hình ảnh</Text>

                  <Text style={styles.imagePickerText}>
                    Có thể chọn nhiều ảnh, tối đa {MAX_IMAGES} ảnh
                  </Text>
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
                          source={{
                            uri: image.uri,
                          }}
                          style={styles.previewImage}
                        />

                        <TouchableOpacity
                          style={styles.removeImageButton}
                          activeOpacity={0.8}
                          disabled={posting}
                          onPress={() => handleRemoveImage(index)}
                        >
                          <Ionicons
                            name="close"
                            size={16}
                            color={COLORS.white}
                          />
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
                      <Ionicons name="add" size={20} color={COLORS.primary} />

                      <Text style={styles.addMoreText}>Thêm ảnh</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>

            {/* ================================================== */}

            {/* INFO */}

            {/* ================================================== */}

            <View style={styles.infoBox}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={COLORS.primary}
              />

              <Text style={styles.infoText}>
                Hãy chia sẻ những nội dung tích cực, hữu ích và phù hợp với cộng
                đồng sinh viên UPT.
              </Text>
            </View>

            {/* ================================================== */}

            {/* SUBMIT */}

            {/* ================================================== */}

            <TouchableOpacity
              style={[
                styles.submitButton,

                (!canPost || posting) && styles.submitButtonDisabled,
              ]}
              activeOpacity={0.8}
              disabled={!canPost || posting}
              onPress={handlePost}
            >
              {posting ? (
                <>
                  <ActivityIndicator size="small" color={COLORS.white} />

                  <Text style={styles.submitText}>Đang đăng...</Text>
                </>
              ) : (
                <>
                  <Ionicons
                    name="paper-plane-outline"
                    size={20}
                    color={COLORS.white}
                  />

                  <Text style={styles.submitText}>Đăng bài viết</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              activeOpacity={0.7}
              disabled={posting}
              onPress={() => router.back()}
            >
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

// ============================================================

// STYLES

// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,

    backgroundColor: COLORS.background,
  },

  keyboard: {
    flex: 1,
  },

  // ============================================================

  // HEADER

  // ============================================================

  header: {
    height: 64,

    backgroundColor: COLORS.white,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    paddingHorizontal: 12,

    borderBottomWidth: 1,

    borderBottomColor: COLORS.border,

    shadowColor: "#000",

    shadowOffset: {
      width: 0,

      height: 2,
    },

    shadowOpacity: 0.04,

    shadowRadius: 5,

    elevation: 2,
  },

  backButton: {
    width: 42,

    height: 42,

    borderRadius: 21,

    backgroundColor: COLORS.primaryLight,

    alignItems: "center",

    justifyContent: "center",
  },

  headerTitleBox: {
    flex: 1,

    alignItems: "center",
  },

  headerTitle: {
    fontSize: 17,

    fontWeight: "800",

    color: COLORS.text,
  },

  postButton: {
    minWidth: 62,

    height: 36,

    paddingHorizontal: 15,

    borderRadius: 18,

    backgroundColor: COLORS.primary,

    alignItems: "center",

    justifyContent: "center",
  },

  postButtonDisabled: {
    backgroundColor: COLORS.border,
  },

  postButtonText: {
    color: COLORS.white,

    fontSize: 14,

    fontWeight: "700",
  },

  postButtonTextDisabled: {
    color: COLORS.textLight,
  },

  // ============================================================

  // CONTENT

  // ============================================================

  content: {
    paddingHorizontal: 16,

    paddingTop: 14,

    paddingBottom: 40,
  },

  // ============================================================

  // USER

  // ============================================================

  userSection: {
    flexDirection: "row",

    alignItems: "center",
  },

  avatar: {
    width: 48,

    height: 48,

    borderRadius: 24,

    backgroundColor: COLORS.border,

    alignItems: "center",

    justifyContent: "center",

    marginRight: 12,

    overflow: "hidden",
  },

  avatarImage: {
    width: 48,

    height: 48,

    borderRadius: 24,
  },

  userInfo: {
    flex: 1,
  },

  userName: {
    fontSize: 15,

    fontWeight: "700",

    color: COLORS.text,
  },

  studentInfo: {
    fontSize: 11,

    color: COLORS.textSecondary,

    marginTop: 4,
  },

  // ============================================================

  // TEXT

  // ============================================================

  textCard: {
    backgroundColor: COLORS.white,

    borderRadius: 18,

    padding: 16,

    marginTop: 14,

    borderWidth: 1,

    borderColor: COLORS.border,

    shadowColor: "#000",

    shadowOffset: {
      width: 0,

      height: 2,
    },

    shadowOpacity: 0.03,

    shadowRadius: 6,

    elevation: 1,
  },

  input: {
    minHeight: 170,

    padding: 0,

    fontSize: 16,

    lineHeight: 24,

    color: COLORS.text,
  },

  inputFooter: {
    alignItems: "flex-end",

    borderTopWidth: 1,

    borderTopColor: "#F0F1F3",

    paddingTop: 8,
  },

  characterCount: {
    fontSize: 11,

    color: COLORS.textLight,
  },

  characterCountWarning: {
    color: COLORS.red,
  },

  // ============================================================

  // IMAGE

  // ============================================================

  sectionHeader: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    marginTop: 20,

    marginBottom: 10,
  },

  sectionTitle: {
    fontSize: 16,

    fontWeight: "800",

    color: COLORS.text,
  },

  imageLimit: {
    fontSize: 11,

    color: COLORS.textSecondary,
  },

  imageCard: {
    backgroundColor: COLORS.white,

    borderRadius: 18,

    padding: 14,

    borderWidth: 1,

    borderColor: COLORS.border,

    shadowColor: "#000",

    shadowOffset: {
      width: 0,

      height: 1,
    },

    shadowOpacity: 0.03,

    shadowRadius: 5,

    elevation: 1,
  },

  imagePicker: {
    minHeight: 150,

    borderRadius: 14,

    borderWidth: 1.5,

    borderColor: "#C7D2FE",

    borderStyle: "dashed",

    backgroundColor: COLORS.primaryLight,

    alignItems: "center",

    justifyContent: "center",
  },

  imagePickerIcon: {
    width: 55,

    height: 55,

    borderRadius: 18,

    backgroundColor: COLORS.white,

    alignItems: "center",

    justifyContent: "center",

    marginBottom: 9,
  },

  imagePickerTitle: {
    fontSize: 14,

    fontWeight: "800",

    color: COLORS.primary,
  },

  imagePickerText: {
    fontSize: 11,

    color: COLORS.textSecondary,

    marginTop: 4,
  },

  imageGrid: {
    flexDirection: "row",

    flexWrap: "wrap",

    gap: 8,
  },

  imageItem: {
    width: "31.8%",

    aspectRatio: 1,

    borderRadius: 13,

    overflow: "hidden",

    backgroundColor: "#F1F3F5",

    position: "relative",
  },

  previewImage: {
    width: "100%",

    height: "100%",
  },

  removeImageButton: {
    position: "absolute",

    top: 6,

    right: 6,

    width: 27,

    height: 27,

    borderRadius: 14,

    backgroundColor: "rgba(0,0,0,0.65)",

    alignItems: "center",

    justifyContent: "center",
  },

  mainImageBadge: {
    position: "absolute",

    left: 6,

    bottom: 6,

    backgroundColor: COLORS.primary,

    borderRadius: 7,

    paddingHorizontal: 7,

    paddingVertical: 4,
  },

  mainImageText: {
    color: COLORS.white,

    fontSize: 9,

    fontWeight: "700",
  },

  addMoreButton: {
    height: 43,

    borderRadius: 11,

    backgroundColor: COLORS.primaryLight,

    marginTop: 10,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",
  },

  addMoreText: {
    marginLeft: 6,

    fontSize: 12,

    fontWeight: "700",

    color: COLORS.primary,
  },

  // ============================================================

  // INFO

  // ============================================================

  infoBox: {
    flexDirection: "row",

    backgroundColor: "#EFF6FF",

    borderRadius: 12,

    padding: 13,

    marginTop: 18,
  },

  infoText: {
    flex: 1,

    fontSize: 12,

    color: COLORS.textSecondary,

    lineHeight: 18,

    marginLeft: 8,
  },

  // ============================================================

  // SUBMIT

  // ============================================================

  submitButton: {
    height: 51,

    borderRadius: 14,

    backgroundColor: COLORS.primary,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 8,

    marginTop: 20,

    shadowColor: COLORS.primary,

    shadowOffset: {
      width: 0,

      height: 4,
    },

    shadowOpacity: 0.2,

    shadowRadius: 7,

    elevation: 3,
  },

  submitButtonDisabled: {
    opacity: 0.55,
  },

  submitText: {
    color: COLORS.white,

    fontSize: 14,

    fontWeight: "800",
  },

  cancelButton: {
    height: 48,

    alignItems: "center",

    justifyContent: "center",
  },

  cancelText: {
    color: COLORS.textSecondary,

    fontSize: 13,

    fontWeight: "600",
  },
});
