import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    Image,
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
    getSavedPosts,
    toggleSavePost,
    type Post,
} from "../services/api";

import { getCurrentUserId } from "../services/auth";

import { COLORS } from "@/constants/colors";

// ============================================================
// HELPERS
// ============================================================

function getMediaUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  return `${API_URL}${value}`;
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "UP";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function formatTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const now = new Date();

  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSeconds < 60) {
    return "Vừa xong";
  }

  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)} phút trước`;
  }

  if (diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)} giờ trước`;
  }

  if (diffSeconds < 604800) {
    return `${Math.floor(diffSeconds / 86400)} ngày trước`;
  }

  return date.toLocaleDateString("vi-VN");
}

// ============================================================
// SCREEN
// ============================================================

export default function SavedPostsScreen() {
  const [posts, setPosts] = useState<Post[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [removingId, setRemovingId] = useState<number | null>(null);

  // ============================================================
  // LOAD
  // ============================================================

  const loadPosts = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const data = await getSavedPosts(userId);

      /*
       * Không hiển thị Confession
       * trong danh sách bài đã lưu.
       */
      setPosts(data.filter((post) => !post.isAnonymous));
    } catch (error) {
      console.error("LOAD SAVED POSTS ERROR:", error);

      Alert.alert(
        "Không thể tải",
        error instanceof Error
          ? error.message
          : "Không thể tải bài viết đã lưu.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPosts(true);
    }, [loadPosts]),
  );

  // ============================================================
  // REFRESH
  // ============================================================

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadPosts(false);
  }, [loadPosts]);

  // ============================================================
  // REMOVE SAVED POST
  // ============================================================

  const handleRemoveSavedPost = async (postId: number) => {
    if (removingId) {
      return;
    }

    try {
      setRemovingId(postId);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const saved = await toggleSavePost(postId, userId);

      /*
       * Nếu endpoint toggle hoạt động đúng,
       * bài đang lưu sẽ trở thành false.
       */
      if (!saved) {
        setPosts((current) => current.filter((post) => post.id !== postId));
      } else {
        /*
         * Trường hợp dữ liệu không đồng bộ:
         * tải lại danh sách từ server.
         */
        await loadPosts(false);
      }
    } catch (error) {
      console.error("REMOVE SAVED POST ERROR:", error);

      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể bỏ lưu bài viết.",
      );
    } finally {
      setRemovingId(null);
    }
  };

  const confirmRemove = (postId: number) => {
    Alert.alert(
      "Bỏ lưu bài viết",
      "Bạn có muốn xóa bài viết này khỏi danh sách đã lưu?",
      [
        {
          text: "Hủy",
          style: "cancel",
        },

        {
          text: "Bỏ lưu",
          style: "destructive",

          onPress: () => handleRemoveSavedPost(postId),
        },
      ],
    );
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

      <SafeAreaView style={styles.container} edges={["top"]}>
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Bài viết đã lưu</Text>

            <Text style={styles.headerSubtitle}>{posts.length} bài viết</Text>
          </View>

          <View style={styles.headerButton} />
        </View>

        {/* LOADING */}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />

            <Text style={styles.loadingText}>Đang tải bài viết...</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
              />
            }
          >
            {/* EMPTY */}

            {posts.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="bookmark-outline"
                    size={36}
                    color={COLORS.primary}
                  />
                </View>

                <Text style={styles.emptyTitle}>Chưa có bài viết đã lưu</Text>

                <Text style={styles.emptyDescription}>
                  Khi bạn lưu một bài viết, bài viết đó sẽ xuất hiện ở đây.
                </Text>

                <TouchableOpacity
                  style={styles.exploreButton}
                  onPress={() => router.replace("/(tabs)")}
                >
                  <Text style={styles.exploreButtonText}>Xem bảng tin</Text>
                </TouchableOpacity>
              </View>
            ) : (
              posts.map((post) => {
                const avatarUrl = getMediaUrl(post.author?.avatarUrl);

                const firstImage = post.images?.[0];

                const firstImageUrl = getMediaUrl(firstImage?.imageUrl);

                return (
                  <View key={post.id} style={styles.card}>
                    {/* AUTHOR */}

                    <View style={styles.authorRow}>
                      <TouchableOpacity
                        style={styles.authorLeft}
                        activeOpacity={0.8}
                        onPress={() =>
                          router.push({
                            pathname: "/students/[id]",

                            params: {
                              id: String(post.author.id),
                            },
                          })
                        }
                      >
                        {avatarUrl ? (
                          <Image
                            source={{
                              uri: avatarUrl,
                            }}
                            style={styles.avatar}
                          />
                        ) : (
                          <View style={[styles.avatar, styles.avatarFallback]}>
                            <Text style={styles.avatarText}>
                              {getInitials(post.author.fullName)}
                            </Text>
                          </View>
                        )}

                        <View style={styles.authorInfo}>
                          <Text style={styles.authorName} numberOfLines={1}>
                            {post.author.fullName}
                          </Text>

                          <View style={styles.metaRow}>
                            <Text style={styles.metaText}>
                              {formatTime(post.createdAt)}
                            </Text>

                            <Text style={styles.metaDot}>•</Text>

                            <Ionicons
                              name={
                                post.privacy === "FRIENDS"
                                  ? "people-outline"
                                  : "globe-outline"
                              }
                              size={12}
                              color={COLORS.textSecondary}
                            />
                          </View>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.bookmarkButton}
                        disabled={removingId === post.id}
                        onPress={() => confirmRemove(post.id)}
                      >
                        {removingId === post.id ? (
                          <ActivityIndicator
                            size="small"
                            color={COLORS.primary}
                          />
                        ) : (
                          <Ionicons
                            name="bookmark"
                            size={22}
                            color={COLORS.primary}
                          />
                        )}
                      </TouchableOpacity>
                    </View>

                    {/* POST */}

                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() =>
                        router.push({
                          pathname: "/post/[id]",

                          params: {
                            id: String(post.id),
                          },
                        })
                      }
                    >
                      {!!post.content && (
                        <Text style={styles.postContent}>{post.content}</Text>
                      )}

                      {firstImageUrl && (
                        <Image
                          source={{
                            uri: firstImageUrl,
                          }}
                          style={styles.postImage}
                          resizeMode="cover"
                        />
                      )}
                    </TouchableOpacity>

                    {/* STATS */}

                    <View style={styles.stats}>
                      <View style={styles.statItem}>
                        <Ionicons
                          name={post.liked ? "heart" : "heart-outline"}
                          size={17}
                          color={post.liked ? "#DC2626" : COLORS.textSecondary}
                        />

                        <Text style={styles.statText}>{post.likes}</Text>
                      </View>

                      <View style={styles.statItem}>
                        <Ionicons
                          name="chatbubble-outline"
                          size={16}
                          color={COLORS.textSecondary}
                        />

                        <Text style={styles.statText}>{post.comments}</Text>
                      </View>

                      <View style={styles.savedLabel}>
                        <Ionicons
                          name="bookmark"
                          size={13}
                          color={COLORS.primary}
                        />

                        <Text style={styles.savedLabelText}>Đã lưu</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </>
  );
}

