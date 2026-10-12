import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "../../constants/colors";
import {
  API_URL,
  Post as ApiPost,
  createComment,
  deletePost,
  getNotifications,
  getPosts,
  getSavedPosts,
  toggleLike,
  toggleSavePost,
} from "../../services/api";
import { getAuthToken, getCurrentUserId } from "../../services/auth";
import {
  getNotificationSettings,
  isNotificationTypeEnabled,
} from "../../services/notification-settings";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const isSmallScreen = SCREEN_WIDTH < 380;

type PostImage = {
  id: number;
  imageUrl: string;
  createdAt: string;
};

type Post = {
  id: number;

  authorId: number;

  name: string;
  time: string;
  major: string;
  text: string;

  images?: PostImage[];

  likes: number;
  comments: number;

  avatarColor: string;
  avatarUrl: string | null;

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

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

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
  const authorName = post.author?.fullName || "Sinh viên UPT";

  return {
    id: post.id,

    authorId: post.author.id,

    name: authorName,

    time: formatTime(post.createdAt),

    major: post.author?.major || "Sinh viên UPT",

    text: post.content || "",

    images: Array.isArray(post.images) ? post.images : [],

    likes: post.likes || 0,

    comments: post.comments || 0,

    avatarColor: avatarColors[index % avatarColors.length],

    avatarUrl: post.author?.avatarUrl ?? null,

    liked: Boolean(post.liked),
  };
}

function getPostImageUrl(imageUrl: string) {
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
    return imageUrl;
  }

  return `${API_URL}${imageUrl}`;
}

