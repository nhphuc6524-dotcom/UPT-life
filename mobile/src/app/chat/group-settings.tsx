import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  type Conversation,
  type ConversationMediaItem,
  type Student,
  addGroupMembers,
  dissolveGroup,
  getConversation,
  getConversationMedia,
  getStudents,
  leaveGroup,
  removeGroupMember,
  renameGroup,
  setConversationMuted,
  setGroupDeputy,
  updateGroupAvatar,
} from "../../services/api";

import { getCurrentUserId } from "../../services/auth";

// Bảng màu chung với Home, Tin nhắn và Thông tin trò chuyện UPT Life.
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

type GroupMember = Conversation["members"][number] & {
  isOwner?: boolean;
  isAdmin?: boolean;
  isMuted?: boolean;
};

type GroupConversation = Omit<Conversation, "members"> & {
  avatarUrl?: string | null;
  isMuted?: boolean;
  members: GroupMember[];
};

const avatarColors = ["#216789", "#188978", "#996C22", "#9D4C82", "#436F98"];

function getInitials(name: string): string {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getMediaUrl(value?: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

export default function GroupSettingsScreen() {
  const router = useRouter();

  const { id } = useLocalSearchParams<{
    id: string;
  }>();

  const conversationId = Number(id);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [conversation, setConversation] = useState<GroupConversation | null>(
    null,
  );

  const [media, setMedia] = useState<ConversationMediaItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [changingAvatar, setChangingAvatar] = useState(false);

  const [showRename, setShowRename] = useState(false);

  const [renameText, setRenameText] = useState("");

  const [renaming, setRenaming] = useState(false);

  const [muted, setMuted] = useState(false);

  const [updatingMute, setUpdatingMute] = useState(false);

  const [showAddMember, setShowAddMember] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);

  const [memberSearch, setMemberSearch] = useState("");

  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);

  const [loadingStudents, setLoadingStudents] = useState(false);

  const [addingMembers, setAddingMembers] = useState(false);

  const [removingMemberId, setRemovingMemberId] = useState<number | null>(null);

  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);

  const [showAllMedia, setShowAllMedia] = useState(false);

  const loadData = useCallback(
    async (showLoading = true) => {
      if (!Number.isInteger(conversationId) || !currentUserId) {
        return;
      }

      try {
        if (showLoading) setLoading(true);
        setLoadError(null);

        const [conversationData, mediaData] = await Promise.all([
          getConversation(conversationId, currentUserId),

          getConversationMedia(conversationId, currentUserId).catch((error) => {
            console.error("LOAD GROUP MEDIA ERROR:", error);

            return [];
          }),
        ]);

        const group = conversationData as GroupConversation;

        if (!group.isGroup) {
          setLoadError("Cuộc trò chuyện này không phải là nhóm.");
          Alert.alert("Không hợp lệ", "Đây không phải cuộc trò chuyện nhóm.", [
            {
              text: "Quay lại",
              onPress: () => router.back(),
            },
          ]);

          return;
        }

        setConversation(group);

        setRenameText(group.name || "Nhóm trò chuyện");

        setMuted(group.isMuted ?? false);

        setMedia(mediaData);
      } catch (error) {
        console.error("LOAD GROUP SETTINGS ERROR:", error);
        setLoadError(
          error instanceof Error
            ? error.message
            : "Không thể tải thông tin nhóm.",
        );

        Alert.alert(
          "Lỗi",
          error instanceof Error
            ? error.message
            : "Không thể tải thông tin nhóm.",
          [
            {
              text: "Quay lại",
              onPress: () => router.back(),
            },
          ],
        );
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [conversationId, currentUserId, router],
  );

  useEffect(() => {
    const start = async () => {
      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      setCurrentUserId(userId);
    };

    start();
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      if (currentUserId) {
        loadData(true);
      }
    }, [currentUserId, loadData]),
  );

  const currentMember = useMemo(() => {
    return conversation?.members.find((member) => member.id === currentUserId);
  }, [conversation, currentUserId]);

  const isOwner = currentMember?.isOwner ?? false;

  const isAdmin = currentMember?.isAdmin ?? false;

  const canManageGroup = isOwner || isAdmin;

  const filteredStudents = useMemo(() => {
    const existingIds = new Set(
      conversation?.members.map((member) => member.id) ?? [],
    );

    const keyword = memberSearch.trim().toLowerCase();

    return students
      .filter((student) => !existingIds.has(student.id))
      .filter((student) => {
        if (!keyword) {
          return true;
        }

        return (
          student.fullName.toLowerCase().includes(keyword) ||
          student.studentId.toLowerCase().includes(keyword) ||
          (student.className || "").toLowerCase().includes(keyword)
        );
      });
  }, [students, conversation, memberSearch]);

  const visibleMedia = showAllMedia ? media : media.slice(0, 6);

  const handleChangeAvatar = async () => {
    if (!currentUserId || changingAvatar) {
      return;
    }

    if (!canManageGroup) {
      Alert.alert(
        "Không có quyền",
        "Chỉ nhóm trưởng hoặc phó nhóm mới được đổi ảnh nhóm.",
      );

      return;
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Quyền truy cập",
          "UPT Life cần quyền truy cập thư viện ảnh.",
        );

        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],

        allowsEditing: true,

        aspect: [1, 1],

        quality: 0.85,
      });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      setChangingAvatar(true);

      const updated = await updateGroupAvatar(
        conversationId,
        currentUserId,
        result.assets[0].uri,
      );

      setConversation((current) =>
        current
          ? {
              ...current,

              avatarUrl: updated.avatarUrl,
            }
          : current,
      );
    } catch (error) {
      console.error("CHANGE GROUP AVATAR ERROR:", error);

      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể đổi ảnh nhóm.",
      );
    } finally {
      setChangingAvatar(false);
    }
  };

  const handleRename = async () => {
    const name = renameText.trim();

    if (!name || !currentUserId) {
      return;
    }

    try {
      setRenaming(true);

      await renameGroup(conversationId, currentUserId, name);

      setConversation((current) =>
        current
          ? {
              ...current,
              name,
            }
          : current,
      );

      setShowRename(false);
    } catch (error) {
      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể đổi tên nhóm.",
      );
    } finally {
      setRenaming(false);
    }
  };

  const handleMute = async (nextValue: boolean) => {
    if (!currentUserId || updatingMute) {
      return;
    }

    try {
      setUpdatingMute(true);

      await setConversationMuted(conversationId, currentUserId, nextValue);

      setMuted(nextValue);
    } catch (error) {
      Alert.alert("Lỗi", "Không thể cập nhật thông báo.");
    } finally {
      setUpdatingMute(false);
    }
  };

  const openAddMembers = async () => {
    if (!canManageGroup) {
      Alert.alert(
        "Không có quyền",
        "Chỉ nhóm trưởng hoặc phó nhóm mới được thêm thành viên.",
      );

      return;
    }

    try {
      setShowAddMember(true);

      setMemberSearch("");

      setSelectedStudentIds([]);

      setLoadingStudents(true);

      const data = await getStudents();

      setStudents(data);
    } catch (error) {
      Alert.alert("Lỗi", "Không thể tải danh sách sinh viên.");

      setShowAddMember(false);
    } finally {
      setLoadingStudents(false);
    }
  };

  const toggleStudent = (studentId: number) => {
    setSelectedStudentIds((current) => {
      if (current.includes(studentId)) {
        return current.filter((id) => id !== studentId);
      }

      return [...current, studentId];
    });
  };

  const handleAddMembers = async () => {
    if (!currentUserId || selectedStudentIds.length === 0) {
      return;
    }

    try {
      setAddingMembers(true);

      await addGroupMembers(conversationId, currentUserId, selectedStudentIds);

      setShowAddMember(false);

      setSelectedStudentIds([]);

      await loadData(false);
    } catch (error) {
      Alert.alert(
        "Không thể thêm thành viên",
        error instanceof Error ? error.message : "Đã xảy ra lỗi.",
      );
    } finally {
      setAddingMembers(false);
    }
  };

  const handleRemoveMember = (member: GroupMember) => {
    if (!currentUserId) {
      return;
    }

    Alert.alert(
      "Xóa thành viên",
      `Bạn có chắc muốn xóa ${member.fullName} khỏi nhóm?`,
      [
        {
          text: "Hủy",
          style: "cancel",
        },

        {
          text: "Xóa",
          style: "destructive",

          onPress: async () => {
            try {
              setRemovingMemberId(member.id);

              await removeGroupMember(conversationId, currentUserId, member.id);

              await loadData(false);
            } catch (error) {
              Alert.alert(
                "Lỗi",
                error instanceof Error
                  ? error.message
                  : "Không thể xóa thành viên.",
              );
            } finally {
              setRemovingMemberId(null);
            }
          },
        },
      ],
    );
  };

  const handleToggleDeputy = (member: GroupMember) => {
    if (!currentUserId || !isOwner || member.isOwner) {
      return;
    }

    const nextAdmin = !member.isAdmin;

    Alert.alert(
      nextAdmin ? "Bổ nhiệm phó nhóm" : "Gỡ quyền phó nhóm",

      nextAdmin
        ? `Bổ nhiệm ${member.fullName} làm phó nhóm?`
        : `Gỡ quyền phó nhóm của ${member.fullName}?`,

      [
        {
          text: "Hủy",
          style: "cancel",
        },

        {
          text: nextAdmin ? "Bổ nhiệm" : "Gỡ quyền",

          onPress: async () => {
            try {
              await setGroupDeputy(
                conversationId,
                currentUserId,
                member.id,
                nextAdmin,
              );

              await loadData(false);
            } catch (error) {
              Alert.alert(
                "Lỗi",
                error instanceof Error
                  ? error.message
                  : "Không thể cập nhật quyền thành viên.",
              );
            }
          },
        },
      ],
    );
  };

  const handleLeaveGroup = () => {
    if (!currentUserId) {
      return;
    }

    Alert.alert("Rời nhóm", "Bạn có chắc muốn rời khỏi nhóm này?", [
      {
        text: "Hủy",
        style: "cancel",
      },

      {
        text: "Rời nhóm",
        style: "destructive",

        onPress: async () => {
          try {
            await leaveGroup(conversationId, currentUserId);

            router.replace("/(tabs)/messages");
          } catch (error) {
            Alert.alert(
              "Lỗi",
              error instanceof Error ? error.message : "Không thể rời nhóm.",
            );
          }
        },
      },
    ]);
  };

  const handleDissolveGroup = () => {
    if (!currentUserId || !isOwner) {
      return;
    }

    Alert.alert(
      "Giải tán nhóm",
      "Toàn bộ thành viên, tin nhắn và ảnh trong nhóm sẽ bị xóa vĩnh viễn. Bạn có chắc chắn muốn giải tán nhóm?",
      [
        {
          text: "Hủy",
          style: "cancel",
        },

        {
          text: "Giải tán",
          style: "destructive",

          onPress: async () => {
            try {
              await dissolveGroup(conversationId, currentUserId);

              router.replace("/(tabs)/messages");
            } catch (error) {
              Alert.alert(
                "Không thể giải tán nhóm",
                error instanceof Error ? error.message : "Đã xảy ra lỗi.",
              );
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <>
        <Stack.Screen
          options={{ headerShown: false, animation: "slide_from_right" }}
        />
        <SafeAreaView style={styles.loadingScreen}>
          <View style={styles.loadingMark}>
            <Ionicons name="people" size={30} color={UPT.navy} />
          </View>
          <ActivityIndicator size="small" color={UPT.jade} />
          <Text style={styles.loadingText}>Đang tải thông tin nhóm...</Text>
        </SafeAreaView>
      </>
    );
  }

  if (!conversation) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.loadingScreen}>
          <View style={styles.loadingMark}>
            <Ionicons name="alert-circle-outline" size={30} color={UPT.navy} />
          </View>
          <Text style={styles.errorTitle}>Chưa thể hiển thị nhóm</Text>
          <Text style={styles.loadingText}>
            {loadError || "Không tìm thấy cuộc trò chuyện nhóm."}
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => router.back()}
          >
            <Text style={styles.errorButtonText}>Quay lại</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => void loadData(true)}
          >
            <Ionicons name="refresh-outline" size={16} color={UPT.jade} />
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </>
    );
  }

  const groupAvatar = getMediaUrl(conversation.avatarUrl);
  const roleText = isOwner
    ? "Nhóm trưởng"
    : isAdmin
      ? "Phó nhóm"
      : "Thành viên";
  const roleIcon: keyof typeof Ionicons.glyphMap = isOwner
    ? "star"
    : isAdmin
      ? "shield-checkmark"
      : "person-outline";

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
          animation: "slide_from_right",
          gestureEnabled: true,
        }}
      />
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={21} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>UPT LIFE · CỘNG ĐỒNG</Text>
            <Text style={styles.headerTitle}>Thông tin nhóm</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* Nhận diện nhóm */}
          <View style={styles.profileCard}>
            <View style={styles.profileRibbon}>
              <View style={styles.ribbonIcon}>
                <Ionicons name="people-outline" size={20} color={UPT.gold} />
              </View>
              <View style={styles.ribbonCopy}>
                <Text style={styles.ribbonEyebrow}>KHÔNG GIAN NHÓM</Text>
                <Text style={styles.ribbonText}>
                  Học cùng nhau, chia sẻ mỗi ngày
                </Text>
              </View>
              <View style={styles.ribbonTag}>
                <Ionicons name="school-outline" size={18} color={UPT.gold} />
              </View>
            </View>

            <View style={styles.profileIdentity}>
              <TouchableOpacity
                style={styles.groupAvatarWrapper}
                activeOpacity={0.8}
                disabled={!canManageGroup || changingAvatar}
                onPress={handleChangeAvatar}
                accessibilityLabel="Ảnh nhóm"
              >
                {groupAvatar ? (
                  <Image
                    source={{ uri: groupAvatar }}
                    style={styles.groupAvatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.groupAvatar,
                      {
                        backgroundColor:
                          avatarColors[conversation.id % avatarColors.length],
                      },
                    ]}
                  >
                    <Text style={styles.groupAvatarText}>
                      {getInitials(conversation.name || "Nhóm")}
                    </Text>
                  </View>
                )}
                {canManageGroup && (
                  <View style={styles.cameraButton}>
                    {changingAvatar ? (
                      <ActivityIndicator size="small" color={UPT.white} />
                    ) : (
                      <Ionicons name="camera" size={15} color={UPT.white} />
                    )}
                  </View>
                )}
              </TouchableOpacity>
              <View style={styles.identityInfo}>
                <Text style={styles.groupName} numberOfLines={2}>
                  {conversation.name || "Nhóm trò chuyện"}
                </Text>
                <Text style={styles.memberCount}>
                  {conversation.members.length} thành viên · Sinh viên UPT
                </Text>
                <View style={styles.rolePill}>
                  <Ionicons name={roleIcon} size={12} color={UPT.jade} />
                  <Text style={styles.rolePillText}>{roleText}</Text>
                </View>
              </View>
            </View>
            {canManageGroup && (
              <TouchableOpacity
                style={styles.renameButton}
                activeOpacity={0.8}
                onPress={() => setShowRename(true)}
              >
                <Ionicons name="create-outline" size={17} color={UPT.navy} />
                <Text style={styles.renameButtonText}>Đổi tên nhóm</Text>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={UPT.navySoft}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Cài đặt */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>QUẢN LÝ TRÒ CHUYỆN</Text>
          </View>
          <View style={styles.section}>
            {canManageGroup && (
              <>
                <TouchableOpacity
                  style={styles.settingRow}
                  activeOpacity={0.7}
                  onPress={openAddMembers}
                >
                  <View style={[styles.settingIcon, styles.mintIcon]}>
                    <Ionicons
                      name="person-add-outline"
                      size={20}
                      color={UPT.jade}
                    />
                  </View>
                  <View style={styles.settingInfo}>
                    <Text style={styles.settingTitle}>Thêm thành viên</Text>
                    <Text style={styles.settingDescription}>
                      Mời sinh viên cùng tham gia nhóm
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={UPT.muted}
                  />
                </TouchableOpacity>
                <View style={styles.sectionDivider} />
              </>
            )}
            <View style={styles.settingRow}>
              <View style={[styles.settingIcon, styles.goldIcon]}>
                <Ionicons
                  name={
                    muted
                      ? "notifications-off-outline"
                      : "notifications-outline"
                  }
                  size={20}
                  color="#916B19"
                />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>Tắt thông báo</Text>
                <Text style={styles.settingDescription}>
                  Không nhận thông báo từ nhóm
                </Text>
              </View>
              {updatingMute && (
                <ActivityIndicator
                  size="small"
                  color={UPT.jade}
                  style={styles.muteLoader}
                />
              )}
              <Switch
                value={muted}
                disabled={updatingMute}
                onValueChange={handleMute}
                trackColor={{ false: "#DCE5E9", true: UPT.mint }}
                thumbColor={muted ? UPT.jade : "#F9FBFC"}
              />
            </View>
          </View>

          {/* Ảnh đã gửi */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>KHOẢNH KHẮC CHUNG</Text>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="images-outline" size={19} color={UPT.navy} />
              </View>
              <View style={styles.sectionTitleBox}>
                <Text style={styles.sectionTitle}>Ảnh đã gửi</Text>
                <Text style={styles.sectionSubtitle}>
                  {media.length} ảnh trong cuộc trò chuyện
                </Text>
              </View>
              {media.length > 6 && (
                <TouchableOpacity
                  style={styles.viewAllButton}
                  onPress={() => setShowAllMedia((value) => !value)}
                >
                  <Text style={styles.viewAllText}>
                    {showAllMedia ? "Thu gọn" : "Xem tất cả"}
                  </Text>
                  <Ionicons
                    name={showAllMedia ? "chevron-up" : "chevron-forward"}
                    size={15}
                    color={UPT.jade}
                  />
                </TouchableOpacity>
              )}
            </View>
            {media.length === 0 ? (
              <View style={styles.mediaEmpty}>
                <View style={styles.mediaEmptyIcon}>
                  <Ionicons
                    name="images-outline"
                    size={26}
                    color={UPT.navySoft}
                  />
                </View>
                <Text style={styles.mediaEmptyTitle}>Chưa có ảnh được gửi</Text>
                <Text style={styles.mediaEmptyText}>
                  Những hình ảnh chia sẻ trong nhóm sẽ hiển thị ở đây.
                </Text>
              </View>
            ) : (
              <View style={styles.mediaGrid}>
                {visibleMedia.map((item) => {
                  const uri = getMediaUrl(item.imageUrl);
                  if (!uri) return null;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.mediaItem}
                      activeOpacity={0.85}
                      onPress={() => setSelectedMedia(uri)}
                    >
                      <Image source={{ uri }} style={styles.mediaImage} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Thành viên */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>THÀNH VIÊN</Text>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, styles.goldIcon]}>
                <Ionicons name="people-outline" size={19} color={UPT.navy} />
              </View>
              <View style={styles.sectionTitleBox}>
                <Text style={styles.sectionTitle}>Danh sách thành viên</Text>
                <Text style={styles.sectionSubtitle}>
                  {conversation.members.length} thành viên đang tham gia
                </Text>
              </View>
              {canManageGroup && (
                <TouchableOpacity
                  style={styles.addMemberSmall}
                  onPress={openAddMembers}
                  accessibilityLabel="Thêm thành viên"
                >
                  <Ionicons
                    name="person-add-outline"
                    size={19}
                    color={UPT.jade}
                  />
                </TouchableOpacity>
              )}
            </View>
            {conversation.members.map((member, index) => {
              const avatar = getMediaUrl(member.avatarUrl);
              const isMe = member.id === currentUserId;
              return (
                <View
                  key={member.id}
                  style={[
                    styles.memberRow,
                    index < conversation.members.length - 1 &&
                      styles.memberBorder,
                  ]}
                >
                  <TouchableOpacity
                    style={styles.memberProfileButton}
                    activeOpacity={0.75}
                    onPress={() =>
                      router.push({
                        pathname: "/students/[id]",
                        params: { id: String(member.id) },
                      })
                    }
                  >
                    {avatar ? (
                      <Image
                        source={{ uri: avatar }}
                        style={styles.memberAvatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.memberAvatar,
                          {
                            backgroundColor:
                              avatarColors[index % avatarColors.length],
                          },
                        ]}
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
                          {isMe ? " (Bạn)" : ""}
                        </Text>
                        {member.isOwner ? (
                          <View style={styles.ownerBadge}>
                            <Ionicons name="star" size={9} color="#916B19" />
                            <Text style={styles.ownerBadgeText}>Trưởng</Text>
                          </View>
                        ) : member.isAdmin ? (
                          <View style={styles.adminBadge}>
                            <Ionicons
                              name="shield-checkmark"
                              size={9}
                              color={UPT.jade}
                            />
                            <Text style={styles.adminBadgeText}>Phó nhóm</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.memberMeta} numberOfLines={1}>
                        {member.studentId}
                        {member.className ? ` · ${member.className}` : ""}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  {isOwner && !isMe && !member.isOwner && (
                    <TouchableOpacity
                      style={styles.roleButton}
                      onPress={() => handleToggleDeputy(member)}
                      accessibilityLabel={
                        member.isAdmin
                          ? "Gỡ quyền phó nhóm"
                          : "Bổ nhiệm phó nhóm"
                      }
                    >
                      <Ionicons
                        name={
                          member.isAdmin
                            ? "shield-outline"
                            : "shield-checkmark-outline"
                        }
                        size={19}
                        color={UPT.jade}
                      />
                    </TouchableOpacity>
                  )}
                  {!isMe &&
                    (isOwner ||
                      (isAdmin && !member.isOwner && !member.isAdmin)) && (
                      <TouchableOpacity
                        style={styles.removeButton}
                        disabled={removingMemberId === member.id}
                        onPress={() => handleRemoveMember(member)}
                        accessibilityLabel="Xóa thành viên"
                      >
                        {removingMemberId === member.id ? (
                          <ActivityIndicator size="small" color={UPT.red} />
                        ) : (
                          <Ionicons
                            name="person-remove-outline"
                            size={18}
                            color={UPT.red}
                          />
                        )}
                      </TouchableOpacity>
                    )}
                </View>
              );
            })}
          </View>

          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>THAO TÁC NHÓM</Text>
          </View>
          <View style={styles.section}>
            {!isOwner ? (
              <TouchableOpacity
                style={styles.dangerRow}
                activeOpacity={0.8}
                onPress={handleLeaveGroup}
              >
                <View style={styles.dangerIcon}>
                  <Ionicons name="exit-outline" size={21} color={UPT.red} />
                </View>
                <View style={styles.dangerCopy}>
                  <Text style={styles.dangerTitle}>Rời nhóm</Text>
                  <Text style={styles.dangerDescription}>
                    Không còn tham gia cuộc trò chuyện này
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={19} color={UPT.red} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.dangerRow}
                activeOpacity={0.8}
                onPress={handleDissolveGroup}
              >
                <View style={styles.dangerIcon}>
                  <Ionicons name="trash-outline" size={21} color={UPT.red} />
                </View>
                <View style={styles.dangerCopy}>
                  <Text style={styles.dangerTitle}>Giải tán nhóm</Text>
                  <Text style={styles.dangerDescription}>
                    Xóa nhóm theo xác nhận của bạn
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={19} color={UPT.red} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.footerMark}>
            <Ionicons name="school-outline" size={13} color={UPT.jade} />
            <Text style={styles.footerText}>UPT LIFE · CAMPUS HUB</Text>
          </View>
        </ScrollView>

        {/* Đổi tên nhóm */}
        <Modal
          visible={showRename}
          transparent
          animationType="fade"
          onRequestClose={() => !renaming && setShowRename(false)}
        >
          <KeyboardAvoidingView
            style={styles.dialogOverlay}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View style={styles.dialog}>
              <View style={styles.dialogMark}>
                <Ionicons name="create-outline" size={23} color={UPT.navy} />
              </View>
              <Text style={styles.dialogTitle}>Đổi tên nhóm</Text>
              <Text style={styles.dialogSubtitle}>
                Đặt tên dễ nhớ cho góc trò chuyện của bạn.
              </Text>
              <TextInput
                value={renameText}
                onChangeText={setRenameText}
                maxLength={100}
                editable={!renaming}
                style={styles.dialogInput}
                placeholder="Tên nhóm..."
                placeholderTextColor={UPT.muted}
              />
              <Text style={styles.renameCount}>
                {renameText.length}/100 ký tự
              </Text>
              <View style={styles.dialogActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  disabled={renaming}
                  onPress={() => setShowRename(false)}
                >
                  <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    (!renameText.trim() || renaming) && styles.saveDisabled,
                  ]}
                  disabled={renaming || !renameText.trim()}
                  onPress={handleRename}
                >
                  {renaming ? (
                    <ActivityIndicator size="small" color={UPT.white} />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={17} color={UPT.white} />
                      <Text style={styles.saveText}>Lưu thay đổi</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Chọn sinh viên: bottom sheet */}
        <Modal
          visible={showAddMember}
          transparent
          animationType="slide"
          onRequestClose={() => !addingMembers && setShowAddMember(false)}
        >
          <KeyboardAvoidingView
            style={styles.modalOverlay}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View style={styles.memberModal}>
              <View style={styles.sheetHandle} />
              <View style={styles.memberModalHeader}>
                <View style={styles.memberModalHeading}>
                  <Text style={styles.memberModalEyebrow}>
                    UPT LIFE · KẾT NỐI
                  </Text>
                  <Text style={styles.memberModalTitle}>Thêm thành viên</Text>
                  <Text style={styles.memberModalSubtitle}>
                    Chọn sinh viên để mời vào nhóm
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  disabled={addingMembers}
                  onPress={() => setShowAddMember(false)}
                >
                  <Ionicons name="close" size={20} color={UPT.navy} />
                </TouchableOpacity>
              </View>
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={20} color={UPT.jade} />
                <TextInput
                  value={memberSearch}
                  onChangeText={setMemberSearch}
                  placeholder="Tìm theo tên hoặc mã sinh viên..."
                  placeholderTextColor={UPT.muted}
                  editable={!addingMembers}
                  style={styles.searchInput}
                />
                {memberSearch.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setMemberSearch("")}
                    disabled={addingMembers}
                  >
                    <Ionicons name="close-circle" size={20} color={UPT.muted} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.selectSummary}>
                <Ionicons name="people-outline" size={15} color={UPT.jade} />
                <Text style={styles.selectSummaryText}>
                  Đã chọn {selectedStudentIds.length} sinh viên
                </Text>
              </View>
              {loadingStudents ? (
                <View style={styles.modalLoading}>
                  <ActivityIndicator color={UPT.jade} size="large" />
                  <Text style={styles.loadingText}>Đang tải sinh viên...</Text>
                </View>
              ) : (
                <ScrollView
                  style={styles.candidateList}
                  contentContainerStyle={styles.candidateListContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {filteredStudents.length === 0 ? (
                    <View style={styles.candidateEmpty}>
                      <Ionicons
                        name="people-outline"
                        size={29}
                        color={UPT.navySoft}
                      />
                      <Text style={styles.candidateEmptyTitle}>
                        Không có sinh viên phù hợp
                      </Text>
                      <Text style={styles.candidateEmptyText}>
                        Thử tên khác hoặc kiểm tra người đã có trong nhóm.
                      </Text>
                    </View>
                  ) : (
                    filteredStudents.map((student, index) => {
                      const selected = selectedStudentIds.includes(student.id);
                      const uri = getMediaUrl(student.avatarUrl);
                      return (
                        <TouchableOpacity
                          key={student.id}
                          style={[
                            styles.candidateRow,
                            selected && styles.candidateRowSelected,
                          ]}
                          onPress={() => toggleStudent(student.id)}
                          disabled={addingMembers}
                          activeOpacity={0.8}
                        >
                          {uri ? (
                            <Image
                              source={{ uri }}
                              style={styles.candidateAvatar}
                            />
                          ) : (
                            <View
                              style={[
                                styles.candidateAvatar,
                                {
                                  backgroundColor:
                                    avatarColors[index % avatarColors.length],
                                },
                              ]}
                            >
                              <Text style={styles.candidateAvatarText}>
                                {getInitials(student.fullName)}
                              </Text>
                            </View>
                          )}
                          <View style={styles.candidateInfo}>
                            <Text
                              style={styles.candidateName}
                              numberOfLines={1}
                            >
                              {student.fullName}
                            </Text>
                            <Text
                              style={styles.candidateMeta}
                              numberOfLines={1}
                            >
                              {student.studentId}
                              {student.className
                                ? ` · ${student.className}`
                                : ""}
                            </Text>
                          </View>
                          <Ionicons
                            name={
                              selected ? "checkmark-circle" : "ellipse-outline"
                            }
                            size={24}
                            color={selected ? UPT.jade : UPT.muted}
                          />
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              )}
              <TouchableOpacity
                style={[
                  styles.addButton,
                  (selectedStudentIds.length === 0 || addingMembers) &&
                    styles.addButtonDisabled,
                ]}
                disabled={selectedStudentIds.length === 0 || addingMembers}
                onPress={handleAddMembers}
              >
                {addingMembers ? (
                  <ActivityIndicator size="small" color={UPT.white} />
                ) : (
                  <Ionicons name="person-add" size={19} color={UPT.white} />
                )}
                <Text style={styles.addButtonText}>
                  {addingMembers
                    ? "Đang thêm..."
                    : `Thêm ${selectedStudentIds.length} thành viên`}
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Xem ảnh toàn màn hình */}
        <Modal
          visible={selectedMedia !== null}
          transparent={false}
          animationType="fade"
          onRequestClose={() => setSelectedMedia(null)}
        >
          <SafeAreaView style={styles.preview} edges={["top", "bottom"]}>
            <View style={styles.previewHeader}>
              <View style={styles.previewTitleRow}>
                <Ionicons name="images-outline" size={17} color={UPT.gold} />
                <Text style={styles.previewTitle}>ẢNH ĐÃ GỬI</Text>
              </View>
              <TouchableOpacity
                style={styles.previewClose}
                onPress={() => setSelectedMedia(null)}
                accessibilityLabel="Đóng ảnh"
              >
                <Ionicons name="close" size={23} color={UPT.white} />
              </TouchableOpacity>
            </View>
            {selectedMedia && (
              <Image
                source={{ uri: selectedMedia }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            )}
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: UPT.navy },
  scroll: { flex: 1, backgroundColor: UPT.paper },
  content: { paddingHorizontal: 14, paddingTop: 15, paddingBottom: 35 },
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    backgroundColor: UPT.paper,
  },
  loadingMark: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  loadingText: {
    color: UPT.muted,
    marginTop: 12,
    fontSize: 13,
    textAlign: "center",
  },
  errorTitle: {
    fontSize: 17,
    color: UPT.navy,
    fontWeight: "900",
    textAlign: "center",
  },
  errorButton: {
    paddingVertical: 12,
    paddingHorizontal: 30,
    backgroundColor: UPT.navy,
    borderRadius: 12,
    marginTop: 18,
  },
  errorButtonText: { color: UPT.white, fontWeight: "800" },
  retryButton: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 8,
  },
  retryText: { color: UPT.jade, fontWeight: "700" },

  header: {
    minHeight: 74,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderBottomWidth: 2,
    borderBottomColor: UPT.gold,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#275675",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, alignItems: "center", paddingHorizontal: 5 },
  headerEyebrow: {
    fontSize: 9,
    letterSpacing: 1.2,
    color: UPT.gold,
    fontWeight: "900",
  },
  headerTitle: {
    fontSize: 16,
    color: UPT.white,
    fontWeight: "900",
    marginTop: 4,
  },
  headerSpacer: { width: 40 },

  profileCard: {
    backgroundColor: UPT.white,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  profileRibbon: {
    backgroundColor: UPT.navy,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 9,
  },
  ribbonIcon: {
    height: 37,
    width: 37,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#275675",
  },
  ribbonCopy: { flex: 1, minWidth: 0 },
  ribbonEyebrow: {
    color: UPT.gold,
    fontSize: 9,
    letterSpacing: 1.3,
    fontWeight: "900",
  },
  ribbonText: {
    color: UPT.white,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 4,
    fontWeight: "600",
  },
  ribbonTag: { padding: 4 },
  profileIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 17,
  },
  groupAvatarWrapper: {
    width: 78,
    height: 78,
    flexShrink: 0,
    position: "relative",
  },
  groupAvatar: {
    width: 76,
    height: 76,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  groupAvatarText: { fontSize: 20, fontWeight: "900", color: UPT.white },
  cameraButton: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: UPT.jade,
    borderColor: UPT.white,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  identityInfo: { flex: 1, minWidth: 0 },
  groupName: {
    fontSize: 17,
    lineHeight: 23,
    color: UPT.navy,
    fontWeight: "900",
  },
  memberCount: { fontSize: 11.5, color: UPT.muted, marginTop: 5 },
  rolePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 15,
    backgroundColor: "#E6F5EE",
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 5,
    marginTop: 9,
  },
  rolePillText: { color: UPT.jade, fontWeight: "800", fontSize: 10 },
  renameButton: {
    borderRadius: 13,
    backgroundColor: UPT.mist,
    height: 43,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  renameButtonText: { color: UPT.navy, fontWeight: "800", fontSize: 12.5 },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionHeadingLine: {
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: UPT.gold,
  },
  sectionHeadingText: {
    fontSize: 10.5,
    color: UPT.navy,
    fontWeight: "900",
    letterSpacing: 1,
  },
  section: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 18,
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
  },
  settingRow: { flexDirection: "row", alignItems: "center", minHeight: 55 },
  settingIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  mintIcon: { backgroundColor: UPT.mint },
  goldIcon: { backgroundColor: "#FFF3D0" },
  settingInfo: { flex: 1, minWidth: 0, marginLeft: 11, marginRight: 8 },
  settingTitle: { fontSize: 13.5, fontWeight: "800", color: UPT.navy },
  settingDescription: {
    fontSize: 11.5,
    color: UPT.muted,
    lineHeight: 17,
    marginTop: 3,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: UPT.border,
    marginVertical: 10,
  },
  muteLoader: { marginHorizontal: 8 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 13,
    gap: 9,
  },
  sectionIcon: {
    width: 37,
    height: 37,
    backgroundColor: UPT.mint,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
  },
  sectionTitleBox: { flex: 1, minWidth: 0 },
  sectionTitle: { fontWeight: "900", color: UPT.navy, fontSize: 14 },
  sectionSubtitle: {
    color: UPT.muted,
    fontSize: 10.5,
    marginTop: 3,
    lineHeight: 15,
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 7,
    paddingLeft: 6,
  },
  viewAllText: { color: UPT.jade, fontSize: 11, fontWeight: "800" },
  addMemberSmall: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },

  mediaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  mediaItem: {
    width: "31%",
    aspectRatio: 1,
    backgroundColor: UPT.mist,
    borderRadius: 12,
    overflow: "hidden",
  },
  mediaImage: { width: "100%", height: "100%" },
  mediaEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 23,
    paddingHorizontal: 12,
  },
  mediaEmptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  mediaEmptyTitle: { fontSize: 13, color: UPT.navy, fontWeight: "800" },
  mediaEmptyText: {
    fontSize: 11.5,
    textAlign: "center",
    color: UPT.muted,
    lineHeight: 17,
    marginTop: 4,
  },

  memberRow: {
    minHeight: 69,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  memberBorder: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  memberProfileButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },
  memberAvatar: {
    height: 44,
    width: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: { fontSize: 11.5, fontWeight: "900", color: UPT.white },
  memberInfo: { flex: 1, minWidth: 0, marginLeft: 10 },
  memberNameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  memberName: {
    color: UPT.ink,
    fontWeight: "800",
    fontSize: 12.5,
    flexShrink: 1,
  },
  memberMeta: { color: UPT.muted, fontSize: 10.5, marginTop: 4 },
  ownerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3D0",
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 3,
    flexShrink: 0,
  },
  ownerBadgeText: { fontSize: 9, fontWeight: "800", color: "#916B19" },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6F5EE",
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 3,
    flexShrink: 0,
  },
  adminBadgeText: { color: UPT.jade, fontSize: 9, fontWeight: "800" },
  roleButton: {
    width: 34,
    height: 38,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.mint,
    marginLeft: 5,
  },
  removeButton: {
    width: 34,
    height: 38,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF1F1",
    marginLeft: 5,
  },

  dangerRow: { flexDirection: "row", alignItems: "center", minHeight: 57 },
  dangerIcon: {
    width: 43,
    height: 43,
    backgroundColor: "#FFF1F1",
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerCopy: { flex: 1, marginLeft: 10, marginRight: 8 },
  dangerTitle: { color: UPT.red, fontSize: 13.5, fontWeight: "800" },
  dangerDescription: { color: UPT.muted, fontSize: 11, marginTop: 3 },
  footerMark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 23,
  },
  footerText: {
    color: UPT.muted,
    fontWeight: "800",
    fontSize: 9,
    letterSpacing: 1,
  },

  dialogOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(10,27,41,0.48)",
    paddingHorizontal: 18,
  },
  dialog: {
    width: "100%",
    maxWidth: 430,
    padding: 18,
    borderRadius: 19,
    backgroundColor: UPT.white,
  },
  dialogMark: {
    width: 44,
    height: 44,
    backgroundColor: UPT.mint,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: UPT.navy,
    marginTop: 12,
  },
  dialogSubtitle: {
    fontSize: 12,
    color: UPT.muted,
    marginTop: 6,
    lineHeight: 18,
  },
  dialogInput: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 14,
    color: UPT.ink,
    fontSize: 14,
    backgroundColor: UPT.paper,
  },
  renameCount: {
    textAlign: "right",
    fontSize: 10.5,
    color: UPT.muted,
    marginTop: 6,
  },
  dialogActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 9,
    marginTop: 17,
  },
  cancelButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.mist,
  },
  cancelText: { color: UPT.navy, fontSize: 13, fontWeight: "800" },
  saveButton: {
    flex: 1.2,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    backgroundColor: UPT.navy,
  },
  saveDisabled: { opacity: 0.45 },
  saveText: { color: UPT.white, fontSize: 12, fontWeight: "800" },

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(10,27,41,0.5)",
  },
  memberModal: {
    height: "84%",
    width: "100%",
    backgroundColor: UPT.white,
    paddingHorizontal: 15,
    paddingBottom: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#CBD7DC",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 13,
  },
  memberModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  memberModalHeading: { flex: 1, minWidth: 0 },
  memberModalEyebrow: {
    fontSize: 9,
    color: UPT.jade,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  memberModalTitle: {
    fontSize: 20,
    color: UPT.navy,
    fontWeight: "900",
    marginTop: 3,
  },
  memberModalSubtitle: { fontSize: 11.5, color: UPT.muted, marginTop: 4 },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
    borderRadius: 13,
    backgroundColor: UPT.paper,
    borderWidth: 1,
    borderColor: UPT.border,
    marginTop: 14,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    color: UPT.ink,
    paddingVertical: 0,
  },
  selectSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  selectSummaryText: { color: UPT.jade, fontWeight: "800", fontSize: 11 },
  modalLoading: { flex: 1, alignItems: "center", justifyContent: "center" },
  candidateList: { flex: 1, marginTop: 12 },
  candidateListContent: { paddingBottom: 14 },
  candidateRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 9,
    marginBottom: 7,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 13,
  },
  candidateRowSelected: { backgroundColor: "#EFF9F5", borderColor: UPT.jade },
  candidateAvatar: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  candidateAvatarText: { color: UPT.white, fontSize: 11, fontWeight: "900" },
  candidateInfo: { flex: 1, minWidth: 0 },
  candidateName: { fontSize: 12.5, fontWeight: "800", color: UPT.ink },
  candidateMeta: { color: UPT.muted, fontSize: 10.5, marginTop: 4 },
  candidateEmpty: {
    alignItems: "center",
    paddingVertical: 50,
    paddingHorizontal: 30,
  },
  candidateEmptyTitle: {
    marginTop: 12,
    fontSize: 13.5,
    fontWeight: "800",
    color: UPT.navy,
    textAlign: "center",
  },
  candidateEmptyText: {
    textAlign: "center",
    marginTop: 6,
    color: UPT.muted,
    fontSize: 11.5,
  },
  addButton: {
    height: 49,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 13,
    backgroundColor: UPT.navy,
    marginTop: 10,
  },
  addButtonDisabled: { opacity: 0.5 },
  addButtonText: { color: UPT.white, fontWeight: "800", fontSize: 13 },

  preview: { flex: 1, backgroundColor: "#0D2132" },
  previewHeader: {
    height: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  previewTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  previewTitle: {
    fontSize: 10,
    color: UPT.white,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  previewClose: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#29445B",
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: { flex: 1, width: "100%" },
});
