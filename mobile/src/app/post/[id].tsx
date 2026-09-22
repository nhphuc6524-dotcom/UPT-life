import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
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

import {
  createComment,
  getPosts,
  toggleLike,
  type PostComment,
} from "../../services/api";
import { getCurrentUserId } from "../../services/auth";
type PostDetail = {
  id: number;
  content: string;
  privacy: "PUBLIC" | "FRIENDS";
  author: {
    id: number;
    fullName: string;
    studentId: string;
    major: string | null;
    className: string | null;
    avatarUrl: string | null;
    isOnline: boolean;
  };
  likes: number;
  comments: number;
  commentList: PostComment[];
  createdAt: string;
  updatedAt: string;
};

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  const diff = Math.floor(
    (now.getTime() - date.getTime()) / 1000
  );

  if (diff < 60) {
    return "Vừa xong";
  }

  if (diff < 3600) {
    return `${Math.floor(diff / 60)} phút trước`;
  }

  if (diff < 86400) {
    return `${Math.floor(diff / 3600)} giờ trước`;
  }

  return date.toLocaleDateString("vi-VN");
}

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams();

  const postId = Number(id);

  const [post, setPost] = useState<PostDetail | null>(
    null
  );

  const [loading, setLoading] = useState(true);

  const [commentText, setCommentText] = useState("");

  const [commentLoading, setCommentLoading] =
    useState(false);

  const [liked, setLiked] = useState(false);

  const [likes, setLikes] = useState(0);

  const loadPost = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `http://192.168.14.115:3000/api/posts/${postId}`
      );

      if (!response.ok) {
        throw new Error(
          `API Error: ${response.status}`
        );
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(
          result.message ||
            "Không thể lấy bài viết."
        );
      }

      const data: PostDetail = result.data;

      setPost(data);
      setLikes(data.likes);

      // Kiểm tra trạng thái like của user hiện tại
      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const posts = await getPosts(userId);

      const currentPost = posts.find(
        (item) => item.id === postId
      );

      if (currentPost) {
        setLiked(currentPost.liked);
      }

      if (currentPost) {
        setLiked(currentPost.liked);
      }
    } catch (error) {
      console.error(
        "Load post detail error:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể tải bài viết.",
        [
          {
            text: "Quay lại",
            onPress: () => router.back(),
          },
        ]
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (Number.isInteger(postId)) {
      loadPost();
    }
  }, [postId]);

  const handleLike = async () => {
  try {
    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    // Optimistic UI
    setLiked((current) => !current);

    setLikes((current) =>
      liked ? current - 1 : current + 1
    );

    const result = await toggleLike(
      postId,
      userId
    );

    setLiked(result.liked);
    setLikes(result.likes);
  } catch (error) {
    console.error("Like error:", error);

    await loadPost();

    Alert.alert(
      "Lỗi",
      "Không thể cập nhật lượt thích."
    );
  }
};

  const handleSendComment = async () => {
  const text = commentText.trim();

  if (!text) {
    return;
  }

  try {
    setCommentLoading(true);

    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    const newComment = await createComment(
      postId,
      text,
      userId
    );

    setPost((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        comments: current.comments + 1,
        commentList: [
          ...current.commentList,
          newComment,
        ],
      };
    });

    setCommentText("");
  } catch (error) {
    console.error(
      "Create comment error:",
      error
    );

    Alert.alert(
      "Lỗi",
      "Không thể gửi bình luận. Vui lòng thử lại."
    );
  } finally {
    setCommentLoading(false);
  }
};

  const handleShare = () => {
    Alert.alert(
      "Chia sẻ bài viết",
      "Bài viết đã được chia sẻ thành công!"
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={["top", "bottom"]}
      >
        <View style={styles.center}>
          <Text style={styles.loadingText}>
            Đang tải bài viết...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={["top", "bottom"]}
      >
        <View style={styles.center}>
          <Text style={styles.loadingText}>
            Không tìm thấy bài viết.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top", "bottom"]}
    >
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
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
            Bài viết
          </Text>

          <TouchableOpacity
            style={styles.headerMore}
            onPress={() =>
              Alert.alert(
                "Bài viết",
                "Bạn muốn thực hiện thao tác nào?",
                [
                  {
                    text: "Lưu bài viết",
                    onPress: () =>
                      Alert.alert(
                        "Đã lưu",
                        "Bài viết đã được lưu."
                      ),
                  },
                  {
                    text: "Báo cáo",
                    onPress: () =>
                      Alert.alert(
                        "Báo cáo",
                        "Cảm ơn bạn đã báo cáo bài viết."
                      ),
                  },
                  {
                    text: "Hủy",
                    style: "cancel",
                  },
                ]
              )
            }
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={22}
              color="#555"
            />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* POST */}
          <View style={styles.post}>
            {/* USER */}
            <View style={styles.postHeader}>
              <View style={styles.avatar}>
                <Ionicons
                  name="person"
                  size={24}
                  color="#777"
                />
              </View>

              <View style={styles.userInfo}>
                <Text style={styles.userName}>
                  {post.author.fullName}
                </Text>

                <Text style={styles.time}>
                  {formatTime(post.createdAt)} •{" "}
                  {post.author.major ||
                    "Sinh viên UPT"}
                </Text>
              </View>
            </View>

            {/* TEXT */}
            <Text style={styles.postText}>
              {post.content}
            </Text>

            {/* ACTIONS */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleLike}
              >
                <Ionicons
                  name={
                    liked
                      ? "heart"
                      : "heart-outline"
                  }
                  size={22}
                  color={
                    liked
                      ? "#EF4444"
                      : "#555"
                  }
                />

                <Text
                  style={[
                    styles.actionText,
                    liked &&
                      styles.likedText,
                  ]}
                >
                  {likes} lượt thích
                </Text>
              </TouchableOpacity>

              <View style={styles.actionButton}>
                <Ionicons
                  name="chatbubble-outline"
                  size={20}
                  color="#555"
                />

                <Text style={styles.actionText}>
                  {post.comments} bình luận
                </Text>
              </View>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleShare}
              >
                <Ionicons
                  name="share-social-outline"
                  size={20}
                  color="#555"
                />

                <Text style={styles.actionText}>
                  Chia sẻ
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* COMMENTS HEADER */}
          <View style={styles.commentHeader}>
            <Text style={styles.commentTitle}>
              Bình luận
            </Text>

            <Text style={styles.commentCount}>
              {post.comments}
            </Text>
          </View>

          {/* COMMENTS */}
          {post.commentList.length === 0 ? (
            <View style={styles.emptyComments}>
              <Ionicons
                name="chatbubble-outline"
                size={28}
                color="#BBB"
              />

              <Text style={styles.emptyText}>
                Chưa có bình luận nào.
              </Text>

              <Text
                style={styles.emptySubText}
              >
                Hãy là người đầu tiên bình luận.
              </Text>
            </View>
          ) : (
            post.commentList.map(
              (comment) => (
                <View
                  key={comment.id}
                  style={styles.comment}
                >
                  <View
                    style={
                      styles.commentAvatar
                    }
                  >
                    <Ionicons
                      name="person"
                      size={17}
                      color="#777"
                    />
                  </View>

                  <View
                    style={
                      styles.commentBody
                    }
                  >
                    <View
                      style={
                        styles.commentBubble
                      }
                    >
                      <Text
                        style={
                          styles.commentName
                        }
                      >
                        {comment.author.fullName}
                      </Text>

                      <Text
                        style={
                          styles.commentText
                        }
                      >
                        {comment.content}
                      </Text>
                    </View>

                    <Text
                      style={
                        styles.commentTime
                      }
                    >
                      {formatTime(
                        comment.createdAt
                      )}
                    </Text>

                    <View
                      style={
                        styles.commentActions
                      }
                    >
                      <TouchableOpacity>
                        <Text
                          style={
                            styles.commentAction
                          }
                        >
                          Thích
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          setCommentText(
                            `@${comment.author.fullName} `
                          )
                        }
                      >
                        <Text
                          style={
                            styles.commentAction
                          }
                        >
                          Trả lời
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )
            )
          )}

          <View style={styles.bottomSpace} />
        </ScrollView>

        {/* COMMENT INPUT */}
        <View style={styles.inputContainer}>
          <View style={styles.inputAvatar}>
            <Ionicons
              name="person"
              size={17}
              color="#777"
            />
          </View>

          <TextInput
            style={styles.input}
            value={commentText}
            onChangeText={setCommentText}
            placeholder="Viết bình luận..."
            placeholderTextColor="#999"
            multiline
            maxLength={300}
            editable={!commentLoading}
          />

          <TouchableOpacity
            style={[
              styles.sendButton,
              (!commentText.trim() ||
                commentLoading) &&
                styles.sendButtonDisabled,
            ]}
            activeOpacity={0.8}
            disabled={
              !commentText.trim() ||
              commentLoading
            }
            onPress={handleSendComment}
          >
            <Ionicons
              name={
                commentLoading
                  ? "hourglass-outline"
                  : "send"
              }
              size={18}
              color={
                commentText.trim() &&
                !commentLoading
                  ? "#fff"
                  : "#9CA3AF"
              }
            />
          </TouchableOpacity>
        </View>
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

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    fontSize: 14,
    color: "#777",
  },

  header: {
    height: 58,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
  },

  headerMore: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    paddingBottom: 20,
  },

  post: {
    backgroundColor: "#fff",
    padding: 16,
  },

  postHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  userInfo: {
    flex: 1,
  },

  userName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
  },

  time: {
    fontSize: 11,
    color: "#999",
    marginTop: 4,
  },

  postText: {
    fontSize: 15,
    color: "#333",
    lineHeight: 23,
    marginTop: 17,
  },

  actions: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#eee",
    marginTop: 18,
    paddingTop: 13,
  },

  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 20,
  },

  actionText: {
    fontSize: 12,
    color: "#555",
    marginLeft: 5,
  },

  likedText: {
    color: "#EF4444",
    fontWeight: "600",
  },

  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 15,
  },

  commentTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
  },

  commentCount: {
    minWidth: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    textAlignVertical: "center",
    marginLeft: 8,
    overflow: "hidden",
  },

  emptyComments: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 35,
  },

  emptyText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#777",
    marginTop: 10,
  },

  emptySubText: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },

  comment: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 15,
  },

  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },

  commentBody: {
    flex: 1,
  },

  commentBubble: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  commentName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#222",
  },

  commentText: {
    fontSize: 13,
    color: "#444",
    lineHeight: 19,
    marginTop: 3,
  },

  commentTime: {
    fontSize: 10,
    color: "#999",
    marginTop: 5,
    marginLeft: 5,
  },

  commentActions: {
    flexDirection: "row",
    marginTop: 5,
    marginLeft: 5,
  },

  commentAction: {
    fontSize: 11,
    fontWeight: "600",
    color: "#666",
    marginRight: 18,
  },

  bottomSpace: {
    height: 20,
  },

  inputContainer: {
    minHeight: 62,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  inputAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 90,
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 9,
    fontSize: 13,
    color: "#222",
  },

  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  sendButtonDisabled: {
    backgroundColor: "#E5E7EB",
  },
});