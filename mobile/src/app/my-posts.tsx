import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  deletePost,
  getSavedPosts,
  getUserPosts,
  toggleLike,
  toggleSavePost,
  type Post,
} from "../services/api";
import { getCurrentUserId } from "../services/auth";

// Bộ nhận diện UPT Life – Campus Hub, dùng chung với Home và Trang cá nhân.
const UPT = {
  navy: "#103B63",
  navySoft: "#1E567E",
  jade: "#188978",
  mint: "#CDECE3",
  mintSoft: "#E5F5EF",
  gold: "#F7C554",
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  muted: "#718296",
  border: "#E5EBED",
  mist: "#EEF3F4",
  red: "#C94C55",
  redLight: "#FFF0F0",
} as const;

type PostFilter = "all" | "photos";
type PostSort = "newest" | "oldest";
type SheetMode = "options" | "confirm-delete";

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Gần đây";

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Vừa xong";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

function getMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
}

function getSaveCount(post: Post): number | null {
  // Chỉ hiển thị số thật nếu Backend cung cấp, không tự giả định là 0.
  const extended = post as Post & {
    saveCount?: number;
    savedCount?: number;
    savesCount?: number;
    _count?: { savedBy?: number };
  };
  const count =
    extended.saveCount ??
    extended.savedCount ??
    extended.savesCount ??
    extended._count?.savedBy;

  return typeof count === "number" && Number.isFinite(count)
    ? Math.max(0, Math.trunc(count))
    : null;
}

function isConfession(post: Post): boolean {
  return Boolean((post as Post & { isAnonymous?: boolean }).isAnonymous);
}

function hasPhotos(post: Post): boolean {
  return Array.isArray(post.images) && post.images.length > 0;
}

