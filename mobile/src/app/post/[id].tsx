import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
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

// Cùng bảng màu với Home, Thông báo và Tạo bài viết — UPT Life Campus Hub.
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
  violet: "#7C58B2",
  violetSoft: "#F2EBFA",
} as const;

const SCREEN_WIDTH = Dimensions.get("window").width;

type PostWithSaveCount = PostDetail & {
  saveCount?: number | null;
  savesCount?: number | null;
  savedCount?: number | null;
  _count?: { savedBy?: number | null };
};

const REPORT_REASONS = [
  { label: "Spam / quảng cáo", value: "SPAM", icon: "megaphone-outline" },
  { label: "Quấy rối", value: "HARASSMENT", icon: "hand-left-outline" },
  {
    label: "Nội dung phản cảm",
    value: "OFFENSIVE_CONTENT",
    icon: "eye-off-outline",
  },
  { label: "Giả mạo", value: "IMPERSONATION", icon: "person-remove-outline" },
  {
    label: "Vi phạm quyền riêng tư",
    value: "PRIVACY_VIOLATION",
    icon: "lock-closed-outline",
  },
  { label: "Lý do khác", value: "OTHER", icon: "ellipsis-horizontal" },
] as const;

function getInitials(name: string) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "UP";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[words.length - 2][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Vừa xong";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

function getMediaUrl(value: string | null | undefined) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

function readSaveCount(value: PostDetail): number | null {
  const item = value as PostWithSaveCount;
  const raw =
    item.saveCount ??
    item.savesCount ??
    item.savedCount ??
    item._count?.savedBy;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.floor(raw)
    : null;
}

function PostImages({
  images,
  onPressImage,
}: {
  images: PostImage[];
  onPressImage: (index: number) => void;
}) {
  if (!images.length) return null;

  const thumb = (
    image: PostImage,
    index: number,
    style: object,
    remaining = 0,
  ) => (
    <TouchableOpacity
      key={`${image.id}-${index}`}
      style={style}
      activeOpacity={0.87}
      onPress={() => onPressImage(index)}
      accessibilityLabel={`Mở ảnh ${index + 1}`}
    >
      <Image
        source={{ uri: getMediaUrl(image.imageUrl) }}
        resizeMode="cover"
        style={styles.fillImage}
      />
      {remaining > 0 && (
        <View style={styles.imageOverlay}>
          <Text style={styles.imageOverlayText}>+{remaining}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  if (images.length === 1) {
    return (
      <View style={styles.singleFrame}>
        {thumb(images[0], 0, styles.singleImage)}
      </View>
    );
  }
  if (images.length === 2) {
    return (
      <View style={styles.twoFrame}>
        {images.map((image, index) => thumb(image, index, styles.twoImage))}
      </View>
    );
  }
  if (images.length === 3) {
    return (
      <View style={styles.threeFrame}>
        {thumb(images[0], 0, styles.threeLarge)}
        <View style={styles.threeSide}>
          {thumb(images[1], 1, styles.threeSmall)}
          {thumb(images[2], 2, styles.threeSmall)}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.fourFrame}>
      {images
        .slice(0, 4)
        .map((image, index) =>
          thumb(
            image,
            index,
            styles.fourImage,
            index === 3 ? images.length - 4 : 0,
          ),
        )}
    </View>
  );
}

export default function PostDetailScreen() {
  const params = useLocalSearchParams();
  const postId = Number(Array.isArray(params.id) ? params.id[0] : params.id);
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentAnonymous, setCommentAnonymous] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveCount, setSaveCount] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<number | null>(
    null,
  );
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  // Đồng bộ menu dấu ba chấm với bottom sheet trên Home (index.tsx).
  const [menuMode, setMenuMode] = useState<"menu" | "report" | "delete" | null>(
    null,
  );
  const [reportSending, setReportSending] = useState(false);
  const imageListRef = useRef<FlatList<PostImage>>(null);
  const commentInputRef = useRef<TextInput>(null);

  const loadPost = async () => {
    try {
      setLoading(true);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      const data = await getPost(postId, userId);
      const savedPosts = !data.isAnonymous ? await getSavedPosts(userId) : [];
      setPost(data);
      setLikes(data.likes);
      setLiked(data.liked);
      setSaved(
        !data.isAnonymous && savedPosts.some((item) => item.id === postId),
      );
      setSaveCount(readSaveCount(data));
      setCommentAnonymous(false);
    } catch (error) {
      console.error("LOAD POST DETAIL ERROR:", error);
      Alert.alert("Lỗi", "Không thể tải bài viết.", [
        { text: "Quay lại", onPress: () => router.back() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (Number.isInteger(postId) && postId > 0) {
      void loadPost();
    } else {
      setLoading(false);
    }
  }, [postId]);

  const handleLike = async () => {
    if (!post) return;
    const prevLiked = liked;
    const prevLikes = likes;
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      setLiked(!prevLiked);
      setLikes(Math.max(0, prevLikes + (prevLiked ? -1 : 1)));
      const result = await toggleLike(postId, userId);
      setLiked(result.liked);
      setLikes(result.likes);
    } catch (error) {
      console.error("LIKE ERROR:", error);
      setLiked(prevLiked);
      setLikes(prevLikes);
      Alert.alert("Lỗi", "Không thể cập nhật lượt thích.");
    }
  };

  const handleToggleSave = async () => {
    if (!post || saving) return;
    if (post.isAnonymous) {
      Alert.alert("Góc ẩn danh", "Không thể lưu bài viết ẩn danh.");
      return;
    }
    try {
      setSaving(true);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      const nextSaved = await toggleSavePost(post.id, userId);
      setSaved(nextSaved);
      // Chỉ cập nhật con số khi Backend đã cung cấp số lưu thực tế.
      setSaveCount((previous) =>
        previous === null || nextSaved === saved
          ? previous
          : Math.max(0, previous + (nextSaved ? 1 : -1)),
      );
    } catch (error) {
      console.error("SAVE POST ERROR:", error);
      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể lưu bài viết.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendComment = async () => {
    if (!post || commentLoading) return;
    const text = commentText.trim();
    if (!text) return;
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
        userId,
        post.isAnonymous ? commentAnonymous : false,
      );
      setPost((current) =>
        current
          ? {
              ...current,
              comments: current.comments + 1,
              commentList: [...current.commentList, newComment],
            }
          : current,
      );
      setCommentText("");
    } catch (error) {
      console.error("CREATE COMMENT ERROR:", error);
      Alert.alert("Lỗi", "Không thể gửi bình luận. Vui lòng thử lại.");
    } finally {
      setCommentLoading(false);
    }
  };

  const handleDeleteComment = async (comment: PostComment) => {
    if (!post || !comment.canDelete || deletingCommentId !== null) return;
    try {
      setDeletingCommentId(comment.id);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      const result = await deleteComment(post.id, comment.id, userId);
      setPost((current) =>
        current
          ? {
              ...current,
              comments: result.comments,
              commentList: current.commentList.filter(
                (item) => item.id !== comment.id,
              ),
            }
          : current,
      );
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

  const confirmDeleteComment = (comment: PostComment) => {
    if (!comment.canDelete) return;
    Alert.alert("Xóa bình luận?", "Bạn có chắc muốn xóa bình luận này?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: () => void handleDeleteComment(comment),
      },
    ]);
  };

  const handleDeletePost = async () => {
    if (!post || deleting) return;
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
        post.isAnonymous ? "Confession đã được xóa." : "Bài viết đã được xóa.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (error) {
      console.error("DELETE POST ERROR:", error);
      Alert.alert(
        "Không thể xóa",
        error instanceof Error ? error.message : "Không thể xóa bài viết.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const submitPostReport = async (reason: string) => {
    if (!post || reportSending) return;
    try {
      setReportSending(true);
      const [userId, token] = await Promise.all([
        getCurrentUserId(),
        getAuthToken(),
      ]);
      if (!userId || !token) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.", [
          { text: "Đăng nhập", onPress: () => router.replace("/login") },
        ]);
        return;
      }
      const response = await fetch(`${API_URL}/api/reports`, {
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
      const result: { message?: string } | null = await response
        .json()
        .catch(() => null);
      if (response.status === 409) {
        setMenuMode(null);
        Alert.alert(
          "Đã báo cáo",
          result?.message || "Bạn đã gửi báo cáo này trước đó.",
        );
        return;
      }
      if (response.status === 401) {
        setMenuMode(null);
        Alert.alert(
          "Phiên đăng nhập hết hạn",
          result?.message || "Vui lòng đăng nhập lại.",
          [{ text: "Đăng nhập", onPress: () => router.replace("/login") }],
        );
        return;
      }
      if (!response.ok)
        throw new Error(result?.message || "Không thể gửi báo cáo.");
      setMenuMode(null);
      Alert.alert(
        "Đã gửi báo cáo",
        result?.message || "Quản trị viên sẽ xem xét nội dung này.",
      );
    } catch (error) {
      console.error("REPORT POST ERROR:", error);
      Alert.alert(
        "Không thể báo cáo",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setReportSending(false);
    }
  };

  // Home và Chi tiết dùng cùng kiểu bottom sheet, không dùng Alert làm menu.
  const handlePostMenu = () => {
    if (!post || deleting || saving || reportSending) return;
    setMenuMode("menu");
  };

  const closeMenu = () => {
    if (deleting || reportSending) return;
    if (menuMode === "report" || menuMode === "delete") {
      setMenuMode("menu");
    } else {
      setMenuMode(null);
    }
  };

  const openImage = (index: number) => {
    setSelectedImageIndex(index);
    setImageViewerVisible(true);
    // FlatList sẽ tự định vị bằng initialScrollIndex khi Modal được dựng.
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={UPT.jade} />
          <Text style={styles.loadingText}>Đang mở câu chuyện...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <View style={styles.notFoundIcon}>
            <Ionicons name="document-text-outline" size={30} color={UPT.navy} />
          </View>
          <Text style={styles.notFoundTitle}>Không tìm thấy bài viết</Text>
          <TouchableOpacity
            style={styles.backToFeed}
            onPress={() => router.back()}
          >
            <Text style={styles.backToFeedText}>Quay lại bảng tin</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const safeComments = Array.isArray(post.commentList) ? post.commentList : [];
  const safeImages = Array.isArray(post.images) ? post.images : [];
  const confessionLabel = post.confessionNumber
    ? `#cfs${post.confessionNumber}`
    : "Confession";

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <Stack.Screen options={{ headerShown: false }} />
      {/*
        Android Expo edge-to-edge không tự đẩy màn hình lên khi bàn phím mở.
        Kích hoạt keyboard avoidance ở cả Android và iOS để ô nhập
        bình luận luôn nằm trên bàn phím, không bị che khuất.
      */}
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior="padding"
        keyboardVerticalOffset={0}
        enabled
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={21} color={UPT.navy} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>UPT LIFE / CÂU CHUYỆN</Text>
            <Text style={styles.headerTitle}>
              {post.isAnonymous ? confessionLabel : "Chi tiết bài viết"}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.headerButton, styles.headerMore]}
            onPress={handlePostMenu}
            disabled={deleting}
            accessibilityLabel="Tùy chọn bài viết"
          >
            <Ionicons
              name={deleting ? "hourglass-outline" : "ellipsis-horizontal"}
              size={21}
              color={UPT.ink}
            />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.contextRow}>
            <View style={styles.contextDot} />
            <Text style={styles.contextText}>
              {post.isAnonymous ? "GÓC ẨN DANH" : "CHUYỆN Ở UPT"}
            </Text>
            <View style={styles.contextLine} />
            <Text style={styles.contextTime}>{formatTime(post.createdAt)}</Text>
          </View>

          <View style={styles.postCard}>
            <View style={styles.postHeader}>
              <View
                style={[
                  styles.avatar,
                  post.isAnonymous && styles.anonymousAvatar,
                ]}
              >
                {post.isAnonymous ? (
                  <Ionicons
                    name="eye-off-outline"
                    size={23}
                    color={UPT.violet}
                  />
                ) : post.author.avatarUrl ? (
                  <Image
                    source={{ uri: getMediaUrl(post.author.avatarUrl) }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarText}>
                    {getInitials(post.author.fullName)}
                  </Text>
                )}
              </View>
              <View style={styles.authorDetails}>
                <View style={styles.authorNameRow}>
                  <Text style={styles.authorName} numberOfLines={1}>
                    {post.isAnonymous ? confessionLabel : post.author.fullName}
                  </Text>
                  {post.isAnonymous && (
                    <View style={styles.anonymousTag}>
                      <Ionicons
                        name="lock-closed-outline"
                        size={11}
                        color={UPT.violet}
                      />
                      <Text style={styles.anonymousTagText}>Ẩn danh</Text>
                    </View>
                  )}
                </View>
                <View style={styles.majorRow}>
                  <Ionicons name="school-outline" size={13} color={UPT.jade} />
                  <Text style={styles.majorText} numberOfLines={1}>
                    {post.isAnonymous
                      ? "Sinh viên UPT"
                      : post.author.major || "Sinh viên UPT"}
                  </Text>
                </View>
              </View>
            </View>

            {!!post.content.trim() && (
              <Text style={styles.postText}>{post.content}</Text>
            )}
            <PostImages images={safeImages} onPressImage={openImage} />

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Ionicons name="heart" size={14} color={UPT.red} />
                <Text style={styles.statText}>{likes} lượt thích</Text>
              </View>
              <View style={styles.statItem}>
                <Ionicons
                  name="chatbubble-ellipses"
                  size={14}
                  color={UPT.jade}
                />
                <Text style={styles.statText}>{post.comments} bình luận</Text>
              </View>
              {!post.isAnonymous && (
                <View style={styles.statItem}>
                  <Ionicons name="bookmark" size={14} color={UPT.navy} />
                  <Text style={styles.statText}>
                    {saveCount === null ? "—" : saveCount} lượt lưu
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.actionPill, liked && styles.actionLiked]}
                onPress={() => void handleLike()}
              >
                <Ionicons
                  name={liked ? "heart" : "heart-outline"}
                  size={19}
                  color={liked ? UPT.red : UPT.ink}
                />
                <Text style={[styles.actionLabel, liked && styles.likedLabel]}>
                  Thích
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionPill}
                onPress={() => commentInputRef.current?.focus()}
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={19}
                  color={UPT.ink}
                />
                <Text style={styles.actionLabel}>Bình luận</Text>
              </TouchableOpacity>
              {!post.isAnonymous && (
                <TouchableOpacity
                  style={[styles.actionPill, saved && styles.actionSaved]}
                  disabled={saving}
                  onPress={() => void handleToggleSave()}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color={UPT.navy} />
                  ) : (
                    <Ionicons
                      name={saved ? "bookmark" : "bookmark-outline"}
                      size={19}
                      color={UPT.navy}
                    />
                  )}
                  <Text
                    style={[styles.actionLabel, saved && styles.savedLabel]}
                  >
                    {saved ? "Đã lưu" : "Lưu"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.commentsHeading}>
            <View>
              <Text style={styles.commentsEyebrow}>CÙNG NHAU TRÒ CHUYỆN</Text>
              <Text style={styles.commentsTitle}>Bình luận</Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{post.comments}</Text>
            </View>
          </View>

          {safeComments.length === 0 ? (
            <View style={styles.emptyComments}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={27}
                  color={UPT.jade}
                />
              </View>
              <Text style={styles.emptyTitle}>Chưa có cuộc trò chuyện nào</Text>
              <Text style={styles.emptySubtitle}>
                Bạn có thể là người bình luận đầu tiên.
              </Text>
            </View>
          ) : (
            safeComments.map((comment: PostComment) => {
              const isAnonymous = Boolean(comment.isAnonymous);
              return (
                <View key={comment.id} style={styles.commentRow}>
                  <View
                    style={[
                      styles.commentAvatar,
                      isAnonymous && styles.commentAnonymousAvatar,
                    ]}
                  >
                    {isAnonymous ? (
                      <Ionicons
                        name="eye-off-outline"
                        size={16}
                        color={UPT.violet}
                      />
                    ) : comment.author.avatarUrl ? (
                      <Image
                        source={{ uri: getMediaUrl(comment.author.avatarUrl) }}
                        style={styles.commentAvatarImage}
                      />
                    ) : (
                      <Text style={styles.commentAvatarText}>
                        {getInitials(comment.author.fullName)}
                      </Text>
                    )}
                  </View>
                  <View style={styles.commentContent}>
                    <View style={styles.commentCard}>
                      <View style={styles.commentTopRow}>
                        <Text
                          style={[
                            styles.commentName,
                            isAnonymous && styles.commentAnonymousName,
                          ]}
                          numberOfLines={1}
                        >
                          {isAnonymous
                            ? "Sinh viên ẩn danh"
                            : comment.author.fullName}
                        </Text>
                        {comment.canDelete && (
                          <TouchableOpacity
                            style={styles.commentMenu}
                            disabled={deletingCommentId === comment.id}
                            onPress={() => confirmDeleteComment(comment)}
                            accessibilityLabel="Xóa bình luận"
                          >
                            {deletingCommentId === comment.id ? (
                              <ActivityIndicator
                                size="small"
                                color={UPT.muted}
                              />
                            ) : (
                              <Ionicons
                                name="ellipsis-horizontal"
                                size={17}
                                color={UPT.muted}
                              />
                            )}
                          </TouchableOpacity>
                        )}
                      </View>
                      <Text style={styles.commentText}>{comment.content}</Text>
                    </View>
                    <View style={styles.commentFoot}>
                      <Text style={styles.commentTime}>
                        {formatTime(comment.createdAt)}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setCommentText(
                            `@${isAnonymous ? "Ẩn danh" : comment.author.fullName} `,
                          );
                          commentInputRef.current?.focus();
                        }}
                      >
                        <Text style={styles.replyText}>Trả lời</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
          <View style={{ height: 25 }} />
        </ScrollView>

        <View style={styles.composer}>
          {post.isAnonymous && (
            <View style={styles.anonymousModeRow}>
              <View style={styles.modeHeading}>
                <Ionicons name="eye-off-outline" size={14} color={UPT.violet} />
                <Text style={styles.modeHeadingText}>Bình luận với:</Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.modeChip,
                  !commentAnonymous && styles.modeChipSelected,
                ]}
                onPress={() => setCommentAnonymous(false)}
              >
                <Text
                  style={[
                    styles.modeText,
                    !commentAnonymous && styles.modeTextSelected,
                  ]}
                >
                  Tài khoản
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modeChip,
                  commentAnonymous && styles.modeChipSelected,
                ]}
                onPress={() => setCommentAnonymous(true)}
              >
                <Text
                  style={[
                    styles.modeText,
                    commentAnonymous && styles.modeTextSelected,
                  ]}
                >
                  Ẩn danh
                </Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={styles.composerRow}>
            <View
              style={[
                styles.composerAvatar,
                post.isAnonymous &&
                  commentAnonymous &&
                  styles.composerAnonymousAvatar,
              ]}
            >
              <Ionicons
                name={
                  post.isAnonymous && commentAnonymous
                    ? "eye-off-outline"
                    : "person-outline"
                }
                size={20}
                color={
                  post.isAnonymous && commentAnonymous ? UPT.violet : UPT.navy
                }
              />
            </View>
            <TextInput
              ref={commentInputRef}
              style={styles.composerInput}
              placeholder={
                post.isAnonymous && commentAnonymous
                  ? "Viết bình luận ẩn danh..."
                  : "Viết bình luận..."
              }
              placeholderTextColor={UPT.muted}
              multiline
              maxLength={300}
              editable={!commentLoading}
              value={commentText}
              onChangeText={setCommentText}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                (!commentText.trim() || commentLoading) &&
                  styles.sendButtonDisabled,
              ]}
              disabled={!commentText.trim() || commentLoading}
              onPress={() => void handleSendComment()}
              accessibilityLabel="Gửi bình luận"
            >
              {commentLoading ? (
                <ActivityIndicator size="small" color={UPT.white} />
              ) : (
                <Ionicons name="arrow-up" size={23} color={UPT.white} />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Menu 3 chấm đồng bộ với index: cùng bảng màu, biểu tượng và bottom sheet. */}
      <Modal
        visible={menuMode !== null}
        transparent
        animationType="slide"
        onRequestClose={closeMenu}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            disabled={deleting || reportSending}
            onPress={() => setMenuMode(null)}
          />
          <SafeAreaView style={styles.modalSheet} edges={["bottom"]}>
            <View style={styles.sheetHandle} />

            {menuMode === "menu" ? (
              <>
                <Text style={styles.sheetTitle}>Tùy chọn bài viết</Text>
                <Text numberOfLines={2} style={styles.sheetExcerpt}>
                  {post.content ||
                    (post.isAnonymous ? "Góc ẩn danh" : "Bài viết UPT Life")}
                </Text>

                {!post.isAnonymous && (
                  <TouchableOpacity
                    style={styles.sheetAction}
                    disabled={saving}
                    onPress={() => {
                      setMenuMode(null);
                      void handleToggleSave();
                    }}
                  >
                    <Ionicons
                      name={saved ? "bookmark" : "bookmark-outline"}
                      size={21}
                      color={UPT.ink}
                    />
                    <Text style={styles.sheetActionText}>
                      {saved ? "Bỏ lưu bài viết" : "Lưu bài viết"}
                    </Text>
                    {saving ? (
                      <ActivityIndicator size="small" color={UPT.jade} />
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={UPT.muted}
                      />
                    )}
                  </TouchableOpacity>
                )}

                {post.canDelete ? (
                  <TouchableOpacity
                    style={styles.sheetAction}
                    disabled={deleting}
                    onPress={() => setMenuMode("delete")}
                  >
                    <Ionicons name="trash-outline" size={21} color={UPT.red} />
                    <Text style={[styles.sheetActionText, { color: UPT.red }]}>
                      {post.isAnonymous
                        ? "Xóa Confession của bạn"
                        : "Xóa bài viết của bạn"}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={UPT.muted}
                    />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={() => setMenuMode("report")}
                  >
                    <Ionicons name="flag-outline" size={21} color={UPT.red} />
                    <Text style={[styles.sheetActionText, { color: UPT.red }]}>
                      Báo cáo bài viết
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={UPT.muted}
                    />
                  </TouchableOpacity>
                )}
              </>
            ) : menuMode === "report" ? (
              <>
                <Text style={styles.sheetTitle}>Vì sao bạn báo cáo?</Text>
                <Text style={styles.sheetHint}>
                  Chọn một lý do để gửi tới quản trị viên.
                </Text>
                {REPORT_REASONS.map((reason) => (
                  <TouchableOpacity
                    key={reason.value}
                    style={styles.sheetAction}
                    disabled={reportSending}
                    onPress={() => void submitPostReport(reason.value)}
                  >
                    <Ionicons name={reason.icon} size={21} color={UPT.ink} />
                    <Text style={styles.sheetActionText}>{reason.label}</Text>
                    {reportSending ? (
                      <ActivityIndicator size="small" color={UPT.jade} />
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={UPT.muted}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </>
            ) : menuMode === "delete" ? (
              <>
                <Text style={styles.sheetTitle}>Xóa bài viết?</Text>
                <Text style={styles.sheetHint}>
                  {post.isAnonymous ? "Confession" : "Bài viết"} sẽ bị xóa. Hành
                  động này không thể hoàn tác.
                </Text>
                <TouchableOpacity
                  style={styles.sheetAction}
                  disabled={deleting}
                  onPress={() => {
                    setMenuMode(null);
                    void handleDeletePost();
                  }}
                >
                  <Ionicons name="trash-outline" size={21} color={UPT.red} />
                  <Text style={[styles.sheetActionText, { color: UPT.red }]}>
                    Xác nhận xóa
                  </Text>
                  {deleting ? (
                    <ActivityIndicator size="small" color={UPT.red} />
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={UPT.muted}
                    />
                  )}
                </TouchableOpacity>
              </>
            ) : null}

            <TouchableOpacity
              style={styles.sheetClose}
              disabled={deleting || reportSending}
              onPress={closeMenu}
            >
              <Text style={styles.sheetCloseText}>
                {menuMode === "menu" ? "Đóng" : "Quay lại"}
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>

      <Modal
        visible={imageViewerVisible}
        transparent={false}
        animationType="fade"
        statusBarTranslucent
        onShow={() => {
          imageListRef.current?.scrollToIndex({
            index: selectedImageIndex,
            animated: false,
          });
        }}
        onRequestClose={() => setImageViewerVisible(false)}
      >
        <View style={styles.viewer}>
          <View style={styles.viewerBar}>
            <TouchableOpacity
              style={styles.viewerClose}
              onPress={() => setImageViewerVisible(false)}
            >
              <Ionicons name="close" size={26} color={UPT.white} />
            </TouchableOpacity>
            <Text style={styles.viewerTitle}>
              {selectedImageIndex + 1} / {safeImages.length}
            </Text>
            <View style={{ width: 42 }} />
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
            onMomentumScrollEnd={(event) =>
              setSelectedImageIndex(
                Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH),
              )
            }
            renderItem={({ item }) => (
              <View style={styles.viewerPage}>
                <Image
                  source={{ uri: getMediaUrl(item.imageUrl) }}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  keyboard: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  loadingText: {
    fontSize: 14,
    color: UPT.muted,
    marginTop: 14,
    fontWeight: "600",
  },
  notFoundIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: UPT.navySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  notFoundTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: UPT.ink,
    marginBottom: 15,
  },
  backToFeed: {
    backgroundColor: UPT.navy,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  backToFeedText: { fontSize: 13, fontWeight: "800", color: UPT.white },

  header: {
    height: 73,
    backgroundColor: UPT.white,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  headerButton: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: UPT.navySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  headerMore: {
    backgroundColor: UPT.soft,
    width: 34,
    height: 34,
    borderRadius: 12,
  },
  headerCenter: { flex: 1, paddingHorizontal: 13 },
  headerEyebrow: {
    color: UPT.jade,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: UPT.navy,
    marginTop: 3,
  },
  content: { paddingHorizontal: 15, paddingTop: 18, paddingBottom: 16 },
  contextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 12,
  },
  contextDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.jade,
  },
  contextText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
    color: UPT.jade,
  },
  contextLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#DBE4E4",
    marginHorizontal: 6,
  },
  contextTime: { fontSize: 11, color: UPT.muted },

  postCard: {
    backgroundColor: UPT.white,
    borderRadius: 23,
    paddingHorizontal: 15,
    paddingTop: 17,
    paddingBottom: 15,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  postHeader: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 17,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  avatarText: { fontSize: 15, fontWeight: "900", color: UPT.navy },
  anonymousAvatar: { backgroundColor: UPT.violetSoft },
  authorDetails: { flex: 1, marginLeft: 12 },
  authorNameRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  authorName: {
    color: UPT.ink,
    fontSize: 15,
    fontWeight: "800",
    flexShrink: 1,
  },
  anonymousTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: UPT.violetSoft,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  anonymousTagText: { fontSize: 10, fontWeight: "800", color: UPT.violet },
  majorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  majorText: { fontSize: 12, color: UPT.muted, flexShrink: 1 },
  postText: { marginTop: 17, fontSize: 15, lineHeight: 24, color: UPT.ink },

  singleFrame: {
    height: Math.min(SCREEN_WIDTH * 0.8, 350),
    marginTop: 16,
    overflow: "hidden",
    borderRadius: 15,
    backgroundColor: UPT.soft,
  },
  singleImage: { flex: 1 },
  twoFrame: {
    flexDirection: "row",
    height: 218,
    gap: 3,
    overflow: "hidden",
    borderRadius: 15,
    marginTop: 16,
  },
  twoImage: { flex: 1, backgroundColor: UPT.soft },
  threeFrame: {
    flexDirection: "row",
    height: 242,
    gap: 3,
    overflow: "hidden",
    borderRadius: 15,
    marginTop: 16,
  },
  threeLarge: { flex: 1, backgroundColor: UPT.soft },
  threeSide: { flex: 1, gap: 3 },
  threeSmall: { flex: 1, backgroundColor: UPT.soft },
  fourFrame: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
    borderRadius: 15,
    overflow: "hidden",
    marginTop: 16,
  },
  fourImage: {
    width: "49.4%",
    height: SCREEN_WIDTH < 380 ? 146 : 170,
    backgroundColor: UPT.soft,
  },
  fillImage: { width: "100%", height: "100%" },
  imageOverlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(15,33,49,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  imageOverlayText: { fontSize: 26, fontWeight: "900", color: UPT.white },

  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 19,
    paddingBottom: 13,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  statItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  statText: { color: UPT.muted, fontSize: 11, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 7, marginTop: 13 },
  actionPill: {
    flex: 1,
    backgroundColor: UPT.soft,
    height: 43,
    paddingHorizontal: 4,
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  actionLabel: { fontSize: 12, fontWeight: "800", color: UPT.ink },
  actionLiked: { backgroundColor: "#FCECED" },
  likedLabel: { color: UPT.red },
  actionSaved: { backgroundColor: UPT.navySoft },
  savedLabel: { color: UPT.navy },

  commentsHeading: {
    marginTop: 25,
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  commentsEyebrow: {
    color: UPT.jade,
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 1.2,
  },
  commentsTitle: {
    fontSize: 21,
    fontWeight: "900",
    color: UPT.navy,
    marginTop: 3,
  },
  countBadge: {
    minWidth: 33,
    height: 33,
    borderRadius: 12,
    backgroundColor: UPT.goldSoft,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 7,
  },
  countBadgeText: { fontWeight: "900", fontSize: 13, color: UPT.navy },
  emptyComments: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 22,
    padding: 26,
    alignItems: "center",
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mintSoft,
    marginBottom: 12,
  },
  emptyTitle: { color: UPT.ink, fontSize: 14, fontWeight: "800" },
  emptySubtitle: {
    textAlign: "center",
    fontSize: 12,
    color: UPT.muted,
    marginTop: 7,
    lineHeight: 18,
  },
  commentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 13,
  },
  commentAvatar: {
    width: 37,
    height: 37,
    borderRadius: 13,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  commentAnonymousAvatar: { backgroundColor: UPT.violetSoft },
  commentAvatarImage: { width: "100%", height: "100%" },
  commentAvatarText: { color: UPT.navy, fontSize: 11, fontWeight: "900" },
  commentContent: { flex: 1 },
  commentCard: {
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  commentTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  commentName: { color: UPT.ink, fontWeight: "800", fontSize: 13, flex: 1 },
  commentAnonymousName: { color: UPT.violet },
  commentMenu: {
    width: 24,
    height: 24,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  commentText: { color: UPT.ink, fontSize: 13, lineHeight: 20, marginTop: 5 },
  commentFoot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingHorizontal: 11,
    paddingTop: 8,
  },
  commentTime: { fontSize: 11, color: UPT.muted },
  replyText: { fontSize: 11, fontWeight: "800", color: UPT.jade },

  composer: {
    backgroundColor: UPT.white,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  anonymousModeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 10,
  },
  modeHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginRight: 3,
  },
  modeHeadingText: { color: UPT.muted, fontWeight: "700", fontSize: 11 },
  modeChip: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    backgroundColor: UPT.soft,
    borderRadius: 10,
  },
  modeChipSelected: { backgroundColor: UPT.violetSoft },
  modeText: { color: UPT.muted, fontWeight: "700", fontSize: 11 },
  modeTextSelected: { color: UPT.violet },
  composerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  composerAvatar: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: UPT.navySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  composerAnonymousAvatar: { backgroundColor: UPT.violetSoft },
  composerInput: {
    flex: 1,
    backgroundColor: UPT.paper,
    borderRadius: 18,
    minHeight: 43,
    maxHeight: 110,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13,
    lineHeight: 19,
    color: UPT.ink,
    textAlignVertical: "top",
  },
  sendButton: {
    width: 41,
    height: 41,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.jade,
  },
  sendButtonDisabled: { backgroundColor: "#9CBAB4" },

  // Đồng bộ 100% menu kiểu bottom sheet ở màn hình index.tsx.
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10,29,41,0.48)",
  },
  modalSheet: {
    backgroundColor: UPT.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 13,
    paddingBottom: 14,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#D7E1E4",
    marginBottom: 18,
  },
  sheetTitle: { color: UPT.navy, fontSize: 19, fontWeight: "900" },
  sheetExcerpt: {
    fontSize: 12,
    lineHeight: 18,
    color: UPT.muted,
    marginTop: 7,
    marginBottom: 12,
  },
  sheetHint: {
    fontSize: 12,
    lineHeight: 18,
    color: UPT.muted,
    marginTop: 8,
    marginBottom: 9,
  },
  sheetAction: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  sheetActionText: { color: UPT.ink, fontWeight: "700", fontSize: 14, flex: 1 },
  sheetClose: {
    height: 46,
    borderRadius: 16,
    marginTop: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#E9F0F3",
  },
  sheetCloseText: { fontSize: 13, fontWeight: "800", color: UPT.navy },

  viewer: { flex: 1, backgroundColor: "#091522", justifyContent: "center" },
  viewerBar: {
    position: "absolute",
    top: 43,
    left: 12,
    right: 12,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },
  viewerClose: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  viewerTitle: { color: UPT.white, fontSize: 14, fontWeight: "800" },
  viewerPage: {
    width: SCREEN_WIDTH,
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  viewerImage: { width: SCREEN_WIDTH, height: "86%" },
});
