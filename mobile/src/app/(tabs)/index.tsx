
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Post as ApiPost,
  createComment,
  getNotifications,
  getPosts,
  toggleLike,
} from "../../services/api";

import { getCurrentUserId } from "../../services/auth";
import { showLocalNotification } from "../../services/notifications";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const isSmallScreen = SCREEN_WIDTH < 380;

type Post = {
  id: number;
  name: string;
  time: string;
  major: string;
  text: string;
  likes: number;
  comments: number;
  avatarColor: string;
  liked: boolean;
};

const avatarColors = [
  "#E5E7EB",
  "#EDE9FE",
  "#DCFCE7",
  "#FCE7F3",
  "#FEF3C7",
  "#CFFAFE",
];

function formatTime(dateString: string) {
  const createdAt = new Date(dateString);
  const now = new Date();

  const diffMs = now.getTime() - createdAt.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes < 1) {
    return "Vừa xong";
  }

  if (diffMinutes < 60) {
    return `${diffMinutes} phút trước`;
  }

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours} giờ trước`;
  }

  const diffDays = Math.floor(diffHours / 24);

  if (diffDays < 7) {
    return `${diffDays} ngày trước`;
  }

  return createdAt.toLocaleDateString("vi-VN");
}

function mapApiPost(post: ApiPost, index: number): Post {
  return {
    id: post.id,
    name: post.author?.fullName || "Sinh viên UPT",
    time: formatTime(post.createdAt),
    major: post.author?.major || "Sinh viên UPT",
    text: post.content,
    likes: post.likes,
    comments: post.comments,
    avatarColor: avatarColors[index % avatarColors.length],
    liked: post.liked,
  };
}

export default function HomeScreen() {
  const [unreadCount, setUnreadCount] = useState(0);

  const [posts, setPosts] = useState<Post[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [commentVisible, setCommentVisible] =
    useState<number | null>(null);

  // Comment
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] =
    useState(false);

  const [sharedPosts, setSharedPosts] =
    useState<number[]>([]);

    const loadUnreadNotifications = useCallback(async () => {
      try {
        const userId = await getCurrentUserId();

        if (!userId) {
          setUnreadCount(0);
          return;
        }

        const result = await getNotifications(userId);
        setUnreadCount(result.unreadCount);
      } catch (error) {
        console.error("Không thể lấy số thông báo chưa đọc:", error);
      }
    }, []);
    useEffect(() => {
      loadUnreadNotifications();

      const interval = setInterval(() => {
        loadUnreadNotifications();
      }, 4000);

      return () => clearInterval(interval);
    }, [loadUnreadNotifications]);
  // =========================
  // LOAD POSTS FROM API
  // =========================
const loadPosts = async () => {
  try {
    setLoading(true);
    setError("");

    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    const data = await getPosts(userId);

    const formattedPosts = data.map((post, index) =>
      mapApiPost(post, index)
    );

    setPosts(formattedPosts);
  } catch (error) {
    console.error("Load posts error:", error);
    setError("Không thể tải bảng tin.");
  } finally {
    setLoading(false);
  }
};

  useFocusEffect(
  useCallback(() => {
    loadPosts();
  }, [])
);

  // =========================
  // LIKE
  // =========================
const handleLike = async (postId: number) => {
  try {
    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post.id !== postId) {
          return post;
        }

        return {
          ...post,
          liked: !post.liked,
          likes: post.liked
            ? post.likes - 1
            : post.likes + 1,
        };
      })
    );

    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    const result = await toggleLike(
      postId,
      userId
    );

    setPosts((currentPosts) =>
      currentPosts.map((post) =>
        post.id === postId
          ? {
              ...post,
              liked: result.liked,
              likes: result.likes,
            }
          : post
      )
    );
  } catch (error) {
    console.error("Like error:", error);

    await loadPosts();

    Alert.alert(
      "Lỗi",
      "Không thể cập nhật lượt thích. Vui lòng thử lại."
    );
  }
};

  // =========================
  // COMMENT
  // =========================
  const handleComment = (postId: number) => {
    setCommentVisible((current) =>
      current === postId ? null : postId
    );
  };

  const handleSubmitComment = async (
  postId: number
) => {
  const text = commentText.trim();

  if (!text) {
    Alert.alert(
      "Chưa có nội dung",
      "Vui lòng nhập bình luận."
    );
    return;
  }

  try {
    setCommentLoading(true);

    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    const comment = await createComment(
      postId,
      text,
      userId
    );

    setPosts((currentPosts) =>
      currentPosts.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: post.comments + 1,
            }
          : post
      )
    );

    setCommentText("");

    console.log(
      "Created comment:",
      comment
    );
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

  // =========================
  // SHARE
  // =========================
  const handleShare = (postId: number) => {
    setSharedPosts((current) =>
      current.includes(postId)
        ? current
        : [...current, postId]
    );

    Alert.alert(
      "Chia sẻ bài viết",
      "Bài viết đã được chia sẻ thành công!"
    );
  };

  // =========================
  // POST MENU
  // =========================
  const handlePostMenu = () => {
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
          text: "Ẩn bài viết",
          onPress: () =>
            Alert.alert(
              "Đã ẩn",
              "Bài viết sẽ không hiển thị trong bảng tin."
            ),
        },
        {
          text: "Hủy",
          style: "cancel",
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* =========================
            HEADER
        ========================= */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>UPT Life</Text>

            <Text style={styles.subtitle}>
              Kết nối – Chia sẻ – Trải nghiệm
            </Text>
          </View>

          <Pressable
            style={styles.notificationButton}
            onPress={() => router.push("/notifications")}
          >
            <Ionicons
              name="notifications-outline"
              size={25}
              color="#111827"
            />

            {unreadCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* =========================
            WELCOME
        ========================= */}
        <View style={styles.welcome}>
          <View style={styles.welcomeContent}>
            <Text style={styles.welcomeTitle}>
              Xin chào! 👋
            </Text>

            <Text style={styles.welcomeText}>
              Chào mừng bạn đến với UPT Life
            </Text>
          </View>

          <Ionicons
            name="people"
            size={40}
            color="#fff"
          />
        </View>

        {/* =========================
            SEARCH
        ========================= */}
        <TouchableOpacity
          style={styles.search}
          activeOpacity={0.8}
          onPress={() =>
            router.push("/(tabs)/students")
          }
        >
          <Ionicons
            name="search-outline"
            size={21}
            color="#777"
          />

          <Text style={styles.searchText}>
            Tìm kiếm sinh viên...
          </Text>
        </TouchableOpacity>

        {/* =========================
            KHÁM PHÁ
        ========================= */}
        <Text style={styles.sectionTitle}>
          Khám phá
        </Text>

        <View style={styles.cards}>
          {/* SINH VIÊN */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.7}
            onPress={() =>
              router.push("/(tabs)/students")
            }
          >
            <View style={styles.cardIcon}>
              <Ionicons
                name="people-outline"
                size={28}
                color="#2563EB"
              />
            </View>

            <Text style={styles.cardText}>
              Sinh viên
            </Text>
          </TouchableOpacity>

          {/* TIN NHẮN */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.7}
            onPress={() =>
              router.push("/(tabs)/messages")
            }
          >
            <View style={styles.cardIcon}>
              <Ionicons
                name="chatbubbles-outline"
                size={28}
                color="#2563EB"
              />
            </View>

            <Text style={styles.cardText}>
              Tin nhắn
            </Text>
          </TouchableOpacity>

          {/* SỰ KIỆN */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.7}
            onPress={() =>
              Alert.alert(
                "Sự kiện",
                "Tính năng sự kiện sẽ được phát triển ở bước tiếp theo."
              )
            }
          >
            <View style={styles.cardIcon}>
              <Ionicons
                name="calendar-outline"
                size={28}
                color="#2563EB"
              />
            </View>

            <Text style={styles.cardText}>
              Sự kiện
            </Text>
          </TouchableOpacity>
        </View>

                {/* =========================
            TEST NOTIFICATION
        ========================= */}
        <TouchableOpacity
          style={styles.testNotificationButton}
          activeOpacity={0.8}
          onPress={async () => {
            console.log("TEST NOTIFICATION");

            await showLocalNotification(
              "UPT Life 🔔",
              "Đây là thông báo test từ UPT Life.",
              {
                test: true,
              }
            );
          }}
        >
          <Ionicons
            name="notifications-outline"
            size={20}
            color="#2563EB"
          />

          <Text style={styles.testNotificationText}>
            TEST THÔNG BÁO
          </Text>
        </TouchableOpacity>

        {/* =========================
            CREATE POST
        ========================= */}
        <TouchableOpacity
          style={styles.createPost}
          activeOpacity={0.8}
          onPress={() => router.push("/create-post")}
        >
          <View style={styles.createPostAvatar}>
            <Ionicons
              name="person"
              size={20}
              color="#777"
            />
          </View>

          <Text style={styles.createPostPlaceholder}>
            Bạn đang nghĩ gì?
          </Text>

          <Ionicons
            name="image-outline"
            size={23}
            color="#16A34A"
          />
        </TouchableOpacity>

        {/* =========================
            BẢNG TIN HEADER
        ========================= */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Bảng tin
          </Text>

          <TouchableOpacity
            onPress={loadPosts}
          >
            <Text style={styles.viewAll}>
              Làm mới
            </Text>
          </TouchableOpacity>
        </View>

        {/* =========================
            LOADING
        ========================= */}
        {loading && (
          <View style={styles.statusBox}>
            <Ionicons
              name="sync-outline"
              size={25}
              color="#2563EB"
            />

            <Text style={styles.statusText}>
              Đang tải bài viết...
            </Text>
          </View>
        )}

        {/* =========================
            ERROR
        ========================= */}
        {!loading && error !== "" && (
          <View style={styles.statusBox}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color="#EF4444"
            />

            <Text style={styles.statusText}>
              {error}
            </Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadPosts}
            >
              <Text style={styles.retryText}>
                Thử lại
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* =========================
            EMPTY
        ========================= */}
        {!loading &&
          error === "" &&
          posts.length === 0 && (
            <View style={styles.statusBox}>
              <Ionicons
                name="document-text-outline"
                size={30}
                color="#9CA3AF"
              />

              <Text style={styles.statusText}>
                Chưa có bài viết nào.
              </Text>
            </View>
          )}

        {/* =========================
            POSTS
        ========================= */}
        {!loading &&
          error === "" &&
          posts.map((post) => (
            <View
              key={post.id}
              style={styles.post}
            >
              {/* POST HEADER */}
              <View style={styles.postHeader}>
                <TouchableOpacity
                  style={[
                    styles.avatar,
                    {
                      backgroundColor:
                        post.avatarColor,
                    },
                  ]}
                  activeOpacity={0.7}
                  onPress={() =>
                    Alert.alert(
                      "Sinh viên",
                      `Xem trang cá nhân của ${post.name}`
                    )
                  }
                >
                  <Ionicons
                    name="person"
                    size={22}
                    color="#777"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.userInfo}
                  activeOpacity={0.7}
                  onPress={() =>
                    Alert.alert(
                      "Sinh viên",
                      `Xem trang cá nhân của ${post.name}`
                    )
                  }
                >
                  <Text style={styles.userName}>
                    {post.name}
                  </Text>

                  <Text style={styles.time}>
                    {post.time} • {post.major}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.moreButton}
                  onPress={handlePostMenu}
                >
                  <Ionicons
                    name="ellipsis-horizontal"
                    size={20}
                    color="#777"
                  />
                </TouchableOpacity>
              </View>

              {/* POST CONTENT */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: "/post/[id]",
                    params: {
                      id: String(post.id),
                    },
                  })
                }
              >
                <Text style={styles.postText}>
                  {post.text}
                </Text>
              </TouchableOpacity>

              {/* ACTIONS */}
              <View style={styles.actions}>
                {/* LIKE */}
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.7}
                  onPress={() =>
                    handleLike(post.id)
                  }
                >
                  <Ionicons
                    name={
                      post.liked
                        ? "heart"
                        : "heart-outline"
                    }
                    size={20}
                    color={
                      post.liked
                        ? "#EF4444"
                        : "#555"
                    }
                  />

                  <Text
                    style={[
                      styles.actionText,
                      post.liked &&
                        styles.likedText,
                    ]}
                  >
                    {post.likes}
                  </Text>
                </TouchableOpacity>

                {/* COMMENT */}
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push({
                      pathname: "/post/[id]",
                      params: {
                        id: String(post.id),
                      },
                    })
                  }
                >
                  <Ionicons
                    name="chatbubble-outline"
                    size={19}
                    color="#555"
                  />

                  <Text style={styles.actionText}>
                    {post.comments}
                  </Text>
                </TouchableOpacity>

                {/* SHARE */}
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.7}
                  onPress={() =>
                    handleShare(post.id)
                  }
                >
                  <Ionicons
                    name={
                      sharedPosts.includes(post.id)
                        ? "checkmark-circle"
                        : "share-social-outline"
                    }
                    size={19}
                    color={
                      sharedPosts.includes(post.id)
                        ? "#2563EB"
                        : "#555"
                    }
                  />

                  <Text
                    style={[
                      styles.actionText,
                      sharedPosts.includes(post.id) &&
                        styles.sharedText,
                    ]}
                  >
                    {sharedPosts.includes(post.id)
                      ? "Đã chia sẻ"
                      : "Chia sẻ"}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* COMMENT AREA */}
              {commentVisible === post.id && (
                <View style={styles.commentArea}>
                  <View style={styles.commentInputRow}>
                    <View style={styles.commentAvatar}>
                      <Ionicons
                        name="person"
                        size={16}
                        color="#777"
                      />
                    </View>

                    <TextInput
                      style={styles.commentInput}
                      value={commentText}
                      onChangeText={setCommentText}
                      placeholder="Viết bình luận..."
                      placeholderTextColor="#999"
                      multiline
                      maxLength={300}
                      editable={!commentLoading}
                    />

                    <TouchableOpacity
                      style={styles.commentSend}
                      onPress={() =>
                        handleSubmitComment(post.id)
                      }
                      disabled={commentLoading}
                    >
                      <Ionicons
                        name={
                          commentLoading
                            ? "hourglass-outline"
                            : "send"
                        }
                        size={19}
                        color="#fff"
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          ))}

        {/* =========================
            END FEED
        ========================= */}
        {!loading &&
          error === "" &&
          posts.length > 0 && (
            <View style={styles.endFeed}>
              <Ionicons
                name="checkmark-circle-outline"
                size={22}
                color="#9CA3AF"
              />

              <Text style={styles.endFeedText}>
                Bạn đã xem hết bài viết mới
              </Text>
            </View>
          )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  content: {
    paddingHorizontal: isSmallScreen ? 12 : 16,
    paddingTop: 8,
    paddingBottom: 30,
  },

  /* HEADER */

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  logo: {
    fontSize: isSmallScreen ? 21 : 22,
    fontWeight: "800",
    color: "#2563EB",
  },

  subtitle: {
    fontSize: isSmallScreen ? 11 : 12,
    color: "#777",
    marginTop: 3,
  },

 

  notificationDot: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
    right: 3,
    top: 3,
  },

  /* WELCOME */

  welcome: {
    backgroundColor: "#2563EB",
    borderRadius: 18,
    padding: isSmallScreen ? 17 : 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  welcomeContent: {
    flex: 1,
  },

  welcomeTitle: {
    color: "#fff",
    fontSize: isSmallScreen ? 19 : 21,
    fontWeight: "700",
  },

  welcomeText: {
    color: "#DBEAFE",
    marginTop: 5,
    fontSize: isSmallScreen ? 11 : 12,
  },

  /* SEARCH */

  search: {
    height: 50,
    backgroundColor: "#fff",
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
  },

  searchText: {
    color: "#999",
    marginLeft: 10,
    fontSize: 14,
  },

  /* SECTION */

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#222",
    marginTop: 24,
    marginBottom: 12,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  viewAll: {
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 20,
  },

  /* DISCOVER CARDS */

  cards: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  card: {
    width: "31.5%",
    minHeight: isSmallScreen ? 98 : 105,
    backgroundColor: "#fff",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 10,
  },

  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
  },

  cardText: {
    fontSize: isSmallScreen ? 12 : 13,
    fontWeight: "600",
    color: "#333",
    marginTop: 8,
  },

  /* CREATE POST */

  createPost: {
    backgroundColor: "#fff",
    borderRadius: 14,
    minHeight: 62,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
  },

  createPostAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  createPostPlaceholder: {
    flex: 1,
    fontSize: 13,
    color: "#999",
  },

  /* POST */

  post: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: isSmallScreen ? 14 : 16,
    marginBottom: 14,
  },

  postHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  userInfo: {
    flex: 1,
  },

  userName: {
    fontWeight: "700",
    fontSize: 14,
    color: "#222",
  },

  time: {
    color: "#999",
    fontSize: 11,
    marginTop: 3,
  },

  moreButton: {
    padding: 5,
  },

  postText: {
    marginTop: 15,
    fontSize: 14,
    lineHeight: 21,
    color: "#333",
  },

  /* ACTIONS */

  actions: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#eee",
    marginTop: 15,
    paddingTop: 12,
  },

  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: isSmallScreen ? 18 : 25,
  },

  actionText: {
    color: "#555",
    fontSize: 13,
    marginLeft: 5,
  },

  likedText: {
    color: "#EF4444",
    fontWeight: "600",
  },

  sharedText: {
    color: "#2563EB",
    fontWeight: "600",
  },

  /* COMMENT */

  commentBox: {
    flexDirection: "row",
    backgroundColor: "#F5F7FB",
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
  },

  commentContent: {
    flex: 1,
  },

  commentName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#333",
  },

  commentText: {
    fontSize: 12,
    color: "#555",
    marginTop: 3,
    lineHeight: 17,
  },

  /* STATUS */

  statusBox: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 25,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  statusText: {
    color: "#666",
    fontSize: 13,
    marginTop: 8,
    textAlign: "center",
  },

  retryButton: {
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
    marginTop: 12,
  },

  retryText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
  },

  /* END FEED */

  endFeed: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },

  endFeedText: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 6,
  },
  commentArea: {
  marginTop: 12,
},

commentInputRow: {
  flexDirection: "row",
  alignItems: "flex-end",
  backgroundColor: "#F5F7FB",
  borderRadius: 14,
  padding: 8,
},

commentInput: {
  flex: 1,
  minHeight: 38,
  maxHeight: 90,
  fontSize: 13,
  color: "#333",
  paddingHorizontal: 10,
  paddingVertical: 8,
},

commentSend: {
  width: 38,
  height: 38,
  borderRadius: 19,
  backgroundColor: "#2563EB",
  alignItems: "center",
  justifyContent: "center",
},

commentAvatar: {
  width: 30,
  height: 30,
  borderRadius: 15,
  backgroundColor: "#E5E7EB",
  alignItems: "center",
  justifyContent: "center",
},
notificationButton: {
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: "center",
  justifyContent: "center",
  position: "relative",
},

notificationBadge: {
  position: "absolute",
  top: 1,
  right: 0,
  minWidth: 18,
  height: 18,
  borderRadius: 9,
  backgroundColor: "#EF4444",
  alignItems: "center",
  justifyContent: "center",
  paddingHorizontal: 4,
  borderWidth: 2,
  borderColor: "#F5F7FB",
},

notificationBadgeText: {
  color: "#FFFFFF",
  fontSize: 10,
  fontWeight: "700",
},
  testNotificationButton: {
    height: 48,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },

  testNotificationText: {
    marginLeft: 8,
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "700",
  },
});
