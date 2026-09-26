import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  createConversation,
  deleteConnection,
  getConnections,
  getStudentById,
  getUserPosts,
  sendConnection,
  toggleLike,
  updateConnection,
  type Connection,
  type Post,
  type StudentDetail,
} from "../../services/api";

import { getCurrentUserId } from "../../services/auth";

import { styles } from "../../style/student-detail.styles";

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

function getMediaUrl(url: string | null) {
  if (!url) {
    return "";
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return `${API_URL}${url}`;
}

function formatPostTime(dateString: string) {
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

export default function StudentDetailScreen() {
  const { id } = useLocalSearchParams();

  const studentId = Number(Array.isArray(id) ? id[0] : id);

  const [student, setStudent] = useState<StudentDetail | null>(null);

  const [connection, setConnection] = useState<Connection | null>(null);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);

  const [connectionLoading, setConnectionLoading] = useState(false);

  const [posts, setPosts] = useState<Post[]>([]);

  const [postsLoading, setPostsLoading] = useState(true);

  const [likingPostId, setLikingPostId] = useState<number | null>(null);
  const isMyProfile = currentUserId !== null && currentUserId === studentId;
  // ============================================================
  // LOAD STUDENT POSTS
  // ============================================================

  const loadStudentPosts = async (
    targetStudentId: number,
    viewerUserId: number,
  ) => {
    try {
      setPostsLoading(true);

      const studentPosts = await getUserPosts(targetStudentId, viewerUserId);

      setPosts(Array.isArray(studentPosts) ? studentPosts : []);
    } catch (error) {
      console.error("LOAD STUDENT POSTS ERROR:", error);

      // Không làm lỗi toàn bộ trang profile
      setPosts([]);
    } finally {
      setPostsLoading(false);
    }
  };

  // ============================================================
  // LOAD PROFILE
  // ============================================================

  const loadProfile = async () => {
    try {
      setLoading(true);

      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      setCurrentUserId(userId);

      // Chỉ tải thông tin sinh viên + kết nối ở đây
      const isOwnProfile = userId === studentId;

      const studentData = await getStudentById(studentId);

      setStudent(studentData);

      if (isOwnProfile) {
        // Chính mình thì không cần tìm connection với bản thân
        setConnection(null);
      } else {
        const connections = await getConnections(userId);

        const foundConnection = connections.find(
          (item) => item.user.id === studentId,
        );

        setConnection(foundConnection ?? null);
      }

      // Cho hiện profile trước
      setLoading(false);

      // Load bài viết riêng
      loadStudentPosts(studentId, userId);

      // Profile đã tải xong
      setLoading(false);

      // Bài viết tải riêng
      loadStudentPosts(studentId, userId);
    } catch (error) {
      console.error("LOAD STUDENT PROFILE ERROR:", error);

      setLoading(false);

      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể tải trang cá nhân.",
        [
          {
            text: "Quay lại",
            onPress: () => router.back(),
          },
        ],
      );
    }
  };

  useEffect(() => {
    if (Number.isInteger(studentId) && studentId > 0) {
      loadProfile();
    } else {
      console.error("INVALID STUDENT ID:", id);

      setLoading(false);

      Alert.alert("Lỗi", "ID sinh viên không hợp lệ.", [
        {
          text: "Quay lại",
          onPress: () => router.back(),
        },
      ]);
    }
  }, [studentId]);
  // ============================================================
  // CONNECTION
  // ============================================================

  const handleConnection = async () => {
    if (!student || !currentUserId || connectionLoading) {
      return;
    }

    try {
      setConnectionLoading(true);

      // Chưa kết nối
      if (!connection) {
        await sendConnection(student.id, currentUserId);

        Alert.alert(
          "Đã gửi lời mời",
          `Đã gửi lời mời kết nối đến ${student.fullName}.`,
        );

        await loadProfile();

        return;
      }

      // Người kia gửi lời mời cho mình
      if (
        connection.status === "PENDING" &&
        connection.receiverId === currentUserId
      ) {
        await updateConnection(connection.id, "ACCEPTED", currentUserId);

        Alert.alert("Đã kết nối", `Bạn và ${student.fullName} đã kết nối.`);

        await loadProfile();

        return;
      }

      if (connection.status === "ACCEPTED") {
        Alert.alert(
          "Đã kết nối",
          `Bạn và ${student.fullName} đang là bạn bè.`,
          [
            {
              text: "Đóng",
              style: "cancel",
            },

            {
              text: "Nhắn tin",
              onPress: handleMessage,
            },

            {
              text: "Hủy kết bạn",
              style: "destructive",

              onPress: () => {
                Alert.alert(
                  "Hủy kết bạn?",
                  `Bạn có chắc muốn hủy kết bạn với ${student.fullName}?`,
                  [
                    {
                      text: "Không",
                      style: "cancel",
                    },

                    {
                      text: "Hủy kết bạn",
                      style: "destructive",

                      onPress: async () => {
                        try {
                          setConnectionLoading(true);

                          await deleteConnection(connection.id, currentUserId);

                          setConnection(null);

                          Alert.alert(
                            "Đã hủy kết bạn",
                            `Bạn và ${student.fullName} đã hủy kết nối.`,
                          );
                        } catch (error) {
                          console.error("UNFRIEND ERROR:", error);

                          Alert.alert(
                            "Lỗi",
                            error instanceof Error
                              ? error.message
                              : "Không thể hủy kết bạn.",
                          );
                        } finally {
                          setConnectionLoading(false);
                        }
                      },
                    },
                  ],
                );
              },
            },
          ],
        );

        return;
      }

      if (
        connection.status === "PENDING" &&
        connection.senderId === currentUserId
      ) {
        Alert.alert(
          "Đã gửi lời mời",
          `Lời mời kết nối đến ${student.fullName} đang chờ phản hồi.`,
          [
            {
              text: "Đóng",
              style: "cancel",
            },

            {
              text: "Gỡ lời mời",
              style: "destructive",

              onPress: async () => {
                try {
                  setConnectionLoading(true);

                  await deleteConnection(connection.id, currentUserId);

                  setConnection(null);

                  Alert.alert("Đã gỡ", "Đã gỡ lời mời kết nối.");
                } catch (error) {
                  console.error("REMOVE INVITATION ERROR:", error);

                  Alert.alert(
                    "Lỗi",
                    error instanceof Error
                      ? error.message
                      : "Không thể gỡ lời mời.",
                  );
                } finally {
                  setConnectionLoading(false);
                }
              },
            },
          ],
        );

        return;
      }
    } catch (error) {
      console.error("CONNECTION ERROR:", error);

      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể cập nhật kết nối.",
      );
    } finally {
      setConnectionLoading(false);
    }
  };

  // ============================================================
  // MESSAGE
  // ============================================================

  const handleMessage = async () => {
    if (!student || !currentUserId || connectionLoading) {
      return;
    }

    try {
      setConnectionLoading(true);

      const conversation = await createConversation(student.id, currentUserId);

      router.push({
        pathname: "/chat/[id]",
        params: {
          id: String(conversation.id),
        },
      });
    } catch (error) {
      console.error("OPEN CHAT ERROR:", error);

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể mở cuộc trò chuyện.",
      );
    } finally {
      setConnectionLoading(false);
    }
  };

  // ============================================================
  // CONNECTION BUTTON
  // ============================================================

  const getConnectionLabel = () => {
    if (!connection) {
      return "Kết nối";
    }

    if (connection.status === "ACCEPTED") {
      return "Đã kết nối";
    }

    if (
      connection.status === "PENDING" &&
      connection.receiverId === currentUserId
    ) {
      return "Chấp nhận";
    }

    if (connection.status === "PENDING") {
      return "Đã gửi";
    }

    return "Kết nối";
  };

  const getConnectionIcon = () => {
    if (connection?.status === "ACCEPTED") {
      return "checkmark";
    }

    if (
      connection?.status === "PENDING" &&
      connection.receiverId === currentUserId
    ) {
      return "person-add";
    }

    if (connection?.status === "PENDING") {
      return "time-outline";
    }

    return "person-add-outline";
  };

  // ============================================================
  // LIKE STUDENT POST
  // ============================================================

  const handleLikePost = async (postId: number) => {
    if (!currentUserId || likingPostId !== null) {
      return;
    }

    const oldPost = posts.find((item) => item.id === postId);

    if (!oldPost) {
      return;
    }

    try {
      setLikingPostId(postId);

      // Optimistic UI
      setPosts((current) =>
        current.map((item) =>
          item.id === postId
            ? {
                ...item,

                liked: !item.liked,

                likes: item.liked
                  ? Math.max(0, item.likes - 1)
                  : item.likes + 1,
              }
            : item,
        ),
      );

      const result = await toggleLike(postId, currentUserId);

      setPosts((current) =>
        current.map((item) =>
          item.id === postId
            ? {
                ...item,

                liked: result.liked,

                likes: result.likes,
              }
            : item,
        ),
      );
    } catch (error) {
      console.error("LIKE STUDENT POST ERROR:", error);

      // rollback
      setPosts((current) =>
        current.map((item) => (item.id === postId ? oldPost : item)),
      );

      Alert.alert("Lỗi", "Không thể cập nhật lượt thích.");
    } finally {
      setLikingPostId(null);
    }
  };

  // ============================================================
  // LOADING
  // ============================================================

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />

          <Text style={styles.loadingText}>Đang tải trang cá nhân...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Ionicons name="person-outline" size={42} color="#9CA3AF" />

          <Text style={styles.loadingText}>Không tìm thấy sinh viên.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* ================================================= */}
      {/* HEADER */}
      {/* ================================================= */}

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Trang cá nhân</Text>

        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => {
            if (isMyProfile) {
              Alert.alert("Trang cá nhân", "Bạn muốn thực hiện thao tác nào?", [
                {
                  text: "Chỉnh sửa hồ sơ",
                  onPress: () => router.push("/edit-profile"),
                },
                {
                  text: "Hủy",
                  style: "cancel",
                },
              ]);

              return;
            }

            Alert.alert("Sinh viên", "Bạn muốn thực hiện thao tác nào?", [
              {
                text: "Báo cáo tài khoản",
                style: "destructive",
              },
              {
                text: "Hủy",
                style: "cancel",
              },
            ]);
          }}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color="#111827" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* ================================================= */}
        {/* PROFILE */}
        {/* ================================================= */}

        <View style={styles.profileCard}>
          <View style={styles.cover}>
            <View style={styles.coverCircleOne} />

            <View style={styles.coverCircleTwo} />
          </View>

          {/* AVATAR */}

          <View style={styles.avatarContainer}>
            {student.avatarUrl ? (
              <Image
                source={{
                  uri: getMediaUrl(student.avatarUrl),
                }}
                style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>
                  {getInitials(student.fullName)}
                </Text>
              </View>
            )}

            {student.isOnline && <View style={styles.onlineDot} />}
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.name}>{student.fullName}</Text>

            <View style={styles.studentRow}>
              <Text style={styles.studentId}>{student.studentId}</Text>

              {student.isOnline && (
                <>
                  <Text style={styles.dotSeparator}>•</Text>

                  <Text style={styles.onlineText}>Đang hoạt động</Text>
                </>
              )}
            </View>

            <Text style={styles.major}>
              {student.major || "Sinh viên UPT"}

              {student.className ? ` • ${student.className}` : ""}
            </Text>
          </View>

          {/* BUTTONS */}

          {/* BUTTONS */}

          {isMyProfile ? (
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.connectionButton}
                activeOpacity={0.8}
                onPress={() => router.push("/edit-profile")}
              >
                <Ionicons name="create-outline" size={18} color="#FFFFFF" />

                <Text style={styles.connectionButtonText}>Chỉnh sửa hồ sơ</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[
                  styles.connectionButton,

                  connection?.status === "ACCEPTED" && styles.connectedButton,
                ]}
                activeOpacity={0.8}
                disabled={connectionLoading}
                onPress={handleConnection}
              >
                {connectionLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name={getConnectionIcon()}
                      size={18}
                      color={
                        connection?.status === "ACCEPTED"
                          ? "#2563EB"
                          : "#FFFFFF"
                      }
                    />

                    <Text
                      style={[
                        styles.connectionButtonText,

                        connection?.status === "ACCEPTED" &&
                          styles.connectedButtonText,
                      ]}
                    >
                      {getConnectionLabel()}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.messageButton}
                activeOpacity={0.8}
                disabled={connectionLoading}
                onPress={handleMessage}
              >
                <Ionicons name="chatbubble-outline" size={18} color="#2563EB" />

                <Text style={styles.messageButtonText}>Nhắn tin</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ================================================= */}
        {/* BIO */}
        {/* ================================================= */}

        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="person-outline" size={20} color="#2563EB" />

            <Text style={styles.sectionTitle}>Giới thiệu</Text>
          </View>

          <Text style={styles.bio}>
            {student.bio?.trim()
              ? student.bio
              : "Sinh viên này chưa thêm phần giới thiệu."}
          </Text>
        </View>

        {/* ================================================= */}
        {/* EDUCATION */}
        {/* ================================================= */}

        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="school-outline" size={20} color="#2563EB" />

            <Text style={styles.sectionTitle}>Thông tin học tập</Text>
          </View>

          <InfoRow
            icon="book-outline"
            label="Ngành"
            value={student.major || "Chưa cập nhật"}
          />

          <InfoRow
            icon="people-outline"
            label="Lớp"
            value={student.className || "Chưa cập nhật"}
          />

          <InfoRow
            icon="calendar-outline"
            label="Khóa"
            value={student.cohort || "Chưa cập nhật"}
          />

          <InfoRow
            icon="school-outline"
            label="Hệ đào tạo"
            value={student.educationType || "Chưa cập nhật"}
            last
          />
        </View>

        {/* ================================================= */}
        {/* CONTACT */}
        {/* ================================================= */}

        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="call-outline" size={20} color="#2563EB" />

            <Text style={styles.sectionTitle}>Liên hệ</Text>
          </View>

          <InfoRow icon="mail-outline" label="Email" value={student.email} />

          {student.phone && (
            <InfoRow
              icon="call-outline"
              label="Điện thoại"
              value={student.phone}
              last
            />
          )}
        </View>

        {/* ================================================= */}
        {/* STUDENT POSTS */}
        {/* ================================================= */}

        <View style={styles.postsSection}>
          <View style={styles.postsHeader}>
            <View style={styles.postsTitleRow}>
              <Ionicons name="newspaper-outline" size={20} color="#2563EB" />

              <Text style={styles.postsTitle}>Bài viết</Text>
            </View>

            {!postsLoading && (
              <Text style={styles.postsCount}>{posts.length}</Text>
            )}
          </View>

          {/* LOADING */}

          {postsLoading ? (
            <View style={styles.postsLoading}>
              <ActivityIndicator size="small" color="#2563EB" />

              <Text style={styles.postsLoadingText}>Đang tải bài viết...</Text>
            </View>
          ) : posts.length === 0 ? (
            /* EMPTY */

            <View style={styles.emptyPosts}>
              <Ionicons
                name="document-text-outline"
                size={35}
                color="#CBD5E1"
              />

              <Text style={styles.emptyPostsTitle}>Chưa có bài viết</Text>

              <Text style={styles.emptyPostsText}>
                Sinh viên này chưa đăng bài viết công khai nào.
              </Text>
            </View>
          ) : (
            /* POSTS */

            posts.map((post) => (
              <View key={post.id} style={styles.studentPostCard}>
                {/* POST HEADER */}

                <TouchableOpacity
                  style={styles.studentPostHeader}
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
                  <View style={styles.studentPostAvatarWrapper}>
                    {student.avatarUrl ? (
                      <Image
                        source={{
                          uri: getMediaUrl(student.avatarUrl),
                        }}
                        style={styles.studentPostAvatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.studentPostAvatar,

                          styles.studentPostAvatarFallback,
                        ]}
                      >
                        <Text style={styles.studentPostAvatarText}>
                          {getInitials(student.fullName)}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.studentPostUserInfo}>
                    <Text style={styles.studentPostName}>
                      {student.fullName}
                    </Text>

                    <Text style={styles.studentPostTime}>
                      {formatPostTime(post.createdAt)}
                      {" • "}
                      Công khai
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* CONTENT */}

                {post.content.trim().length > 0 && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() =>
                      router.push({
                        pathname: "/post/[id]",

                        params: {
                          id: String(post.id),
                        },
                      })
                    }
                  >
                    <Text style={styles.studentPostText}>{post.content}</Text>
                  </TouchableOpacity>
                )}

                {/* IMAGES */}

                {Array.isArray(post.images) && post.images.length > 0 && (
                  <TouchableOpacity
                    style={styles.studentPostImageContainer}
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
                    <Image
                      source={{
                        uri: getMediaUrl(post.images[0].imageUrl),
                      }}
                      style={styles.studentPostImage}
                      resizeMode="cover"
                    />

                    {post.images.length > 1 && (
                      <View style={styles.studentPostImageCount}>
                        <Ionicons
                          name="images-outline"
                          size={14}
                          color="#FFFFFF"
                        />

                        <Text style={styles.studentPostImageCountText}>
                          {post.images.length}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}

                {/* ACTIONS */}

                <View style={styles.studentPostActions}>
                  <TouchableOpacity
                    style={styles.studentPostAction}
                    activeOpacity={0.7}
                    disabled={likingPostId === post.id}
                    onPress={() => handleLikePost(post.id)}
                  >
                    <Ionicons
                      name={post.liked ? "heart" : "heart-outline"}
                      size={20}
                      color={post.liked ? "#EF4444" : "#64748B"}
                    />

                    <Text
                      style={[
                        styles.studentPostActionText,

                        post.liked && styles.studentPostLikedText,
                      ]}
                    >
                      {post.likes}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.studentPostAction}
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
                      color="#64748B"
                    />

                    <Text style={styles.studentPostActionText}>
                      {post.comments}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.studentPostAction,
                      styles.studentPostDetailAction,
                    ]}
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
                    <Text style={styles.studentPostDetailText}>
                      Xem bài viết
                    </Text>

                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#2563EB"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        <View
          style={{
            height: 30,
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// INFO ROW
// ============================================================

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;

  label: string;

  value: string;

  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color="#64748B" />
      </View>

      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>

        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}
