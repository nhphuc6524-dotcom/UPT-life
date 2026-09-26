import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import {
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  createConfession,
  getConfessions,
  Post,
  toggleLike,
} from "../services/api";

import { getCurrentUser } from "../services/auth";

const MAX_LENGTH = 2000;

export default function ConfessionScreen() {
  const [userId, setUserId] =
    useState<number | null>(null);

  const [posts, setPosts] =
    useState<Post[]>([]);

  const [content, setContent] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [posting, setPosting] =
    useState(false);

  // =====================================================
  // LOAD CURRENT USER
  // =====================================================

  useEffect(() => {
    const loadUser = async () => {
      try {
        const user =
          await getCurrentUser();

        setUserId(user.id);
      } catch (error) {
        console.log(
          "CONFESSION USER ERROR:",
          error
        );

        setLoading(false);

        Alert.alert(
          "Lỗi",
          "Không thể lấy thông tin tài khoản."
        );
      }
    };

    loadUser();
  }, []);

  // =====================================================
  // LOAD CONFESSIONS
  // =====================================================

  const loadConfessions =
    useCallback(
      async (
        showLoading = true
      ) => {
        if (!userId) {
          return;
        }

        try {
          if (showLoading) {
            setLoading(true);
          }

          const data =
            await getConfessions(
              userId
            );

          setPosts(data);
        } catch (error: any) {
          console.log(
            "LOAD CONFESSIONS ERROR:",
            error
          );

          Alert.alert(
            "Không thể tải Confession",
            error?.message ||
              "Đã xảy ra lỗi khi tải danh sách Confession."
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [userId]
    );

  // Load lần đầu
  useEffect(() => {
    if (userId) {
      loadConfessions();
    }
  }, [
    userId,
    loadConfessions,
  ]);

  // Reload khi quay lại màn hình
  useFocusEffect(
    useCallback(() => {
      if (userId) {
        loadConfessions(false);
      }
    }, [
      userId,
      loadConfessions,
    ])
  );

  // =====================================================
  // REFRESH
  // =====================================================

  const handleRefresh = () => {
    setRefreshing(true);

    loadConfessions(false);
  };

  // =====================================================
  // CREATE CONFESSION
  // =====================================================

  const handleCreateConfession =
    async () => {
      if (!userId || posting) {
        return;
      }

      const text =
        content.trim();

      if (!text) {
        Alert.alert(
          "Chưa có nội dung",
          "Hãy viết nội dung Confession trước khi đăng."
        );

        return;
      }

      if (
        text.length >
        MAX_LENGTH
      ) {
        Alert.alert(
          "Nội dung quá dài",
          `Confession chỉ được tối đa ${MAX_LENGTH} ký tự.`
        );

        return;
      }

      try {
        setPosting(true);

        const newPost =
          await createConfession(
            text,
            userId
          );

        setContent("");

        // Thêm ngay bài mới lên đầu danh sách
        setPosts(
          (current) => [
            newPost,
            ...current,
          ]
        );

        Alert.alert(
          "Đăng thành công",
          newPost.confessionNumber
            ? `#cfs${newPost.confessionNumber} đã được đăng.`
            : "Confession đã được đăng."
        );
      } catch (error: any) {
        console.log(
          "CREATE CONFESSION ERROR:",
          error
        );

        Alert.alert(
          "Không thể đăng",
          error?.message ||
            "Đã xảy ra lỗi khi đăng Confession."
        );
      } finally {
        setPosting(false);
      }
    };

  // =====================================================
  // LIKE / UNLIKE
  // =====================================================

  const handleLike =
    async (
      postId: number
    ) => {
      if (!userId) {
        return;
      }

      const selectedPost =
        posts.find(
          (post) =>
            post.id ===
            postId
        );

      if (!selectedPost) {
        return;
      }

      const nextLiked =
        !selectedPost.liked;

      // Optimistic UI
      setPosts(
        (current) =>
          current.map(
            (post) =>
              post.id ===
              postId
                ? {
                    ...post,

                    liked:
                      nextLiked,

                    likes:
                      nextLiked
                        ? post.likes +
                          1
                        : Math.max(
                            0,
                            post.likes -
                              1
                          ),
                  }
                : post
          )
      );

      try {
        const result =
          await toggleLike(
            postId,
            userId
          );

        setPosts(
          (current) =>
            current.map(
              (post) =>
                post.id ===
                postId
                  ? {
                      ...post,

                      liked:
                        result.liked,

                      likes:
                        result.likes,
                    }
                  : post
            )
        );
      } catch (error) {
        console.log(
          "CONFESSION LIKE ERROR:",
          error
        );

        // Rollback nếu API lỗi
        setPosts(
          (current) =>
            current.map(
              (post) =>
                post.id ===
                postId
                  ? selectedPost
                  : post
            )
        );
      }
    };

  // =====================================================
  // FORMAT TIME
  // =====================================================

  const formatTime = (
    dateString: string
  ) => {
    const date =
      new Date(dateString);

    const now =
      new Date();

    const diff =
      now.getTime() -
      date.getTime();

    const seconds =
      Math.floor(
        diff / 1000
      );

    const minutes =
      Math.floor(
        seconds / 60
      );

    const hours =
      Math.floor(
        minutes / 60
      );

    const days =
      Math.floor(
        hours / 24
      );

    if (seconds < 60) {
      return "Vừa xong";
    }

    if (minutes < 60) {
      return `${minutes} phút trước`;
    }

    if (hours < 24) {
      return `${hours} giờ trước`;
    }

    if (days < 7) {
      return `${days} ngày trước`;
    }

    return date.toLocaleDateString(
      "vi-VN"
    );
  };

  // =====================================================
  // OPEN POST DETAIL
  // =====================================================

  const openPost = (
    postId: number
  ) => {
    router.push(
      `/post/${postId}` as any
    );
  };

  // =====================================================
  // RENDER CONFESSION
  // =====================================================

  const renderPost = ({
    item,
  }: {
    item: Post;
  }) => {
    return (
      <View
        style={
          styles.postCard
        }
      >
        {/* ================================ */}
        {/* HEADER CONFESSION */}
        {/* ================================ */}

        <View
          style={
            styles.postHeader
          }
        >
          <View
            style={
              styles.avatar
            }
          >
            <Ionicons
              name="eye-off-outline"
              size={22}
              color="#7C3AED"
            />
          </View>

          <View
            style={
              styles.authorInfo
            }
          >
            {/* #CFS */}
            <View
              style={
                styles.cfsHeaderRow
              }
            >
              <Text
                style={
                  styles.cfsNumber
                }
              >
                {item.confessionNumber
                  ? `#cfs${item.confessionNumber}`
                  : "#cfs"}
              </Text>

              <View
                style={
                  styles.anonymousBadge
                }
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={12}
                  color="#7C3AED"
                />

                <Text
                  style={
                    styles.anonymousBadgeText
                  }
                >
                  Ẩn danh
                </Text>
              </View>
            </View>

            {/* META */}
            <View
              style={
                styles.metaRow
              }
            >
              <Text
                style={
                  styles.authorName
                }
              >
                Sinh viên UPT
              </Text>

              <View
                style={
                  styles.dot
                }
              />

              <Text
                style={
                  styles.postTime
                }
              >
                {formatTime(
                  item.createdAt
                )}
              </Text>
            </View>
          </View>
        </View>

        {/* ================================ */}
        {/* CONTENT */}
        {/* ================================ */}

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() =>
            openPost(
              item.id
            )
          }
        >
          <Text
            style={
              styles.postContent
            }
          >
            {item.content}
          </Text>
        </TouchableOpacity>

        {/* ================================ */}
        {/* COUNTS */}
        {/* ================================ */}

        {(item.likes > 0 ||
          item.comments >
            0) && (
          <View
            style={
              styles.statsRow
            }
          >
            <View
              style={
                styles.likeCount
              }
            >
              {item.likes >
                0 && (
                <>
                  <View
                    style={
                      styles.miniLikeIcon
                    }
                  >
                    <Ionicons
                      name="heart"
                      size={10}
                      color="#FFFFFF"
                    />
                  </View>

                  <Text
                    style={
                      styles.statsText
                    }
                  >
                    {
                      item.likes
                    }
                  </Text>
                </>
              )}
            </View>

            {item.comments >
              0 && (
              <TouchableOpacity
                onPress={() =>
                  openPost(
                    item.id
                  )
                }
              >
                <Text
                  style={
                    styles.statsText
                  }
                >
                  {
                    item.comments
                  }{" "}
                  bình luận
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ================================ */}
        {/* ACTIONS */}
        {/* ================================ */}

        <View
          style={
            styles.divider
          }
        />

        <View
          style={
            styles.actions
          }
        >
          <TouchableOpacity
            style={
              styles.actionButton
            }
            activeOpacity={0.7}
            onPress={() =>
              handleLike(
                item.id
              )
            }
          >
            <Ionicons
              name={
                item.liked
                  ? "heart"
                  : "heart-outline"
              }
              size={21}
              color={
                item.liked
                  ? "#EF4444"
                  : "#64748B"
              }
            />

            <Text
              style={[
                styles.actionText,

                item.liked &&
                  styles.likedText,
              ]}
            >
              Thích
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={
              styles.actionButton
            }
            activeOpacity={0.7}
            onPress={() =>
              openPost(
                item.id
              )
            }
          >
            <Ionicons
              name="chatbubble-outline"
              size={20}
              color="#64748B"
            />

            <Text
              style={
                styles.actionText
              }
            >
              Bình luận
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // =====================================================
  // LIST HEADER
  // =====================================================

  const ListHeader =
    () => (
      <>
        {/* ================================ */}
        {/* INTRO */}
        {/* ================================ */}

        <View
          style={
            styles.introCard
          }
        >
          <View
            style={
              styles.introIcon
            }
          >
            <Ionicons
              name="eye-off"
              size={27}
              color="#7C3AED"
            />
          </View>

          <View
            style={
              styles.introContent
            }
          >
            <Text
              style={
                styles.introTitle
              }
            >
              UPT Confession
            </Text>

            <Text
              style={
                styles.introDescription
              }
            >
              Nơi sinh viên UPT
              chia sẻ câu chuyện,
              tâm sự và suy nghĩ
              một cách ẩn danh.
            </Text>
          </View>
        </View>

        {/* ================================ */}
        {/* CREATE CONFESSION */}
        {/* ================================ */}

        <View
          style={
            styles.composer
          }
        >
          <View
            style={
              styles.composerHeader
            }
          >
            <View
              style={
                styles.composerAvatar
              }
            >
              <Ionicons
                name="eye-off-outline"
                size={20}
                color="#7C3AED"
              />
            </View>

            <View
              style={{
                flex: 1,
              }}
            >
              <Text
                style={
                  styles.composerTitle
                }
              >
                Viết Confession
              </Text>

              <Text
                style={
                  styles.composerSubtitle
                }
              >
                Danh tính của bạn
                sẽ không hiển thị
                công khai
              </Text>
            </View>
          </View>

          <TextInput
            value={content}
            onChangeText={
              setContent
            }
            style={
              styles.input
            }
            placeholder="Bạn muốn chia sẻ điều gì với sinh viên UPT?"
            placeholderTextColor="#94A3B8"
            multiline
            maxLength={
              MAX_LENGTH
            }
            textAlignVertical="top"
          />

          <View
            style={
              styles.inputFooter
            }
          >
            <View
              style={
                styles.safeNotice
              }
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={15}
                color="#7C3AED"
              />

              <Text
                style={
                  styles.safeNoticeText
                }
              >
                Đăng hoàn toàn ẩn
                danh
              </Text>
            </View>

            <Text
              style={[
                styles.characterCount,

                content.length >
                  MAX_LENGTH *
                    0.9 &&
                  styles.characterWarning,
              ]}
            >
              {content.length}/
              {MAX_LENGTH}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.submitButton,

              (!content.trim() ||
                posting) &&
                styles.submitDisabled,
            ]}
            disabled={
              !content.trim() ||
              posting
            }
            activeOpacity={0.85}
            onPress={
              handleCreateConfession
            }
          >
            {posting ? (
              <ActivityIndicator
                size="small"
                color="#FFFFFF"
              />
            ) : (
              <>
                <Ionicons
                  name="paper-plane-outline"
                  size={18}
                  color="#FFFFFF"
                />

                <Text
                  style={
                    styles.submitButtonText
                  }
                >
                  Đăng Confession
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ================================ */}
        {/* RULE */}
        {/* ================================ */}

        <View
          style={
            styles.ruleCard
          }
        >
          <Ionicons
            name="information-circle-outline"
            size={19}
            color="#D97706"
          />

          <Text
            style={
              styles.ruleText
            }
          >
            Hãy tôn trọng cộng
            đồng. Không đăng nội
            dung xúc phạm, quấy
            rối hoặc tiết lộ thông
            tin cá nhân của người
            khác.
          </Text>
        </View>

        {/* ================================ */}
        {/* SECTION */}
        {/* ================================ */}

        <View
          style={
            styles.sectionHeader
          }
        >
          <View>
            <Text
              style={
                styles.sectionTitle
              }
            >
              Confession mới nhất
            </Text>

            <Text
              style={
                styles.sectionSubtitle
              }
            >
              Những chia sẻ ẩn
              danh từ sinh viên
              UPT
            </Text>
          </View>

          <View
            style={
              styles.postCount
            }
          >
            <Text
              style={
                styles.postCountText
              }
            >
              {posts.length}
            </Text>
          </View>
        </View>
      </>
    );

  // =====================================================
  // LOADING
  // =====================================================

  if (
    loading &&
    posts.length === 0
  ) {
    return (
      <SafeAreaView
        style={
          styles.container
        }
      >
        <StatusBar
          barStyle="dark-content"
          backgroundColor="#FFFFFF"
        />

        <View
          style={
            styles.topBar
          }
        >
          <TouchableOpacity
            style={
              styles.backButton
            }
            onPress={() =>
              router.back()
            }
          >
            <Ionicons
              name="chevron-back"
              size={25}
              color="#0F172A"
            />
          </TouchableOpacity>

          <View
            style={
              styles.headerTitleWrapper
            }
          >
            <Ionicons
              name="eye-off-outline"
              size={19}
              color="#7C3AED"
            />

            <Text
              style={
                styles.headerTitle
              }
            >
              Confession
            </Text>
          </View>

          <View
            style={
              styles.headerSpace
            }
          />
        </View>

        <View
          style={
            styles.loadingContainer
          }
        >
          <ActivityIndicator
            size="large"
            color="#7C3AED"
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Đang tải
            Confession...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // =====================================================
  // MAIN
  // =====================================================

  return (
    <SafeAreaView
      style={
        styles.container
      }
    >
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#FFFFFF"
      />

      <KeyboardAvoidingView
        style={
          styles.container
        }
        behavior={
          Platform.OS ===
          "ios"
            ? "padding"
            : undefined
        }
      >
        {/* HEADER */}

        <View
          style={
            styles.topBar
          }
        >
          <TouchableOpacity
            style={
              styles.backButton
            }
            activeOpacity={0.7}
            onPress={() =>
              router.back()
            }
          >
            <Ionicons
              name="chevron-back"
              size={25}
              color="#0F172A"
            />
          </TouchableOpacity>

          <View
            style={
              styles.headerTitleWrapper
            }
          >
            <Ionicons
              name="eye-off-outline"
              size={19}
              color="#7C3AED"
            />

            <Text
              style={
                styles.headerTitle
              }
            >
              Confession
            </Text>
          </View>

          <TouchableOpacity
            style={
              styles.infoButton
            }
            activeOpacity={0.7}
            onPress={() =>
              Alert.alert(
                "UPT Confession",

                "Confession được hiển thị ẩn danh với sinh viên khác. Hệ thống vẫn lưu tài khoản thật để phục vụ quản lý và đảm bảo an toàn cộng đồng."
              )
            }
          >
            <Ionicons
              name="information-circle-outline"
              size={24}
              color="#64748B"
            />
          </TouchableOpacity>
        </View>

        {/* LIST */}

        <FlatList
          data={posts}
          keyExtractor={(
            item
          ) =>
            String(item.id)
          }
          renderItem={
            renderPost
          }
          ListHeaderComponent={
            ListHeader
          }
          ListEmptyComponent={
            <View
              style={
                styles.empty
              }
            >
              <View
                style={
                  styles.emptyIcon
                }
              >
                <Ionicons
                  name="chatbox-ellipses-outline"
                  size={34}
                  color="#7C3AED"
                />
              </View>

              <Text
                style={
                  styles.emptyTitle
                }
              >
                Chưa có
                Confession
              </Text>

              <Text
                style={
                  styles.emptyText
                }
              >
                Hãy trở thành
                người đầu tiên
                chia sẻ câu
                chuyện của bạn.
              </Text>
            </View>
          }
          contentContainerStyle={
            styles.listContent
          }
          showsVerticalScrollIndicator={
            false
          }
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={
                refreshing
              }
              onRefresh={
                handleRefresh
              }
              tintColor="#7C3AED"
              colors={[
                "#7C3AED",
              ]}
            />
          }
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles =
  StyleSheet.create({
    // =================================================
    // CONTAINER
    // =================================================

    container: {
      flex: 1,
      backgroundColor:
        "#F8FAFC",
    },

    // =================================================
    // HEADER
    // =================================================

    topBar: {
      height: 58,

      backgroundColor:
        "#FFFFFF",

      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",

      paddingHorizontal:
        14,

      borderBottomWidth:
        1,

      borderBottomColor:
        "#F1F5F9",
    },

    backButton: {
      width: 38,
      height: 38,

      borderRadius: 19,

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    headerTitleWrapper: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap: 6,
    },

    headerTitle: {
      fontSize: 18,

      fontWeight:
        "800",

      color:
        "#0F172A",
    },

    infoButton: {
      width: 38,
      height: 38,

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    headerSpace: {
      width: 38,
    },

    // =================================================
    // LIST
    // =================================================

    listContent: {
      paddingHorizontal:
        14,

      paddingBottom: 40,
    },

    // =================================================
    // INTRO
    // =================================================

    introCard: {
      marginTop: 14,

      padding: 16,

      borderRadius: 20,

      backgroundColor:
        "#F5F3FF",

      flexDirection:
        "row",

      alignItems:
        "center",

      borderWidth: 1,

      borderColor:
        "#EDE9FE",
    },

    introIcon: {
      width: 54,
      height: 54,

      borderRadius: 18,

      backgroundColor:
        "#FFFFFF",

      alignItems:
        "center",

      justifyContent:
        "center",

      marginRight: 13,
    },

    introContent: {
      flex: 1,
    },

    introTitle: {
      fontSize: 18,

      fontWeight:
        "800",

      color:
        "#5B21B6",
    },

    introDescription: {
      marginTop: 4,

      fontSize: 13,

      lineHeight: 18,

      color:
        "#6D28D9",
    },

    // =================================================
    // COMPOSER
    // =================================================

    composer: {
      marginTop: 12,

      backgroundColor:
        "#FFFFFF",

      borderRadius: 20,

      padding: 15,

      borderWidth: 1,

      borderColor:
        "#F1F5F9",
    },

    composerHeader: {
      flexDirection:
        "row",

      alignItems:
        "center",
    },

    composerAvatar: {
      width: 42,
      height: 42,

      borderRadius: 21,

      backgroundColor:
        "#F5F3FF",

      alignItems:
        "center",

      justifyContent:
        "center",

      marginRight: 10,
    },

    composerTitle: {
      fontSize: 14,

      fontWeight:
        "800",

      color:
        "#1E293B",
    },

    composerSubtitle: {
      marginTop: 2,

      fontSize: 11,

      color:
        "#7C3AED",

      fontWeight:
        "600",
    },

    input: {
      minHeight: 110,

      maxHeight: 220,

      marginTop: 14,

      paddingHorizontal:
        13,

      paddingVertical:
        12,

      borderRadius: 15,

      backgroundColor:
        "#F8FAFC",

      fontSize: 15,

      lineHeight: 21,

      color:
        "#0F172A",

      borderWidth: 1,

      borderColor:
        "#F1F5F9",
    },

    inputFooter: {
      marginTop: 9,

      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",
    },

    safeNotice: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap: 5,
    },

    safeNoticeText: {
      fontSize: 11,

      color:
        "#7C3AED",

      fontWeight:
        "600",
    },

    characterCount: {
      fontSize: 11,

      color:
        "#94A3B8",
    },

    characterWarning: {
      color:
        "#EA580C",
    },

    submitButton: {
      height: 46,

      marginTop: 13,

      borderRadius: 14,

      backgroundColor:
        "#7C3AED",

      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "center",

      gap: 7,
    },

    submitDisabled: {
      opacity: 0.45,
    },

    submitButtonText: {
      fontSize: 14,

      fontWeight:
        "800",

      color:
        "#FFFFFF",
    },

    // =================================================
    // RULES
    // =================================================

    ruleCard: {
      marginTop: 10,

      backgroundColor:
        "#FFFBEB",

      borderRadius: 14,

      paddingHorizontal:
        12,

      paddingVertical:
        11,

      flexDirection:
        "row",

      alignItems:
        "flex-start",

      gap: 8,

      borderWidth: 1,

      borderColor:
        "#FEF3C7",
    },

    ruleText: {
      flex: 1,

      fontSize: 11,

      lineHeight: 16,

      color:
        "#92400E",
    },

    // =================================================
    // SECTION
    // =================================================

    sectionHeader: {
      marginTop: 22,

      marginBottom: 10,

      flexDirection:
        "row",

      justifyContent:
        "space-between",

      alignItems:
        "center",
    },

    sectionTitle: {
      fontSize: 17,

      fontWeight:
        "800",

      color:
        "#0F172A",
    },

    sectionSubtitle: {
      marginTop: 2,

      fontSize: 11,

      color:
        "#94A3B8",
    },

    postCount: {
      minWidth: 30,

      height: 30,

      paddingHorizontal: 9,

      borderRadius: 15,

      backgroundColor:
        "#F5F3FF",

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    postCountText: {
      fontSize: 12,

      fontWeight:
        "800",

      color:
        "#7C3AED",
    },

    // =================================================
    // POST
    // =================================================

    postCard: {
      backgroundColor:
        "#FFFFFF",

      borderRadius: 18,

      padding: 14,

      marginBottom: 11,

      borderWidth: 1,

      borderColor:
        "#F1F5F9",
    },

    postHeader: {
      flexDirection:
        "row",

      alignItems:
        "center",
    },

    avatar: {
      width: 45,
      height: 45,

      borderRadius: 23,

      backgroundColor:
        "#F5F3FF",

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    authorInfo: {
      flex: 1,

      marginLeft: 10,
    },

    // =================================================
    // #CFS
    // =================================================

    cfsHeaderRow: {
      flexDirection:
        "row",

      alignItems:
        "center",

      flexWrap:
        "wrap",

      gap: 7,
    },

    cfsNumber: {
      fontSize: 15,

      fontWeight:
        "900",

      color:
        "#7C3AED",
    },

    anonymousBadge: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap: 3,

      paddingHorizontal: 6,

      paddingVertical: 3,

      backgroundColor:
        "#F5F3FF",

      borderRadius: 7,
    },

    anonymousBadgeText: {
      fontSize: 9,

      fontWeight:
        "700",

      color:
        "#7C3AED",
    },

    metaRow: {
      marginTop: 4,

      flexDirection:
        "row",

      alignItems:
        "center",
    },

    authorName: {
      fontSize: 11,

      fontWeight:
        "600",

      color:
        "#64748B",
    },

    dot: {
      width: 3,

      height: 3,

      borderRadius: 2,

      backgroundColor:
        "#CBD5E1",

      marginHorizontal: 6,
    },

    postTime: {
      fontSize: 11,

      color:
        "#94A3B8",
    },

    postContent: {
      marginTop: 14,

      fontSize: 15,

      lineHeight: 22,

      color:
        "#1E293B",
    },

    // =================================================
    // STATS
    // =================================================

    statsRow: {
      marginTop: 14,

      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",
    },

    likeCount: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap: 5,
    },

    miniLikeIcon: {
      width: 18,

      height: 18,

      borderRadius: 9,

      backgroundColor:
        "#EF4444",

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    statsText: {
      fontSize: 11,

      color:
        "#64748B",
    },

    divider: {
      height: 1,

      backgroundColor:
        "#F1F5F9",

      marginTop: 11,
    },

    actions: {
      height: 42,

      flexDirection:
        "row",

      alignItems:
        "center",
    },

    actionButton: {
      flex: 1,

      height: 40,

      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "center",

      gap: 6,
    },

    actionText: {
      fontSize: 12,

      fontWeight:
        "700",

      color:
        "#64748B",
    },

    likedText: {
      color:
        "#EF4444",
    },

    // =================================================
    // EMPTY
    // =================================================

    empty: {
      alignItems:
        "center",

      paddingVertical:
        45,

      paddingHorizontal:
        30,
    },

    emptyIcon: {
      width: 68,

      height: 68,

      borderRadius: 34,

      backgroundColor:
        "#F5F3FF",

      alignItems:
        "center",

      justifyContent:
        "center",

      marginBottom: 13,
    },

    emptyTitle: {
      fontSize: 16,

      fontWeight:
        "800",

      color:
        "#1E293B",
    },

    emptyText: {
      marginTop: 6,

      fontSize: 12,

      lineHeight: 18,

      textAlign:
        "center",

      color:
        "#94A3B8",
    },

    // =================================================
    // LOADING
    // =================================================

    loadingContainer: {
      flex: 1,

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    loadingText: {
      marginTop: 10,

      fontSize: 12,

      fontWeight:
        "600",

      color:
        "#64748B",
    },
  });