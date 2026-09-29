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
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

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

  return `${API_URL}${value}`;
}

function formatTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSeconds < 60) {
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

      Alert.alert(
        "Rời câu lạc bộ",
        `Bạn có chắc muốn rời ${club.name}? Bạn cũng sẽ rời nhóm chat của CLB.`,
        [
          {
            text: "Hủy",
            style: "cancel",
          },
          {
            text: "Rời CLB",
            style: "destructive",
            onPress: async () => {
              try {
                setJoining(true);

                await leaveClub(club.id);

                await loadData();
              } catch (error) {
                Alert.alert(
                  "Không thể rời CLB",
                  error instanceof Error ? error.message : "Vui lòng thử lại.",
                );
              } finally {
                setJoining(false);
              }
            },
          },
        ],
      );

      return;
    }

    try {
      setJoining(true);

      await joinClub(club.id);

      await loadData();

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

  if (loading) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header />

          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />

            <Text style={styles.loadingText}>Đang tải thông tin CLB...</Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  if (!club) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header />

          <View style={styles.loadingBox}>
            <Ionicons name="alert-circle-outline" size={48} color="#94A3B8" />

            <Text style={styles.notFoundTitle}>Không tìm thấy CLB</Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header />

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
            />
          }
          contentContainerStyle={styles.content}
        >
          <View
            style={[
              styles.cover,
              {
                backgroundColor: club.backgroundColor || "#EFF6FF",
              },
            ]}
          >
            <View
              style={[
                styles.mainClubIcon,
                {
                  backgroundColor: club.color || COLORS.primary,
                },
              ]}
            >
              <Ionicons
                name={getClubIcon(club.icon)}
                size={42}
                color="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.clubInfoSection}>
            <Text style={styles.clubName}>{club.name}</Text>

            <Text style={styles.shortName}>{club.shortName}</Text>

            <Text style={styles.description}>{club.description}</Text>

            <View style={styles.statsRow}>
              <StatItem value={club.members} label="Thành viên" />

              <View style={styles.verticalDivider} />

              <StatItem value={club.posts} label="Bài viết" />

              <View style={styles.verticalDivider} />

              <StatItem
                value={club.joined ? 1 : 0}
                label={club.joined ? "Đã tham gia" : "Chưa tham gia"}
              />
            </View>

            <TouchableOpacity
              style={[styles.joinButton, club.joined && styles.joinedButton]}
              activeOpacity={0.85}
              disabled={joining}
              onPress={handleJoinOrLeave}
            >
              {joining ? (
                <ActivityIndicator
                  size="small"
                  color={club.joined ? "#15803D" : "#FFFFFF"}
                />
              ) : (
                <Ionicons
                  name={club.joined ? "checkmark-circle" : "add-circle-outline"}
                  size={20}
                  color={club.joined ? "#15803D" : "#FFFFFF"}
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
                    : "Đã tham gia CLB"
                  : "Tham gia CLB"}
              </Text>
            </TouchableOpacity>

            {club.joined && (
              <TouchableOpacity
                style={styles.chatButton}
                activeOpacity={0.85}
                onPress={handleOpenChat}
              >
                <Ionicons
                  name="chatbubbles-outline"
                  size={20}
                  color={COLORS.primary}
                />

                <Text style={styles.chatButtonText}>Nhóm chat CLB</Text>

                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}

            {(club.memberRole === "OWNER" || club.memberRole === "ADMIN") && (
              <TouchableOpacity
                style={styles.manageButton}
                activeOpacity={0.85}
                onPress={() => router.push(`/club-manage/${club.id}` as any)}
              >
                <Ionicons name="settings-outline" size={20} color="#7C3AED" />

                <Text style={styles.manageButtonText}>Quản lý câu lạc bộ</Text>

                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.tabs}>
            <TabButton
              title="Giới thiệu"
              active={activeTab === "ABOUT"}
              onPress={() => setActiveTab("ABOUT")}
            />

            <TabButton
              title={`Bài viết (${club.posts})`}
              active={activeTab === "POSTS"}
              onPress={() => setActiveTab("POSTS")}
            />

            <TabButton
              title={`Thành viên (${club.members})`}
              active={activeTab === "MEMBERS"}
              onPress={() => setActiveTab("MEMBERS")}
            />
          </View>

          <View style={styles.tabContent}>
            {activeTab === "ABOUT" && <AboutTab club={club} />}

            {activeTab === "POSTS" && (
              <PostsTab
                posts={posts}
                canPost={canPost}
                onCreatePost={() => setShowComposer(true)}
              />
            )}

            {activeTab === "MEMBERS" && <MembersTab club={club} />}
          </View>
        </ScrollView>

        <Modal
          visible={showComposer}
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!posting) {
              setShowComposer(false);
            }
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.composer}>
              <View style={styles.composerHeader}>
                <View>
                  <Text style={styles.composerTitle}>Đăng bài CLB</Text>

                  <Text style={styles.composerSubtitle}>{club.name}</Text>
                </View>

                <TouchableOpacity
                  disabled={posting}
                  onPress={() => setShowComposer(false)}
                >
                  <Ionicons name="close" size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.composerInput}
                value={postText}
                onChangeText={setPostText}
                placeholder="Chia sẻ thông báo hoặc nội dung của CLB..."
                placeholderTextColor="#94A3B8"
                multiline
                maxLength={2000}
                textAlignVertical="top"
              />

              <View style={styles.composerFooter}>
                <Text style={styles.counter}>
                  {postText.length}
                  /2000
                </Text>

                <TouchableOpacity
                  style={[
                    styles.publishButton,
                    (!postText.trim() || posting) &&
                      styles.publishButtonDisabled,
                  ]}
                  disabled={!postText.trim() || posting}
                  onPress={handleCreatePost}
                >
                  {posting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="send" size={16} color="#FFFFFF" />

                      <Text style={styles.publishText}>Đăng</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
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
        <Ionicons name="arrow-back" size={23} color={COLORS.text} />
      </TouchableOpacity>

      <Text style={styles.headerTitle}>Chi tiết CLB</Text>

      <View style={styles.headerButton} />
    </View>
  );
}

