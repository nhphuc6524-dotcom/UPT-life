import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { deletePost, getUserPosts, type Post } from "../services/api";

import { getCurrentUserId } from "../services/auth";

import { COLORS } from "@/constants/colors";

function formatTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("vi-VN");
}

export default function MyPostsScreen() {
  const [posts, setPosts] = useState<Post[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const data = await getUserPosts(userId, userId);

      setPosts(data);
    } catch (error) {
      console.error("LOAD MY POSTS ERROR:", error);

      Alert.alert("Lỗi", "Không thể tải bài viết.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const confirmDelete = (postId: number) => {
    Alert.alert("Xóa bài viết", "Bạn có chắc muốn xóa bài viết này?", [
      {
        text: "Hủy",
        style: "cancel",
      },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          try {
            setDeletingId(postId);

            const userId = await getCurrentUserId();

            if (!userId) {
              return;
            }

            await deletePost(postId, userId);

            setPosts((current) => current.filter((post) => post.id !== postId));
          } catch (error) {
            Alert.alert(
              "Lỗi",
              error instanceof Error
                ? error.message
                : "Không thể xóa bài viết.",
            );
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </TouchableOpacity>

        <Text style={styles.title}>Bài viết của tôi</Text>

        <View style={styles.headerSpace} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
            />
          }
        >
          {posts.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons
                name="document-text-outline"
                size={44}
                color="#94A3B8"
              />

              <Text style={styles.emptyTitle}>Chưa có bài viết</Text>
            </View>
          ) : (
            posts.map((post) => (
              <TouchableOpacity
                key={post.id}
                style={styles.card}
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
                <View style={styles.cardTop}>
                  <Text style={styles.time}>{formatTime(post.createdAt)}</Text>

                  <TouchableOpacity
                    disabled={deletingId === post.id}
                    onPress={() => confirmDelete(post.id)}
                  >
                    {deletingId === post.id ? (
                      <ActivityIndicator size="small" color="#DC2626" />
                    ) : (
                      <Ionicons
                        name="trash-outline"
                        size={20}
                        color="#DC2626"
                      />
                    )}
                  </TouchableOpacity>
                </View>

                <Text style={styles.postText} numberOfLines={5}>
                  {post.content}
                </Text>

                <View style={styles.stats}>
                  <Text style={styles.stat}>{post.likes} lượt thích</Text>

                  <Text style={styles.stat}>{post.comments} bình luận</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    height: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
  },

  headerSpace: {
    width: 40,
  },

  title: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
  },

  content: {
    padding: 16,
    paddingBottom: 40,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  card: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 16,
    marginBottom: 12,
  },

  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  time: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  postText: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
  },

  stats: {
    marginTop: 12,
    flexDirection: "row",
    gap: 16,
  },

  stat: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  empty: {
    marginTop: 100,
    alignItems: "center",
  },

  emptyTitle: {
    marginTop: 12,
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
});
