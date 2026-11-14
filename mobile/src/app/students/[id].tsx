import { Ionicons } from "@expo/vector-icons";
import {
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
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
  createConversation,
  deleteConnection,
  getConnections,
  getSavedPosts,
  getStudentById,
  getUserPosts,
  sendConnection,
  toggleLike,
  toggleSavePost,
  updateConnection,
  type Connection,
  type Post,
  type StudentDetail,
} from "../../services/api";
import { getCurrentUserId } from "../../services/auth";

// Nhận diện thống nhất với Home, Thông báo, Tạo bài viết và Sinh viên.
const UPT = {
  navy: "#103B63",
  navySoft: "#1E567E",
  jade: "#188978",
  mint: "#CDECE3",
  mintSoft: "#E6F5F1",
  gold: "#F7C554",
  goldSoft: "#FFF5D8",
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  muted: "#718296",
  border: "#E5EBED",
  mist: "#EEF3F4",
  red: "#C94C55",
  redLight: "#FFF0F0",
} as const;

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL}${url}`;
}

function formatPostTime(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Gần đây";
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Vừa xong";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

// Đếm lượt lưu chỉ khi Backend có dữ liệu. Không tự hiển thị 0 nếu API chưa hỗ trợ.
function getPostSaveCount(post: Post): number | null {
  const extra = post as Post & {
    saveCount?: number;
    savedCount?: number;
    savesCount?: number;
    _count?: { savedBy?: number };
  };
  const raw =
    extra.saveCount ??
    extra.savedCount ??
    extra.savesCount ??
    extra._count?.savedBy;
  return typeof raw === "number" && Number.isFinite(raw)
    ? Math.max(0, raw)
    : null;
}

function isAnonymousPost(post: Post): boolean {
  return Boolean((post as Post & { isAnonymous?: boolean }).isAnonymous);
}

type IconName = keyof typeof Ionicons.glyphMap;

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: IconName;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={17} color={UPT.jade} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue} selectable>
          {value || "Chưa cập nhật"}
        </Text>
      </View>
    </View>
  );
}

export default function StudentDetailScreen() {
  const { id } = useLocalSearchParams();
  const studentId = Number(Array.isArray(id) ? id[0] : id);

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);

  const [posts, setPosts] = useState<Post[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [likingPostId, setLikingPostId] = useState<number | null>(null);
  const [savingPostId, setSavingPostId] = useState<number | null>(null);

  const isMyProfile = currentUserId !== null && currentUserId === studentId;
  const isFriend = connection?.status === "ACCEPTED";
  const isIncoming =
    connection?.status === "PENDING" && connection.receiverId === currentUserId;
  const isOutgoing =
    connection?.status === "PENDING" && connection.senderId === currentUserId;

  const loadStudentPosts = useCallback(
    async (targetId: number, viewerId: number) => {
      setPostsLoading(true);
      try {
        const result = await getUserPosts(targetId, viewerId);
        // Phòng ngừa làm lộ danh tính nếu Backend vô tình trả bài Confession.
        const visiblePosts = (Array.isArray(result) ? result : []).filter(
          (post) => !isAnonymousPost(post),
        );
        setPosts(visiblePosts);

        try {
          const savedPosts = await getSavedPosts(viewerId);
          setSavedIds(
            Array.isArray(savedPosts) ? savedPosts.map((item) => item.id) : [],
          );
        } catch (saveError) {
          console.warn("LOAD SAVED POSTS ERROR:", saveError);
          // Vẫn giữ được danh sách bài viết nếu API bài đã lưu đang gặp lỗi.
        }
      } catch (error) {
        console.error("LOAD STUDENT POSTS ERROR:", error);
        setPosts([]);
      } finally {
        setPostsLoading(false);
      }
    },
    [],
  );

  const loadProfile = useCallback(
    async (showFullLoading = true) => {
      if (!Number.isInteger(studentId) || studentId <= 0) {
        setLoading(false);
        return;
      }
      try {
        if (showFullLoading) setLoading(true);
        const userId = await getCurrentUserId();
        if (!userId) {
          router.replace("/login");
          return;
        }
        setCurrentUserId(userId);
        const studentData = await getStudentById(studentId);
        setStudent(studentData);
        if (studentId === userId) {
          setConnection(null);
        } else {
          const connections = await getConnections(userId);
          const found = connections.find((item) => item.user.id === studentId);
          setConnection(found ?? null);
        }
        // Chỉ gọi tải bài viết một lần, không tải trùng như bản gốc.
        void loadStudentPosts(studentId, userId);
      } catch (error) {
        console.error("LOAD STUDENT PROFILE ERROR:", error);
        Alert.alert(
          "Không thể tải trang cá nhân",
          error instanceof Error ? error.message : "Vui lòng thử lại.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [studentId, loadStudentPosts],
  );

  useFocusEffect(
    useCallback(() => {
      void loadProfile(true);
    }, [loadProfile]),
  );

  const refreshProfile = () => {
    setRefreshing(true);
    void loadProfile(false);
  };

  const handleMessage = async () => {
    if (!student || !currentUserId || connectionLoading) return;
    setMenuVisible(false);
    try {
      setConnectionLoading(true);
      const conversation = await createConversation(student.id, currentUserId);
      router.push({
        pathname: "/chat/[id]",
        params: { id: String(conversation.id) },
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

  const handleUnfriend = () => {
    if (!student || !currentUserId || !connection) return;
    const target = connection;
    setMenuVisible(false);
    Alert.alert(
      "Hủy kết bạn?",
      `Bạn có chắc muốn hủy kết bạn với ${student.fullName}?`,
      [
        { text: "Không", style: "cancel" },
        {
          text: "Hủy kết bạn",
          style: "destructive",
          onPress: async () => {
            try {
              setConnectionLoading(true);
              await deleteConnection(target.id, currentUserId);
              setConnection(null);
              Alert.alert("Đã hủy kết bạn", "Hai bạn đã hủy kết nối.");
            } catch (error) {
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
  };

  const handleCancelInvitation = () => {
    if (!student || !currentUserId || !connection) return;
    const target = connection;
    setMenuVisible(false);
    Alert.alert(
      "Gỡ lời mời?",
      `Gỡ lời mời kết nối đã gửi đến ${student.fullName}?`,
      [
        { text: "Không", style: "cancel" },
        {
          text: "Gỡ lời mời",
          style: "destructive",
          onPress: async () => {
            try {
              setConnectionLoading(true);
              await deleteConnection(target.id, currentUserId);
              setConnection(null);
            } catch (error) {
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
  };

  const handleConnection = async () => {
    if (!student || !currentUserId || connectionLoading || isMyProfile) return;
    if (isFriend || isOutgoing) {
      setMenuVisible(true);
      return;
    }
    setMenuVisible(false);
    try {
      setConnectionLoading(true);
      if (!connection) {
        await sendConnection(student.id, currentUserId);
        Alert.alert(
          "Đã gửi lời mời",
          `Đã gửi lời mời kết nối đến ${student.fullName}.`,
        );
      } else if (isIncoming) {
        await updateConnection(connection.id, "ACCEPTED", currentUserId);
        Alert.alert("Đã kết nối", `Bạn và ${student.fullName} đã kết nối.`);
      }
      // Cập nhật trạng thái kết nối sau khi thao tác thành công.
      const latest = await getConnections(currentUserId);
      setConnection(latest.find((item) => item.user.id === student.id) ?? null);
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

  const getConnectionLabel = (): string => {
    if (isFriend) return "Đã kết bạn";
    if (isIncoming) return "Chấp nhận";
    if (isOutgoing) return "Đã gửi lời mời";
    return "Kết nối";
  };

  const getConnectionIcon = (): IconName => {
    if (isFriend) return "checkmark-circle";
    if (isIncoming) return "checkmark-circle-outline";
    if (isOutgoing) return "time-outline";
    return "person-add-outline";
  };

  const handleLikePost = async (postId: number) => {
    if (!currentUserId || likingPostId !== null) return;
    const previous = posts.find((item) => item.id === postId);
    if (!previous) return;
    setLikingPostId(postId);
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
      const result = await toggleLike(postId, currentUserId);
      setPosts((current) =>
        current.map((item) =>
          item.id === postId
            ? { ...item, liked: result.liked, likes: result.likes }
            : item,
        ),
      );
    } catch (error) {
      setPosts((current) =>
        current.map((item) => (item.id === postId ? previous : item)),
      );
      Alert.alert("Lỗi", "Không thể cập nhật lượt thích.");
    } finally {
      setLikingPostId(null);
    }
  };

  const handleToggleSave = async (postId: number) => {
    if (!currentUserId || savingPostId !== null) return;
    const target = posts.find((item) => item.id === postId);
    if (!target || isAnonymousPost(target)) return;
    setSavingPostId(postId);
    try {
      const nextSaved = await toggleSavePost(postId, currentUserId);
      const wasSaved = savedIds.includes(postId);
      setSavedIds((current) =>
        nextSaved
          ? [...new Set([...current, postId])]
          : current.filter((item) => item !== postId),
      );
      if (nextSaved !== wasSaved) {
        setPosts((current) =>
          current.map((item) => {
            if (item.id !== postId) return item;
            const count = getPostSaveCount(item);
            return count === null
              ? item
              : {
                  ...item,
                  saveCount: Math.max(0, count + (nextSaved ? 1 : -1)),
                };
          }),
        );
      }
    } catch (error) {
      console.error("SAVE POST ERROR:", error);
      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể cập nhật lượt lưu.",
      );
    } finally {
      setSavingPostId(null);
    }
  };

  const openPost = (postId: number) =>
    router.push({ pathname: "/post/[id]", params: { id: String(postId) } });

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={UPT.jade} />
          <Text style={styles.loadingText}>Đang tải hồ sơ sinh viên...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <Ionicons name="person-circle-outline" size={46} color={UPT.muted} />
          <Text style={styles.emptyTitle}>Không tìm thấy sinh viên</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.retryButtonText}>Quay lại</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Thanh đầu trang: đồng bộ với Sinh viên và Trang chủ. */}
      <View style={styles.topbar}>
        <TouchableOpacity
          style={styles.topbarIcon}
          onPress={() => router.back()}
          accessibilityLabel="Quay lại"
        >
          <Ionicons name="arrow-back" size={21} color={UPT.navy} />
        </TouchableOpacity>
        <View style={styles.brandBlock}>
          <View style={styles.brandDot} />
          <View>
            <Text style={styles.topbarTitle}>
              Trang cá nhân<Text style={styles.titleDot}>.</Text>
            </Text>
            <Text style={styles.topbarCaption}>UPT LIFE · CAMPUS HUB</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.topbarIcon}
          onPress={() => setMenuVisible(true)}
          accessibilityLabel="Tùy chọn hồ sơ"
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={UPT.navy} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshProfile}
            colors={[UPT.jade]}
            tintColor={UPT.jade}
          />
        }
      >
        {/* PROFILE HERO */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroEyebrow}>
              <Ionicons name="school-outline" color={UPT.gold} size={14} />
              <Text style={styles.heroEyebrowText}>SINH VIÊN UPT</Text>
            </View>
            <View style={styles.heroStatus}>
              <View
                style={[
                  styles.statusDot,
                  !student.isOnline && styles.statusOffline,
                ]}
              />
              <Text style={styles.heroStatusText}>
                {student.isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
              </Text>
            </View>
          </View>

          <View style={styles.heroBody}>
            <View style={styles.heroAvatarWrap}>
              {student.avatarUrl ? (
                <Image
                  source={{ uri: getMediaUrl(student.avatarUrl) }}
                  style={styles.heroAvatar}
                />
              ) : (
                <View style={styles.heroAvatarFallback}>
                  <Text style={styles.heroAvatarLetters}>
                    {getInitials(student.fullName)}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.heroName} numberOfLines={2}>
                {student.fullName}
              </Text>
              <Text style={styles.heroStudentId}>
                {student.studentId
                  ? `MSSV · ${student.studentId}`
                  : "Thành viên UPT Life"}
              </Text>
              <Text style={styles.heroMajor} numberOfLines={2}>
                {student.major || "Sinh viên UPT"}
                {student.className ? ` · ${student.className}` : ""}
              </Text>
            </View>
          </View>

          <View style={styles.heroActionRow}>
            {isMyProfile ? (
              <TouchableOpacity
                style={[styles.heroPrimaryButton, styles.heroFullButton]}
                activeOpacity={0.8}
                onPress={() => router.push("/edit-profile")}
              >
                <Ionicons name="create-outline" size={18} color={UPT.navy} />
                <Text style={styles.heroPrimaryText}>Chỉnh sửa hồ sơ</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.heroPrimaryButton}
                  activeOpacity={0.8}
                  disabled={connectionLoading}
                  onPress={handleConnection}
                >
                  {connectionLoading ? (
                    <ActivityIndicator color={UPT.navy} size="small" />
                  ) : (
                    <Ionicons
                      name={getConnectionIcon()}
                      size={17}
                      color={UPT.navy}
                    />
                  )}
                  <Text style={styles.heroPrimaryText} numberOfLines={1}>
                    {getConnectionLabel()}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.heroSecondaryButton}
                  activeOpacity={0.8}
                  disabled={connectionLoading}
                  onPress={handleMessage}
                >
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={18}
                    color={UPT.white}
                  />
                  <Text style={styles.heroSecondaryText}>Nhắn tin</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Thông tin ngắn / thống kê thật */}
        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: UPT.mintSoft }]}>
              <Ionicons
                name="document-text-outline"
                size={19}
                color={UPT.jade}
              />
            </View>
            <View>
              <Text style={styles.statNumber}>
                {postsLoading ? "…" : posts.length}
              </Text>
              <Text style={styles.statLabel}>Bài viết</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: UPT.goldSoft }]}>
              <Ionicons name="people-outline" size={19} color={UPT.navy} />
            </View>
            <View>
              <Text style={styles.statNumber}>
                {isMyProfile
                  ? "Tài khoản"
                  : isFriend
                    ? "Bạn bè"
                    : isIncoming
                      ? "Đã nhận"
                      : isOutgoing
                        ? "Đã gửi"
                        : "Khám phá"}
              </Text>
              <Text style={styles.statLabel}>
                {isMyProfile ? "Của bạn" : "Kết nối"}
              </Text>
            </View>
          </View>
        </View>

        {/* GIỚI THIỆU */}
        <View style={styles.sectionHeading}>
          <Text style={styles.eyebrow}>VỀ SINH VIÊN</Text>
          <View style={styles.sectionRule} />
        </View>
        <View style={styles.infoCard}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardTitleIcon}>
              <Ionicons name="person-outline" size={18} color={UPT.jade} />
            </View>
            <Text style={styles.cardTitle}>Giới thiệu</Text>
          </View>
          <Text style={styles.bio}>
            {student.bio?.trim()
              ? student.bio
              : "Sinh viên này chưa cập nhật lời giới thiệu."}
          </Text>
        </View>

        {/* HỌC TẬP */}
        <View style={styles.infoCard}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardTitleIcon}>
              <Ionicons name="school-outline" size={18} color={UPT.jade} />
            </View>
            <Text style={styles.cardTitle}>Thông tin học tập</Text>
          </View>
          <InfoRow
            icon="book-outline"
            label="Ngành học"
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
            icon="ribbon-outline"
            label="Hệ đào tạo"
            value={student.educationType || "Chưa cập nhật"}
            last
          />
        </View>

        {/* LIÊN HỆ */}
        <View style={styles.infoCard}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardTitleIcon}>
              <Ionicons name="mail-outline" size={18} color={UPT.jade} />
            </View>
            <Text style={styles.cardTitle}>Liên hệ</Text>
          </View>
          <InfoRow
            icon="mail-outline"
            label="Email"
            value={student.email || "Chưa cập nhật"}
            last={!student.phone}
          />
          {student.phone ? (
            <InfoRow
              icon="call-outline"
              label="Điện thoại"
              value={student.phone}
              last
            />
          ) : null}
        </View>

        {/* BÀI VIẾT */}
        <View style={[styles.sectionHeading, styles.postsSectionHeading]}>
          <Text style={styles.eyebrow}>CHUYỆN SÂN TRƯỜNG</Text>
          <View style={styles.sectionRule} />
          <View style={styles.postsBadge}>
            <Text style={styles.postsBadgeText}>
              {postsLoading ? "…" : posts.length}
            </Text>
          </View>
        </View>

        {postsLoading ? (
          <View style={styles.postsState}>
            <ActivityIndicator size="small" color={UPT.jade} />
            <Text style={styles.stateText}>Đang tải bài viết...</Text>
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.postsState}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="document-text-outline"
                size={29}
                color={UPT.jade}
              />
            </View>
            <Text style={styles.emptyTitle}>Chưa có bài viết</Text>
            <Text style={styles.stateText}>
              Chưa có bài viết để hiển thị ở đây.
            </Text>
          </View>
        ) : (
          posts.map((post) => {
            const isSaved = savedIds.includes(post.id);
            const saveCount = getPostSaveCount(post);
            const saving = savingPostId === post.id;
            return (
              <View key={post.id} style={styles.postCard}>
                <TouchableOpacity
                  style={styles.postHeader}
                  activeOpacity={0.8}
                  onPress={() => openPost(post.id)}
                >
                  {student.avatarUrl ? (
                    <Image
                      source={{ uri: getMediaUrl(student.avatarUrl) }}
                      style={styles.postAvatar}
                    />
                  ) : (
                    <View
                      style={[styles.postAvatar, styles.postAvatarFallback]}
                    >
                      <Text style={styles.postAvatarText}>
                        {getInitials(student.fullName)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.postAuthorInfo}>
                    <Text style={styles.postAuthor} numberOfLines={1}>
                      {student.fullName}
                    </Text>
                    <View style={styles.postMetaRow}>
                      <Ionicons
                        name="time-outline"
                        size={12}
                        color={UPT.muted}
                      />
                      <Text style={styles.postMeta}>
                        {formatPostTime(post.createdAt)}
                      </Text>
                      <Text style={styles.postMeta}> · Sinh viên UPT</Text>
                    </View>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={UPT.muted}
                  />
                </TouchableOpacity>

                {!!post.content?.trim() && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => openPost(post.id)}
                  >
                    <Text style={styles.postText}>{post.content}</Text>
                  </TouchableOpacity>
                )}

                {Array.isArray(post.images) && post.images.length > 0 && (
                  <TouchableOpacity
                    style={styles.postImageWrap}
                    activeOpacity={0.9}
                    onPress={() => openPost(post.id)}
                  >
                    <Image
                      source={{ uri: getMediaUrl(post.images[0].imageUrl) }}
                      style={styles.postImage}
                      resizeMode="cover"
                    />
                    {post.images.length > 1 && (
                      <View style={styles.imageCountBadge}>
                        <Ionicons
                          name="images-outline"
                          size={14}
                          color={UPT.white}
                        />
                        <Text style={styles.imageCountText}>
                          {post.images.length} ảnh
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}

                {/* Giống Home: Thích - Bình luận - Lưu; không có nút Chia sẻ. */}
                <View style={styles.postActions}>
                  <TouchableOpacity
                    style={styles.postAction}
                    disabled={likingPostId === post.id}
                    activeOpacity={0.75}
                    onPress={() => handleLikePost(post.id)}
                  >
                    <Ionicons
                      name={post.liked ? "heart" : "heart-outline"}
                      size={19}
                      color={post.liked ? UPT.red : UPT.muted}
                    />
                    <Text
                      style={[
                        styles.postActionText,
                        post.liked && styles.postLikedText,
                      ]}
                      numberOfLines={1}
                    >
                      {post.likes} Thích
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.postAction}
                    activeOpacity={0.75}
                    onPress={() => openPost(post.id)}
                  >
                    <Ionicons
                      name="chatbubble-outline"
                      size={18}
                      color={UPT.muted}
                    />
                    <Text style={styles.postActionText} numberOfLines={1}>
                      {post.comments} Bình luận
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.postAction}
                    disabled={saving}
                    activeOpacity={0.75}
                    onPress={() => handleToggleSave(post.id)}
                  >
                    {saving ? (
                      <ActivityIndicator color={UPT.jade} size="small" />
                    ) : (
                      <Ionicons
                        name={isSaved ? "bookmark" : "bookmark-outline"}
                        size={19}
                        color={isSaved ? UPT.jade : UPT.muted}
                      />
                    )}
                    <Text
                      style={[
                        styles.postActionText,
                        isSaved && styles.postSavedText,
                      ]}
                      numberOfLines={1}
                    >
                      {isSaved ? "Đã lưu" : "Lưu"}{" "}
                      {saveCount === null ? "—" : saveCount}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* Menu dấu ba chấm: bottom sheet đồng bộ với Home / Chi tiết bài viết. */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={styles.sheetRoot}>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            activeOpacity={1}
            onPress={() => setMenuVisible(false)}
          />
          <View style={styles.sheetPanel}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>
              {isMyProfile ? "Trang cá nhân của bạn" : "Tùy chọn kết nối"}
            </Text>
            <Text style={styles.sheetDescription} numberOfLines={2}>
              {student.fullName}
            </Text>

            {isMyProfile ? (
              <TouchableOpacity
                style={styles.sheetAction}
                onPress={() => {
                  setMenuVisible(false);
                  router.push("/edit-profile");
                }}
              >
                <Ionicons name="create-outline" size={21} color={UPT.jade} />
                <Text style={styles.sheetActionText}>Chỉnh sửa hồ sơ</Text>
                <Ionicons name="chevron-forward" size={18} color={UPT.muted} />
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.sheetAction}
                  onPress={() => {
                    setMenuVisible(false);
                    void handleMessage();
                  }}
                >
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={21}
                    color={UPT.jade}
                  />
                  <Text style={styles.sheetActionText}>Nhắn tin</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={UPT.muted}
                  />
                </TouchableOpacity>

                {(isIncoming || !connection) && (
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={() => {
                      setMenuVisible(false);
                      void handleConnection();
                    }}
                  >
                    <Ionicons
                      name="person-add-outline"
                      size={21}
                      color={UPT.jade}
                    />
                    <Text style={styles.sheetActionText}>
                      {isIncoming ? "Chấp nhận lời mời" : "Gửi lời mời kết nối"}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={UPT.muted}
                    />
                  </TouchableOpacity>
                )}

                {(isFriend || isOutgoing) && (
                  <TouchableOpacity
                    style={styles.sheetAction}
                    onPress={isFriend ? handleUnfriend : handleCancelInvitation}
                  >
                    <Ionicons
                      name={
                        isFriend
                          ? "person-remove-outline"
                          : "close-circle-outline"
                      }
                      size={21}
                      color={UPT.red}
                    />
                    <Text style={[styles.sheetActionText, styles.dangerText]}>
                      {isFriend ? "Hủy kết bạn" : "Gỡ lời mời đã gửi"}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={UPT.muted}
                    />
                  </TouchableOpacity>
                )}
              </>
            )}
            <TouchableOpacity
              style={styles.sheetClose}
              onPress={() => setMenuVisible(false)}
            >
              <Text style={styles.sheetCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  loadingText: {
    fontSize: 13,
    color: UPT.muted,
    marginTop: 12,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: UPT.navy,
    borderRadius: 12,
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryButtonText: { color: UPT.white, fontWeight: "800" },

  topbar: {
    height: 72,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.white,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
    gap: 11,
  },
  topbarIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  brandBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },
  brandDot: {
    width: 6,
    height: 34,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 11,
  },
  topbarTitle: {
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: -0.5,
    color: UPT.navy,
  },
  titleDot: { color: UPT.jade },
  topbarCaption: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.0,
    color: UPT.muted,
    marginTop: 3,
  },
  content: { paddingHorizontal: 15, paddingTop: 13, paddingBottom: 22 },

  hero: { borderRadius: 23, backgroundColor: UPT.navy, padding: 17 },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heroEyebrow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: UPT.navySoft,
    borderRadius: 9,
    gap: 6,
  },
  heroEyebrowText: {
    color: UPT.white,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  heroStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  statusDot: {
    height: 8,
    width: 8,
    borderRadius: 4,
    backgroundColor: "#54DAAF",
  },
  statusOffline: { backgroundColor: "#B6C5D2" },
  heroStatusText: { fontSize: 10, fontWeight: "700", color: "#DCE9F0" },
  heroBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    marginTop: 18,
  },
  heroAvatarWrap: {
    width: 76,
    height: 76,
    borderRadius: 23,
    padding: 3,
    backgroundColor: UPT.gold,
  },
  heroAvatar: { width: "100%", height: "100%", borderRadius: 19 },
  heroAvatarFallback: {
    flex: 1,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  heroAvatarLetters: { fontWeight: "900", fontSize: 24, color: UPT.navy },
  heroInfo: { flex: 1, minWidth: 0 },
  heroName: {
    color: UPT.white,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "900",
    letterSpacing: -0.35,
  },
  heroStudentId: {
    color: UPT.gold,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 5,
  },
  heroMajor: { color: "#DCE9F0", fontSize: 11.5, lineHeight: 17, marginTop: 5 },
  heroActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#315D7E",
    paddingTop: 14,
  },
  heroPrimaryButton: {
    minWidth: 0,
    flex: 1.1,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 9,
  },
  heroFullButton: { flex: 1 },
  heroPrimaryText: {
    fontSize: 12.5,
    fontWeight: "900",
    color: UPT.navy,
    flexShrink: 1,
  },
  heroSecondaryButton: {
    minWidth: 0,
    flex: 0.9,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: UPT.navySoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 9,
  },
  heroSecondaryText: { color: UPT.white, fontSize: 12.5, fontWeight: "800" },

  statRow: { flexDirection: "row", gap: 10, marginTop: 11 },
  statCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 17,
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  statIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statNumber: { fontSize: 14, fontWeight: "900", color: UPT.navy },
  statLabel: {
    fontSize: 10,
    color: UPT.muted,
    fontWeight: "700",
    marginTop: 3,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 21,
    marginBottom: 11,
    gap: 10,
  },
  eyebrow: {
    color: UPT.jade,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  sectionRule: { flex: 1, height: 1, backgroundColor: UPT.border },
  infoCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 19,
    paddingHorizontal: 15,
    paddingVertical: 14,
    marginBottom: 11,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 13,
  },
  cardTitleIcon: {
    backgroundColor: UPT.mintSoft,
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { color: UPT.navy, fontSize: 15, fontWeight: "900" },
  bio: { color: UPT.ink, fontSize: 13.5, lineHeight: 21 },
  infoRow: {
    flexDirection: "row",
    gap: 11,
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  infoRowLast: { borderBottomWidth: 0, paddingBottom: 1 },
  infoIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: UPT.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: { flex: 1 },
  infoLabel: { color: UPT.muted, fontSize: 11, fontWeight: "700" },
  infoValue: {
    color: UPT.ink,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: "700",
    marginTop: 3,
  },

  postsSectionHeading: { marginTop: 16 },
  postsBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 9,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  postsBadgeText: { color: UPT.navy, fontSize: 12, fontWeight: "900" },
  postsState: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 8,
  },
  stateText: {
    fontSize: 12.5,
    color: UPT.muted,
    textAlign: "center",
    lineHeight: 19,
  },
  emptyIcon: {
    backgroundColor: UPT.mintSoft,
    borderRadius: 17,
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: UPT.navy,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 4,
  },

  postCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 19,
    padding: 14,
    marginBottom: 11,
  },
  postHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  postAvatar: { height: 43, width: 43, borderRadius: 14 },
  postAvatarFallback: {
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  postAvatarText: { fontSize: 13, fontWeight: "900", color: UPT.navy },
  postAuthorInfo: { flex: 1, minWidth: 0 },
  postAuthor: { color: UPT.ink, fontSize: 13.5, fontWeight: "900" },
  postMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 4,
  },
  postMeta: { color: UPT.muted, fontSize: 10.5 },
  postText: {
    color: UPT.ink,
    fontSize: 14,
    lineHeight: 21.5,
    marginTop: 14,
    marginBottom: 5,
  },
  postImageWrap: {
    marginTop: 11,
    borderRadius: 15,
    position: "relative",
    backgroundColor: UPT.mist,
    overflow: "hidden",
  },
  postImage: { width: "100%", height: 210 },
  imageCountBadge: {
    position: "absolute",
    right: 9,
    bottom: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(9,25,41,0.72)",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  imageCountText: { color: UPT.white, fontWeight: "800", fontSize: 11 },
  postActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    marginTop: 14,
    paddingTop: 12,
    gap: 4,
  },
  postAction: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
    paddingVertical: 5,
  },
  postActionText: {
    color: UPT.muted,
    fontWeight: "800",
    fontSize: 10.5,
    flexShrink: 1,
  },
  postLikedText: { color: UPT.red },
  postSavedText: { color: UPT.jade },
  bottomSpace: { height: 25 },

  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheetBackdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(10,29,41,0.48)",
  },
  sheetPanel: {
    backgroundColor: UPT.white,
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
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
  sheetTitle: { color: UPT.navy, fontSize: 19, fontWeight: "900" },
  sheetDescription: {
    color: UPT.muted,
    fontSize: 12,
    marginTop: 5,
    marginBottom: 12,
  },
  sheetAction: {
    minHeight: 53,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  sheetActionText: { flex: 1, color: UPT.ink, fontSize: 14, fontWeight: "800" },
  dangerText: { color: UPT.red },
  sheetClose: {
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
    marginTop: 17,
  },
  sheetCloseText: { color: UPT.navy, fontSize: 13, fontWeight: "900" },
});