function StatItem({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statValue}>{value}</Text>

      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function TabButton({
  title,
  active,
  onPress,
}: {
  title: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.tabButton, active && styles.tabButtonActive]}
      onPress={onPress}
    >
      <Text
        style={[styles.tabButtonText, active && styles.tabButtonTextActive]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function AboutTab({ club }: { club: Club }) {
  return (
    <View>
      <Text style={styles.sectionTitle}>Giới thiệu</Text>

      <Text style={styles.aboutText}>{club.about || club.description}</Text>

      <Text
        style={[
          styles.sectionTitle,
          {
            marginTop: 22,
          },
        ]}
      >
        Thông tin CLB
      </Text>

      <InfoRow
        icon="calendar-outline"
        label="Thành lập"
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
      />

      {club.memberRole && (
        <InfoRow
          icon="shield-checkmark-outline"
          label="Vai trò của bạn"
          value={getRoleLabel(club.memberRole)}
        />
      )}
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={COLORS.primary} />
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
          <Ionicons name="create-outline" size={18} color="#FFFFFF" />

          <Text style={styles.createPostText}>Đăng bài cho CLB</Text>
        </TouchableOpacity>
      )}

      {posts.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="newspaper-outline" size={34} color="#94A3B8" />

          <Text style={styles.emptyTitle}>Chưa có bài viết</Text>

          <Text style={styles.emptyText}>
            Bài đăng chính thức của CLB sẽ xuất hiện tại đây.
          </Text>
        </View>
      ) : (
        posts.map((post) => {
          const avatar = getMediaUrl(post.author.avatarUrl);

          return (
            <TouchableOpacity
              key={post.id}
              style={styles.postCard}
              activeOpacity={0.9}
              onPress={() => router.push(`/post/${post.id}` as any)}
            >
              <View style={styles.postHeader}>
                {avatar ? (
                  <Image
                    source={{
                      uri: avatar,
                    }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarText}>
                      {getInitials(post.author.fullName)}
                    </Text>
                  </View>
                )}

                <View style={styles.postHeaderInfo}>
                  <Text style={styles.postAuthor}>{post.author.fullName}</Text>

                  <Text style={styles.postTime}>
                    {formatTime(post.createdAt)}
                  </Text>
                </View>
              </View>

              <Text style={styles.postContent}>{post.content}</Text>

              {post.images?.length > 0 && (
                <Image
                  source={{
                    uri: getMediaUrl(post.images[0].imageUrl) || "",
                  }}
                  style={styles.postImage}
                />
              )}

              <View style={styles.postActions}>
                <View style={styles.postAction}>
                  <Ionicons
                    name={post.liked ? "heart" : "heart-outline"}
                    size={17}
                    color={post.liked ? "#EF4444" : "#64748B"}
                  />

                  <Text style={styles.postActionText}>{post.likes}</Text>
                </View>

                <View style={styles.postAction}>
                  <Ionicons
                    name="chatbubble-outline"
                    size={16}
                    color="#64748B"
                  />

                  <Text style={styles.postActionText}>{post.comments}</Text>
                </View>

                <Text style={styles.detailText}>Xem chi tiết</Text>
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
        <Ionicons name="people-outline" size={34} color="#94A3B8" />

        <Text style={styles.emptyTitle}>Chưa có thành viên</Text>
      </View>
    );
  }

  return (
    <View>
      {members.map((member) => {
        const avatar = getMediaUrl(member.avatarUrl);

        return (
          <TouchableOpacity
            key={member.id}
            style={styles.memberItem}
            activeOpacity={0.8}
            onPress={() => router.push(`/students/${member.id}` as any)}
          >
            {avatar ? (
              <Image
                source={{
                  uri: avatar,
                }}
                style={styles.memberAvatar}
              />
            ) : (
              <View style={styles.memberAvatarFallback}>
                <Text style={styles.memberAvatarText}>
                  {getInitials(member.fullName)}
                </Text>
              </View>
            )}

            <View style={styles.memberInfo}>
              <View style={styles.memberNameRow}>
                <Text style={styles.memberName}>{member.fullName}</Text>

                {member.isOnline && <View style={styles.onlineDot} />}
              </View>

              <Text style={styles.memberRole}>
                {getRoleLabel(member.role)}
                {member.className ? ` • ${member.className}` : ""}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={17} color="#CBD5E1" />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    height: 60,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.text,
  },

  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  loadingText: {
    marginTop: 12,
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  notFoundTitle: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.text,
  },

  content: {
    paddingBottom: 50,
  },

  cover: {
    height: 175,
    alignItems: "center",
    justifyContent: "center",
  },

  mainClubIcon: {
    width: 92,
    height: 92,
    borderRadius: 30,
    borderWidth: 5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  clubInfoSection: {
    padding: 16,
    backgroundColor: "#FFFFFF",
  },

  clubName: {
    fontSize: 21,
    fontWeight: "900",
    color: COLORS.text,
  },

  shortName: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },

  description: {
    marginTop: 9,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },

  statsRow: {
    marginTop: 17,
    paddingVertical: 13,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
  },

  statItem: {
    flex: 1,
    alignItems: "center",
  },

  statValue: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.text,
  },

  statLabel: {
    marginTop: 3,
    fontSize: 8,
    color: COLORS.textSecondary,
  },

  verticalDivider: {
    width: 1,
    backgroundColor: COLORS.border,
  },

  joinButton: {
    height: 48,
    marginTop: 15,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },

  joinButtonText: {
    marginLeft: 7,
    fontSize: 12,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  joinedButton: {
    borderWidth: 1,
    borderColor: "#BBF7D0",
    backgroundColor: "#F0FDF4",
  },

  joinedButtonText: {
    color: "#15803D",
  },

  chatButton: {
    minHeight: 48,
    marginTop: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
  },

  chatButtonText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.primary,
  },

  manageButton: {
    minHeight: 48,
    marginTop: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E9D5FF",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAF5FF",
  },

  manageButtonText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 11,
    fontWeight: "900",
    color: "#7C3AED",
  },

  tabs: {
    marginTop: 12,
    paddingHorizontal: 15,
    paddingTop: 12,
    flexDirection: "row",
    gap: 7,
  },

  tabButton: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 7,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  tabButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },

  tabButtonText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  tabButtonTextActive: {
    color: "#FFFFFF",
  },

  tabContent: {
    marginTop: 10,
    padding: 15,
    backgroundColor: "#FFFFFF",
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.text,
  },

  aboutText: {
    marginTop: 9,
    fontSize: 11,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },

  infoRow: {
    minHeight: 60,
    marginTop: 9,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
  },

  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },

  infoContent: {
    flex: 1,
    marginLeft: 10,
  },

  infoLabel: {
    fontSize: 8,
    color: COLORS.textSecondary,
  },

  infoValue: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.text,
  },

  createPostButton: {
    height: 44,
    marginBottom: 12,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },

  createPostText: {
    marginLeft: 7,
    fontSize: 10,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  postCard: {
    marginBottom: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  postHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 13,
  },

  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },

  avatarText: {
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.primary,
  },

  postHeaderInfo: {
    marginLeft: 9,
  },

  postAuthor: {
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.text,
  },

  postTime: {
    marginTop: 2,
    fontSize: 8,
    color: COLORS.textSecondary,
  },

  postContent: {
    marginTop: 11,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.text,
  },

  postImage: {
    width: "100%",
    height: 190,
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
  },

  postActions: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },

  postAction: {
    flexDirection: "row",
    alignItems: "center",
  },

  postActionText: {
    marginLeft: 5,
    fontSize: 9,
    color: "#64748B",
  },

  detailText: {
    marginLeft: "auto",
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.primary,
  },

  emptyBox: {
    paddingVertical: 45,
    alignItems: "center",
  },

  emptyTitle: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: "900",
    color: COLORS.text,
  },

  emptyText: {
    marginTop: 5,
    maxWidth: 260,
    textAlign: "center",
    fontSize: 9,
    lineHeight: 14,
    color: COLORS.textSecondary,
  },

  memberItem: {
    minHeight: 62,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
  },

  memberAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },

  memberAvatarText: {
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.primary,
  },

  memberInfo: {
    flex: 1,
    marginLeft: 10,
  },

  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  memberName: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.text,
  },

  onlineDot: {
    width: 7,
    height: 7,
    marginLeft: 6,
    borderRadius: 4,
    backgroundColor: "#22C55E",
  },

  memberRole: {
    marginTop: 3,
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15,23,42,0.45)",
  },

  composer: {
    padding: 16,
    paddingBottom: 24,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    backgroundColor: "#FFFFFF",
  },

  composerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  composerTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.text,
  },

  composerSubtitle: {
    marginTop: 3,
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  composerInput: {
    minHeight: 150,
    maxHeight: 260,
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.text,
    backgroundColor: "#F8FAFC",
  },

  composerFooter: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  counter: {
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  publishButton: {
    minWidth: 90,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },

  publishButtonDisabled: {
    opacity: 0.45,
  },

  publishText: {
    marginLeft: 6,
    fontSize: 10,
    fontWeight: "900",
    color: "#FFFFFF",
  },
});