export default function MyPostsScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [likingId, setLikingId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [filter, setFilter] = useState<PostFilter>("all");
  const [sort, setSort] = useState<PostSort>("newest");
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [sheetMode, setSheetMode] = useState<SheetMode>("options");

  const loadedOnce = useRef(false);
  const fetching = useRef(false);

  const loadData = useCallback(async (showLoading = false) => {
    if (fetching.current) return;
    fetching.current = true;
    if (showLoading) setLoading(true);

    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }

      const [userPosts, savedPosts] = await Promise.all([
        getUserPosts(userId, userId),
        getSavedPosts(userId).catch((error) => {
          // Không để API lưu bài bị lỗi làm mất cả danh sách bài viết.
          console.warn("LOAD SAVED POSTS ERROR:", error);
          return null;
        }),
      ]);

      setPosts(Array.isArray(userPosts) ? userPosts : []);
      if (Array.isArray(savedPosts)) {
        setSavedIds(savedPosts.map((item) => item.id));
      }
      setLoadError(false);
    } catch (error) {
      console.error("LOAD MY POSTS ERROR:", error);
      setLoadError(true);
      Alert.alert("Không thể tải bài viết", "Vui lòng thử làm mới danh sách.");
    } finally {
      loadedOnce.current = true;
      fetching.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData(!loadedOnce.current);
    }, [loadData]),
  );

  const refresh = () => {
    setRefreshing(true);
    void loadData(false);
  };

  const imagePostCount = useMemo(() => posts.filter(hasPhotos).length, [posts]);

  const visiblePosts = useMemo(() => {
    const filtered = filter === "photos" ? posts.filter(hasPhotos) : posts;
    return [...filtered].sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime() || 0;
      const dateB = new Date(b.createdAt).getTime() || 0;
      return sort === "newest" ? dateB - dateA : dateA - dateB;
    });
  }, [posts, filter, sort]);

  const selectedPost = posts.find((item) => item.id === selectedPostId) ?? null;

  const openPost = (postId: number) => {
    setSelectedPostId(null);
    router.push({
      pathname: "/post/[id]",
      params: { id: String(postId) },
    });
  };

  const openMenu = (postId: number) => {
    setSheetMode("options");
    setSelectedPostId(postId);
  };

  const closeMenu = () => {
    if (deletingId !== null) return;
    setSelectedPostId(null);
    setSheetMode("options");
  };

  const handleLike = async (postId: number) => {
    if (likingId !== null) return;
    const previous = posts.find((item) => item.id === postId);
    if (!previous) return;

    const userId = await getCurrentUserId();
    if (!userId) {
      router.replace("/login");
      return;
    }

    setLikingId(postId);
    setPosts((current) =>
      current.map((item) =>
        item.id === postId
          ? {
              ...item,
              liked: !item.liked,
              likes: item.liked ? Math.max(0, item.likes - 1) : item.likes + 1,
            }
          : item,
      ),
    );

    try {
      const result = await toggleLike(postId, userId);
      setPosts((current) =>
        current.map((item) =>
          item.id === postId
            ? { ...item, liked: result.liked, likes: result.likes }
            : item,
        ),
      );
    } catch (error) {
      console.error("LIKE MY POST ERROR:", error);
      setPosts((current) =>
        current.map((item) => (item.id === postId ? previous : item)),
      );
      Alert.alert("Lỗi", "Không thể cập nhật lượt thích.");
    } finally {
      setLikingId(null);
    }
  };

  const handleSave = async (postId: number) => {
    if (savingId !== null) return;
    const target = posts.find((item) => item.id === postId);
    if (!target || isConfession(target)) return;

    const userId = await getCurrentUserId();
    if (!userId) {
      router.replace("/login");
      return;
    }

    setSavingId(postId);
    try {
      const isSaved = await toggleSavePost(postId, userId);
      const wasSaved = savedIds.includes(postId);
      setSavedIds((current) =>
        isSaved
          ? [...new Set([...current, postId])]
          : current.filter((id) => id !== postId),
      );

      if (isSaved !== wasSaved) {
        setPosts((current) =>
          current.map((item) => {
            if (item.id !== postId) return item;
            const previousCount = getSaveCount(item);
            if (previousCount === null) return item;
            return {
              ...item,
              saveCount: Math.max(0, previousCount + (isSaved ? 1 : -1)),
            };
          }),
        );
      }
    } catch (error) {
      console.error("SAVE MY POST ERROR:", error);
      Alert.alert("Lỗi", "Không thể cập nhật bài viết đã lưu.");
    } finally {
      setSavingId(null);
    }
  };

  const deleteSelectedPost = async () => {
    if (selectedPostId === null || deletingId !== null) return;
    const postId = selectedPostId;
    const userId = await getCurrentUserId();
    if (!userId) {
      router.replace("/login");
      return;
    }

    try {
      setDeletingId(postId);
      await deletePost(postId, userId);
      setPosts((current) => current.filter((item) => item.id !== postId));
      setSavedIds((current) => current.filter((id) => id !== postId));
      setSelectedPostId(null);
      setSheetMode("options");
    } catch (error) {
      console.error("DELETE MY POST ERROR:", error);
      Alert.alert(
        "Không thể xóa bài viết",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top"]}>
        {/* Header cùng nhận diện UPT Life */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.75}
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={22} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>UPT LIFE / GÓC CỦA BẠN</Text>
            <Text style={styles.headerTitle}>Bài viết của tôi</Text>
          </View>
          <TouchableOpacity
            style={styles.headerCreate}
            onPress={() => router.push("/create-post")}
            activeOpacity={0.75}
            accessibilityLabel="Tạo bài viết"
          >
            <Ionicons name="add" size={24} color={UPT.navy} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.loadingText}>Đang tải bài viết của bạn...</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                colors={[UPT.jade]}
                tintColor={UPT.jade}
              />
            }
          >
            {/* Banner gọn: không dùng lớp phủ có thể che nội dung Android */}
            <View style={styles.hero}>
              <View style={styles.heroCopy}>
                <View style={styles.heroLabelRow}>
                  <Ionicons name="book-outline" size={14} color={UPT.gold} />
                  <Text style={styles.heroEyebrow}>NHẬT KÝ SINH VIÊN</Text>
                </View>
                <Text style={styles.heroTitle}>Mỗi bài viết, một dấu ấn.</Text>
                <Text style={styles.heroSubtitle}>
                  Những câu chuyện bạn đã chia sẻ cùng cộng đồng UPT.
                </Text>
              </View>
              <View style={styles.heroCount}>
                <Text style={styles.heroCountNumber}>{posts.length}</Text>
                <Text style={styles.heroCountLabel}>bài viết</Text>
              </View>
            </View>

            <View style={styles.quickSummary}>
              <View style={styles.summaryIcon}>
                <Ionicons name="images-outline" size={19} color={UPT.jade} />
              </View>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryStrong}>{imagePostCount}</Text> bài
                viết có ảnh
              </Text>
              <TouchableOpacity
                style={styles.newPostChip}
                activeOpacity={0.8}
                onPress={() => router.push("/create-post")}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={17}
                  color={UPT.navy}
                />
                <Text style={styles.newPostText}>Viết bài</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.sectionIcon}>
                <Ionicons name="layers-outline" size={17} color={UPT.navy} />
              </View>
              <View style={styles.sectionCopy}>
                <Text style={styles.sectionTitle}>Bài đăng của bạn</Text>
                <Text style={styles.sectionHint}>
                  Xem lại và quản lý nội dung đã đăng
                </Text>
              </View>
            </View>

            <View style={styles.filterRow}>
              <View style={styles.filterGroup}>
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    filter === "all" && styles.filterChipActive,
                  ]}
                  onPress={() => setFilter("all")}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterLabel,
                      filter === "all" && styles.filterLabelActive,
                    ]}
                  >
                    Tất cả ({posts.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    filter === "photos" && styles.filterChipActive,
                  ]}
                  onPress={() => setFilter("photos")}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterLabel,
                      filter === "photos" && styles.filterLabelActive,
                    ]}
                  >
                    Có ảnh ({imagePostCount})
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.sortButton}
                onPress={() =>
                  setSort((current) =>
                    current === "newest" ? "oldest" : "newest",
                  )
                }
                activeOpacity={0.75}
                accessibilityLabel={
                  sort === "newest" ? "Sắp xếp mới nhất" : "Sắp xếp cũ nhất"
                }
              >
                <Ionicons
                  name="swap-vertical-outline"
                  size={17}
                  color={UPT.navy}
                />
                <Text style={styles.sortText}>
                  {sort === "newest" ? "Mới" : "Cũ"}
                </Text>
              </TouchableOpacity>
            </View>

            {loadError && posts.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={30}
                    color={UPT.navy}
                  />
                </View>
                <Text style={styles.emptyTitle}>Không tải được bài viết</Text>
                <Text style={styles.emptyDescription}>
                  Kiểm tra kết nối mạng rồi thử lại.
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => void loadData(true)}
                >
                  <Text style={styles.emptyButtonText}>Thử lại</Text>
                </TouchableOpacity>
              </View>
            ) : visiblePosts.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name={
                      filter === "photos"
                        ? "images-outline"
                        : "document-text-outline"
                    }
                    size={30}
                    color={UPT.navy}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {filter === "photos"
                    ? "Chưa có bài viết kèm ảnh"
                    : "Bạn chưa có bài viết nào"}
                </Text>
                <Text style={styles.emptyDescription}>
                  {filter === "photos"
                    ? "Các bài viết có ảnh sẽ hiển thị tại đây."
                    : "Chia sẻ câu chuyện đầu tiên của bạn trên UPT Life nhé."}
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() =>
                    filter === "photos"
                      ? setFilter("all")
                      : router.push("/create-post")
                  }
                >
                  <Text style={styles.emptyButtonText}>
                    {filter === "photos" ? "Xem tất cả" : "Tạo bài viết"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              visiblePosts.map((post) => {
                const confession = isConfession(post);
                const saved = savedIds.includes(post.id);
                const saveCount = getSaveCount(post);
                const postImages = Array.isArray(post.images)
                  ? post.images
                  : [];
                const firstImage = postImages[0];
                const imageUri = firstImage
                  ? getMediaUrl(firstImage.imageUrl)
                  : "";

                return (
                  <View key={post.id} style={styles.postCard}>
                    <View style={styles.postTop}>
                      <View
                        style={[
                          styles.postMarker,
                          confession && styles.confessionMarker,
                        ]}
                      >
                        <Ionicons
                          name={
                            confession
                              ? "eye-off-outline"
                              : "document-text-outline"
                          }
                          size={18}
                          color={confession ? UPT.jade : UPT.navy}
                        />
                      </View>
                      <View style={styles.postMeta}>
                        <Text style={styles.postTopLabel}>
                          {confession
                            ? "Confession của bạn"
                            : "Bài viết của bạn"}
                        </Text>
                        <View style={styles.postTimeRow}>
                          <Ionicons
                            name="time-outline"
                            size={12}
                            color={UPT.muted}
                          />
                          <Text style={styles.postTime}>
                            {formatTime(post.createdAt)}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.moreButton}
                        onPress={() => openMenu(post.id)}
                        activeOpacity={0.75}
                        accessibilityLabel="Tùy chọn bài viết"
                      >
                        <Ionicons
                          name="ellipsis-horizontal"
                          size={21}
                          color={UPT.navy}
                        />
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => openPost(post.id)}
                      style={styles.postTextTap}
                    >
                      <Text style={styles.postText} numberOfLines={6}>
                        {post.content?.trim() ||
                          (postImages.length
                            ? "Bài viết có hình ảnh"
                            : "Bài viết của bạn")}
                      </Text>
                    </TouchableOpacity>

                    {Boolean(imageUri) && (
                      <TouchableOpacity
                        style={styles.previewFrame}
                        activeOpacity={0.9}
                        onPress={() => openPost(post.id)}
                      >
                        <Image
                          source={{ uri: imageUri }}
                          style={styles.previewImage}
                          resizeMode="cover"
                        />
                        {postImages.length > 1 && (
                          <View style={styles.imageCountBadge}>
                            <Ionicons
                              name="images-outline"
                              size={13}
                              color={UPT.white}
                            />
                            <Text style={styles.imageCountText}>
                              {postImages.length} ảnh
                            </Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    )}

                    <View style={styles.statsRow}>
                      <View style={styles.statPiece}>
                        <Ionicons name="heart" size={13} color={UPT.red} />
                        <Text style={styles.statText}>
                          {post.likes} lượt thích
                        </Text>
                      </View>
                      <View style={styles.statPiece}>
                        <Ionicons
                          name="chatbubble"
                          size={12}
                          color={UPT.jade}
                        />
                        <Text style={styles.statText}>
                          {post.comments} bình luận
                        </Text>
                      </View>
                      {!confession && (
                        <View style={styles.statPiece}>
                          <Ionicons
                            name="bookmark"
                            size={12}
                            color={UPT.navy}
                          />
                          <Text style={styles.statText}>
                            {saveCount === null ? "—" : saveCount} lưu
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={[
                          styles.actionButton,
                          post.liked && styles.likedAction,
                        ]}
                        onPress={() => void handleLike(post.id)}
                        disabled={likingId === post.id}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name={post.liked ? "heart" : "heart-outline"}
                          size={18}
                          color={post.liked ? UPT.red : UPT.navy}
                        />
                        <Text
                          style={[
                            styles.actionText,
                            post.liked && styles.likedText,
                          ]}
                        >
                          Thích
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => openPost(post.id)}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name="chatbubble-outline"
                          size={18}
                          color={UPT.navy}
                        />
                        <Text style={styles.actionText}>Bình luận</Text>
                      </TouchableOpacity>
                      {!confession && (
                        <TouchableOpacity
                          style={[
                            styles.actionButton,
                            saved && styles.savedAction,
                          ]}
                          onPress={() => void handleSave(post.id)}
                          disabled={savingId === post.id}
                          activeOpacity={0.75}
                        >
                          {savingId === post.id ? (
                            <ActivityIndicator size="small" color={UPT.navy} />
                          ) : (
                            <Ionicons
                              name={saved ? "bookmark" : "bookmark-outline"}
                              size={18}
                              color={UPT.navy}
                            />
                          )}
                          <Text style={styles.actionText}>
                            {saved ? "Đã lưu" : "Lưu"}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}

            <Text style={styles.footerText}>UPT LIFE · CHUYỆN SÂN TRƯỜNG</Text>
          </ScrollView>
        )}

        {/* Bottom sheet menu giống Home và Chi tiết bài viết. */}
        <Modal
          visible={selectedPostId !== null}
          animationType="slide"
          transparent
          onRequestClose={closeMenu}
        >
          <View style={styles.sheetOverlay}>
            <Pressable style={styles.sheetBackdrop} onPress={closeMenu} />
            <View style={styles.sheet}>
              <View style={styles.sheetHandle} />
              {sheetMode === "options" ? (
                <>
                  <Text style={styles.sheetTitle}>Tùy chọn bài viết</Text>
                  <Text style={styles.sheetExcerpt} numberOfLines={2}>
                    {selectedPost?.content?.trim() || "Bài viết của bạn"}
                  </Text>
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={() => selectedPost && openPost(selectedPost.id)}
                  >
                    <View style={styles.sheetActionIcon}>
                      <Ionicons
                        name="open-outline"
                        size={19}
                        color={UPT.navy}
                      />
                    </View>
                    <Text style={styles.sheetActionText}>
                      Xem chi tiết bài viết
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={UPT.muted}
                    />
                  </TouchableOpacity>
                  {selectedPost && !isConfession(selectedPost) && (
                    <TouchableOpacity
                      style={styles.sheetAction}
                      disabled={savingId === selectedPost.id}
                      onPress={async () => {
                        await handleSave(selectedPost.id);
                        closeMenu();
                      }}
                    >
                      <View style={styles.sheetActionIcon}>
                        <Ionicons
                          name={
                            savedIds.includes(selectedPost.id)
                              ? "bookmark"
                              : "bookmark-outline"
                          }
                          size={19}
                          color={UPT.jade}
                        />
                      </View>
                      <Text style={styles.sheetActionText}>
                        {savedIds.includes(selectedPost.id)
                          ? "Bỏ lưu bài viết"
                          : "Lưu bài viết"}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={UPT.muted}
                      />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={() => setSheetMode("confirm-delete")}
                  >
                    <View
                      style={[styles.sheetActionIcon, styles.deleteActionIcon]}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={UPT.red}
                      />
                    </View>
                    <Text style={[styles.sheetActionText, styles.dangerText]}>
                      Xóa bài viết
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={UPT.red}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sheetClose}
                    onPress={closeMenu}
                  >
                    <Text style={styles.sheetCloseText}>Đóng</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <View style={styles.deleteTitleRow}>
                    <View style={styles.deletePromptIcon}>
                      <Ionicons
                        name="trash-outline"
                        size={22}
                        color={UPT.red}
                      />
                    </View>
                    <Text style={styles.sheetTitle}>Xóa bài viết?</Text>
                  </View>
                  <Text style={styles.deletePromptText}>
                    Bài viết sẽ bị xóa khỏi UPT Life. Bạn có chắc muốn tiếp tục?
                  </Text>
                  <TouchableOpacity
                    style={styles.confirmDeleteButton}
                    disabled={deletingId !== null}
                    onPress={() => void deleteSelectedPost()}
                  >
                    {deletingId !== null ? (
                      <ActivityIndicator size="small" color={UPT.white} />
                    ) : (
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={UPT.white}
                      />
                    )}
                    <Text style={styles.confirmDeleteText}>
                      {deletingId !== null ? "Đang xóa..." : "Xác nhận xóa"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sheetClose}
                    disabled={deletingId !== null}
                    onPress={() => setSheetMode("options")}
                  >
                    <Text style={styles.sheetCloseText}>Quay lại</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  header: {
    minHeight: 70,
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.navySoft,
  },
  headerCenter: { flex: 1, marginLeft: 12, marginRight: 8 },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.gold,
    letterSpacing: 1.2,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: UPT.white,
    marginTop: 3,
  },
  headerCreate: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  loadingText: { color: UPT.muted, marginTop: 12, fontSize: 13 },
  scrollContent: { paddingHorizontal: 15, paddingTop: 16, paddingBottom: 44 },
  hero: {
    backgroundColor: UPT.navy,
    borderRadius: 20,
    padding: 17,
    minHeight: 138,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heroCopy: { flex: 1 },
  heroLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroEyebrow: {
    color: UPT.gold,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: UPT.white,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "900",
    marginTop: 11,
  },
  heroSubtitle: {
    color: "#DCE9EB",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 7,
  },
  heroCount: {
    backgroundColor: UPT.gold,
    borderRadius: 16,
    minWidth: 75,
    minHeight: 85,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  heroCountNumber: { color: UPT.navy, fontSize: 29, fontWeight: "900" },
  heroCountLabel: { color: UPT.navy, fontSize: 10, fontWeight: "700" },
  quickSummary: {
    marginTop: 10,
    backgroundColor: UPT.mint,
    borderRadius: 16,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    gap: 8,
  },
  summaryIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryText: { flex: 1, color: UPT.navy, fontSize: 12 },
  summaryStrong: { fontSize: 14, fontWeight: "900" },
  newPostChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: 12,
    backgroundColor: UPT.white,
    paddingHorizontal: 9,
    paddingVertical: 9,
  },
  newPostText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
  sectionHeading: {
    marginTop: 21,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  sectionIcon: {
    width: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionCopy: { flex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: UPT.ink },
  sectionHint: { fontSize: 11, color: UPT.muted, marginTop: 3 },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  filterGroup: { flex: 1, flexDirection: "row", gap: 5 },
  filterChip: {
    borderRadius: 12,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 11,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  filterChipActive: { backgroundColor: UPT.navy, borderColor: UPT.navy },
  filterLabel: { fontSize: 11, fontWeight: "700", color: UPT.muted },
  filterLabelActive: { color: UPT.white },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
    borderRadius: 12,
    gap: 3,
    paddingHorizontal: 9,
    minHeight: 36,
  },
  sortText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
  postCard: {
    padding: 14,
    backgroundColor: UPT.white,
    marginBottom: 12,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  postTop: { flexDirection: "row", alignItems: "center" },
  postMarker: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  confessionMarker: { backgroundColor: UPT.mintSoft },
  postMeta: { flex: 1, marginLeft: 10, minWidth: 0 },
  postTopLabel: { color: UPT.ink, fontSize: 13, fontWeight: "800" },
  postTimeRow: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    marginTop: 5,
  },
  postTime: { color: UPT.muted, fontSize: 10 },
  moreButton: {
    height: 35,
    width: 35,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  postTextTap: { paddingTop: 11, paddingBottom: 10 },
  postText: { fontSize: 14, lineHeight: 22, color: UPT.ink },
  previewFrame: {
    height: 172,
    backgroundColor: UPT.mist,
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 12,
  },
  previewImage: { width: "100%", height: "100%" },
  imageCountBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: "rgba(16,59,99,0.85)",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  imageCountText: { color: UPT.white, fontSize: 11, fontWeight: "700" },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    paddingTop: 11,
    paddingBottom: 10,
  },
  statPiece: { flexDirection: "row", alignItems: "center", gap: 4 },
  statText: { color: UPT.muted, fontSize: 10, fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 7 },
  actionButton: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: UPT.mist,
  },
  actionText: { fontSize: 11, color: UPT.navy, fontWeight: "800" },
  likedAction: { backgroundColor: UPT.redLight },
  likedText: { color: UPT.red },
  savedAction: { backgroundColor: UPT.mintSoft },
  emptyCard: {
    backgroundColor: UPT.white,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 37,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 23,
    backgroundColor: UPT.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  emptyTitle: {
    color: UPT.ink,
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  emptyDescription: {
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    color: UPT.muted,
    marginTop: 7,
  },
  emptyButton: {
    backgroundColor: UPT.navy,
    borderRadius: 12,
    paddingHorizontal: 18,
    height: 40,
    justifyContent: "center",
    marginTop: 16,
  },
  emptyButtonText: { color: UPT.white, fontSize: 12, fontWeight: "800" },
  footerText: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.muted,
    textAlign: "center",
    marginTop: 10,
    letterSpacing: 1,
  },
  sheetOverlay: { flex: 1, justifyContent: "flex-end" },
  sheetBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(13,33,49,0.48)",
  },
  sheet: {
    backgroundColor: UPT.white,
    padding: 20,
    paddingBottom: 29,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  sheetHandle: {
    alignSelf: "center",
    height: 4,
    width: 41,
    borderRadius: 2,
    backgroundColor: "#D7E1E4",
    marginBottom: 18,
  },
  sheetTitle: { color: UPT.ink, fontSize: 18, fontWeight: "900" },
  sheetExcerpt: {
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 9,
  },
  sheetAction: {
    flexDirection: "row",
    minHeight: 55,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
    gap: 10,
  },
  sheetActionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteActionIcon: { backgroundColor: UPT.redLight },
  sheetActionText: { flex: 1, color: UPT.ink, fontWeight: "700", fontSize: 13 },
  dangerText: { color: UPT.red },
  sheetClose: {
    height: 45,
    borderRadius: 13,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  sheetCloseText: { color: UPT.navy, fontSize: 13, fontWeight: "800" },
  deleteTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  deletePromptIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: UPT.redLight,
    alignItems: "center",
    justifyContent: "center",
  },
  deletePromptText: {
    color: UPT.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
  },
  confirmDeleteButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: UPT.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 19,
  },
  confirmDeleteText: { color: UPT.white, fontSize: 13, fontWeight: "800" },
});
