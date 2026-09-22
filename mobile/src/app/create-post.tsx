import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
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
import { createPost } from "../services/api";
import { getCurrentUserId } from "../services/auth";
const MAX_LENGTH = 500;

export default function CreatePostScreen() {
  const [content, setContent] = useState("");
  const [privacy, setPrivacy] = useState<"public" | "friends">(
    "public"
  );

  const handlePost = async () => {
  const text = content.trim();

  if (!text) {
    Alert.alert(
      "Chưa có nội dung",
      "Vui lòng nhập nội dung bài viết."
    );
    return;
  }

  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    const post = await createPost(
      {
        content: text,
        privacy:
          privacy === "public"
            ? "PUBLIC"
            : "FRIENDS",
      },
      userId
    );

    Alert.alert(
      "Đăng bài thành công 🎉",
      "Bài viết của bạn đã được lưu.",
      [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]
    );

    console.log("Created post:", post);
  } catch (error) {
    console.error("Create post error:", error);

    Alert.alert(
      "Đăng bài thất bại",
      "Không thể kết nối đến máy chủ. Vui lòng thử lại."
    );
  }
};

  const remaining = MAX_LENGTH - content.length;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={
          Platform.OS === "ios" ? "padding" : undefined
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#222"
            />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>
            Tạo bài viết
          </Text>

          <TouchableOpacity
            style={[
              styles.postButton,
              !content.trim() && styles.postButtonDisabled,
            ]}
            activeOpacity={0.8}
            onPress={handlePost}
          >
            <Text
              style={[
                styles.postButtonText,
                !content.trim() &&
                  styles.postButtonTextDisabled,
              ]}
            >
              Đăng
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* USER */}
          <View style={styles.userSection}>
            <View style={styles.avatar}>
              <Ionicons
                name="person"
                size={25}
                color="#777"
              />
            </View>

            <View style={styles.userInfo}>
              <Text style={styles.userName}>
                Nguyễn Hoàng Phúc
              </Text>

              <Text style={styles.studentInfo}>
                SV20220001 • Công nghệ thông tin
              </Text>
            </View>
          </View>

          {/* PRIVACY */}
          <TouchableOpacity
            style={styles.privacyButton}
            activeOpacity={0.7}
            onPress={() => {
              setPrivacy(
                privacy === "public"
                  ? "friends"
                  : "public"
              );
            }}
          >
            <Ionicons
              name={
                privacy === "public"
                  ? "globe-outline"
                  : "people-outline"
              }
              size={17}
              color="#555"
            />

            <Text style={styles.privacyText}>
              {privacy === "public"
                ? "Công khai"
                : "Bạn bè"}
            </Text>

            <Ionicons
              name="chevron-down"
              size={16}
              color="#777"
            />
          </TouchableOpacity>

          {/* TEXT INPUT */}
          <TextInput
            style={styles.input}
            placeholder="Bạn đang nghĩ gì?"
            placeholderTextColor="#9CA3AF"
            multiline
            maxLength={MAX_LENGTH}
            value={content}
            onChangeText={setContent}
            textAlignVertical="top"
            autoFocus
          />

          {/* CHARACTER COUNT */}
          <Text
            style={[
              styles.characterCount,
              remaining < 50 &&
                styles.characterCountWarning,
            ]}
          >
            {content.length}/{MAX_LENGTH}
          </Text>

          {/* ADD TO POST */}
          <View style={styles.addSection}>
            <Text style={styles.addTitle}>
              Thêm vào bài viết
            </Text>

            <View style={styles.addOptions}>
              {/* PHOTO */}
              <TouchableOpacity
                style={styles.addOption}
                activeOpacity={0.7}
                onPress={() =>
                  Alert.alert(
                    "Thêm ảnh",
                    "Tính năng chọn ảnh sẽ được thêm ở bước tiếp theo."
                  )
                }
              >
                <View
                  style={[
                    styles.addIcon,
                    styles.photoIcon,
                  ]}
                >
                  <Ionicons
                    name="image-outline"
                    size={24}
                    color="#16A34A"
                  />
                </View>

                <Text style={styles.addText}>
                  Ảnh
                </Text>
              </TouchableOpacity>

              {/* LOCATION */}
              <TouchableOpacity
                style={styles.addOption}
                activeOpacity={0.7}
                onPress={() =>
                  Alert.alert(
                    "Vị trí",
                    "Tính năng thêm vị trí sẽ được phát triển sau."
                  )
                }
              >
                <View
                  style={[
                    styles.addIcon,
                    styles.locationIcon,
                  ]}
                >
                  <Ionicons
                    name="location-outline"
                    size={24}
                    color="#EF4444"
                  />
                </View>

                <Text style={styles.addText}>
                  Vị trí
                </Text>
              </TouchableOpacity>

              {/* EVENT */}
              <TouchableOpacity
                style={styles.addOption}
                activeOpacity={0.7}
                onPress={() =>
                  Alert.alert(
                    "Sự kiện",
                    "Tính năng gắn sự kiện sẽ được phát triển sau."
                  )
                }
              >
                <View
                  style={[
                    styles.addIcon,
                    styles.eventIcon,
                  ]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={24}
                    color="#2563EB"
                  />
                </View>

                <Text style={styles.addText}>
                  Sự kiện
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* INFO */}
          <View style={styles.infoBox}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#2563EB"
            />

            <Text style={styles.infoText}>
              Hãy chia sẻ những nội dung tích cực,
              hữu ích và phù hợp với cộng đồng sinh
              viên UPT.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  keyboard: {
    flex: 1,
  },

  header: {
    height: 60,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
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
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
  },

  postButton: {
    minWidth: 62,
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 18,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },

  postButtonDisabled: {
    backgroundColor: "#E5E7EB",
  },

  postButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },

  postButtonTextDisabled: {
    color: "#9CA3AF",
  },

  content: {
    padding: 16,
    paddingBottom: 40,
  },

  /* USER */

  userSection: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  userInfo: {
    flex: 1,
  },

  userName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
  },

  studentInfo: {
    fontSize: 11,
    color: "#888",
    marginTop: 4,
  },

  /* PRIVACY */

  privacyButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E5E7EB",
    borderRadius: 15,
    paddingHorizontal: 10,
    height: 30,
    marginTop: 12,
  },

  privacyText: {
    fontSize: 12,
    color: "#555",
    marginHorizontal: 5,
    fontWeight: "600",
  },

  /* INPUT */

  input: {
    backgroundColor: "#fff",
    borderRadius: 14,
    minHeight: 180,
    marginTop: 16,
    padding: 16,
    fontSize: 16,
    lineHeight: 24,
    color: "#222",
  },

  characterCount: {
    textAlign: "right",
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 7,
  },

  characterCountWarning: {
    color: "#EF4444",
  },

  /* ADD */

  addSection: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    marginTop: 18,
  },

  addTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
    marginBottom: 14,
  },

  addOptions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  addOption: {
    flexDirection: "row",
    alignItems: "center",
    width: "31%",
  },

  addIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  photoIcon: {
    backgroundColor: "#DCFCE7",
  },

  locationIcon: {
    backgroundColor: "#FEE2E2",
  },

  eventIcon: {
    backgroundColor: "#DBEAFE",
  },

  addText: {
    fontSize: 12,
    color: "#555",
    marginLeft: 7,
    fontWeight: "600",
  },

  /* INFO */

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
    color: "#4B5563",
    lineHeight: 18,
    marginLeft: 8,
  },
});