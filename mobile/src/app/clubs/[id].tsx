import { Ionicons } from "@expo/vector-icons";
import {
  Stack,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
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

// UPT Life · Campus Hub · bộ màu thống nhất toàn ứng dụng.
const UPT = {
  navy: "#103B63",
  navySoft: "#1E567E",
  jade: "#188978",
  mint: "#CDECE3",
  gold: "#F7C554",
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  muted: "#718296",
  border: "#E5EBED",
  mist: "#EEF3F4",
  red: "#C94C55",
};

import {
  API_URL,
  Club,
  ClubMemberRole,
  Post,
  createClubPost,
  getClub,
  getClubChat,
  getClubPosts,
  joinClub,
  leaveClub,
} from "../../services/api";

type TabType = "ABOUT" | "POSTS" | "MEMBERS";

function getClubIcon(icon?: string | null): keyof typeof Ionicons.glyphMap {
  if (icon && icon in Ionicons.glyphMap) {
    return icon as keyof typeof Ionicons.glyphMap;
  }

  return "people-outline";
}

function getInitials(name: string) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "UP";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

function getMediaUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

// Một số phiên bản API không trả số lượt lưu; không tự tạo số liệu.
function getSaveCount(post: Post): number | null {
  const extended = post as Post & {
    saveCount?: number;
    savedCount?: number;
    _count?: { savedBy?: number };
  };
  const count =
    extended.saveCount ?? extended.savedCount ?? extended._count?.savedBy;
  return typeof count === "number" && Number.isFinite(count) ? count : null;
}

function formatTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSeconds >= 0 && diffSeconds < 60) {
    return "Vừa xong";
  }

  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)} phút trước`;
  }

  if (diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)} giờ trước`;
  }

  return date.toLocaleDateString("vi-VN");
}

function getRoleLabel(role: ClubMemberRole) {
  switch (role) {
    case "OWNER":
      return "Chủ nhiệm";
    case "ADMIN":
      return "Phó chủ nhiệm / Quản trị viên";
    default:
      return "Thành viên";
  }
}