function PostImages({
  images,
  postId,
}: {
  images?: PostImage[];
  postId: number;
}) {
  // Chống undefined/null/dữ liệu cũ
  const safeImages = Array.isArray(images) ? images : [];

  if (safeImages.length === 0) {
    return null;
  }

  const openPost = () => {
    router.push({
      pathname: "/post/[id]",
      params: {
        id: String(postId),
      },
    });
  };

  // =================================================
  // 1 ẢNH
  // =================================================

  if (safeImages.length === 1) {
    return (
      <TouchableOpacity
        activeOpacity={0.9}
        style={styles.singleImageContainer}
        onPress={openPost}
      >
        <Image
          source={{
            uri: getPostImageUrl(safeImages[0].imageUrl),
          }}
          style={styles.singlePostImage}
          resizeMode="cover"
        />
      </TouchableOpacity>
    );
  }

  // =================================================
  // 2 ẢNH
  // =================================================

  if (safeImages.length === 2) {
    return (
      <View style={styles.twoImagesContainer}>
        {safeImages.map((image) => (
          <TouchableOpacity
            key={image.id}
            activeOpacity={0.9}
            style={styles.twoImageItem}
            onPress={openPost}
          >
            <Image
              source={{
                uri: getPostImageUrl(image.imageUrl),
              }}
              style={styles.gridImage}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  // =================================================
  // 3 ẢNH
  // =================================================

  if (safeImages.length === 3) {
    return (
      <View style={styles.threeImagesContainer}>
        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.threeMainImage}
          onPress={openPost}
        >
          <Image
            source={{
              uri: getPostImageUrl(safeImages[0].imageUrl),
            }}
            style={styles.gridImage}
            resizeMode="cover"
          />
        </TouchableOpacity>

        <View style={styles.threeBottomRow}>
          {safeImages.slice(1).map((image) => (
            <TouchableOpacity
              key={image.id}
              activeOpacity={0.9}
              style={styles.threeBottomItem}
              onPress={openPost}
            >
              <Image
                source={{
                  uri: getPostImageUrl(image.imageUrl),
                }}
                style={styles.gridImage}
                resizeMode="cover"
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  // =================================================
  // 4+ ẢNH
  // =================================================

  const visibleImages = safeImages.slice(0, 4);

  const remaining = safeImages.length - 4;

  return (
    <View style={styles.fourImagesContainer}>
      {visibleImages.map((image, index) => {
        const showMore = index === 3 && remaining > 0;

        return (
          <TouchableOpacity
            key={image.id}
            activeOpacity={0.9}
            style={styles.fourImageItem}
            onPress={openPost}
          >
            <Image
              source={{
                uri: getPostImageUrl(image.imageUrl),
              }}
              style={styles.gridImage}
              resizeMode="cover"
            />

            {showMore && (
              <View style={styles.moreImagesOverlay}>
                <Text style={styles.moreImagesText}>+{remaining}</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function HomeScreen() {
  const [unreadCount, setUnreadCount] = useState(0);

  const [posts, setPosts] = useState<Post[]>([]);

  const [loading, setLoading] = useState(true);

  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);

  const [error, setError] = useState("");

  const [commentVisible, setCommentVisible] = useState<number | null>(null);

  // Comment
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);

  const [sharedPosts, setSharedPosts] = useState<number[]>([]);

  const [savedPostIds, setSavedPostIds] = useState<number[]>([]);

  const [savingPostId, setSavingPostId] = useState<number | null>(null);

  const loadUnreadNotifications = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();

      if (!userId) {
        setUnreadCount(0);
        return;
      }

      const [result, notificationSettings] = await Promise.all([
        getNotifications(userId),

        getNotificationSettings(userId),
      ]);

      const visibleUnreadCount = result.notifications.filter(
        (notification) =>
          !notification.isRead &&
          isNotificationTypeEnabled(notification.type, notificationSettings),
      ).length;

      setUnreadCount(visibleUnreadCount);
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

      const [data, savedPosts] = await Promise.all([
        getPosts(userId),
        getSavedPosts(userId),
      ]);

      const formattedPosts = data.map((post, index) => mapApiPost(post, index));

      setPosts(formattedPosts);

      setSavedPostIds(savedPosts.map((post) => post.id));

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
    }, []),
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
            likes: post.liked ? post.likes - 1 : post.likes + 1,
          };
        }),
      );

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const result = await toggleLike(postId, userId);

      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                liked: result.liked,
                likes: result.likes,
              }
            : post,
        ),
      );
    } catch (error) {
      console.error("Like error:", error);

      await loadPosts();

      Alert.alert("Lỗi", "Không thể cập nhật lượt thích. Vui lòng thử lại.");
    }
  };

  // =========================
  // COMMENT
  // =========================
  const handleComment = (postId: number) => {
    setCommentVisible((current) => (current === postId ? null : postId));
  };

  const handleSubmitComment = async (postId: number) => {
    const text = commentText.trim();

    if (!text) {
      Alert.alert("Chưa có nội dung", "Vui lòng nhập bình luận.");
      return;
    }

    try {
      setCommentLoading(true);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const comment = await createComment(postId, text, userId);

      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: post.comments + 1,
              }
            : post,
        ),
      );

      setCommentText("");

      console.log("Created comment:", comment);
    } catch (error) {
      console.error("Create comment error:", error);

      Alert.alert("Lỗi", "Không thể gửi bình luận. Vui lòng thử lại.");
    } finally {
      setCommentLoading(false);
    }
  };

  // =========================
  // SHARE
  // =========================
  const handleShare = (postId: number) => {
    setSharedPosts((current) =>
      current.includes(postId) ? current : [...current, postId],
    );

    Alert.alert("Chia sẻ bài viết", "Bài viết đã được chia sẻ thành công!");
  };

  // =========================
  // DELETE POST
  // =========================

  const handleDeletePost = async (postId: number) => {
    if (deletingPostId !== null) {
      return;
    }

    try {
      setDeletingPostId(postId);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      await deletePost(postId, userId);

      // Xóa bài khỏi giao diện ngay
      setPosts((currentPosts) =>
        currentPosts.filter((post) => post.id !== postId),
      );

      Alert.alert("Đã xóa", "Bài viết của bạn đã được xóa.");
    } catch (error) {
      console.error("DELETE POST ERROR:", error);

      Alert.alert(
        "Không thể xóa",
        error instanceof Error ? error.message : "Không thể xóa bài viết.",
      );
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleToggleSave = async (postId: number) => {
    if (savingPostId !== null) {
      return;
    }

    try {
      setSavingPostId(postId);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const saved = await toggleSavePost(postId, userId);

      setSavedPostIds((current) => {
        if (saved) {
          return current.includes(postId) ? current : [...current, postId];
        }

        return current.filter((id) => id !== postId);
      });

      Alert.alert(
        saved ? "Đã lưu" : "Đã bỏ lưu",
        saved
          ? "Bài viết đã được lưu."
          : "Bài viết đã được bỏ khỏi danh sách đã lưu.",
      );
    } catch (error) {
      console.error("SAVE POST ERROR:", error);

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể cập nhật bài viết đã lưu.",
      );
    } finally {
      setSavingPostId(null);
    }
  };
  // =========================
  // REPORT POST
  // =========================

  const submitPostReport = async (postId: number, reason: string) => {
    try {
      const userId = await getCurrentUserId();

      const token = await getAuthToken();

      if (!userId || !token) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.", [
          {
            text: "Đăng nhập",

            onPress: () => router.replace("/login"),
          },
        ]);

        return;
      }

      const reportUrl = `${API_URL}/api/reports`;

      console.log("REPORT URL:", reportUrl);

      const response = await fetch(reportUrl, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          reporterId: userId,

          targetType: "POST",

          reason,

          description: "Báo cáo bài viết từ bảng tin UPT Life.",

          postId,
        }),
      });

      let result: any = null;

      try {
        result = await response.json();
      } catch {
        result = null;
      }

      console.log("REPORT RESPONSE:", response.status, result);

      // =========================================
      // ĐÃ BÁO CÁO TRƯỚC ĐÓ
      // =========================================

      if (response.status === 409) {
        Alert.alert(
          "Đã báo cáo trước đó",
          result?.message ||
            "Bạn đã báo cáo bài viết này trước đó. Quản trị viên đang xem xét.",
        );

        return;
      }

      // =========================================
      // LỖI KHÁC
      // =========================================

      if (!response.ok) {
        throw new Error(result?.message || "Không thể gửi báo cáo.");
      }

      // =========================================
      // THÀNH CÔNG
      // =========================================

      Alert.alert(
        "Đã gửi báo cáo",
        result?.message ||
          "Báo cáo của bạn đã được gửi đến quản trị viên để xem xét.",
      );
    } catch (error) {
      console.error("REPORT POST ERROR:", error);

      Alert.alert(
        "Không thể báo cáo",
        error instanceof Error ? error.message : "Không thể gửi báo cáo.",
      );
    }
  };

  const handleReportPost = (post: Post) => {
    Alert.alert("Báo cáo bài viết", "Vui lòng chọn lý do báo cáo.", [
      {
        text: "Spam",

        onPress: () => submitPostReport(post.id, "SPAM"),
      },

      {
        text: "Quấy rối",

        onPress: () => submitPostReport(post.id, "HARASSMENT"),
      },

      {
        text: "Nội dung phản cảm",

        onPress: () => submitPostReport(post.id, "OFFENSIVE_CONTENT"),
      },

      {
        text: "Giả mạo",

        onPress: () => submitPostReport(post.id, "IMPERSONATION"),
      },

      {
        text: "Vi phạm quyền riêng tư",

        onPress: () => submitPostReport(post.id, "PRIVACY_VIOLATION"),
      },

      {
        text: "Khác",

        onPress: () => submitPostReport(post.id, "OTHER"),
      },

      {
        text: "Hủy",
        style: "cancel",
      },
    ]);
  };
  // =========================
  // POST MENU
  // =========================

  const handlePostMenu = async (post: Post) => {
    const userId = await getCurrentUserId();

    if (!userId) {
      router.replace("/login");
      return;
    }

    const isMyPost = post.authorId === userId;

    // =====================================
    // BÀI CỦA MÌNH
    // =====================================

    if (isMyPost) {
      Alert.alert("Bài viết của bạn", "Bạn muốn thực hiện thao tác nào?", [
        {
          text: savedPostIds.includes(post.id)
            ? "Bỏ lưu bài viết"
            : "Lưu bài viết",

          onPress: () => handleToggleSave(post.id),
        },

        {
          text: "Xóa bài viết",

          style: "destructive",

          onPress: () => {
            Alert.alert(
              "Xóa bài viết?",
              "Bài viết, hình ảnh, lượt thích và bình luận liên quan sẽ bị xóa. Hành động này không thể hoàn tác.",
              [
                {
                  text: "Hủy",

                  style: "cancel",
                },

                {
                  text: "Xóa",

                  style: "destructive",

                  onPress: () => handleDeletePost(post.id),
                },
              ],
            );
          },
        },

        {
          text: "Hủy",

          style: "cancel",
        },
      ]);

      return;
    }

    // =====================================
    // BÀI NGƯỜI KHÁC
    // =====================================

    Alert.alert("Bài viết", "Bạn muốn thực hiện thao tác nào?", [
      {
        text: savedPostIds.includes(post.id)
          ? "Bỏ lưu bài viết"
          : "Lưu bài viết",

        onPress: () => handleToggleSave(post.id),
      },

      {
        text: "Ẩn bài viết",

        onPress: () =>
          Alert.alert("Đã ẩn", "Bài viết sẽ không hiển thị trong bảng tin."),
      },

      {
        text: "Báo cáo",

        style: "destructive",

        onPress: () => handleReportPost(post),
      },

      {
        text: "Hủy",

        style: "cancel",
      },
    ]);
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
          <View style={styles.brandContainer}>
            <Image
              source={require("../../../assets/images/upt-logo.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />

            <View style={styles.brandText}>
              <Text style={styles.logo}>UPT Life</Text>

              <Text style={styles.subtitle}>
                Kết nối – Chia sẻ – Trải nghiệm
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.notificationButton}
            onPress={() => router.push("/notifications")}
          >
            <Ionicons name="notifications-outline" size={25} color="#111827" />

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
            <Text style={styles.welcomeTitle}>Xin chào! 👋</Text>

            <Text style={styles.welcomeText}>
              Chào mừng bạn đến với UPT Life
            </Text>
          </View>

          <Ionicons name="people" size={42} color={COLORS.yellow} />
        </View>

        {/* =========================
            SEARCH
        ========================= */}
        <TouchableOpacity
          style={styles.search}
          activeOpacity={0.8}
          onPress={() => router.push("/(tabs)/students")}
        >
          <Ionicons name="search-outline" size={21} color={COLORS.primary} />

          <Text style={styles.searchText}>Tìm kiếm sinh viên...</Text>
        </TouchableOpacity>

        {/* =========================
    CREATE POST
========================= */}
        <View style={styles.createPostContainer}>
          <TouchableOpacity
            style={styles.createPost}
            activeOpacity={0.8}
            onPress={() => router.push("/create-post")}
          >
            <View style={styles.createPostAvatar}>
              <Ionicons name="person" size={20} color={COLORS.textSecondary} />
            </View>

            <Text style={styles.createPostPlaceholder}>Bạn đang nghĩ gì?</Text>

            <Ionicons name="image-outline" size={23} color="#16A34A" />
          </TouchableOpacity>
        </View>

        {/* =========================
            BẢNG TIN HEADER
        ========================= */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Bảng tin</Text>

          <TouchableOpacity onPress={loadPosts}>
            <Text style={styles.viewAll}>Làm mới</Text>
          </TouchableOpacity>
        </View>

        {/* =========================
            LOADING
        ========================= */}
        {loading && (
          <View style={styles.statusBox}>
            <Ionicons name="sync-outline" size={25} color={COLORS.primary} />

            <Text style={styles.statusText}>Đang tải bài viết...</Text>
          </View>
        )}

        {/* =========================
            ERROR
        ========================= */}
        {!loading && error !== "" && (
          <View style={styles.statusBox}>
            <Ionicons name="alert-circle-outline" size={28} color="#EF4444" />

            <Text style={styles.statusText}>{error}</Text>

            <TouchableOpacity style={styles.retryButton} onPress={loadPosts}>
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* =========================
            EMPTY
        ========================= */}
        {!loading && error === "" && posts.length === 0 && (
          <View style={styles.statusBox}>
            <Ionicons name="document-text-outline" size={30} color="#9CA3AF" />

            <Text style={styles.statusText}>Chưa có bài viết nào.</Text>
          </View>
        )}

        {/* =========================
            POSTS
        ========================= */}
        {!loading &&
          error === "" &&
          posts.map((post) => (
            <View key={post.id} style={styles.post}>
              {/* POST HEADER */}
              {/* POST HEADER */}
              <View style={styles.postHeader}>
                <TouchableOpacity
                  style={styles.avatarWrapper}
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push({
                      pathname: "/students/[id]",
                      params: {
                        id: String(post.authorId),
                      },
                    })
                  }
                >
                  {post.avatarUrl ? (
                    <Image
                      source={{
                        uri: `${API_URL}${post.avatarUrl}`,
                      }}
                      style={styles.avatar}
                    />
                  ) : (
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: post.avatarColor,
                        },
                      ]}
                    >
                      <Text style={styles.avatarText}>
                        {getInitials(post.name)}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.userInfo}
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push({
                      pathname: "/students/[id]",
                      params: {
                        id: String(post.authorId),
                      },
                    })
                  }
                >
                  <Text style={styles.userName}>{post.name}</Text>

                  <Text style={styles.time}>
                    {post.time} • {post.major}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.moreButton}
                  activeOpacity={0.7}
                  disabled={deletingPostId === post.id}
                  onPress={() => handlePostMenu(post)}
                >
                  {deletingPostId === post.id ? (
                    <Ionicons name="hourglass-outline" size={20} color="#999" />
                  ) : (
                    <Ionicons
                      name="ellipsis-horizontal"
                      size={20}
                      color="#777"
                    />
                  )}
                </TouchableOpacity>
              </View>

              {/* POST CONTENT */}
              {post.text.trim().length > 0 && (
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
                  <Text style={styles.postText}>{post.text}</Text>
                </TouchableOpacity>
              )}

              {/* POST IMAGES */}
              <PostImages images={post.images ?? []} postId={post.id} />

              {/* ACTIONS */}
              <View style={styles.actions}>
                {/* LIKE */}
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.7}
                  onPress={() => handleLike(post.id)}
                >
                  <Ionicons
                    name={post.liked ? "heart" : "heart-outline"}
                    size={20}
                    color={post.liked ? "#EF4444" : "#555"}
                  />

                  <Text
                    style={[styles.actionText, post.liked && styles.likedText]}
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
                  <Ionicons name="chatbubble-outline" size={19} color="#555" />

                  <Text style={styles.actionText}>{post.comments}</Text>
                </TouchableOpacity>

                {/* SHARE */}
                <TouchableOpacity
                  style={styles.actionButton}
                  activeOpacity={0.7}
                  onPress={() => handleShare(post.id)}
                >
                  <Ionicons
                    name={
                      sharedPosts.includes(post.id)
                        ? "checkmark-circle"
                        : "share-social-outline"
                    }
                    size={19}
                    color={sharedPosts.includes(post.id) ? "#2563EB" : "#555"}
                  />

                  <Text
                    style={[
                      styles.actionText,
                      sharedPosts.includes(post.id) && styles.sharedText,
                    ]}
                  >
                    {sharedPosts.includes(post.id) ? "Đã chia sẻ" : "Chia sẻ"}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* COMMENT AREA */}
              {commentVisible === post.id && (
                <View style={styles.commentArea}>
                  <View style={styles.commentInputRow}>
                    <View style={styles.commentAvatar}>
                      <Ionicons name="person" size={16} color="#777" />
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
                      onPress={() => handleSubmitComment(post.id)}
                      disabled={commentLoading}
                    >
                      <Ionicons
                        name={commentLoading ? "hourglass-outline" : "send"}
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
        {!loading && error === "" && posts.length > 0 && (
          <View style={styles.endFeed}>
            <Ionicons
              name="checkmark-circle-outline"
              size={22}
              color="#9CA3AF"
            />

            <Text style={styles.endFeedText}>Bạn đã xem hết bài viết mới</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    marginTop: 18,
    padding: 20,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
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
    marginTop: 16,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 16,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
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
    marginTop: 14,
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

  /* CREATE POST */

  createPost: {
    backgroundColor: "#fff",
    borderRadius: 14,
    minHeight: 62,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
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

  avatarWrapper: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginRight: 10,
    position: "relative",
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  avatarText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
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

  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
  },

  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
  },

  logoImage: {
    width: 52,
    height: 52,
    marginRight: 10,
  },

  brandText: {
    justifyContent: "center",
  },

  logo: {
    fontSize: 24,
    fontWeight: "900",
    color: COLORS.primary,
  },

  subtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  exploreCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,

    padding: 16,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  postCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    marginTop: 12,
    padding: 16,

    borderWidth: 1,
    borderColor: COLORS.border,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  notificationBadge: {
    position: "absolute",
    top: -5,
    right: -5,

    minWidth: 19,
    height: 19,
    borderRadius: 10,

    backgroundColor: COLORS.red,

    alignItems: "center",
    justifyContent: "center",

    borderWidth: 2,
    borderColor: COLORS.background,
  },
  createPostContainer: {
    marginTop: 10,
  },
  /* POST IMAGES */

  singleImageContainer: {
    marginTop: 12,

    width: "100%",

    borderRadius: 14,

    overflow: "hidden",

    backgroundColor: "#F1F5F9",
  },

  singlePostImage: {
    width: "100%",

    height: isSmallScreen ? 230 : 280,
  },

  gridImage: {
    width: "100%",
    height: "100%",
  },

  /* 2 IMAGES */

  twoImagesContainer: {
    marginTop: 12,

    flexDirection: "row",

    gap: 4,

    height: isSmallScreen ? 190 : 220,

    borderRadius: 14,

    overflow: "hidden",
  },

  twoImageItem: {
    flex: 1,

    backgroundColor: "#F1F5F9",
  },

  /* 3 IMAGES */

  threeImagesContainer: {
    marginTop: 12,

    gap: 4,

    borderRadius: 14,

    overflow: "hidden",
  },

  threeMainImage: {
    width: "100%",

    height: isSmallScreen ? 190 : 220,

    backgroundColor: "#F1F5F9",
  },

  threeBottomRow: {
    flexDirection: "row",

    gap: 4,

    height: isSmallScreen ? 120 : 145,
  },

  threeBottomItem: {
    flex: 1,

    backgroundColor: "#F1F5F9",
  },

  /* 4+ IMAGES */

  fourImagesContainer: {
    marginTop: 12,

    flexDirection: "row",

    flexWrap: "wrap",

    gap: 4,

    borderRadius: 14,

    overflow: "hidden",
  },

  fourImageItem: {
    width: "49.3%",

    height: isSmallScreen ? 150 : 175,

    position: "relative",

    backgroundColor: "#F1F5F9",
  },

  moreImagesOverlay: {
    position: "absolute",

    top: 0,
    right: 0,
    bottom: 0,
    left: 0,

    backgroundColor: "rgba(0,0,0,0.52)",

    alignItems: "center",
    justifyContent: "center",
  },

  moreImagesText: {
    color: "#FFFFFF",

    fontSize: 28,

    fontWeight: "800",
  },
});
