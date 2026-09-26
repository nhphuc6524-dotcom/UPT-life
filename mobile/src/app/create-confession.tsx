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
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "../constants/colors";

const MAX_IMAGES = 10;
const MAX_CONTENT_LENGTH = 2000;

type SelectedImage = {
  uri: string;
  name?: string;
  type?: string;
};

export default function CreateConfessionScreen() {
  const [content, setContent] = useState("");
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [posting, setPosting] = useState(false);

  // ============================================================
  // CHỌN NHIỀU ẢNH
  // ============================================================

  const handlePickImages = async () => {
    try {
      if (images.length >= MAX_IMAGES) {
        Alert.alert(
          "Đã đạt giới hạn",
          `Bạn chỉ có thể chọn tối đa ${MAX_IMAGES} ảnh cho một confession.`
        );
        return;
      }

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Cần quyền truy cập",
          "Vui lòng cho phép UPT Life truy cập thư viện ảnh để chọn ảnh."
        );
        return;
      }

      const remaining = MAX_IMAGES - images.length;

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          quality: 0.8,
        });

      if (result.canceled) {
        return;
      }

      const selectedImages: SelectedImage[] =
        result.assets.map((asset) => ({
          uri: asset.uri,
          name: asset.fileName || undefined,
          type: asset.mimeType || "image/jpeg",
        }));

      setImages((current) => [
        ...current,
        ...selectedImages,
      ]);
    } catch (error) {
      console.error(
        "PICK CONFESSION IMAGES ERROR:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể chọn ảnh. Vui lòng thử lại."
      );
    }
  };

  // ============================================================
  // XÓA ẢNH
  // ============================================================

  const handleRemoveImage = (index: number) => {
    setImages((current) =>
      current.filter((_, imageIndex) => imageIndex !== index)
    );
  };

  // ============================================================
  // ĐĂNG CONFESSION
  // ============================================================

  const handleSubmit = async () => {
    const trimmedContent = content.trim();

    if (!trimmedContent && images.length === 0) {
      Alert.alert(
        "Chưa có nội dung",
        "Vui lòng viết confession hoặc thêm ít nhất một ảnh."
      );
      return;
    }

    if (trimmedContent.length > MAX_CONTENT_LENGTH) {
      Alert.alert(
        "Nội dung quá dài",
        `Confession không được vượt quá ${MAX_CONTENT_LENGTH} ký tự.`
      );
      return;
    }

    try {
      setPosting(true);

      /*
       * ==========================================================
       * TODO BACKEND
       * ==========================================================
       *
       * Khi API confession đã được tạo, gọi API ở đây.
       *
       * Ví dụ:
       *
       * const token = await getAuthToken();
       *
       * await createAnonymousConfession(
       *   {
       *     content: trimmedContent,
       *     images,
       *   },
       *   token
       * );
       *
       * Backend phải đảm bảo response KHÔNG trả:
       * - fullName
       * - studentId
       * - email
       * - avatarUrl
       *
       * và bài viết hiển thị authorName = "Ẩn danh".
       */

      await new Promise((resolve) =>
        setTimeout(resolve, 700)
      );

      Alert.alert(
        "Đăng thành công",
        "Confession của bạn đã được gửi ở chế độ ẩn danh.",
        [
          {
            text: "OK",
            onPress: () => {
              setContent("");
              setImages([]);
              router.back();
            },
          },
        ]
      );
    } catch (error) {
      console.error(
        "CREATE CONFESSION ERROR:",
        error
      );

      Alert.alert(
        "Không thể đăng",
        error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi khi đăng confession."
      );
    } finally {
      setPosting(false);
    }
  };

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

      <SafeAreaView
        style={styles.container}
        edges={["top", "bottom"]}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : undefined
          }
        >
          {/* HEADER */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerButton}
              activeOpacity={0.7}
              disabled={posting}
              onPress={() => router.back()}
            >
              <Ionicons
                name="arrow-back"
                size={23}
                color={COLORS.text}
              />
            </TouchableOpacity>

            <View style={styles.headerTitleBox}>
              <Text style={styles.headerTitle}>
                Confessions
              </Text>

              <Text style={styles.headerSubtitle}>
                Chia sẻ ẩn danh
              </Text>
            </View>

            <View style={styles.headerRight}>
              <Ionicons
                name="shield-checkmark"
                size={22}
                color={COLORS.primary}
              />
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {/* PRIVACY BANNER */}
            <View style={styles.privacyCard}>
              <View style={styles.privacyIcon}>
                <Ionicons
                  name="lock-closed"
                  size={24}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.privacyContent}>
                <Text style={styles.privacyTitle}>
                  Đăng bài ẩn danh
                </Text>

                <Text style={styles.privacyText}>
                  Tên, mã sinh viên, email và ảnh đại diện
                  của bạn sẽ không được hiển thị trên
                  confession.
                </Text>
              </View>
            </View>

            {/* COMPOSER */}
            <View style={styles.card}>
              <View style={styles.composerHeader}>
                <View style={styles.anonymousAvatar}>
                  <Ionicons
                    name="person"
                    size={22}
                    color={COLORS.primary}
                  />
                </View>

                <View style={styles.anonymousInfo}>
                  <Text style={styles.anonymousName}>
                    Sinh viên ẩn danh
                  </Text>

                  <View style={styles.privateRow}>
                    <Ionicons
                      name="lock-closed"
                      size={11}
                      color={COLORS.textLight}
                    />

                    <Text style={styles.privateText}>
                      Chỉ hiển thị "Ẩn danh"
                    </Text>
                  </View>
                </View>
              </View>

              <TextInput
                value={content}
                onChangeText={setContent}
                placeholder="Bạn đang muốn chia sẻ điều gì?"
                placeholderTextColor={COLORS.textLight}
                multiline
                maxLength={MAX_CONTENT_LENGTH}
                textAlignVertical="top"
                editable={!posting}
                style={[
                  styles.contentInput,
                  posting && styles.disabledInput,
                ]}
              />

              <View style={styles.inputFooter}>
                <Text style={styles.counter}>
                  {content.length}/{MAX_CONTENT_LENGTH}
                </Text>
              </View>
            </View>

            {/* IMAGE */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Hình ảnh
              </Text>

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

                  <Text style={styles.imagePickerTitle}>
                    Thêm hình ảnh
                  </Text>

                  <Text style={styles.imagePickerText}>
                    Có thể chọn nhiều ảnh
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
                          source={{ uri: image.uri }}
                          style={styles.previewImage}
                        />

                        <TouchableOpacity
                          style={styles.removeImageButton}
                          activeOpacity={0.8}
                          disabled={posting}
                          onPress={() =>
                            handleRemoveImage(index)
                          }
                        >
                          <Ionicons
                            name="close"
                            size={16}
                            color={COLORS.white}
                          />
                        </TouchableOpacity>

                        {index === 0 && (
                          <View style={styles.mainImageBadge}>
                            <Text
                              style={styles.mainImageText}
                            >
                              Ảnh đầu
                            </Text>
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
                        name="add"
                        size={20}
                        color={COLORS.primary}
                      />

                      <Text style={styles.addMoreText}>
                        Thêm ảnh
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>

            {/* PRIVACY INFORMATION */}
            <View style={styles.securityCard}>
              <View style={styles.securityIcon}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={22}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.securityContent}>
                <Text style={styles.securityTitle}>
                  Quyền riêng tư
                </Text>

                <Text style={styles.securityText}>
                  Confession được hiển thị dưới tên
                  "Ẩn danh". Không hiển thị thông tin
                  cá nhân của người đăng cho sinh viên
                  khác.
                </Text>
              </View>
            </View>

            {/* RULES */}
            <View style={styles.rulesCard}>
              <View style={styles.rulesHeader}>
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color={COLORS.primary}
                />

                <Text style={styles.rulesTitle}>
                  Lưu ý khi đăng confession
                </Text>
              </View>

              <View style={styles.ruleRow}>
                <View style={styles.ruleDot} />

                <Text style={styles.ruleText}>
                  Không đăng thông tin cá nhân của người khác.
                </Text>
              </View>

              <View style={styles.ruleRow}>
                <View style={styles.ruleDot} />

                <Text style={styles.ruleText}>
                  Không đăng nội dung xúc phạm hoặc đe dọa.
                </Text>
              </View>

              <View style={styles.ruleRow}>
                <View style={styles.ruleDot} />

                <Text style={styles.ruleText}>
                  Hình ảnh đăng lên vẫn phải tuân thủ quy định
                  của trường.
                </Text>
              </View>
            </View>

            {/* SUBMIT */}
            <TouchableOpacity
              style={[
                styles.submitButton,
                posting && styles.submitButtonDisabled,
              ]}
              activeOpacity={0.8}
              disabled={posting}
              onPress={handleSubmit}
            >
              {posting ? (
                <>
                  <ActivityIndicator
                    size="small"
                    color={COLORS.white}
                  />

                  <Text style={styles.submitText}>
                    Đang đăng...
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons
                    name="paper-plane-outline"
                    size={20}
                    color={COLORS.white}
                  />

                  <Text style={styles.submitText}>
                    Đăng confession ẩn danh
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              activeOpacity={0.7}
              disabled={posting}
              onPress={() => router.back()}
            >
              <Text style={styles.cancelText}>
                Hủy
              </Text>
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
  flex: {
    flex: 1,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // ============================================================
  // HEADER
  // ============================================================

  header: {
    height: 64,
    backgroundColor: COLORS.white,

    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 12,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  headerButton: {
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

  headerSubtitle: {
    marginTop: 2,
    fontSize: 10,
    color: COLORS.textSecondary,
  },

  headerRight: {
    width: 42,
    height: 42,

    alignItems: "center",
    justifyContent: "center",
  },

  // ============================================================
  // CONTENT
  // ============================================================

  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },

  // ============================================================
  // PRIVACY CARD
  // ============================================================

  privacyCard: {
    flexDirection: "row",
    alignItems: "center",

    backgroundColor: COLORS.primaryLight,

    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#C7D2FE",

    padding: 14,
    marginBottom: 12,
  },

  privacyIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,

    backgroundColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    marginRight: 11,
  },

  privacyContent: {
    flex: 1,
  },

  privacyTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.primary,
  },

  privacyText: {
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textSecondary,

    marginTop: 4,
  },

  // ============================================================
  // CARD
  // ============================================================

  card: {
    backgroundColor: COLORS.white,

    borderRadius: 18,

    padding: 16,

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

  // ============================================================
  // COMPOSER
  // ============================================================

  composerHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  anonymousAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,

    backgroundColor: COLORS.primaryLight,

    alignItems: "center",
    justifyContent: "center",
  },

  anonymousInfo: {
    flex: 1,
    marginLeft: 11,
  },

  anonymousName: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
  },

  privateRow: {
    flexDirection: "row",
    alignItems: "center",

    marginTop: 4,
  },

  privateText: {
    marginLeft: 4,

    fontSize: 10,
    color: COLORS.textLight,
  },

  contentInput: {
    minHeight: 150,

    marginTop: 16,

    fontSize: 15,
    lineHeight: 23,

    color: COLORS.text,

    padding: 0,
  },

  disabledInput: {
    opacity: 0.6,
  },

  inputFooter: {
    alignItems: "flex-end",

    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",

    paddingTop: 8,
  },

  counter: {
    fontSize: 10,
    color: COLORS.textLight,
  },

  // ============================================================
  // SECTION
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

  // ============================================================
  // IMAGE CARD
  // ============================================================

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

  // ============================================================
  // IMAGE GRID
  // ============================================================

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
  // SECURITY
  // ============================================================

  securityCard: {
    flexDirection: "row",
    alignItems: "flex-start",

    backgroundColor: "#F0FDF4",

    borderRadius: 15,

    borderWidth: 1,
    borderColor: "#BBF7D0",

    padding: 13,

    marginTop: 14,
  },

  securityIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,

    backgroundColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    marginRight: 10,
  },

  securityContent: {
    flex: 1,
  },

  securityTitle: {
    fontSize: 12,
    fontWeight: "800",

    color: "#15803D",
  },

  securityText: {
    fontSize: 11,
    lineHeight: 17,

    color: "#4B5563",

    marginTop: 4,
  },

  // ============================================================
  // RULES
  // ============================================================

  rulesCard: {
    backgroundColor: COLORS.white,

    borderRadius: 16,

    borderWidth: 1,
    borderColor: COLORS.border,

    padding: 14,

    marginTop: 12,
  },

  rulesHeader: {
    flexDirection: "row",
    alignItems: "center",

    marginBottom: 10,
  },

  rulesTitle: {
    marginLeft: 7,

    fontSize: 12,
    fontWeight: "800",

    color: COLORS.text,
  },

  ruleRow: {
    flexDirection: "row",
    alignItems: "flex-start",

    marginTop: 7,
  },

  ruleDot: {
    width: 5,
    height: 5,
    borderRadius: 3,

    backgroundColor: COLORS.primary,

    marginTop: 6,
    marginRight: 8,
  },

  ruleText: {
    flex: 1,

    fontSize: 10,
    lineHeight: 16,

    color: COLORS.textSecondary,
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
    opacity: 0.7,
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