export default function ClubDetailScreen() {
  const params = useLocalSearchParams<{
    id?: string;
  }>();

  const clubId = Number(params.id);

  const [club, setClub] = useState<Club | null>(null);

  const [posts, setPosts] = useState<Post[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [joining, setJoining] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  const [activeTab, setActiveTab] = useState<TabType>("ABOUT");

  const [showComposer, setShowComposer] = useState(false);

  const [postText, setPostText] = useState("");

  const [posting, setPosting] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!Number.isInteger(clubId) || clubId <= 0) {
        setLoading(false);
        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const [clubData, postData] = await Promise.all([
          getClub(clubId),
          getClubPosts(clubId),
        ]);

        setClub(clubData);
        setPosts(postData);
      } catch (error) {
        console.error("LOAD CLUB DETAIL ERROR:", error);

        Alert.alert(
          "Lỗi",
          error instanceof Error
            ? error.message
            : "Không thể tải thông tin CLB.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [clubId],
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const canPost = club?.memberRole === "OWNER" || club?.memberRole === "ADMIN";

  const handleJoinOrLeave = async () => {
    if (!club || joining) {
      return;
    }

    if (club.joined) {
      if (club.memberRole === "OWNER") {
        Alert.alert(
          "Chủ nhiệm CLB",
          "Chủ nhiệm không thể rời CLB trực tiếp. Bạn cần chuyển quyền chủ nhiệm trước.",
        );
        return;
      }

      setShowLeaveConfirm(true);

      return;
    }

    try {
      setJoining(true);

      await joinClub(club.id);

      await loadData(true);

      Alert.alert(
        "Tham gia thành công 🎉",
        "Bạn đã được thêm vào CLB và nhóm chat của CLB.",
      );
    } catch (error) {
      Alert.alert(
        "Không thể tham gia",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setJoining(false);
    }
  };

  const handleConfirmLeave = async () => {
    if (!club || !club.joined || club.memberRole === "OWNER" || joining) {
      return;
    }

    try {
      setJoining(true);
      await leaveClub(club.id);
      setShowLeaveConfirm(false);
      await loadData(true);
    } catch (error) {
      Alert.alert(
        "Không thể rời CLB",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setJoining(false);
    }
  };

  const handleOpenChat = async () => {
    if (!club) {
      return;
    }

    if (!club.joined) {
      Alert.alert(
        "Nhóm chat CLB",
        "Bạn cần tham gia CLB trước khi vào nhóm chat.",
      );
      return;
    }

    try {
      const chat = await getClubChat(club.id);

      router.push(`/chat/${chat.conversationId}` as any);
    } catch (error) {
      Alert.alert(
        "Nhóm chat CLB",
        error instanceof Error ? error.message : "Không thể mở nhóm chat.",
      );
    }
  };

  const handleCreatePost = async () => {
    if (!club || posting) {
      return;
    }

    const content = postText.trim();

    if (!content) {
      Alert.alert("Chưa có nội dung", "Vui lòng nhập nội dung bài viết.");
      return;
    }

    try {
      setPosting(true);

      const created = await createClubPost(club.id, content);

      setPosts((current) => [created, ...current]);

      setClub((current) =>
        current
          ? {
              ...current,
              posts: current.posts + 1,
            }
          : current,
      );

      setPostText("");
      setShowComposer(false);

      Alert.alert("Đăng bài thành công", "Bài viết đã được đăng lên CLB.");
    } catch (error) {
      Alert.alert(
        "Không thể đăng bài",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setPosting(false);
    }
  };

  if (loading && !club) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header />
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.loadingText}>
              Đang tải thông tin câu lạc bộ...
            </Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  if (!club) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header />
          <View style={styles.loadingBox}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={32}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.notFoundTitle}>Chưa tải được câu lạc bộ</Text>
            <Text style={styles.emptyText}>
              Hãy kiểm tra kết nối và thử lại.
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadData()}
            >
              <Ionicons name="refresh-outline" size={17} color={UPT.white} />
              <Text style={styles.retryText}>Tải lại</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{ headerShown: false, animation: "slide_from_right" }}
      />
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Header />
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
              tintColor={UPT.jade}
              colors={[UPT.jade]}
            />
          }
          contentContainerStyle={styles.content}
        >
          {/* Thẻ nhận diện CLB */}
          <View style={styles.clubCard}>
            <View style={styles.cover}>
              <View style={styles.coverTop}>
                <View style={styles.coverLabelRow}>
                  <View style={styles.coverDot} />
                  <Text style={styles.coverLabel}>UPT LIFE / CAMPUS CLUB</Text>
                </View>
                {club.featured ? (
                  <View style={styles.featuredPill}>
                    <Ionicons name="star" size={11} color="#93621B" />
                    <Text style={styles.featuredText}>Nổi bật</Text>
                  </View>
                ) : (
                  <Ionicons
                    name="sparkles-outline"
                    size={22}
                    color={UPT.gold}
                  />
                )}
              </View>
              <View style={styles.clubSymbol}>
                <View
                  style={[
                    styles.mainClubIcon,
                    { backgroundColor: club.color || UPT.jade },
                  ]}
                >
                  <Ionicons
                    name={getClubIcon(club.icon)}
                    size={32}
                    color={UPT.white}
                  />
                </View>
                <View style={styles.clubSymbolText}>
                  <Text style={styles.coverSmall}>CỘNG ĐỒNG SINH VIÊN</Text>
                  <Text style={styles.coverHeadline} numberOfLines={2}>
                    Kết nối cùng đam mê
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.clubInfoSection}>
              <View style={styles.clubNameRow}>
                <View style={styles.clubNameBlock}>
                  <Text style={styles.clubName}>{club.name}</Text>
                  {!!club.shortName && (
                    <Text style={styles.shortName}>{club.shortName}</Text>
                  )}
                </View>
                {club.joined && (
                  <View style={styles.memberBadge}>
                    <Ionicons
                      name="checkmark-circle"
                      size={14}
                      color={UPT.jade}
                    />
                    <Text style={styles.memberBadgeText}>Thành viên</Text>
                  </View>
                )}
              </View>
              <Text style={styles.description}>{club.description}</Text>

              <View style={styles.statsRow}>
                <StatItem
                  icon="people-outline"
                  value={club.members}
                  label="Thành viên"
                />
                <View style={styles.verticalDivider} />
                <StatItem
                  icon="newspaper-outline"
                  value={club.posts}
                  label="Bài viết"
                />
                <View style={styles.verticalDivider} />
                <StatItem
                  icon={
                    club.joined ? "checkmark-circle-outline" : "compass-outline"
                  }
                  value={club.joined ? "Đã tham gia" : "Chưa tham gia"}
                  label="Trạng thái"
                />
              </View>

              <TouchableOpacity
                style={[styles.joinButton, club.joined && styles.joinedButton]}
                disabled={joining}
                onPress={() => void handleJoinOrLeave()}
                activeOpacity={0.8}
              >
                {joining ? (
                  <ActivityIndicator
                    size="small"
                    color={club.joined ? UPT.jade : UPT.white}
                  />
                ) : (
                  <Ionicons
                    name={
                      club.joined
                        ? "checkmark-circle-outline"
                        : "person-add-outline"
                    }
                    size={19}
                    color={club.joined ? UPT.jade : UPT.white}
                  />
                )}
                <Text
                  style={[
                    styles.joinButtonText,
                    club.joined && styles.joinedButtonText,
                  ]}
                >
                  {club.joined
                    ? club.memberRole === "OWNER"
                      ? "Bạn là chủ nhiệm CLB"
                      : "Đã tham gia · Chạm để rời"
                    : "Tham gia câu lạc bộ"}
                </Text>
              </TouchableOpacity>

              {club.joined && (
                <TouchableOpacity
                  style={styles.quickAction}
                  onPress={() => void handleOpenChat()}
                  activeOpacity={0.8}
                >
                  <View style={styles.quickIcon}>
                    <Ionicons
                      name="chatbubbles-outline"
                      size={19}
                      color={UPT.jade}
                    />
                  </View>
                  <View style={styles.quickInfo}>
                    <Text style={styles.quickTitle}>Nhóm chat CLB</Text>
                    <Text style={styles.quickDescription}>
                      Trao đổi với cộng đồng của bạn
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={UPT.muted}
                  />
                </TouchableOpacity>
              )}

              {canPost && (
                <TouchableOpacity
                  style={styles.quickAction}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/club-manage/${club.id}` as any)}
                >
                  <View style={[styles.quickIcon, styles.quickIconGold]}>
                    <Ionicons
                      name="settings-outline"
                      size={19}
                      color="#93621B"
                    />
                  </View>
                  <View style={styles.quickInfo}>
                    <Text style={styles.quickTitle}>Quản lý câu lạc bộ</Text>
                    <Text style={styles.quickDescription}>
                      Thành viên, nội dung và hoạt động
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={UPT.muted}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Các tab thống nhất với các màn hình Campus Hub */}
          <View style={styles.tabs}>
            <TabButton
              icon="information-circle-outline"
              title="Giới thiệu"
              active={activeTab === "ABOUT"}
              onPress={() => setActiveTab("ABOUT")}
            />
            <TabButton
              icon="newspaper-outline"
              title={`Bài viết ${club.posts}`}
              active={activeTab === "POSTS"}
              onPress={() => setActiveTab("POSTS")}
            />
            <TabButton
              icon="people-outline"
              title={`Thành viên ${club.members}`}
              active={activeTab === "MEMBERS"}
              onPress={() => setActiveTab("MEMBERS")}
            />
          </View>

          <View style={styles.tabContent}>
            {activeTab === "ABOUT" && <AboutTab club={club} />}
            {activeTab === "POSTS" && (
              <PostsTab
                posts={posts}
                canPost={Boolean(canPost)}
                onCreatePost={() => setShowComposer(true)}
              />
            )}
            {activeTab === "MEMBERS" && <MembersTab club={club} />}
          </View>
          <View style={styles.footerLine}>
            <View style={styles.footerMark} />
            <Text style={styles.footerText}>
              UPT LIFE · CÙNG NHAU PHÁT TRIỂN
            </Text>
          </View>
        </ScrollView>

        {/* Bottom sheet xác nhận rời CLB */}
        <Modal
          visible={showLeaveConfirm}
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!joining) setShowLeaveConfirm(false);
          }}
        >
          <View style={styles.modalRoot}>
            <Pressable
              style={styles.modalBackdrop}
              onPress={() => {
                if (!joining) setShowLeaveConfirm(false);
              }}
            />
            <View style={styles.confirmSheet}>
              <View style={styles.sheetHandle} />
              <View style={styles.confirmIcon}>
                <Ionicons name="exit-outline" size={26} color={UPT.red} />
              </View>
              <Text style={styles.confirmTitle}>Rời câu lạc bộ?</Text>
              <Text style={styles.confirmDescription}>
                Bạn sẽ rời {club.name} và nhóm chat của câu lạc bộ.
              </Text>
              <TouchableOpacity
                style={styles.confirmDangerButton}
                disabled={joining}
                onPress={() => void handleConfirmLeave()}
              >
                {joining ? (
                  <ActivityIndicator size="small" color={UPT.white} />
                ) : (
                  <Ionicons name="exit-outline" size={18} color={UPT.white} />
                )}
                <Text style={styles.confirmDangerText}>
                  {joining ? "Đang rời nhóm..." : "Rời câu lạc bộ"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmCancelButton}
                disabled={joining}
                onPress={() => setShowLeaveConfirm(false)}
              >
                <Text style={styles.confirmCancelText}>Tiếp tục tham gia</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Bảng đăng bài cho Chủ nhiệm/Quản trị viên */}
        <Modal
          visible={showComposer}
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!posting) setShowComposer(false);
          }}
        >
          <KeyboardAvoidingView
            style={styles.modalRoot}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={0}
          >
            <Pressable
              style={styles.modalBackdrop}
              onPress={() => {
                if (!posting) setShowComposer(false);
              }}
            />
            <View style={styles.composer}>
              <View style={styles.sheetHandle} />
              <View style={styles.composerHeader}>
                <View style={styles.composerHeading}>
                  <Text style={styles.composerTitle}>Đăng bài câu lạc bộ</Text>
                  <Text style={styles.composerSubtitle} numberOfLines={1}>
                    {club.name}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  disabled={posting}
                  onPress={() => setShowComposer(false)}
                >
                  <Ionicons name="close" size={22} color={UPT.ink} />
                </TouchableOpacity>
              </View>
              <View style={styles.composerNotice}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={15}
                  color={UPT.jade}
                />
                <Text style={styles.composerNoticeText}>
                  Bài đăng chính thức của CLB
                </Text>
              </View>
              <TextInput
                value={postText}
                onChangeText={setPostText}
                style={styles.composerInput}
                placeholder="Chia sẻ thông báo hoặc hoạt động mới của CLB..."
                placeholderTextColor={UPT.muted}
                multiline
                scrollEnabled
                maxLength={2000}
                textAlignVertical="top"
                editable={!posting}
              />
              <View style={styles.composerFooter}>
                <Text style={styles.counter}>{postText.length}/2000 ký tự</Text>
                <TouchableOpacity
                  style={[
                    styles.publishButton,
                    (!postText.trim() || posting) &&
                      styles.publishButtonDisabled,
                  ]}
                  disabled={!postText.trim() || posting}
                  onPress={() => void handleCreatePost()}
                >
                  {posting ? (
                    <ActivityIndicator size="small" color={UPT.white} />
                  ) : (
                    <Ionicons name="send" size={17} color={UPT.white} />
                  )}
                  <Text style={styles.publishText}>
                    {posting ? "Đang đăng..." : "Đăng bài"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </>
  );
}

function Header() {
  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.headerButton}
        onPress={() => router.back()}
      >
        <Ionicons name="arrow-back" size={22} color={UPT.white} />
      </TouchableOpacity>
      <View style={styles.headerTextArea}>
        <View style={styles.headerEyebrowRow}>
          <View style={styles.headerDot} />
          <Text style={styles.headerEyebrow}>UPT LIFE / CAMPUS HUB</Text>
        </View>
        <Text style={styles.headerTitle}>Chi tiết câu lạc bộ</Text>
      </View>
      <View style={styles.headerAccent}>
        <Ionicons name="people-outline" size={20} color={UPT.navy} />
      </View>
    </View>
  );
}

function StatItem({
  icon,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string | number;
  label: string;
}) {
  return (
    <View style={styles.statItem}>
      <View style={styles.statHeading}>
        <Ionicons name={icon} size={14} color={UPT.jade} />
        <Text style={styles.statValue} numberOfLines={1}>
          {String(value)}
        </Text>
      </View>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function TabButton({
  icon,
  title,
  active,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.tabButton, active && styles.tabButtonActive]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <Ionicons name={icon} size={15} color={active ? UPT.white : UPT.muted} />
      <Text
        style={[styles.tabButtonText, active && styles.tabButtonTextActive]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function AboutTab({ club }: { club: Club }) {
  return (
    <View>
      <View style={styles.tabSectionHeading}>
        <View style={styles.sectionMark} />
        <Text style={styles.sectionTitle}>Về câu lạc bộ</Text>
      </View>
      <View style={styles.aboutCard}>
        <Text style={styles.aboutText}>
          {club.about || club.description || "Chưa có lời giới thiệu."}
        </Text>
      </View>
      <View style={[styles.tabSectionHeading, styles.sectionGap]}>
        <View style={styles.sectionMark} />
        <Text style={styles.sectionTitle}>Thông tin sinh hoạt</Text>
      </View>
      <View style={styles.infoCard}>
        <InfoRow
          icon="calendar-outline"
          label="Năm thành lập"
          value={club.foundedYear ? String(club.foundedYear) : "Chưa cập nhật"}
        />
        <InfoRow
          icon="time-outline"
          label="Lịch sinh hoạt"
          value={club.meetingSchedule || "Chưa cập nhật"}
        />
        <InfoRow
          icon="mail-outline"
          label="Liên hệ"
          value={club.contact || "Chưa cập nhật"}
          last={!club.memberRole}
        />
        {club.memberRole && (
          <InfoRow
            icon="shield-checkmark-outline"
            label="Vai trò của bạn"
            value={getRoleLabel(club.memberRole)}
            last
          />
        )}
      </View>
    </View>
  );
}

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
    <View style={[styles.infoRow, !last && styles.infoDivider]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={UPT.jade} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

function PostsTab({
  posts,
  canPost,
  onCreatePost,
}: {
  posts: Post[];
  canPost: boolean;
  onCreatePost: () => void;
}) {
  return (
    <View>
      {canPost && (
        <TouchableOpacity
          style={styles.createPostButton}
          onPress={onCreatePost}
        >
          <View style={styles.createPostIcon}>
            <Ionicons name="create-outline" size={19} color={UPT.jade} />
          </View>
          <View style={styles.createPostInfo}>
            <Text style={styles.createPostText}>Đăng bài cho CLB</Text>
            <Text style={styles.createPostSub}>
              Chia sẻ hoạt động hoặc thông báo mới
            </Text>
          </View>
          <Ionicons name="add-circle" size={22} color={UPT.jade} />
        </TouchableOpacity>
      )}
      {posts.length === 0 ? (
        <View style={styles.emptyBox}>
          <View style={styles.emptyIcon}>
            <Ionicons name="newspaper-outline" size={29} color={UPT.navy} />
          </View>
          <Text style={styles.emptyTitle}>CLB chưa có bài viết</Text>
          <Text style={styles.emptyText}>
            Khi CLB đăng thông báo, nội dung sẽ xuất hiện tại đây.
          </Text>
        </View>
      ) : (
        posts.map((post) => {
          const avatar = getMediaUrl(post.author?.avatarUrl);
          const image = getMediaUrl(post.images?.[0]?.imageUrl);
          return (
            <TouchableOpacity
              key={post.id}
              style={styles.postCard}
              activeOpacity={0.85}
              onPress={() => router.push(`/post/${post.id}` as any)}
            >
              <View style={styles.postHeader}>
                {avatar ? (
                  <Image source={{ uri: avatar }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>
                      {getInitials(post.author?.fullName || "UPT")}
                    </Text>
                  </View>
                )}
                <View style={styles.postHeaderInfo}>
                  <Text style={styles.postAuthor} numberOfLines={1}>
                    {post.author?.fullName || "Sinh viên UPT"}
                  </Text>
                  <Text style={styles.postTime}>
                    {formatTime(post.createdAt)}
                  </Text>
                </View>
                <View style={styles.postPill}>
                  <Text style={styles.postPillText}>CLB</Text>
                </View>
              </View>
              {!!post.content && (
                <Text style={styles.postContent} numberOfLines={6}>
                  {post.content}
                </Text>
              )}
              {image && (
                <Image
                  source={{ uri: image }}
                  style={styles.postImage}
                  resizeMode="cover"
                />
              )}
              {post.images?.length > 1 && (
                <Text style={styles.moreImages}>
                  +{post.images.length - 1} ảnh khác
                </Text>
              )}
              <View style={styles.postActions}>
                <View style={styles.postAction}>
                  <Ionicons
                    name={post.liked ? "heart" : "heart-outline"}
                    size={17}
                    color={post.liked ? UPT.red : UPT.muted}
                  />
                  <Text style={styles.postActionText}>{post.likes}</Text>
                </View>
                <View style={styles.postAction}>
                  <Ionicons
                    name="chatbubble-outline"
                    size={16}
                    color={UPT.muted}
                  />
                  <Text style={styles.postActionText}>{post.comments}</Text>
                </View>
                <View style={styles.postAction}>
                  <Ionicons
                    name="bookmark-outline"
                    size={16}
                    color={UPT.muted}
                  />
                  <Text style={styles.postActionText}>
                    {getSaveCount(post) ?? "—"}
                  </Text>
                </View>
                <Text style={styles.detailText}>Xem bài viết</Text>
                <Ionicons name="chevron-forward" size={15} color={UPT.jade} />
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </View>
  );
}

function MembersTab({ club }: { club: Club }) {
  const members = club.membersPreview || [];
  if (members.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <View style={styles.emptyIcon}>
          <Ionicons name="people-outline" size={29} color={UPT.navy} />
        </View>
        <Text style={styles.emptyTitle}>Chưa có danh sách thành viên</Text>
        <Text style={styles.emptyText}>
          Danh sách thành viên chưa được trả về.
        </Text>
      </View>
    );
  }
  return (
    <View>
      <View style={styles.tabSectionHeading}>
        <View style={styles.sectionMark} />
        <Text style={styles.sectionTitle}>Thành viên nổi bật</Text>
      </View>
      <Text style={styles.previewCaption}>
        Danh sách xem trước từ câu lạc bộ
      </Text>
      <View style={styles.membersCard}>
        {members.map((member, index) => {
          const avatar = getMediaUrl(member.avatarUrl);
          return (
            <TouchableOpacity
              key={member.id}
              style={[
                styles.memberItem,
                index !== members.length - 1 && styles.memberDivider,
              ]}
              onPress={() => router.push(`/students/${member.id}` as any)}
              activeOpacity={0.75}
            >
              {avatar ? (
                <Image source={{ uri: avatar }} style={styles.memberAvatar} />
              ) : (
                <View
                  style={[styles.memberAvatar, styles.memberAvatarFallback]}
                >
                  <Text style={styles.memberAvatarText}>
                    {getInitials(member.fullName)}
                  </Text>
                </View>
              )}
              <View style={styles.memberInfo}>
                <View style={styles.memberNameRow}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {member.fullName}
                  </Text>
                  {member.isOnline && <View style={styles.onlineDot} />}
                </View>
                <Text style={styles.memberRole} numberOfLines={2}>
                  {getRoleLabel(member.role)}
                  {member.className ? ` · ${member.className}` : ""}
                </Text>
              </View>
              {member.role === "OWNER" && (
                <Ionicons name="star" size={15} color="#B48328" />
              )}
              <Ionicons name="chevron-forward" size={16} color={UPT.muted} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  header: {
    backgroundColor: UPT.navy,
    minHeight: 72,
    paddingHorizontal: 15,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    marginRight: 12,
  },
  headerTextArea: { flex: 1 },
  headerEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 3,
  },
  headerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 6,
  },
  headerEyebrow: {
    color: UPT.mint,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  headerTitle: {
    color: UPT.white,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 23,
  },
  headerAccent: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: { fontSize: 12, color: UPT.muted, marginTop: 12 },
  notFoundTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: "900",
    color: UPT.ink,
  },
  retryButton: {
    marginTop: 18,
    backgroundColor: UPT.navy,
    borderRadius: 12,
    paddingHorizontal: 20,
    height: 43,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  retryText: { color: UPT.white, fontWeight: "800", fontSize: 12 },
  content: { padding: 15, paddingBottom: 38 },
  clubCard: {
    backgroundColor: UPT.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UPT.border,
    overflow: "hidden",
  },
  cover: {
    backgroundColor: UPT.navy,
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 18,
  },
  coverTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  coverLabelRow: { flexDirection: "row", alignItems: "center" },
  coverDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  coverLabel: {
    color: UPT.mint,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  featuredPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.gold,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 13,
    gap: 4,
  },
  featuredText: { color: "#835D20", fontSize: 10, fontWeight: "800" },
  clubSymbol: { flexDirection: "row", alignItems: "center", marginTop: 16 },
  mainClubIcon: {
    width: 69,
    height: 69,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.45)",
  },
  clubSymbolText: { flex: 1, marginLeft: 13 },
  coverSmall: {
    color: UPT.gold,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  coverHeadline: {
    color: UPT.white,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23,
    marginTop: 4,
  },
  clubInfoSection: { padding: 15 },
  clubNameRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  clubNameBlock: { flex: 1, minWidth: 0 },
  clubName: { color: UPT.ink, fontSize: 19, lineHeight: 25, fontWeight: "900" },
  shortName: { color: UPT.jade, fontSize: 11, marginTop: 3, fontWeight: "700" },
  memberBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E3F4ED",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  memberBadgeText: { fontSize: 9, color: UPT.jade, fontWeight: "800" },
  description: { marginTop: 9, fontSize: 12, lineHeight: 19, color: UPT.muted },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 15,
    paddingVertical: 13,
    backgroundColor: UPT.paper,
    borderRadius: 14,
  },
  statItem: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 2,
    alignItems: "center",
  },
  statHeading: { flexDirection: "row", alignItems: "center", gap: 5 },
  statValue: { color: UPT.ink, fontWeight: "900", fontSize: 13 },
  statLabel: { color: UPT.muted, marginTop: 5, fontSize: 9 },
  verticalDivider: { height: 28, width: 1, backgroundColor: UPT.border },
  joinButton: {
    height: 47,
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: UPT.jade,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  joinButtonText: { color: UPT.white, fontWeight: "900", fontSize: 12 },
  joinedButton: {
    backgroundColor: "#E4F4EE",
    borderWidth: 1,
    borderColor: "#B9DED3",
  },
  joinedButtonText: { color: UPT.jade },
  quickAction: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    marginTop: 8,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 13,
    paddingHorizontal: 11,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "#E4F4EE",
    alignItems: "center",
    justifyContent: "center",
  },
  quickIconGold: { backgroundColor: "#FFF5D9" },
  quickInfo: { flex: 1, minWidth: 0, marginLeft: 10 },
  quickTitle: { fontSize: 12, fontWeight: "800", color: UPT.ink },
  quickDescription: { marginTop: 2, fontSize: 10, color: UPT.muted },
  tabs: {
    flexDirection: "row",
    padding: 4,
    marginTop: 14,
    gap: 4,
    borderRadius: 15,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    height: 41,
    flexDirection: "row",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
    gap: 4,
  },
  tabButtonActive: { backgroundColor: UPT.navy },
  tabButtonText: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.muted,
    flexShrink: 1,
  },
  tabButtonTextActive: { color: UPT.white },
  tabContent: { marginTop: 12 },
  tabSectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionMark: {
    height: 17,
    width: 4,
    borderRadius: 3,
    backgroundColor: UPT.jade,
    marginRight: 8,
  },
  sectionTitle: { fontSize: 14, fontWeight: "900", color: UPT.ink },
  sectionGap: { marginTop: 20 },
  aboutCard: {
    backgroundColor: UPT.white,
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  aboutText: { color: UPT.ink, fontSize: 12, lineHeight: 20 },
  infoCard: {
    backgroundColor: UPT.white,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 65,
    paddingVertical: 10,
  },
  infoDivider: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  infoIcon: {
    width: 39,
    height: 39,
    backgroundColor: "#E4F4EE",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: { flex: 1, marginLeft: 11 },
  infoLabel: { color: UPT.muted, fontSize: 10 },
  infoValue: {
    marginTop: 3,
    color: UPT.ink,
    fontWeight: "700",
    fontSize: 12,
    lineHeight: 17,
  },
  createPostButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: "#ECF7F2",
    borderWidth: 1,
    borderColor: "#BDE0D3",
  },
  createPostIcon: {
    width: 41,
    height: 41,
    borderRadius: 13,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  createPostInfo: { flex: 1, marginLeft: 10 },
  createPostText: { fontSize: 12, fontWeight: "800", color: UPT.ink },
  createPostSub: { color: UPT.muted, fontSize: 10, marginTop: 3 },
  emptyBox: {
    backgroundColor: UPT.white,
    padding: 27,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
    alignItems: "center",
  },
  emptyIcon: {
    width: 65,
    height: 65,
    borderRadius: 21,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyTitle: {
    color: UPT.ink,
    fontSize: 14,
    fontWeight: "900",
    marginTop: 12,
    textAlign: "center",
  },
  emptyText: {
    color: UPT.muted,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 5,
  },
  postCard: {
    backgroundColor: UPT.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
    marginBottom: 11,
    padding: 14,
  },
  postHeader: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 41, height: 41, borderRadius: 14 },
  avatarFallback: {
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: UPT.navy, fontSize: 12, fontWeight: "900" },
  postHeaderInfo: { flex: 1, marginLeft: 10 },
  postPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: "#E4F4EE",
  },
  postPillText: { color: UPT.jade, fontSize: 10, fontWeight: "800" },
  postAuthor: { color: UPT.ink, fontSize: 12, fontWeight: "900" },
  postTime: { fontSize: 10, marginTop: 3, color: UPT.muted },
  postContent: { color: UPT.ink, fontSize: 13, lineHeight: 20, marginTop: 11 },
  postImage: {
    width: "100%",
    height: 205,
    borderRadius: 13,
    backgroundColor: UPT.mist,
    marginTop: 12,
  },
  moreImages: {
    color: UPT.muted,
    fontSize: 10,
    marginTop: 6,
    textAlign: "right",
  },
  postActions: {
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  postAction: { flexDirection: "row", alignItems: "center", gap: 5 },
  postActionText: { color: UPT.muted, fontSize: 11 },
  detailText: {
    marginLeft: "auto",
    color: UPT.jade,
    fontSize: 11,
    fontWeight: "800",
  },
  previewCaption: { color: UPT.muted, fontSize: 11, marginBottom: 10 },
  membersCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 17,
    paddingHorizontal: 12,
  },
  memberItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 65,
    paddingVertical: 10,
  },
  memberDivider: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  memberAvatar: { width: 43, height: 43, borderRadius: 14 },
  memberAvatarFallback: {
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  memberAvatarText: { fontSize: 12, fontWeight: "900", color: UPT.navy },
  memberInfo: { flex: 1, marginLeft: 10, minWidth: 0 },
  memberNameRow: { flexDirection: "row", alignItems: "center" },
  memberName: {
    flexShrink: 1,
    color: UPT.ink,
    fontSize: 12,
    fontWeight: "800",
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#35B985",
    marginLeft: 6,
  },
  memberRole: { color: UPT.muted, fontSize: 10, marginTop: 4, lineHeight: 15 },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(11,28,40,0.46)",
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#DCE4E5",
    alignSelf: "center",
    marginBottom: 15,
  },
  confirmSheet: {
    backgroundColor: UPT.white,
    paddingHorizontal: 20,
    paddingTop: 11,
    paddingBottom: 24,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    alignItems: "center",
  },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#FFF0F0",
    justifyContent: "center",
    alignItems: "center",
  },
  confirmTitle: {
    color: UPT.ink,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 12,
  },
  confirmDescription: {
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 18,
  },
  confirmDangerButton: {
    height: 46,
    borderRadius: 12,
    backgroundColor: UPT.red,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmDangerText: { color: UPT.white, fontSize: 13, fontWeight: "800" },
  confirmCancelButton: {
    height: 44,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 7,
  },
  confirmCancelText: { color: UPT.navy, fontSize: 12, fontWeight: "800" },
  composer: {
    backgroundColor: UPT.white,
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 19,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
  },
  composerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  composerHeading: { flex: 1 },
  composerTitle: { color: UPT.ink, fontSize: 17, fontWeight: "900" },
  composerSubtitle: { color: UPT.muted, fontSize: 11, marginTop: 3 },
  closeButton: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: UPT.paper,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  composerNotice: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    gap: 6,
  },
  composerNoticeText: { color: UPT.jade, fontWeight: "700", fontSize: 11 },
  composerInput: {
    minHeight: 132,
    maxHeight: 210,
    marginTop: 10,
    padding: 12,
    fontSize: 13,
    lineHeight: 20,
    color: UPT.ink,
    backgroundColor: UPT.paper,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 13,
  },
  composerFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  counter: { color: UPT.muted, fontSize: 10 },
  publishButton: {
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 120,
    height: 43,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: UPT.jade,
  },
  publishButtonDisabled: { opacity: 0.5 },
  publishText: { color: UPT.white, fontSize: 12, fontWeight: "800" },
  footerLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 22,
  },
  footerMark: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
  },
  footerText: {
    color: UPT.navySoft,
    letterSpacing: 0.8,
    fontSize: 9,
    fontWeight: "800",
  },
});
