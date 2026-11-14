import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  API_URL,
  Post as ApiPost,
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

const AVATAR_TONES = [
  { bg: "#E0E7FF", fg: "#4338CA" },
  { bg: "#EDE9FE", fg: "#6D28D9" },
  { bg: "#DCFCE7", fg: "#15803D" },
  { bg: "#FCE7F3", fg: "#BE185D" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#CFFAFE", fg: "#0E7490" },
];

/* =========================================================
   TYPES
========================================================= */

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
  // Số người lưu bài viết (null nếu Backend chưa gửi thông tin).
  saveCount: number | null;
  avatarTone: { bg: string; fg: string };
  avatarUrl: string | null;
  liked: boolean;
  isAnonymous: boolean;
};

/* =========================================================
   HELPERS
========================================================= */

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

  const diffMinutes = Math.floor((now.getTime() - createdAt.getTime()) / 60000);

  if (diffMinutes < 1) return "Vừa xong";
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ngày trước`;

  return createdAt.toLocaleDateString("vi-VN");
}

function mapApiPost(post: ApiPost, index: number): Post {
  const isAnonymous = Boolean(
    (post as ApiPost & { isAnonymous?: boolean }).isAnonymous,
  );

  // Nhận số lượt lưu do Backend trả về. Prisma có thể cung cấp
  // trực tiếp saveCount hoặc qua _count.savedBy.
  const withSaveCount = post as ApiPost & {
    saveCount?: number;
    savesCount?: number;
    savedCount?: number;
    _count?: { savedBy?: number };
  };
  const rawSaveCount =
    withSaveCount.saveCount ??
    withSaveCount.savesCount ??
    withSaveCount.savedCount ??
    withSaveCount._count?.savedBy;
  const saveCount =
    typeof rawSaveCount === "number" && Number.isFinite(rawSaveCount)
      ? Math.max(0, Math.trunc(rawSaveCount))
      : null;

  return {
    id: post.id,
    // Không liên kết hồ sơ thật từ một bài đăng ẩn danh.
    authorId: isAnonymous ? 0 : (post.author?.id ?? 0),
    name: isAnonymous
      ? "Một sinh viên ẩn danh"
      : post.author?.fullName || "Sinh viên UPT",
    time: formatTime(post.createdAt),
    major: isAnonymous
      ? "Chia sẻ ẩn danh"
      : post.author?.major || "Sinh viên UPT",
    text: post.content || "",
    images: Array.isArray(post.images) ? post.images : [],
    likes: post.likes || 0,
    comments: post.comments || 0,
    saveCount,
    avatarTone: AVATAR_TONES[index % AVATAR_TONES.length],
    avatarUrl: isAnonymous ? null : (post.author?.avatarUrl ?? null),
    liked: Boolean(post.liked),
    isAnonymous,
  };
}

function getPostImageUrl(imageUrl: string) {
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
    return imageUrl;
  }

  return `${API_URL}${imageUrl}`;
}

/* =========================================================
   SKELETON LOADING
========================================================= */

function Skeleton({ style }: { style?: ViewStyle }) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();

    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[styles.skeleton, style, { opacity }]} />;
}

function SkeletonPost() {
  return (
    <View style={styles.post}>
      <View style={styles.postHeader}>
        <Skeleton style={{ width: 44, height: 44, borderRadius: 22 }} />

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Skeleton style={{ width: "45%", height: 12 }} />
          <Skeleton style={{ width: "30%", height: 10, marginTop: 8 }} />
        </View>
      </View>

      <Skeleton style={{ width: "100%", height: 12, marginTop: 18 }} />
      <Skeleton style={{ width: "78%", height: 12, marginTop: 8 }} />
      <Skeleton
        style={{ width: "100%", height: 170, borderRadius: 14, marginTop: 16 }}
      />
    </View>
  );
}

/* =========================================================
   POST IMAGES
========================================================= */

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
      params: { id: String(postId) },
    });
  };

  const renderThumb = (
    image: PostImage,
    style: ViewStyle | ViewStyle[],
    overlay?: React.ReactNode,
  ) => (
    <TouchableOpacity
      key={image.id}
      activeOpacity={0.9}
      style={style}
      onPress={openPost}
    >
      <Image
        source={{ uri: getPostImageUrl(image.imageUrl) }}
        style={styles.gridImage}
        resizeMode="cover"
      />
      {overlay}
    </TouchableOpacity>
  );

  // 1 ẢNH
  if (safeImages.length === 1) {
    return (
      <View style={styles.imageFrame}>
        {renderThumb(safeImages[0], styles.singleImage)}
      </View>
    );
  }

  // 2 ẢNH
  if (safeImages.length === 2) {
    return (
      <View style={[styles.imageFrame, styles.twoImages]}>
        {safeImages.map((image) => renderThumb(image, styles.fill))}
      </View>
    );
  }

  // 3 ẢNH: 1 ảnh lớn bên trái, 2 ảnh xếp dọc bên phải
  if (safeImages.length === 3) {
    return (
      <View style={[styles.imageFrame, styles.threeImages]}>
        {renderThumb(safeImages[0], styles.fill)}

        <View style={styles.threeColumn}>
          {safeImages.slice(1).map((image) => renderThumb(image, styles.fill))}
        </View>
      </View>
    );
  }

  // 4+ ẢNH
  const visibleImages = safeImages.slice(0, 4);
  const remaining = safeImages.length - 4;

  return (
    <View style={[styles.imageFrame, styles.fourImages]}>
      {visibleImages.map((image, index) =>
        renderThumb(
          image,
          styles.fourImageItem,
          index === 3 && remaining > 0 ? (
            <View style={styles.moreImagesOverlay}>
              <Text style={styles.moreImagesText}>+{remaining}</Text>
            </View>
          ) : null,
        ),
      )}
    </View>
  );
}

/* =========================================================
   UPT LIFE - SOCIAL THREAD HOME
   Visual direction: minimal, text-first conversation feed
========================================================= */

type FeedMode = "all" | "saved";

const SIGNAL = {
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  dark: "#103B63",
  dark2: "#1E567E",
  muted: "#718296",
  border: "#E5EBED",
  lime: "#F7C554",
  limeDeep: "#D9A52B",
  coral: "#F6E6DD",
  lilac: "#EAF1F7",
  mist: "#EEF3F4",
  aqua: "#E6F5F1",
  jade: "#188978",
  blue: "#155E91",
  red: "#D95359",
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

export default function HomeScreen() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<number[]>([]);
  const [feedMode, setFeedMode] = useState<FeedMode>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);
  const [savingPostId, setSavingPostId] = useState<number | null>(null);
  const [hiddenPostIds, setHiddenPostIds] = useState<number[]>([]);
  const [menuPost, setMenuPost] = useState<Post | null>(null);
  const [menuIsMine, setMenuIsMine] = useState(false);
  const [sheetMode, setSheetMode] = useState<"menu" | "report">("menu");

  const listRef = useRef<FlatList<Post>>(null);
  const hasLoaded = useRef(false);
  const likingPostIds = useRef(new Set<number>());

  const loadUnreadNotifications = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        setUnreadCount(0);
        return;
      }
      const [result, settings] = await Promise.all([
        getNotifications(userId),
        getNotificationSettings(userId),
      ]);
      setUnreadCount(
        result.notifications.filter(
          (notification) =>
            !notification.isRead &&
            isNotificationTypeEnabled(notification.type, settings),
        ).length,
      );
    } catch (caught) {
      console.error("Unread notification error:", caught);
    }
  }, []);

  useEffect(() => {
    void loadUnreadNotifications();
    const interval = setInterval(() => void loadUnreadNotifications(), 4000);
    return () => clearInterval(interval);
  }, [loadUnreadNotifications]);

  const loadPosts = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else if (!hasLoaded.current) setLoading(true);
      setError("");

      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }

      const [feedData, savedData] = await Promise.all([
        getPosts(userId),
        getSavedPosts(userId),
      ]);

      setPosts(feedData.map((post, index) => mapApiPost(post, index)));
      setSavedPostIds(savedData.map((post) => post.id));
      // Một số API SavedPost có thể chỉ trả về ID. Chỉ map khi có đủ dữ liệu.
      setSavedPosts(
        savedData.flatMap((post, index) => {
          const item = post as ApiPost;
          return item.author?.id && item.createdAt
            ? [mapApiPost(item, index)]
            : [];
        }),
      );
      hasLoaded.current = true;
    } catch (caught) {
      console.error("Load posts error:", caught);
      setError("Không thể tải bảng tin.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void loadPosts();
      void loadUnreadNotifications();
    }, [loadUnreadNotifications]),
  );

  // Kết hợp bài đã lưu từ API và những bài có sẵn trên feed, tránh bỏ sót.
  const savedFeedPosts = [
    ...savedPosts,
    ...posts.filter(
      (post) =>
        savedPostIds.includes(post.id) &&
        !savedPosts.some((saved) => saved.id === post.id),
    ),
  ].filter((post) => savedPostIds.includes(post.id));
  const currentPosts = (feedMode === "saved" ? savedFeedPosts : posts).filter(
    (post) => !hiddenPostIds.includes(post.id),
  );

  const syncPost = (postId: number, changes: Partial<Post>) => {
    const patch = (items: Post[]) =>
      items.map((post) =>
        post.id === postId ? { ...post, ...changes } : post,
      );
    setPosts(patch);
    setSavedPosts(patch);
  };

  const handleLike = async (postId: number) => {
    if (likingPostIds.current.has(postId)) return;
    likingPostIds.current.add(postId);
    try {
      const post = [...posts, ...savedPosts].find((item) => item.id === postId);
      if (!post) return;
      syncPost(postId, {
        liked: !post.liked,
        likes: Math.max(0, post.likes + (post.liked ? -1 : 1)),
      });
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      const result = await toggleLike(postId, userId);
      syncPost(postId, { liked: result.liked, likes: result.likes });
    } catch (caught) {
      console.error("Like error:", caught);
      await loadPosts(true);
      Alert.alert("Không thể thích bài viết", "Vui lòng thử lại.");
    } finally {
      likingPostIds.current.delete(postId);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (deletingPostId !== null) return;
    try {
      setDeletingPostId(postId);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      await deletePost(postId, userId);
      setPosts((items) => items.filter((post) => post.id !== postId));
      setSavedPosts((items) => items.filter((post) => post.id !== postId));
      Alert.alert("Đã xóa", "Bài viết đã được xóa.");
    } catch (caught) {
      console.error("DELETE POST ERROR:", caught);
      Alert.alert(
        "Không thể xóa",
        caught instanceof Error ? caught.message : "Vui lòng thử lại.",
      );
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleToggleSave = async (postId: number) => {
    if (savingPostId !== null) return;
    try {
      setSavingPostId(postId);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      const wasSaved = savedPostIds.includes(postId);
      const saved = await toggleSavePost(postId, userId);

      // Cập nhật số lượt lưu ngay sau khi API trả kết quả.
      // Nếu chưa có số gốc từ Server, giữ null để tránh hiển thị sai.
      if (saved !== wasSaved) {
        const post = [...posts, ...savedPosts].find(
          (item) => item.id === postId,
        );
        if (post?.saveCount !== null && post?.saveCount !== undefined) {
          syncPost(postId, {
            saveCount: Math.max(0, post.saveCount + (saved ? 1 : -1)),
          });
        }
      }

      setSavedPostIds((ids) =>
        saved
          ? ids.includes(postId)
            ? ids
            : [...ids, postId]
          : ids.filter((id) => id !== postId),
      );
      if (saved) {
        const post = posts.find((item) => item.id === postId);
        if (post) {
          setSavedPosts((items) =>
            items.some((item) => item.id === postId) ? items : [post, ...items],
          );
        } else {
          await loadPosts(true);
        }
      } else {
        setSavedPosts((items) => items.filter((item) => item.id !== postId));
      }
    } catch (caught) {
      console.error("SAVE POST ERROR:", caught);
      Alert.alert(
        "Không thể lưu bài",
        caught instanceof Error ? caught.message : "Vui lòng thử lại.",
      );
    } finally {
      setSavingPostId(null);
    }
  };

  const submitPostReport = async (postId: number, reason: string) => {
    try {
      const userId = await getCurrentUserId();
      const token = await getAuthToken();
      if (!userId || !token) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
        router.replace("/login");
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
          description: "Báo cáo bài viết từ bảng tin UPT Life.",
          postId,
        }),
      });
      const result: { message?: string } | null = await response
        .json()
        .catch(() => null);
      if (response.status === 409) {
        Alert.alert(
          "Đã báo cáo",
          result?.message || "Bạn đã báo cáo bài này trước đó.",
        );
        return;
      }
      if (!response.ok)
        throw new Error(result?.message || "Không thể gửi báo cáo.");
      Alert.alert(
        "Đã gửi báo cáo",
        result?.message || "Quản trị viên sẽ xem xét báo cáo của bạn.",
      );
    } catch (caught) {
      console.error("REPORT POST ERROR:", caught);
      Alert.alert(
        "Không thể báo cáo",
        caught instanceof Error ? caught.message : "Vui lòng thử lại.",
      );
    }
  };

  const openPostMenu = async (post: Post) => {
    const userId = await getCurrentUserId();
    if (!userId) {
      router.replace("/login");
      return;
    }
    setMenuIsMine(post.authorId === userId);
    setSheetMode("menu");
    setMenuPost(post);
  };

  const chooseFeedMode = (mode: FeedMode) => {
    setFeedMode(mode);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const openPost = (postId: number) =>
    router.push({ pathname: "/post/[id]", params: { id: String(postId) } });
  const openProfile = (authorId: number) => {
    if (authorId <= 0) return;
    router.push({
      pathname: "/students/[id]",
      params: { id: String(authorId) },
    });
  };

  const renderPost = ({ item: post }: { item: Post; index: number }) => {
    const saved = savedPostIds.includes(post.id);
    const canOpenProfile = !post.isAnonymous && post.authorId > 0;

    return (
      <View style={styles.postCard}>
        <View style={styles.storyCategoryRow}>
          <View style={styles.storyCategoryBadge}>
            <View style={styles.categorySignalDot} />
            <Text style={styles.storyCategoryText}>
              {post.isAnonymous ? "GÓC ẨN DANH" : "CHUYỆN Ở UPT"}
            </Text>
          </View>
          <Text style={styles.postTime}>{post.time}</Text>
        </View>

        <View style={styles.postHeader}>
          <TouchableOpacity
            activeOpacity={canOpenProfile ? 0.7 : 1}
            disabled={!canOpenProfile}
            onPress={() => openProfile(post.authorId)}
            accessibilityLabel={
              canOpenProfile ? `Xem hồ sơ ${post.name}` : "Bài viết ẩn danh"
            }
          >
            {post.avatarUrl ? (
              <Image
                source={{ uri: getPostImageUrl(post.avatarUrl) }}
                style={styles.avatar}
              />
            ) : (
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: post.isAnonymous
                      ? SIGNAL.mist
                      : post.avatarTone.bg,
                  },
                ]}
              >
                {post.isAnonymous ? (
                  <Ionicons
                    name="person-outline"
                    size={23}
                    color={SIGNAL.muted}
                  />
                ) : (
                  <Text
                    style={[styles.avatarText, { color: post.avatarTone.fg }]}
                  >
                    {getInitials(post.name)}
                  </Text>
                )}
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.authorInfo}
            activeOpacity={canOpenProfile ? 0.7 : 1}
            disabled={!canOpenProfile}
            onPress={() => openProfile(post.authorId)}
          >
            <View style={styles.authorNameRow}>
              <Text numberOfLines={1} style={styles.authorName}>
                {post.name}
              </Text>
              {post.isAnonymous && (
                <Ionicons
                  name="lock-closed-outline"
                  size={13}
                  color={SIGNAL.muted}
                />
              )}
            </View>
            <View style={styles.majorRow}>
              <Ionicons name="school-outline" size={12} color={SIGNAL.jade} />
              <Text numberOfLines={1} style={styles.authorMajor}>
                {post.major}
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => void openPostMenu(post)}
            disabled={deletingPostId === post.id}
            accessibilityLabel="Tùy chọn bài viết"
          >
            <Ionicons name="ellipsis-horizontal" size={21} color={SIGNAL.ink} />
          </TouchableOpacity>
        </View>

        {post.text.trim().length > 0 && (
          <TouchableOpacity
            activeOpacity={0.84}
            onPress={() => openPost(post.id)}
          >
            <Text style={styles.postBody} numberOfLines={9}>
              {post.text}
            </Text>
          </TouchableOpacity>
        )}
        <PostImages images={post.images || []} postId={post.id} />

        <View style={styles.engagementRow}>
          <View style={styles.engagementLeft}>
            <Ionicons name="heart" size={13} color={SIGNAL.red} />
            <Text style={styles.engagementText}>{post.likes} lượt thích</Text>
          </View>
          <TouchableOpacity onPress={() => openPost(post.id)}>
            <Text style={styles.engagementText}>{post.comments} bình luận</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, post.liked && styles.actionActive]}
            onPress={() => void handleLike(post.id)}
            accessibilityLabel={post.liked ? "Bỏ thích" : "Thích"}
          >
            <Ionicons
              name={post.liked ? "heart" : "heart-outline"}
              size={19}
              color={post.liked ? SIGNAL.red : SIGNAL.ink}
            />
            <Text
              style={[styles.actionText, post.liked && styles.actionTextLiked]}
            >
              Thích
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => openPost(post.id)}
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={19}
              color={SIGNAL.ink}
            />
            <Text style={styles.actionText}>Trò chuyện</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, saved && styles.savedAction]}
            onPress={() => void handleToggleSave(post.id)}
            disabled={savingPostId === post.id}
            accessibilityLabel={`${saved ? "Bỏ lưu" : "Lưu bài viết"}. ${post.saveCount === null ? "Chưa có số liệu lượt lưu" : `${post.saveCount} lượt lưu`}`}
          >
            <Ionicons
              name={saved ? "bookmark" : "bookmark-outline"}
              size={19}
              color={saved ? SIGNAL.blue : SIGNAL.ink}
            />
            <Text
              style={[styles.actionText, saved && styles.saveText]}
              numberOfLines={1}
            >
              {saved ? "Đã lưu" : "Lưu"}{" "}
              {post.saveCount === null ? "—" : post.saveCount}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topbar}>
        <View style={styles.brandWrap}>
          <View style={styles.brandMark}>
            <Image
              source={require("../../../assets/images/upt-logo.png")}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          </View>
          <View style={styles.brandLabel}>
            <View style={styles.brandTitleRow}>
              <Text style={styles.brandUPT}>UPT</Text>
              <Text style={styles.brandLife}> life</Text>
              <View style={styles.brandAsterisk} />
            </View>
            <Text style={styles.brandSubtitle}>KHÔNG GIAN SINH VIÊN</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.roundAction}
            onPress={() => router.push("/(tabs)/students")}
            accessibilityLabel="Tìm kiếm sinh viên"
          >
            <Ionicons name="search" size={20} color={SIGNAL.dark} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.roundAction, styles.notificationAction]}
            onPress={() => router.push("/notifications")}
            accessibilityLabel="Thông báo"
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={SIGNAL.dark}
            />
            {unreadCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <FlatList<Post>
        ref={listRef}
        data={loading || error ? [] : currentPosts}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderPost}
        refreshing={refreshing}
        onRefresh={() => void loadPosts(true)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            {/* Banner gọn, không dùng overflow+elevation khiến trẻ em nội dung bị che trên Android. */}
            <View style={styles.hero}>
              <View style={styles.heroTag}>
                <Ionicons name="sparkles" size={12} color={SIGNAL.lime} />
                <Text style={styles.heroTagText}>CÂU CHUYỆN Ở UPT</Text>
              </View>
              <Text style={styles.heroTitle}>
                Chào ngày mới, sinh viên UPT!
              </Text>
              <Text style={styles.heroDescription}>
                Chia sẻ một điều thú vị và kết nối cùng bạn bè trong trường.
              </Text>
              <View style={styles.heroBottom}>
                <TouchableOpacity
                  style={styles.heroPrimaryButton}
                  onPress={() => router.push("/create-post")}
                  activeOpacity={0.86}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={18}
                    color={SIGNAL.dark}
                  />
                  <Text style={styles.heroPrimaryText}>Viết bài</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.heroSecondaryButton}
                  onPress={() => router.push("/(tabs)/students")}
                  activeOpacity={0.86}
                >
                  <Ionicons
                    name="people-outline"
                    size={17}
                    color={SIGNAL.white}
                  />
                  <Text style={styles.heroSecondaryText}>Tìm bạn</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.hubLabelRow}>
              <Text style={styles.kicker}>01 / KẾT NỐI</Text>
              <View style={styles.headerRule} />
              <Text style={styles.hubRightLabel}>CHẠM ĐỂ KHÁM PHÁ</Text>
            </View>

            <View style={styles.quickGrid}>
              <TouchableOpacity
                style={[styles.quickCard, styles.quickCardTeal]}
                onPress={() => router.push("/(tabs)/students")}
                activeOpacity={0.82}
              >
                <View style={styles.quickCardUpper}>
                  <Ionicons
                    name="people-outline"
                    size={23}
                    color={SIGNAL.dark}
                  />
                  <Ionicons
                    name="arrow-up-outline"
                    size={16}
                    color={SIGNAL.dark}
                    style={{ transform: [{ rotate: "45deg" }] }}
                  />
                </View>
                <Text style={styles.quickCardTitle}>
                  Tìm người{"\n"}cùng trường
                </Text>
                <Text style={styles.quickCardMeta}>KHÁM PHÁ SINH VIÊN</Text>
              </TouchableOpacity>
              <View style={styles.quickColumn}>
                <TouchableOpacity
                  style={[styles.quickMini, styles.quickMiniGold]}
                  onPress={() => router.push("/notifications")}
                >
                  <View style={styles.quickMiniTextWrap}>
                    <Text style={styles.quickMiniTitle}>Tin dành cho bạn</Text>
                    <Text style={styles.quickMiniDescription}>
                      {unreadCount > 0
                        ? `${unreadCount} thông báo chưa đọc`
                        : "Xem thông báo"}
                    </Text>
                  </View>
                  <Ionicons
                    name="notifications-outline"
                    size={22}
                    color={SIGNAL.dark}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickMini, styles.quickMiniWhite]}
                  onPress={() => chooseFeedMode("saved")}
                >
                  <View style={styles.quickMiniTextWrap}>
                    <Text style={styles.quickMiniTitle}>Góc lưu giữ</Text>
                    <Text style={styles.quickMiniDescription}>
                      Bài viết đã lưu
                    </Text>
                  </View>
                  <Ionicons
                    name="bookmark-outline"
                    size={22}
                    color={SIGNAL.blue}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={styles.composer}
              onPress={() => router.push("/create-post")}
              activeOpacity={0.85}
            >
              <View style={styles.composerIconWrap}>
                <Ionicons name="pencil" size={21} color={SIGNAL.white} />
              </View>
              <View style={styles.composerCopy}>
                <Text style={styles.composerTitle}>
                  Có gì mới trong ngày của bạn?
                </Text>
                <Text style={styles.composerSubtitle}>
                  Một câu hỏi, một bức ảnh, một niềm vui...
                </Text>
              </View>
              <Ionicons
                name="arrow-forward-circle"
                size={26}
                color={SIGNAL.jade}
              />
            </TouchableOpacity>

            <View style={styles.feedHeading}>
              <View>
                <Text style={styles.kicker}>02 / CỘNG ĐỒNG</Text>
                <Text style={styles.feedHeadingTitle}>
                  Chuyện sân trường<Text style={styles.feedHeadingDot}>.</Text>
                </Text>
                <Text style={styles.feedHeadingSubtitle}>
                  {loading
                    ? "Đang lấy những câu chuyện..."
                    : `${posts.length} bài viết trong bảng tin`}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.refreshButton}
                onPress={() => void loadPosts(true)}
                accessibilityLabel="Làm mới bảng tin"
              >
                <Ionicons name="refresh" size={19} color={SIGNAL.dark} />
              </TouchableOpacity>
            </View>
            <View style={styles.feedBar}>
              <TouchableOpacity
                style={[
                  styles.feedTab,
                  feedMode === "all" && styles.feedTabActive,
                ]}
                onPress={() => chooseFeedMode("all")}
                accessibilityRole="tab"
                accessibilityState={{ selected: feedMode === "all" }}
              >
                <Ionicons
                  name="layers-outline"
                  size={16}
                  color={feedMode === "all" ? SIGNAL.white : SIGNAL.muted}
                />
                <Text
                  style={[
                    styles.feedTabText,
                    feedMode === "all" && styles.feedTabTextActive,
                  ]}
                >
                  Tất cả câu chuyện
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.feedTab,
                  feedMode === "saved" && styles.feedTabActive,
                ]}
                onPress={() => chooseFeedMode("saved")}
                accessibilityRole="tab"
                accessibilityState={{ selected: feedMode === "saved" }}
              >
                <Ionicons
                  name="bookmark-outline"
                  size={16}
                  color={feedMode === "saved" ? SIGNAL.white : SIGNAL.muted}
                />
                <Text
                  style={[
                    styles.feedTabText,
                    feedMode === "saved" && styles.feedTabTextActive,
                  ]}
                >
                  Đã lưu
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.skeletonGroup}>
              <SkeletonPost />
              <SkeletonPost />
            </View>
          ) : error ? (
            <View style={styles.statusBox}>
              <Ionicons
                name="cloud-offline-outline"
                size={34}
                color={SIGNAL.blue}
              />
              <Text style={styles.statusTitle}>Chưa kết nối được bảng tin</Text>
              <Text style={styles.statusText}>
                Kiểm tra mạng và thử lại nhé.
              </Text>
              <TouchableOpacity
                style={styles.statusButton}
                onPress={() => void loadPosts(true)}
              >
                <Text style={styles.statusButtonText}>Tải lại</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.statusBox}>
              <Ionicons
                name={
                  feedMode === "saved"
                    ? "bookmark-outline"
                    : "chatbubbles-outline"
                }
                size={36}
                color={SIGNAL.blue}
              />
              <Text style={styles.statusTitle}>
                {feedMode === "saved"
                  ? "Góc lưu giữ đang trống"
                  : "Bạn sẽ mở lời đầu tiên?"}
              </Text>
              <Text style={styles.statusText}>
                {feedMode === "saved"
                  ? savedPostIds.length > 0
                    ? "Một số bài đã lưu chưa có đủ thông tin để hiển thị."
                    : "Lưu bài yêu thích để tìm lại tại đây."
                  : "Chia sẻ một điều thú vị với sinh viên UPT."}
              </Text>
              <TouchableOpacity
                style={styles.statusButton}
                onPress={() =>
                  feedMode === "saved"
                    ? chooseFeedMode("all")
                    : router.push("/create-post")
                }
              >
                <Text style={styles.statusButtonText}>
                  {feedMode === "saved" ? "Về bảng tin" : "Viết câu chuyện"}
                </Text>
              </TouchableOpacity>
            </View>
          )
        }
        ListFooterComponent={
          !loading && !error && currentPosts.length > 0 ? (
            <View style={styles.feedEnd}>
              <Ionicons
                name="checkmark-circle-outline"
                size={17}
                color={SIGNAL.jade}
              />
              <Text style={styles.feedEndText}>
                Bạn đã xem hết những chia sẻ ở đây
              </Text>
            </View>
          ) : null
        }
      />
      <TouchableOpacity
        style={styles.floatingCompose}
        onPress={() => router.push("/create-post")}
        activeOpacity={0.85}
        accessibilityLabel="Tạo bài viết mới"
      >
        <Ionicons name="add" size={27} color={SIGNAL.dark} />
      </TouchableOpacity>

      {/* Menu quản lý bài viết: lưu, ẩn tạm, báo cáo hoặc xóa. */}
      <Modal
        transparent
        visible={menuPost !== null}
        animationType="slide"
        onRequestClose={() => setMenuPost(null)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setMenuPost(null)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            {sheetMode === "menu" ? (
              <>
                <Text style={styles.sheetTitle}>Tùy chọn bài viết</Text>
                <Text numberOfLines={2} style={styles.sheetExcerpt}>
                  {menuPost?.text || "Bài viết"}
                </Text>
                <TouchableOpacity
                  style={styles.sheetAction}
                  onPress={() => {
                    const post = menuPost;
                    setMenuPost(null);
                    if (post) void handleToggleSave(post.id);
                  }}
                >
                  <Ionicons
                    name={
                      menuPost && savedPostIds.includes(menuPost.id)
                        ? "bookmark"
                        : "bookmark-outline"
                    }
                    size={21}
                    color={SIGNAL.ink}
                  />
                  <Text style={styles.sheetActionText}>
                    {menuPost && savedPostIds.includes(menuPost.id)
                      ? "Bỏ lưu bài viết"
                      : "Lưu bài viết"}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={SIGNAL.muted}
                  />
                </TouchableOpacity>
                {menuIsMine ? (
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={() => {
                      const post = menuPost;
                      setMenuPost(null);
                      if (!post) return;
                      Alert.alert(
                        "Xóa bài viết?",
                        "Hành động này không thể hoàn tác.",
                        [
                          { text: "Hủy", style: "cancel" },
                          {
                            text: "Xóa",
                            style: "destructive",
                            onPress: () => void handleDeletePost(post.id),
                          },
                        ],
                      );
                    }}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={21}
                      color={SIGNAL.red}
                    />
                    <Text
                      style={[styles.sheetActionText, { color: SIGNAL.red }]}
                    >
                      Xóa bài viết của bạn
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={SIGNAL.muted}
                    />
                  </TouchableOpacity>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.sheetAction}
                      onPress={() => {
                        const post = menuPost;
                        setMenuPost(null);
                        if (!post) return;
                        setHiddenPostIds((ids) =>
                          ids.includes(post.id) ? ids : [...ids, post.id],
                        );
                        Alert.alert(
                          "Đã ẩn tạm",
                          "Bài viết chỉ được ẩn trong phiên hiện tại.",
                        );
                      }}
                    >
                      <Ionicons
                        name="eye-off-outline"
                        size={21}
                        color={SIGNAL.ink}
                      />
                      <Text style={styles.sheetActionText}>
                        Ẩn khỏi bảng tin của tôi
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={SIGNAL.muted}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.sheetAction}
                      onPress={() => setSheetMode("report")}
                    >
                      <Ionicons
                        name="flag-outline"
                        size={21}
                        color={SIGNAL.red}
                      />
                      <Text
                        style={[styles.sheetActionText, { color: SIGNAL.red }]}
                      >
                        Báo cáo bài viết
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={SIGNAL.muted}
                      />
                    </TouchableOpacity>
                  </>
                )}
              </>
            ) : (
              <>
                <Text style={styles.sheetTitle}>Vì sao bạn báo cáo?</Text>
                <Text style={styles.sheetHint}>
                  Chọn một lý do để gửi tới quản trị viên.
                </Text>
                {REPORT_REASONS.map((reason) => (
                  <TouchableOpacity
                    key={reason.value}
                    style={styles.sheetAction}
                    onPress={() => {
                      const post = menuPost;
                      setMenuPost(null);
                      if (post) void submitPostReport(post.id, reason.value);
                    }}
                  >
                    <Ionicons name={reason.icon} size={21} color={SIGNAL.ink} />
                    <Text style={styles.sheetActionText}>{reason.label}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={SIGNAL.muted}
                    />
                  </TouchableOpacity>
                ))}
              </>
            )}
            <TouchableOpacity
              style={styles.sheetClose}
              onPress={() =>
                sheetMode === "report"
                  ? setSheetMode("menu")
                  : setMenuPost(null)
              }
            >
              <Text style={styles.sheetCloseText}>
                {sheetMode === "report" ? "Quay lại" : "Đóng"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SIGNAL.paper },
  listContent: { paddingHorizontal: 14, paddingBottom: 100 },
  topbar: {
    height: 76,
    paddingHorizontal: 15,
    backgroundColor: SIGNAL.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: SIGNAL.border,
  },
  brandWrap: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  brandMark: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#F1F6F9",
    borderWidth: 1,
    borderColor: SIGNAL.border,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  brandLogo: { width: 39, height: 39 },
  brandLabel: { flexShrink: 1 },
  brandTitleRow: { flexDirection: "row", alignItems: "center" },
  brandUPT: {
    fontSize: 22,
    fontWeight: "900",
    color: SIGNAL.dark,
    letterSpacing: -1.1,
  },
  brandLife: {
    fontSize: 22,
    fontWeight: "800",
    color: SIGNAL.jade,
    letterSpacing: -0.8,
  },
  brandAsterisk: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: SIGNAL.lime,
    marginLeft: 4,
    alignSelf: "flex-start",
    marginTop: 3,
  },
  brandSubtitle: {
    color: SIGNAL.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.05,
    marginTop: 1,
  },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  roundAction: {
    width: 39,
    height: 39,
    borderRadius: 14,
    backgroundColor: "#EDF3F5",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationAction: { backgroundColor: "#FFF4D6" },
  notificationBadge: {
    position: "absolute",
    top: -4,
    right: -5,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 3,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: SIGNAL.white,
    backgroundColor: SIGNAL.red,
    justifyContent: "center",
    alignItems: "center",
  },
  notificationBadgeText: {
    color: SIGNAL.white,
    fontSize: 9,
    fontWeight: "800",
  },

  // Không dùng overflow: hidden và elevation chung trên banner. Một số Android
  // có thể vẽ lớp nền đè lên các Text/Ionicons bên trong.
  hero: {
    marginTop: 12,
    borderRadius: 22,
    paddingHorizontal: 19,
    paddingTop: 17,
    paddingBottom: 18,
    backgroundColor: SIGNAL.dark,
  },
  heroTag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#23547A",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroTagText: {
    marginLeft: 6,
    fontSize: 10,
    fontWeight: "800",
    color: SIGNAL.white,
    letterSpacing: 0.6,
  },
  heroTitle: {
    color: SIGNAL.white,
    fontSize: isSmallScreen ? 21 : 23,
    lineHeight: isSmallScreen ? 27 : 29,
    fontWeight: "800",
    marginTop: 12,
  },
  heroDescription: {
    color: "#E2EBF2",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  heroBottom: { flexDirection: "row", alignItems: "center", marginTop: 13 },
  heroPrimaryButton: {
    height: 36,
    borderRadius: 11,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: SIGNAL.lime,
  },
  heroPrimaryText: {
    marginLeft: 5,
    fontSize: 12,
    fontWeight: "800",
    color: SIGNAL.dark,
  },
  heroSecondaryButton: {
    height: 36,
    borderRadius: 11,
    marginLeft: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  heroSecondaryText: {
    marginLeft: 6,
    fontSize: 12,
    color: SIGNAL.white,
    fontWeight: "700",
  },

  hubLabelRow: {
    marginTop: 17,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  kicker: {
    fontSize: 10,
    letterSpacing: 1.7,
    color: SIGNAL.jade,
    fontWeight: "900",
  },
  headerRule: { flex: 1, height: 1, backgroundColor: "#DDE6E5" },
  hubRightLabel: {
    fontSize: 8.5,
    letterSpacing: 0.7,
    color: SIGNAL.muted,
    fontWeight: "700",
  },
  quickGrid: { flexDirection: "row", gap: 10, height: 122 },
  quickCard: {
    flex: 1.1,
    borderRadius: 19,
    padding: 12,
    justifyContent: "space-between",
  },
  quickCardTeal: { backgroundColor: "#CDECE3" },
  quickCardUpper: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  quickCardTitle: {
    color: SIGNAL.dark,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3,
    lineHeight: 20,
  },
  quickCardMeta: {
    color: "#367A74",
    fontWeight: "800",
    letterSpacing: 0.5,
    fontSize: 8.5,
  },
  quickColumn: { flex: 1, gap: 10 },
  quickMini: {
    flex: 1,
    borderRadius: 17,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  quickMiniGold: { backgroundColor: "#FFE5AA" },
  quickMiniWhite: {
    backgroundColor: SIGNAL.white,
    borderWidth: 1,
    borderColor: SIGNAL.border,
  },
  quickMiniTextWrap: { flex: 1 },
  quickMiniTitle: {
    fontWeight: "800",
    color: SIGNAL.dark,
    fontSize: isSmallScreen ? 10.5 : 11.5,
  },
  quickMiniDescription: { marginTop: 3, fontSize: 10, color: "#617789" },

  composer: {
    marginTop: 13,
    backgroundColor: SIGNAL.white,
    padding: 13,
    borderRadius: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderWidth: 1,
    borderColor: SIGNAL.border,
  },
  composerIconWrap: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: SIGNAL.jade,
    justifyContent: "center",
    alignItems: "center",
  },
  composerCopy: { flex: 1 },
  composerTitle: {
    color: SIGNAL.ink,
    fontSize: isSmallScreen ? 12 : 13.5,
    fontWeight: "800",
  },
  composerSubtitle: {
    color: SIGNAL.muted,
    marginTop: 4,
    fontSize: isSmallScreen ? 10 : 11,
  },

  feedHeading: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  feedHeadingTitle: {
    fontSize: isSmallScreen ? 23 : 27,
    fontWeight: "900",
    color: SIGNAL.ink,
    letterSpacing: -0.85,
    marginTop: 5,
  },
  feedHeadingDot: { color: SIGNAL.jade },
  feedHeadingSubtitle: { color: SIGNAL.muted, fontSize: 11.5, marginTop: 5 },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: SIGNAL.white,
    borderWidth: 1,
    borderColor: SIGNAL.border,
    alignItems: "center",
    justifyContent: "center",
  },
  feedBar: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 18,
    backgroundColor: "#EAF0F0",
    marginBottom: 15,
    gap: 4,
  },
  feedTab: {
    flex: 1,
    height: 41,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  feedTabActive: { backgroundColor: SIGNAL.dark },
  feedTabText: {
    fontSize: isSmallScreen ? 11 : 12.5,
    fontWeight: "800",
    color: SIGNAL.muted,
  },
  feedTabTextActive: { color: SIGNAL.white },

  postCard: {
    backgroundColor: SIGNAL.white,
    borderRadius: 23,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: SIGNAL.border,
  },
  storyCategoryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#ECF0F2",
  },
  storyCategoryBadge: { flexDirection: "row", alignItems: "center", gap: 6 },
  categorySignalDot: {
    width: 7,
    height: 7,
    backgroundColor: SIGNAL.jade,
    borderRadius: 4,
  },
  storyCategoryText: {
    fontWeight: "900",
    letterSpacing: 1.25,
    color: SIGNAL.jade,
    fontSize: 9,
  },
  postTime: { fontSize: 10.5, color: SIGNAL.muted },
  postHeader: { flexDirection: "row", alignItems: "center", marginTop: 13 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarText: { fontWeight: "900", fontSize: 14 },
  authorInfo: { flex: 1, marginLeft: 11, marginRight: 3 },
  authorNameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  authorName: {
    fontSize: 14,
    fontWeight: "900",
    color: SIGNAL.ink,
    flexShrink: 1,
  },
  majorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  authorMajor: { color: SIGNAL.muted, fontSize: 11.5, flexShrink: 1 },
  menuButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: SIGNAL.mist,
    justifyContent: "center",
    alignItems: "center",
  },
  postBody: { marginTop: 14, fontSize: 15, lineHeight: 24, color: SIGNAL.ink },
  engagementRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 15,
    paddingBottom: 12,
  },
  engagementLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  engagementText: { fontSize: 11.5, fontWeight: "600", color: SIGNAL.muted },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: SIGNAL.border,
    paddingTop: 12,
    gap: 7,
  },
  actionButton: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: "#F2F6F7",
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  actionActive: { backgroundColor: "#FEF0EE" },
  actionText: {
    color: SIGNAL.ink,
    fontWeight: "800",
    fontSize: isSmallScreen ? 10 : 11.5,
  },
  actionTextLiked: { color: SIGNAL.red },
  savedAction: { backgroundColor: "#E7F1F8" },
  saveText: { color: SIGNAL.blue },

  post: {
    backgroundColor: SIGNAL.white,
    borderRadius: 22,
    padding: 15,
    marginBottom: 14,
  },
  skeletonGroup: {},
  skeleton: { borderRadius: 7, backgroundColor: "#E8EFF0" },
  imageFrame: {
    marginTop: 13,
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: SIGNAL.mist,
  },
  gridImage: { width: "100%", height: "100%" },
  fill: { flex: 1, backgroundColor: SIGNAL.mist },
  singleImage: { width: "100%", height: isSmallScreen ? 230 : 280 },
  twoImages: {
    flexDirection: "row",
    gap: 3,
    height: isSmallScreen ? 195 : 222,
  },
  threeImages: {
    flexDirection: "row",
    gap: 3,
    height: isSmallScreen ? 210 : 236,
  },
  threeColumn: { flex: 1, gap: 3 },
  fourImages: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
  fourImageItem: {
    width: "49.4%",
    height: isSmallScreen ? 143 : 174,
    backgroundColor: SIGNAL.mist,
  },
  moreImagesOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(11,36,53,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  moreImagesText: { fontSize: 26, color: SIGNAL.white, fontWeight: "900" },

  statusBox: {
    padding: 29,
    borderRadius: 22,
    backgroundColor: SIGNAL.white,
    alignItems: "center",
    borderWidth: 1,
    borderColor: SIGNAL.border,
  },
  statusTitle: {
    textAlign: "center",
    color: SIGNAL.ink,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 13,
  },
  statusText: {
    textAlign: "center",
    fontSize: 12,
    lineHeight: 19,
    color: SIGNAL.muted,
    marginTop: 7,
  },
  statusButton: {
    borderRadius: 14,
    backgroundColor: SIGNAL.jade,
    height: 42,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 19,
  },
  statusButtonText: { color: SIGNAL.white, fontWeight: "800", fontSize: 13 },
  feedEnd: {
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
    paddingVertical: 27,
  },
  feedEndText: { fontSize: 12, color: SIGNAL.muted },
  floatingCompose: {
    position: "absolute",
    bottom: 22,
    right: 20,
    width: 57,
    height: 57,
    borderRadius: 19,
    backgroundColor: SIGNAL.lime,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: SIGNAL.dark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.23,
    shadowRadius: 11,
    elevation: 7,
  },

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
    backgroundColor: SIGNAL.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 13,
    paddingBottom: 29,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#D7E1E4",
    marginBottom: 18,
  },
  sheetTitle: { color: SIGNAL.dark, fontSize: 19, fontWeight: "900" },
  sheetExcerpt: {
    fontSize: 12,
    lineHeight: 18,
    color: SIGNAL.muted,
    marginTop: 7,
    marginBottom: 12,
  },
  sheetHint: {
    fontSize: 12,
    lineHeight: 18,
    color: SIGNAL.muted,
    marginTop: 8,
    marginBottom: 9,
  },
  sheetAction: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: SIGNAL.border,
  },
  sheetActionText: {
    color: SIGNAL.ink,
    fontWeight: "700",
    fontSize: 14,
    flex: 1,
  },
  sheetClose: {
    height: 46,
    borderRadius: 16,
    marginTop: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#E9F0F3",
  },
  sheetCloseText: { fontSize: 13, fontWeight: "800", color: SIGNAL.dark },
});