// ============================================================
// STYLE
// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    minHeight: 62,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.background,
  },

  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  headerCenter: {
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
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  content: {
    padding: 14,
    paddingBottom: 40,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
  },

  empty: {
    alignItems: "center",
    paddingHorizontal: 30,
    paddingTop: 100,
  },

  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    marginTop: 18,
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
  },

  emptyDescription: {
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
    fontSize: 13,
    color: COLORS.textSecondary,
  },

  exploreButton: {
    marginTop: 22,
    paddingHorizontal: 22,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  exploreButtonText: {
    color: COLORS.white,
    fontWeight: "700",
  },

  card: {
    marginBottom: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  authorRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  authorLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },

  avatarFallback: {
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: COLORS.primary,
    fontWeight: "800",
    fontSize: 13,
  },

  authorInfo: {
    flex: 1,
    marginLeft: 10,
  },

  authorName: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },

  metaText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  metaDot: {
    marginHorizontal: 5,
    color: COLORS.textSecondary,
  },

  bookmarkButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  postContent: {
    marginTop: 13,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.text,
  },

  postImage: {
    marginTop: 12,
    width: "100%",
    height: 220,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
  },

  stats: {
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
  },

  statItem: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 18,
  },

  statText: {
    marginLeft: 5,
    fontSize: 12,
    color: COLORS.textSecondary,
  },

  savedLabel: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
  },

  savedLabelText: {
    marginLeft: 4,
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
});
