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
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  getSavedPosts,
  toggleLike,
  toggleSavePost,
  type Post,
} from "../services/api";
import { getCurrentUserId } from "../services/auth";

// UPT Life – Campus Hub: dùng chung với Home, Bài viết của tôi và Cài đặt.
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
type SheetMode = "options" | "confirm-remove";

function getMediaUrl(value?: string | null): string {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "UP";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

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

function getSaveCount(post: Post): number | null {
  const item = post as Post & {
    saveCount?: number;
    savedCount?: number;
    savesCount?: number;
    _count?: { savedBy?: number };
  };
  const count =
    item.saveCount ??
    item.savedCount ??
    item.savesCount ??
    item._count?.savedBy;
  return typeof count === "number" && Number.isFinite(count)
    ? Math.max(0, Math.trunc(count))
    : null;
}

function hasPhotos(post: Post): boolean {
  return Array.isArray(post.images) && post.images.length > 0;
}

export default function SavedPostsScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [likingId, setLikingId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PostFilter>("all");
  const [sort, setSort] = useState<PostSort>("newest");
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [sheetMode, setSheetMode] = useState<SheetMode>("options");

  const fetchingRef = useRef(false);
  const loadedOnceRef = useRef(false);

  const loadPosts = useCallback(async (showLoading = false) => {
    if (fetchingRef.current) {
      setRefreshing(false);
      return;
    }
    fetchingRef.current = true;
    if (showLoading) setLoading(true);

    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      const data = await getSavedPosts(userId);
      // Backend không hỗ trợ lưu Confession; giữ nguyên quy tắc hiện có.
      setPosts(
        (Array.isArray(data) ? data : []).filter((post) => !post.isAnonymous),
      );
      setLoadError(false);
    } catch (error) {
      console.error("LOAD SAVED POSTS ERROR:", error);
      setLoadError(true);
      Alert.alert(
        "Không thể tải bài viết đã lưu",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      loadedOnceRef.current = true;
      fetchingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPosts(!loadedOnceRef.current);
    }, [loadPosts]),
  );

  const refresh = () => {
    setRefreshing(true);
    void loadPosts(false);
  };

  const photoCount = useMemo(() => posts.filter(hasPhotos).length, [posts]);

  const visiblePosts = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase("vi-VN");
    return posts
      .filter((post) => filter === "all" || hasPhotos(post))
      .filter((post) => {
        if (!keyword) return true;
        const text = `${post.content ?? ""} ${post.author?.fullName ?? ""}`;
        return text.toLocaleLowerCase("vi-VN").includes(keyword);
      })
      .sort((a, b) => {
        const timeA = new Date(a.createdAt).getTime() || 0;
        const timeB = new Date(b.createdAt).getTime() || 0;
        return sort === "newest" ? timeB - timeA : timeA - timeB;
      });
  }, [posts, query, filter, sort]);

  const selectedPost = posts.find((post) => post.id === selectedPostId) ?? null;

  const openPost = (postId: number) => {
    setSelectedPostId(null);
    setSheetMode("options");
    router.push({ pathname: "/post/[id]", params: { id: String(postId) } });
  };

  const openMenu = (postId: number) => {
    setSheetMode("options");
    setSelectedPostId(postId);
  };

  const closeMenu = () => {
    if (removingId !== null) return;
    setSelectedPostId(null);
    setSheetMode("options");
  };

  const handleLike = async (postId: number) => {
    if (likingId !== null) return;
    const previous = posts.find((post) => post.id === postId);
    if (!previous) return;

    const userId = await getCurrentUserId();
    if (!userId) {
      router.replace("/login");
      return;
    }

    setLikingId(postId);
    setPosts((current) =>
      current.map((post) =>
        post.id === postId
          ? {
              ...post,
              liked: !post.liked,
              likes: post.liked ? Math.max(0, post.likes - 1) : post.likes + 1,
            }
          : post,
      ),
    );
    try {
      const response = await toggleLike(postId, userId);
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? { ...post, liked: response.liked, likes: response.likes }
            : post,
        ),
      );
    } catch (error) {
      console.error("LIKE SAVED POST ERROR:", error);
      setPosts((current) =>
        current.map((post) => (post.id === postId ? previous : post)),
      );
      Alert.alert("Lỗi", "Không thể cập nhật lượt thích.");
    } finally {
      setLikingId(null);
    }
  };

  const removeSavedPost = async () => {
    if (selectedPostId === null || removingId !== null) return;
    const postId = selectedPostId;
    const userId = await getCurrentUserId();
    if (!userId) {
      router.replace("/login");
      return;
    }

    try {
      setRemovingId(postId);
      const isSaved = await toggleSavePost(postId, userId);
      if (!isSaved) {
        setPosts((current) => current.filter((post) => post.id !== postId));
      } else {
        // Nếu trạng thái từ API không khớp, đồng bộ lại từ server.
        await loadPosts(false);
      }
      setSelectedPostId(null);
      setSheetMode("options");
    } catch (error) {
      console.error("REMOVE SAVED POST ERROR:", error);
      Alert.alert(
        "Không thể bỏ lưu",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top"]}>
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
            <Text style={styles.headerTitle}>Bài viết đã lưu</Text>
          </View>
          <TouchableOpacity
            style={styles.headerAction}
            onPress={() => router.replace("/(tabs)")}
            activeOpacity={0.75}
            accessibilityLabel="Đi đến bảng tin"
          >
            <Ionicons name="compass-outline" size={22} color={UPT.navy} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.loadingText}>Đang tải bài viết đã lưu...</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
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
            <View style={styles.hero}>
              <View style={styles.heroCopy}>
                <View style={styles.heroLabelRow}>
                  <Ionicons name="bookmark" size={14} color={UPT.gold} />
                  <Text style={styles.heroEyebrow}>BỘ SƯU TẬP CỦA BẠN</Text>
                </View>
                <Text style={styles.heroTitle}>
                  Giữ lại điều bạn yêu thích.
                </Text>
                <Text style={styles.heroSubtitle}>
                  Những câu chuyện đáng nhớ từ cộng đồng sinh viên UPT.
                </Text>
              </View>
              <View style={styles.heroCount}>
                <Text style={styles.heroCountNumber}>{posts.length}</Text>
                <Text style={styles.heroCountLabel}>đã lưu</Text>
              </View>
            </View>

            <View style={styles.quickSummary}>
              <View style={styles.summaryIcon}>
                <Ionicons name="images-outline" size={19} color={UPT.jade} />
              </View>
              <Text style={styles.summaryText} numberOfLines={2}>
                <Text style={styles.summaryStrong}>{photoCount}</Text> bài viết
                có ảnh
              </Text>
              <TouchableOpacity
                style={styles.exploreChip}
                activeOpacity={0.8}
                onPress={() => router.replace("/(tabs)")}
              >
                <Ionicons name="compass-outline" size={16} color={UPT.navy} />
                <Text style={styles.exploreText}>Khám phá</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.sectionIcon}>
                <Ionicons name="bookmark-outline" size={18} color={UPT.navy} />
              </View>
              <View style={styles.sectionCopy}>
                <Text style={styles.sectionTitle}>Thư viện bài viết</Text>
                <Text style={styles.sectionHint}>
                  Tìm lại nội dung bạn đã lưu
                </Text>
              </View>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={19} color={UPT.muted} />
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Tìm bài viết hoặc tên tác giả..."
                placeholderTextColor={UPT.muted}
                returnKeyType="search"
                autoCapitalize="none"
              />
              {query.length > 0 && (
                <TouchableOpacity
                  onPress={() => setQuery("")}
                  accessibilityLabel="Xóa từ khóa tìm kiếm"
                >
                  <Ionicons name="close-circle" size={19} color={UPT.muted} />
                </TouchableOpacity>
              )}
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
                    Có ảnh ({photoCount})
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
                  Hãy kiểm tra kết nối mạng rồi thử lại.
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => void loadPosts(true)}
                >
                  <Text style={styles.emptyButtonText}>Thử lại</Text>
                </TouchableOpacity>
              </View>
            ) : visiblePosts.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name={
                      query.trim()
                        ? "search-outline"
                        : filter === "photos"
                          ? "images-outline"
                          : "bookmark-outline"
                    }
                    size={30}
                    color={UPT.navy}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {query.trim()
                    ? "Không tìm thấy bài viết"
                    : filter === "photos"
                      ? "Chưa có bài viết kèm ảnh"
                      : "Bạn chưa lưu bài viết nào"}
                </Text>
                <Text style={styles.emptyDescription}>
                  {query.trim()
                    ? "Thử tìm bằng nội dung hoặc tên tác giả khác."
                    : filter === "photos"
                      ? "Hãy xem lại các bài viết đã lưu hoặc chọn Tất cả."
                      : "Những bài viết bạn lưu sẽ xuất hiện tại đây."}
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => {
                    if (query.trim()) setQuery("");
                    else if (filter === "photos") setFilter("all");
                    else router.replace("/(tabs)");
                  }}
                >
                  <Text style={styles.emptyButtonText}>
                    {query.trim()
                      ? "Xóa tìm kiếm"
                      : filter === "photos"
                        ? "Xem tất cả"
                        : "Khám phá bảng tin"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              visiblePosts.map((post) => {
                const authorName = post.author?.fullName || "Sinh viên UPT";
                const avatarUri = getMediaUrl(post.author?.avatarUrl);
                const postImages = Array.isArray(post.images)
                  ? post.images
                  : [];
                const imageUri = getMediaUrl(postImages[0]?.imageUrl);
                const saveCount = getSaveCount(post);

                return (
                  <View key={post.id} style={styles.postCard}>
                    <View style={styles.postTop}>
                      <TouchableOpacity
                        style={styles.authorArea}
                        activeOpacity={0.75}
                        onPress={() => {
                          if (!post.author?.id) return;
                          router.push({
                            pathname: "/students/[id]",
                            params: { id: String(post.author.id) },
                          });
                        }}
                        disabled={!post.author?.id}
                      >
                        {avatarUri ? (
                          <Image
                            source={{ uri: avatarUri }}
                            style={styles.avatar}
                          />
                        ) : (
                          <View style={[styles.avatar, styles.avatarFallback]}>
                            <Text style={styles.avatarText}>
                              {getInitials(authorName)}
                            </Text>
                          </View>
                        )}
                        <View style={styles.authorInfo}>
                          <Text style={styles.authorName} numberOfLines={1}>
                            {authorName}
                          </Text>
                          <View style={styles.metaRow}>
                            <Ionicons
                              name="time-outline"
                              size={12}
                              color={UPT.muted}
                            />
                            <Text style={styles.metaText}>
                              {formatTime(post.createdAt)}
                            </Text>
                            <Ionicons
                              name={
                                post.privacy === "FRIENDS"
                                  ? "people-outline"
                                  : "globe-outline"
                              }
                              size={12}
                              color={UPT.muted}
                            />
                          </View>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.moreButton}
                        onPress={() => openMenu(post.id)}
                        accessibilityLabel="Tùy chọn bài viết đã lưu"
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name="ellipsis-horizontal"
                          size={21}
                          color={UPT.navy}
                        />
                      </TouchableOpacity>
                    </View>

                    {Boolean(post.content?.trim()) && (
                      <TouchableOpacity
                        style={styles.postContentTap}
                        activeOpacity={0.9}
                        onPress={() => openPost(post.id)}
                      >
                        <Text style={styles.postText} numberOfLines={6}>
                          {post.content}
                        </Text>
                      </TouchableOpacity>
                    )}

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
                      <View style={styles.statPiece}>
                        <Ionicons name="bookmark" size={12} color={UPT.navy} />
                        <Text style={styles.statText}>
                          {saveCount === null ? "—" : saveCount} lưu
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={[
                          styles.actionButton,
                          post.liked && styles.likedAction,
                        ]}
                        onPress={() => void handleLike(post.id)}
                        activeOpacity={0.75}
                        disabled={likingId !== null}
                      >
                        {likingId === post.id ? (
                          <ActivityIndicator size="small" color={UPT.red} />
                        ) : (
                          <Ionicons
                            name={post.liked ? "heart" : "heart-outline"}
                            size={18}
                            color={post.liked ? UPT.red : UPT.navy}
                          />
                        )}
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
                      <TouchableOpacity
                        style={[styles.actionButton, styles.savedAction]}
                        onPress={() => {
                          setSelectedPostId(post.id);
                          setSheetMode("confirm-remove");
                        }}
                        activeOpacity={0.75}
                        disabled={removingId !== null}
                      >
                        <Ionicons name="bookmark" size={18} color={UPT.jade} />
                        <Text style={[styles.actionText, styles.savedText]}>
                          Đã lưu
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            <Text style={styles.footerText}>UPT LIFE · CHUYỆN SÂN TRƯỜNG</Text>
          </ScrollView>
        )}

        <Modal
          visible={selectedPostId !== null}
          transparent
          animationType="slide"
          onRequestClose={closeMenu}
        >
          <View style={styles.sheetOverlay}>
            <Pressable style={styles.sheetBackdrop} onPress={closeMenu} />
            <View style={styles.sheet}>
              <View style={styles.sheetHandle} />
              {sheetMode === "options" ? (
                <>
                  <Text style={styles.sheetTitle}>Bài viết đã lưu</Text>
                  <Text style={styles.sheetExcerpt} numberOfLines={2}>
                    {selectedPost?.content?.trim() || "Bài viết có hình ảnh"}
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
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={() => setSheetMode("confirm-remove")}
                  >
                    <View
                      style={[styles.sheetActionIcon, styles.removeActionIcon]}
                    >
                      <Ionicons
                        name="bookmark-outline"
                        size={19}
                        color={UPT.red}
                      />
                    </View>
                    <Text style={[styles.sheetActionText, styles.dangerText]}>
                      Bỏ lưu bài viết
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
                  <View style={styles.removeTitleRow}>
                    <View style={styles.removePromptIcon}>
                      <Ionicons
                        name="bookmark-outline"
                        size={21}
                        color={UPT.red}
                      />
                    </View>
                    <Text style={styles.sheetTitle}>Bỏ lưu bài viết?</Text>
                  </View>
                  <Text style={styles.removePromptText}>
                    Bài viết chỉ được gỡ khỏi danh sách đã lưu, không bị xóa
                    khỏi UPT Life.
                  </Text>
                  <TouchableOpacity
                    style={styles.confirmRemoveButton}
                    disabled={removingId !== null}
                    onPress={() => void removeSavedPost()}
                  >
                    {removingId !== null ? (
                      <ActivityIndicator size="small" color={UPT.white} />
                    ) : (
                      <Ionicons
                        name="bookmark-outline"
                        size={19}
                        color={UPT.white}
                      />
                    )}
                    <Text style={styles.confirmRemoveText}>
                      {removingId !== null
                        ? "Đang bỏ lưu..."
                        : "Xác nhận bỏ lưu"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sheetClose}
                    disabled={removingId !== null}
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
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  loadingText: { color: UPT.muted, fontSize: 13, marginTop: 12 },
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
  exploreChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 12,
    backgroundColor: UPT.white,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  exploreText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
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
  searchBox: {
    height: 47,
    borderRadius: 14,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    marginBottom: 11,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: UPT.ink,
    paddingHorizontal: 9,
    height: 45,
  },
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
  authorArea: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },
  avatar: { width: 43, height: 43, borderRadius: 15 },
  avatarFallback: {
    backgroundColor: UPT.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: UPT.navy, fontSize: 12, fontWeight: "900" },
  authorInfo: { flex: 1, marginLeft: 10, minWidth: 0 },
  authorName: { color: UPT.ink, fontSize: 13, fontWeight: "800" },
  metaRow: { flexDirection: "row", alignItems: "center", marginTop: 5, gap: 5 },
  metaText: { color: UPT.muted, fontSize: 10 },
  moreButton: {
    width: 35,
    height: 35,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
    marginLeft: 6,
  },
  postContentTap: { paddingTop: 12, paddingBottom: 10 },
  postText: { fontSize: 14, lineHeight: 22, color: UPT.ink },
  previewFrame: {
    height: 172,
    backgroundColor: UPT.mist,
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 12,
  },
  previewImage: { height: "100%", width: "100%" },
  imageCountBadge: {
    position: "absolute",
    right: 10,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: "rgba(16,59,99,0.85)",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  imageCountText: { fontSize: 11, fontWeight: "700", color: UPT.white },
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
  statText: { fontSize: 10, fontWeight: "600", color: UPT.muted },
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
  actionText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
  likedAction: { backgroundColor: UPT.redLight },
  likedText: { color: UPT.red },
  savedAction: { backgroundColor: UPT.mintSoft },
  savedText: { color: UPT.jade },
  emptyCard: {
    borderRadius: 19,
    backgroundColor: UPT.white,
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
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
    textAlign: "center",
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
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(13,33,49,0.48)",
  },
  sheet: {
    backgroundColor: UPT.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    paddingBottom: 29,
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
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  sheetActionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  removeActionIcon: { backgroundColor: UPT.redLight },
  sheetActionText: { flex: 1, fontSize: 13, fontWeight: "700", color: UPT.ink },
  dangerText: { color: UPT.red },
  sheetClose: {
    height: 45,
    backgroundColor: UPT.mist,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  sheetCloseText: { fontSize: 13, fontWeight: "800", color: UPT.navy },
  removeTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  removePromptIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: UPT.redLight,
    alignItems: "center",
    justifyContent: "center",
  },
  removePromptText: {
    color: UPT.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
  },
  confirmRemoveButton: {
    height: 48,
    backgroundColor: UPT.red,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 19,
  },
  confirmRemoveText: { color: UPT.white, fontSize: 13, fontWeight: "800" },
});
