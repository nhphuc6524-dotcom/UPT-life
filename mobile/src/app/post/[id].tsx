import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  createComment,
  deleteComment,
  deletePost,
  getPost,
  getSavedPosts,
  toggleLike,
  toggleSavePost,
  type PostComment,
  type PostDetail,
  type PostImage,
} from "../../services/api";

import { getAuthToken, getCurrentUserId } from "../../services/auth";
import { styles } from "../../style/[id].styles";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ============================================================
// HELPERS
// ============================================================

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "SV";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function formatTime(dateString: string) {
  const date = new Date(dateString);

  const now = new Date();

  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) {
    return "Vừa xong";
  }

  if (diff < 3600) {
    return `${Math.floor(diff / 60)} phút trước`;
  }

  if (diff < 86400) {
    return `${Math.floor(diff / 3600)} giờ trước`;
  }

  const days = Math.floor(diff / 86400);

  if (days < 7) {
    return `${days} ngày trước`;
  }

  return date.toLocaleDateString("vi-VN");
}

function getMediaUrl(url: string | null) {
  if (!url) {
    return "";
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return `${API_URL}${url}`;
}

// ============================================================
// POST IMAGES
// ============================================================

function PostImages({
  images,
  onPressImage,
}: {
  images?: PostImage[];
  onPressImage: (index: number) => void;
}) {
  const safeImages = Array.isArray(images) ? images : [];

  if (safeImages.length === 0) {
    return null;
  }

  // ============================================================
  // 1 IMAGE
  // ============================================================

  if (safeImages.length === 1) {
    return (
      <TouchableOpacity
        style={styles.singleImageContainer}
        activeOpacity={0.9}
        onPress={() => onPressImage(0)}
      >
        <Image
          source={{
            uri: getMediaUrl(safeImages[0].imageUrl),
          }}
          style={styles.singleImage}
          resizeMode="cover"
        />
      </TouchableOpacity>
    );
  }

  // ============================================================
  // 2 IMAGES
  // ============================================================

  if (safeImages.length === 2) {
    return (
      <View style={styles.twoImages}>
        {safeImages.map((image, index) => (
          <TouchableOpacity
            key={image.id}
            style={styles.twoImageItem}
            activeOpacity={0.9}
            onPress={() => onPressImage(index)}
          >
            <Image
              source={{
                uri: getMediaUrl(image.imageUrl),
              }}
              style={styles.gridImage}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  // ============================================================
  // 3 IMAGES
  // ============================================================

  if (safeImages.length === 3) {
    return (
      <View style={styles.threeImages}>
        <TouchableOpacity
          style={styles.threeMain}
          activeOpacity={0.9}
          onPress={() => onPressImage(0)}
        >
          <Image
            source={{
              uri: getMediaUrl(safeImages[0].imageUrl),
            }}
            style={styles.gridImage}
            resizeMode="cover"
          />
        </TouchableOpacity>

        <View style={styles.threeBottom}>
          {safeImages.slice(1).map((image, index) => (
            <TouchableOpacity
              key={image.id}
              style={styles.threeBottomItem}
              activeOpacity={0.9}
              onPress={() => onPressImage(index + 1)}
            >
              <Image
                source={{
                  uri: getMediaUrl(image.imageUrl),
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

  // ============================================================
  // 4+
  // ============================================================

  const visibleImages = safeImages.slice(0, 4);

  const remaining = safeImages.length - 4;

  return (
    <View style={styles.fourImages}>
      {visibleImages.map((image, index) => {
        const showMore = index === 3 && remaining > 0;

        return (
          <TouchableOpacity
            key={image.id}
            style={styles.fourImageItem}
            activeOpacity={0.9}
            onPress={() => onPressImage(index)}
          >
            <Image
              source={{
                uri: getMediaUrl(image.imageUrl),
              }}
              style={styles.gridImage}
              resizeMode="cover"
            />

            {showMore && (
              <View style={styles.moreOverlay}>
                <Text style={styles.moreText}>+{remaining}</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ============================================================
// SCREEN
// ============================================================

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams();

  const postId = Number(Array.isArray(id) ? id[0] : id);

  const [post, setPost] = useState<PostDetail | null>(null);

  const [loading, setLoading] = useState(true);

  const [commentText, setCommentText] = useState("");

  const [commentLoading, setCommentLoading] = useState(false);

  const [liked, setLiked] = useState(false);

  const [likes, setLikes] = useState(0);

  const [deleting, setDeleting] = useState(false);

  const [deletingCommentId, setDeletingCommentId] = useState<number | null>(
    null,
  );

  const [saved, setSaved] = useState(false);

  const [saving, setSaving] = useState(false);

  const [commentAnonymous, setCommentAnonymous] = useState(false);

  // ============================================================
  // IMAGE VIEWER
  // ============================================================

  const [imageViewerVisible, setImageViewerVisible] = useState(false);

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const imageListRef = useRef<FlatList<PostImage>>(null);

  // ============================================================
  // LOAD POST
  // ============================================================

  const loadPost = async () => {
    try {
      setLoading(true);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      const data = await getPost(postId, userId);
      if (!data.isAnonymous) {
        const savedPosts = await getSavedPosts(userId);

        setSaved(savedPosts.some((item) => item.id === postId));
      } else {
        setSaved(false);
      }

      setPost(data);

      setLikes(data.likes);

      setLiked(data.liked);

      // Bài thường không được comment ẩn danh
      if (!data.isAnonymous) {
        setCommentAnonymous(false);
      }
    } catch (error) {
      console.error("LOAD POST DETAIL ERROR:", error);

      Alert.alert("Lỗi", "Không thể tải bài viết.", [
        {
          text: "Quay lại",

          onPress: () => router.back(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (Number.isInteger(postId) && postId > 0) {
      loadPost();
    } else {
      setLoading(false);
    }
  }, [postId]);

  // ============================================================
  // LIKE
  // ============================================================

  const handleLike = async () => {
    if (!post) {
      return;
    }

    const previousLiked = liked;

    const previousLikes = likes;

    try {
      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      const nextLiked = !liked;

      // Optimistic UI
      setLiked(nextLiked);

      setLikes(nextLiked ? previousLikes + 1 : Math.max(0, previousLikes - 1));

      const result = await toggleLike(postId, userId);

      setLiked(result.liked);

      setLikes(result.likes);
    } catch (error) {
      console.error("LIKE ERROR:", error);

      // Rollback
      setLiked(previousLiked);

      setLikes(previousLikes);

      Alert.alert("Lỗi", "Không thể cập nhật lượt thích.");
    }
  };

  // ============================================================
  // COMMENT
  // ============================================================

  const handleSendComment = async () => {
    if (!post) {
      return;
    }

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

      // Chỉ Confession mới cho anonymous comment
      const sendAnonymous = post.isAnonymous ? commentAnonymous : false;

      const newComment = await createComment(
        postId,
        text,
        userId,
        sendAnonymous,
      );

      setPost((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,

          comments: current.comments + 1,

          commentList: [...current.commentList, newComment],
        };
      });

      setCommentText("");
    } catch (error) {
      console.error("CREATE COMMENT ERROR:", error);

      Alert.alert("Lỗi", "Không thể gửi bình luận. Vui lòng thử lại.");
    } finally {
      setCommentLoading(false);
    }
  };

  // ============================================================
  // DELETE COMMENT
  // ============================================================

  const handleDeleteComment = async (comment: PostComment) => {
    if (!post || !comment.canDelete || deletingCommentId !== null) {
      return;
    }

    try {
      setDeletingCommentId(comment.id);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      const result = await deleteComment(post.id, comment.id, userId);

      // Xóa comment khỏi UI ngay
      setPost((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,

          comments: result.comments,

          commentList: current.commentList.filter(
            (item) => item.id !== comment.id,
          ),
        };
      });
    } catch (error) {
      console.error("DELETE COMMENT ERROR:", error);

      Alert.alert(
        "Không thể xóa",
        error instanceof Error ? error.message : "Không thể xóa bình luận.",
      );
    } finally {
      setDeletingCommentId(null);
    }
  };

  // ============================================================
  // CONFIRM DELETE COMMENT
  // ============================================================

  const confirmDeleteComment = (comment: PostComment) => {
    if (!comment.canDelete) {
      return;
    }

    Alert.alert("Xóa bình luận?", "Bình luận này sẽ bị xóa vĩnh viễn.", [
      {
        text: "Hủy",
        style: "cancel",
      },
      {
        text: "Xóa",
        style: "destructive",
        onPress: () => handleDeleteComment(comment),
      },
    ]);
  };

  // ============================================================
  // DELETE POST
  // ============================================================

  const handleDeletePost = async () => {
    if (!post || deleting) {
      return;
    }

    try {
      setDeleting(true);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      await deletePost(post.id, userId);

      Alert.alert(
        "Đã xóa",
        post.isAnonymous
          ? "Confession của bạn đã được xóa."
          : "Bài viết của bạn đã được xóa.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ],
      );
    } catch (error) {
      console.error("DELETE POST ERROR:", error);

      Alert.alert(
        "Không thể xóa",
        error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi khi xóa bài viết.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleSave = async () => {
    if (!post || saving) {
      return;
    }

    if (post.isAnonymous) {
      Alert.alert("Confession", "Không thể lưu Confession.");
      return;
    }

    try {
      setSaving(true);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const result = await toggleSavePost(post.id, userId);

      setSaved(result);

      Alert.alert(
        result ? "Đã lưu" : "Đã bỏ lưu",
        result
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
      setSaving(false);
    }
  };

  // ============================================================
  // REPORT POST
  // ============================================================

  const submitPostReport = async (reason: string) => {
    if (!post) {
      return;
    }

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

          description: post.isAnonymous
            ? "Báo cáo Confession từ màn hình chi tiết UPT Life."
            : "Báo cáo bài viết từ màn hình chi tiết UPT Life.",

          postId: post.id,
        }),
      });

      let result: any = null;

      try {
        result = await response.json();
      } catch {
        result = null;
      }

      console.log("REPORT RESPONSE:", response.status, result);

      // ========================================================
      // ĐÃ BÁO CÁO TRƯỚC ĐÓ
      // ========================================================

      if (response.status === 409) {
        Alert.alert(
          "Đã báo cáo trước đó",
          result?.message ||
            "Bạn đã báo cáo nội dung này trước đó. Quản trị viên đang xem xét.",
        );

        return;
      }

      // ========================================================
      // TOKEN HẾT HẠN / KHÔNG HỢP LỆ
      // ========================================================

      if (response.status === 401) {
        Alert.alert(
          "Phiên đăng nhập",
          result?.message ||
            "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
          [
            {
              text: "Đăng nhập",

              onPress: () => router.replace("/login"),
            },
          ],
        );

        return;
      }

      // ========================================================
      // LỖI KHÁC
      // ========================================================

      if (!response.ok) {
        throw new Error(result?.message || "Không thể gửi báo cáo.");
      }

      // ========================================================
      // SUCCESS
      // ========================================================

      Alert.alert(
        "Đã gửi báo cáo",
        result?.message || "Báo cáo đã được gửi đến quản trị viên để xem xét.",
      );
    } catch (error) {
      console.error("REPORT POST ERROR:", error);

      Alert.alert(
        "Không thể báo cáo",
        error instanceof Error
          ? error.message
          : "Không thể gửi báo cáo. Vui lòng thử lại.",
      );
    }
  };

  // ============================================================
  // CHỌN LÝ DO BÁO CÁO
  // ============================================================

  const handleReportPost = () => {
    if (!post) {
      return;
    }

    Alert.alert(
      post.isAnonymous ? "Báo cáo Confession" : "Báo cáo bài viết",

      "Vui lòng chọn lý do báo cáo.",

      [
        {
          text: "Spam",

          onPress: () => submitPostReport("SPAM"),
        },

        {
          text: "Quấy rối",

          onPress: () => submitPostReport("HARASSMENT"),
        },

        {
          text: "Nội dung phản cảm",

          onPress: () => submitPostReport("OFFENSIVE_CONTENT"),
        },

        {
          text: "Giả mạo",

          onPress: () => submitPostReport("IMPERSONATION"),
        },

        {
          text: "Vi phạm quyền riêng tư",

          onPress: () => submitPostReport("PRIVACY_VIOLATION"),
        },

        {
          text: "Khác",

          onPress: () => submitPostReport("OTHER"),
        },

        {
          text: "Hủy",
          style: "cancel",
        },
      ],
    );
  };

  // ============================================================
  // POST MENU
  // ============================================================

  const handlePostMenu = () => {
    if (!post) {
      return;
    }

    // ==========================================
    // CONFESSION
    // Không cho lưu Confession
    // ==========================================

    if (post.isAnonymous) {
      if (post.canDelete) {
        Alert.alert("Confession của bạn", "Bạn muốn thực hiện thao tác nào?", [
          {
            text: "Xóa Confession",

            style: "destructive",

            onPress: () => {
              Alert.alert(
                "Xóa Confession?",
                "Hành động này không thể hoàn tác.",
                [
                  {
                    text: "Hủy",
                    style: "cancel",
                  },

                  {
                    text: "Xóa",
                    style: "destructive",
                    onPress: handleDeletePost,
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

      Alert.alert("Confession", "Bạn muốn thực hiện thao tác nào?", [
        {
          text: "Báo cáo",

          style: "destructive",

          onPress: handleReportPost,
        },

        {
          text: "Hủy",
          style: "cancel",
        },
      ]);

      return;
    }

    // ==========================================
    // BÀI VIẾT THƯỜNG CỦA MÌNH
    // ==========================================

    if (post.canDelete) {
      Alert.alert("Bài viết của bạn", "Bạn muốn thực hiện thao tác nào?", [
        {
          text: saved ? "Bỏ lưu bài viết" : "Lưu bài viết",

          onPress: handleToggleSave,
        },

        {
          text: "Xóa bài viết",

          style: "destructive",

          onPress: () => {
            Alert.alert("Xóa bài viết?", "Hành động này không thể hoàn tác.", [
              {
                text: "Hủy",
                style: "cancel",
              },

              {
                text: "Xóa",
                style: "destructive",
                onPress: handleDeletePost,
              },
            ]);
          },
        },

        {
          text: "Hủy",
          style: "cancel",
        },
      ]);

      return;
    }

    // ==========================================
    // BÀI VIẾT CỦA NGƯỜI KHÁC
    // ==========================================

    Alert.alert("Bài viết", "Bạn muốn thực hiện thao tác nào?", [
      {
        text: saved ? "Bỏ lưu bài viết" : "Lưu bài viết",

        onPress: handleToggleSave,
      },

      {
        text: "Báo cáo",

        style: "destructive",

        onPress: handleReportPost,
      },

      {
        text: "Hủy",
        style: "cancel",
      },
    ]);
  };

  // ============================================================
  // SHARE
  // ============================================================

  const handleShare = () => {
    Alert.alert(
      "Chia sẻ bài viết",
      "Tính năng chia sẻ sẽ được phát triển sau.",
    );
  };

  // ============================================================
  // IMAGE VIEWER
  // ============================================================

  const openImage = (index: number) => {
    setSelectedImageIndex(index);

    setImageViewerVisible(true);

    setTimeout(() => {
      imageListRef.current?.scrollToIndex({
        index,
        animated: false,
      });
    }, 100);
  };

  // ============================================================
  // LOADING
  // ============================================================

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />

          <Text style={styles.loadingText}>Đang tải bài viết...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ============================================================
  // NOT FOUND
  // ============================================================

  if (!post) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.center}>
          <Text style={styles.loadingText}>Không tìm thấy bài viết.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const safeComments = Array.isArray(post.commentList) ? post.commentList : [];

  const safeImages = Array.isArray(post.images) ? post.images : [];

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* ================================================= */}
        {/* HEADER */}
        {/* ================================================= */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#222" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>
            {post.isAnonymous
              ? post.confessionNumber
                ? `#cfs${post.confessionNumber}`
                : "Confession"
              : "Bài viết"}
          </Text>

          <TouchableOpacity
            style={styles.headerMore}
            activeOpacity={0.7}
            disabled={deleting}
            onPress={handlePostMenu}
          >
            {deleting ? (
              <Ionicons name="hourglass-outline" size={21} color="#999" />
            ) : (
              <Ionicons name="ellipsis-horizontal" size={22} color="#555" />
            )}
          </TouchableOpacity>
        </View>

        {/* ================================================= */}
        {/* CONTENT */}
        {/* ================================================= */}

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* POST */}

          <View style={styles.post}>
            {/* USER */}

            <View style={styles.postHeader}>
              <View
                style={[
                  styles.avatar,

                  post.isAnonymous && styles.anonymousAvatar,
                ]}
              >
                {post.isAnonymous ? (
                  <Ionicons name="eye-off-outline" size={22} color="#7C3AED" />
                ) : post.author.avatarUrl ? (
                  <Image
                    source={{
                      uri: getMediaUrl(post.author.avatarUrl),
                    }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarText}>
                    {getInitials(post.author.fullName)}
                  </Text>
                )}
              </View>

              <View style={styles.userInfo}>
                {post.isAnonymous ? (
                  <>
                    <View style={styles.cfsTitleRow}>
                      <Text style={styles.cfsNumber}>
                        {post.confessionNumber
                          ? `#cfs${post.confessionNumber}`
                          : "Confession"}
                      </Text>

                      <View style={styles.anonymousBadge}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={11}
                          color="#7C3AED"
                        />

                        <Text style={styles.anonymousBadgeText}>Ẩn danh</Text>
                      </View>
                    </View>

                    <Text style={styles.time}>
                      Sinh viên UPT
                      {" • "}
                      {formatTime(post.createdAt)}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.userName}>{post.author.fullName}</Text>

                    <Text style={styles.time}>
                      {formatTime(post.createdAt)}
                      {" • "}
                      {post.author.major || "Sinh viên UPT"}
                    </Text>
                  </>
                )}
              </View>
            </View>

            {/* TEXT */}

            {post.content.trim().length > 0 && (
              <Text style={styles.postText}>{post.content}</Text>
            )}

            {/* IMAGES */}

            <PostImages images={safeImages} onPressImage={openImage} />

            {/* ACTIONS */}

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleLike}
              >
                <Ionicons
                  name={liked ? "heart" : "heart-outline"}
                  size={22}
                  color={liked ? "#EF4444" : "#555"}
                />

                <Text style={[styles.actionText, liked && styles.likedText]}>
                  {likes} lượt thích
                </Text>
              </TouchableOpacity>

              <View style={styles.actionButton}>
                <Ionicons name="chatbubble-outline" size={20} color="#555" />

                <Text style={styles.actionText}>{post.comments} bình luận</Text>
              </View>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleShare}
              >
                <Ionicons name="share-social-outline" size={20} color="#555" />

                <Text style={styles.actionText}>Chia sẻ</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ================================================= */}
          {/* COMMENT HEADER */}
          {/* ================================================= */}

          <View style={styles.commentHeader}>
            <Text style={styles.commentTitle}>Bình luận</Text>

            <Text style={styles.commentCount}>{post.comments}</Text>
          </View>

          {/* ================================================= */}
          {/* COMMENTS */}
          {/* ================================================= */}

          {safeComments.length === 0 ? (
            <View style={styles.emptyComments}>
              <Ionicons name="chatbubble-outline" size={28} color="#BBB" />

              <Text style={styles.emptyText}>Chưa có bình luận nào.</Text>

              <Text style={styles.emptySubText}>
                Hãy là người đầu tiên bình luận.
              </Text>
            </View>
          ) : (
            safeComments.map((comment: PostComment) => {
              const isAnonymous = comment.isAnonymous;

              return (
                <View key={comment.id} style={styles.comment}>
                  {/* AVATAR */}

                  <View
                    style={[
                      styles.commentAvatar,

                      isAnonymous && styles.anonymousCommentAvatar,
                    ]}
                  >
                    {isAnonymous ? (
                      <Ionicons
                        name="eye-off-outline"
                        size={17}
                        color="#7C3AED"
                      />
                    ) : comment.author.avatarUrl ? (
                      <Image
                        source={{
                          uri: getMediaUrl(comment.author.avatarUrl),
                        }}
                        style={styles.commentAvatarImage}
                      />
                    ) : (
                      <Text style={styles.commentAvatarText}>
                        {getInitials(comment.author.fullName)}
                      </Text>
                    )}
                  </View>

                  {/* BODY */}

                  <View style={styles.commentBody}>
                    <View style={styles.commentBubble}>
                      <View style={styles.commentBubbleHeader}>
                        <Text
                          style={[
                            styles.commentName,

                            isAnonymous && styles.anonymousCommentName,
                          ]}
                        >
                          {isAnonymous ? "Ẩn danh" : comment.author.fullName}
                        </Text>

                        {/* Chỉ comment của mình mới hiện nút ... */}
                        {comment.canDelete && (
                          <TouchableOpacity
                            style={styles.commentMoreButton}
                            activeOpacity={0.7}
                            disabled={deletingCommentId === comment.id}
                            onPress={() => confirmDeleteComment(comment)}
                          >
                            {deletingCommentId === comment.id ? (
                              <ActivityIndicator size="small" color="#999" />
                            ) : (
                              <Ionicons
                                name="ellipsis-horizontal"
                                size={17}
                                color="#777"
                              />
                            )}
                          </TouchableOpacity>
                        )}
                      </View>

                      <Text style={styles.commentText}>{comment.content}</Text>
                    </View>

                    <Text style={styles.commentTime}>
                      {formatTime(comment.createdAt)}
                    </Text>

                    <View style={styles.commentActions}>
                      <TouchableOpacity>
                        <Text style={styles.commentAction}>Thích</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          setCommentText(
                            `@${
                              isAnonymous ? "Ẩn danh" : comment.author.fullName
                            } `,
                          )
                        }
                      >
                        <Text style={styles.commentAction}>Trả lời</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}

          <View style={styles.bottomSpace} />
        </ScrollView>

        {/* ================================================= */}
        {/* COMMENT INPUT */}
        {/* ================================================= */}

        <View style={styles.inputArea}>
          {/* Chỉ Confession mới hiện lựa chọn ẩn danh */}

          {post.isAnonymous && (
            <View style={styles.commentModeContainer}>
              <Text style={styles.commentModeTitle}>Bình luận với:</Text>

              <TouchableOpacity
                style={[
                  styles.commentModeButton,

                  !commentAnonymous && styles.commentModeButtonActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setCommentAnonymous(false)}
              >
                <Ionicons
                  name="person-outline"
                  size={15}
                  color={!commentAnonymous ? "#7C3AED" : "#777"}
                />

                <Text
                  style={[
                    styles.commentModeText,

                    !commentAnonymous && styles.commentModeTextActive,
                  ]}
                >
                  Hiện tài khoản
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.commentModeButton,

                  commentAnonymous && styles.commentModeButtonActive,
                ]}
                activeOpacity={0.8}
                onPress={() => setCommentAnonymous(true)}
              >
                <Ionicons
                  name="eye-off-outline"
                  size={15}
                  color={commentAnonymous ? "#7C3AED" : "#777"}
                />

                <Text
                  style={[
                    styles.commentModeText,

                    commentAnonymous && styles.commentModeTextActive,
                  ]}
                >
                  Ẩn danh
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* INPUT */}

          <View style={styles.inputRow}>
            <View
              style={[
                styles.inputAvatar,

                post.isAnonymous &&
                  commentAnonymous &&
                  styles.anonymousInputAvatar,
              ]}
            >
              <Ionicons
                name={
                  post.isAnonymous && commentAnonymous
                    ? "eye-off-outline"
                    : "person"
                }
                size={17}
                color={
                  post.isAnonymous && commentAnonymous ? "#7C3AED" : "#777"
                }
              />
            </View>

            <TextInput
              style={styles.input}
              value={commentText}
              onChangeText={setCommentText}
              placeholder={
                post.isAnonymous && commentAnonymous
                  ? "Bình luận ẩn danh..."
                  : "Viết bình luận..."
              }
              placeholderTextColor="#999"
              multiline
              maxLength={300}
              editable={!commentLoading}
            />

            <TouchableOpacity
              style={[
                styles.sendButton,

                (!commentText.trim() || commentLoading) &&
                  styles.sendButtonDisabled,
              ]}
              activeOpacity={0.8}
              disabled={!commentText.trim() || commentLoading}
              onPress={handleSendComment}
            >
              <Ionicons
                name={commentLoading ? "hourglass-outline" : "send"}
                size={18}
                color={
                  commentText.trim() && !commentLoading ? "#fff" : "#9CA3AF"
                }
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* ===================================================== */}
      {/* FULL SCREEN IMAGE VIEWER */}
      {/* ===================================================== */}

      <Modal
        visible={imageViewerVisible}
        transparent={false}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setImageViewerVisible(false)}
      >
        <View style={styles.viewerContainer}>
          <View style={styles.viewerHeader}>
            <TouchableOpacity
              style={styles.viewerClose}
              onPress={() => setImageViewerVisible(false)}
            >
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            <Text style={styles.viewerCount}>
              {selectedImageIndex + 1}/{safeImages.length}
            </Text>

            <View
              style={{
                width: 44,
              }}
            />
          </View>

          <FlatList
            ref={imageListRef}
            data={safeImages}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => String(item.id)}
            initialScrollIndex={selectedImageIndex}
            getItemLayout={(_, index) => ({
              length: SCREEN_WIDTH,

              offset: SCREEN_WIDTH * index,

              index,
            })}
            onMomentumScrollEnd={(event) => {
              const index = Math.round(
                event.nativeEvent.contentOffset.x / SCREEN_WIDTH,
              );

              setSelectedImageIndex(index);
            }}
            renderItem={({ item }) => (
              <View style={styles.viewerPage}>
                <Image
                  source={{
                    uri: getMediaUrl(item.imageUrl),
                  }}
                  style={styles.viewerImage}
                  resizeMode="contain"
                />
              </View>
            )}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
