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
  Modal,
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
  Conversation,
  ConversationMediaItem,
  Student,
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

const avatarColors = [
  "#2563EB",
  "#7C3AED",
  "#059669",
  "#DB2777",
  "#EA580C",
  "#0891B2",
  "#CA8A04",
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);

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

  const loadData = useCallback(async () => {
    if (!Number.isInteger(conversationId) || !currentUserId) {
      return;
    }

    try {
      setLoading(true);

      const [conversationData, mediaData] = await Promise.all([
        getConversation(conversationId, currentUserId),

        getConversationMedia(conversationId, currentUserId).catch((error) => {
          console.error("LOAD GROUP MEDIA ERROR:", error);

          return [];
        }),
      ]);

      const group = conversationData as GroupConversation;

      if (!group.isGroup) {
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
      setLoading(false);
    }
  }, [conversationId, currentUserId, router]);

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
        loadData();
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

      await loadData();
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

              await loadData();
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

              await loadData();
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

  if (loading || !conversation) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,

            animation: "slide_from_right",
          }}
        />

        <SafeAreaView style={styles.loadingScreen}>
          <ActivityIndicator size="large" color="#2563EB" />

          <Text style={styles.loadingText}>Đang tải thông tin nhóm...</Text>
        </SafeAreaView>
      </>
    );
  }

  const groupAvatar = getMediaUrl(conversation.avatarUrl);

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
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color="#111827" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Thông tin nhóm</Text>

          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* GROUP PROFILE */}

          <View style={styles.profileCard}>
            <TouchableOpacity
              style={styles.groupAvatarWrapper}
              activeOpacity={0.8}
              onPress={canManageGroup ? handleChangeAvatar : undefined}
            >
              {groupAvatar ? (
                <Image
                  source={{
                    uri: groupAvatar,
                  }}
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
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="camera" size={16} color="#FFFFFF" />
                  )}
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.groupNameRow}>
              <Text style={styles.groupName}>
                {conversation.name || "Nhóm trò chuyện"}
              </Text>

              {canManageGroup && (
                <TouchableOpacity
                  style={styles.editNameButton}
                  onPress={() => setShowRename(true)}
                >
                  <Ionicons name="pencil" size={15} color="#2563EB" />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.memberCount}>
              {conversation.members.length} thành viên
            </Text>
          </View>

          {/* QUICK SETTINGS */}

          <View style={styles.section}>
            {canManageGroup && (
              <>
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={openAddMembers}
                >
                  <View
                    style={[
                      styles.settingIcon,
                      {
                        backgroundColor: "#EFF6FF",
                      },
                    ]}
                  >
                    <Ionicons
                      name="person-add-outline"
                      size={21}
                      color="#2563EB"
                    />
                  </View>

                  <View style={styles.settingInfo}>
                    <Text style={styles.settingTitle}>Thêm người</Text>

                    <Text style={styles.settingDescription}>
                      Thêm sinh viên vào nhóm
                    </Text>
                  </View>

                  <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                </TouchableOpacity>

                <View style={styles.separator} />
              </>
            )}

            <View style={styles.settingRow}>
              <View
                style={[
                  styles.settingIcon,

                  {
                    backgroundColor: "#FFF7ED",
                  },
                ]}
              >
                <Ionicons
                  name={
                    muted
                      ? "notifications-off-outline"
                      : "notifications-outline"
                  }
                  size={21}
                  color="#EA580C"
                />
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>Tắt thông báo</Text>

                <Text style={styles.settingDescription}>
                  Không nhận thông báo từ nhóm
                </Text>
              </View>

              <Switch
                value={muted}
                disabled={updatingMute}
                onValueChange={handleMute}
              />
            </View>
          </View>

          {/* MEDIA HISTORY */}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Ảnh đã gửi</Text>

                <Text style={styles.sectionSubtitle}>
                  {media.length} ảnh trong cuộc trò chuyện
                </Text>
              </View>

              {media.length > 6 && (
                <TouchableOpacity
                  onPress={() => setShowAllMedia((current) => !current)}
                >
                  <Text style={styles.viewAllText}>
                    {showAllMedia ? "Thu gọn" : "Xem tất cả"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {media.length === 0 ? (
              <View style={styles.mediaEmpty}>
                <Ionicons name="images-outline" size={28} color="#94A3B8" />

                <Text style={styles.mediaEmptyText}>Chưa có ảnh được gửi</Text>
              </View>
            ) : (
              <View style={styles.mediaGrid}>
                {visibleMedia.map((item) => {
                  const uri = getMediaUrl(item.imageUrl);

                  if (!uri) {
                    return null;
                  }

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.mediaItem}
                      onPress={() => setSelectedMedia(uri)}
                    >
                      <Image
                        source={{
                          uri,
                        }}
                        style={styles.mediaImage}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* MEMBERS */}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Thành viên</Text>

                <Text style={styles.sectionSubtitle}>
                  {conversation.members.length} thành viên
                </Text>
              </View>

              {canManageGroup && (
                <TouchableOpacity onPress={openAddMembers}>
                  <Text style={styles.viewAllText}>Thêm người</Text>
                </TouchableOpacity>
              )}
            </View>

            {conversation.members.map((member, index) => {
              const avatar = getMediaUrl(member.avatarUrl);

              const isMe = member.id === currentUserId;

              return (
                <View key={member.id} style={styles.memberRow}>
                  {/* BẤM VÀO THÀNH VIÊN */}
                  <TouchableOpacity
                    style={styles.memberProfileButton}
                    activeOpacity={0.7}
                    onPress={() => {
                      router.push({
                        pathname: "/students/[id]",

                        params: {
                          id: String(member.id),
                        },
                      });
                    }}
                  >
                    {/* AVATAR */}

                    {avatar ? (
                      <Image
                        source={{
                          uri: avatar,
                        }}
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

                    {/* INFO */}

                    <View style={styles.memberInfo}>
                      <View style={styles.memberNameRow}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {member.fullName}

                          {isMe ? " (Bạn)" : ""}
                        </Text>

                        {member.isOwner ? (
                          <View style={styles.ownerBadge}>
                            <Ionicons name="star" size={9} color="#B45309" />

                            <Text style={styles.ownerBadgeText}>
                              Nhóm trưởng
                            </Text>
                          </View>
                        ) : member.isAdmin ? (
                          <View style={styles.adminBadge}>
                            <Ionicons
                              name="shield-checkmark"
                              size={9}
                              color="#2563EB"
                            />

                            <Text style={styles.adminBadgeText}>Phó nhóm</Text>
                          </View>
                        ) : null}
                      </View>

                      <Text style={styles.memberMeta} numberOfLines={1}>
                        {member.studentId}

                        {member.className ? ` • ${member.className}` : ""}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#CBD5E1"
                      style={styles.memberChevron}
                    />
                  </TouchableOpacity>

                  {isOwner && !isMe && !member.isOwner && (
                    <TouchableOpacity
                      style={styles.roleButton}
                      activeOpacity={0.7}
                      onPress={() => handleToggleDeputy(member)}
                    >
                      <Ionicons
                        name={
                          member.isAdmin
                            ? "shield-outline"
                            : "shield-checkmark-outline"
                        }
                        size={19}
                        color="#2563EB"
                      />
                    </TouchableOpacity>
                  )}

                  {/* XÓA THÀNH VIÊN */}

                  {!isMe &&
                    (isOwner ||
                      (isAdmin && !member.isOwner && !member.isAdmin)) && (
                      <TouchableOpacity
                        style={styles.removeButton}
                        disabled={removingMemberId === member.id}
                        onPress={() => handleRemoveMember(member)}
                      >
                        {removingMemberId === member.id ? (
                          <ActivityIndicator size="small" color="#DC2626" />
                        ) : (
                          <Ionicons
                            name="person-remove-outline"
                            size={20}
                            color="#DC2626"
                          />
                        )}
                      </TouchableOpacity>
                    )}
                </View>
              );
            })}
          </View>

          {/* LEAVE */}

          {!isOwner && (
            <TouchableOpacity
              style={styles.leaveButton}
              activeOpacity={0.8}
              onPress={handleLeaveGroup}
            >
              <Ionicons name="exit-outline" size={21} color="#DC2626" />

              <Text style={styles.leaveText}>Rời nhóm</Text>
            </TouchableOpacity>
          )}

          {isOwner && (
            <TouchableOpacity
              style={styles.dissolveButton}
              activeOpacity={0.8}
              onPress={handleDissolveGroup}
            >
              <Ionicons name="trash-outline" size={21} color="#FFFFFF" />

              <Text style={styles.dissolveText}>Giải tán nhóm</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* RENAME MODAL */}

        <Modal
          visible={showRename}
          transparent
          animationType="fade"
          onRequestClose={() => setShowRename(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.dialog}>
              <Text style={styles.dialogTitle}>Đổi tên nhóm</Text>

              <TextInput
                value={renameText}
                onChangeText={setRenameText}
                maxLength={100}
                style={styles.dialogInput}
                placeholder="Tên nhóm..."
              />

              <View style={styles.dialogActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  disabled={renaming}
                  onPress={() => setShowRename(false)}
                >
                  <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveButton}
                  disabled={renaming || !renameText.trim()}
                  onPress={handleRename}
                >
                  {renaming ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveText}>Lưu</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ADD MEMBER MODAL */}

        <Modal
          visible={showAddMember}
          transparent
          animationType="slide"
          onRequestClose={() => !addingMembers && setShowAddMember(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.memberModal}>
              <View style={styles.memberModalHeader}>
                <View>
                  <Text style={styles.memberModalTitle}>Thêm thành viên</Text>

                  <Text style={styles.memberModalSubtitle}>
                    Chọn sinh viên để thêm vào nhóm
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.closeButton}
                  disabled={addingMembers}
                  onPress={() => setShowAddMember(false)}
                >
                  <Ionicons name="close" size={23} color="#374151" />
                </TouchableOpacity>
              </View>

              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={19} color="#94A3B8" />

                <TextInput
                  value={memberSearch}
                  onChangeText={setMemberSearch}
                  placeholder="Tìm sinh viên..."
                  style={styles.searchInput}
                />
              </View>

              {loadingStudents ? (
                <View style={styles.modalLoading}>
                  <ActivityIndicator size="large" color="#2563EB" />
                </View>
              ) : (
                <ScrollView
                  style={styles.candidateList}
                  keyboardShouldPersistTaps="handled"
                >
                  {filteredStudents.map((student, index) => {
                    const selected = selectedStudentIds.includes(student.id);

                    return (
                      <TouchableOpacity
                        key={student.id}
                        style={[
                          styles.candidateRow,

                          selected && styles.candidateRowSelected,
                        ]}
                        onPress={() => toggleStudent(student.id)}
                      >
                        {student.avatarUrl ? (
                          <Image
                            source={{
                              uri: `${API_URL}${student.avatarUrl}`,
                            }}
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
                            <Text style={styles.memberAvatarText}>
                              {getInitials(student.fullName)}
                            </Text>
                          </View>
                        )}

                        <View style={styles.candidateInfo}>
                          <Text style={styles.memberName}>
                            {student.fullName}
                          </Text>

                          <Text style={styles.memberMeta}>
                            {student.studentId}
                          </Text>
                        </View>

                        <Ionicons
                          name={
                            selected ? "checkmark-circle" : "ellipse-outline"
                          }
                          size={24}
                          color={selected ? "#2563EB" : "#CBD5E1"}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <TouchableOpacity
                style={[
                  styles.addButton,

                  selectedStudentIds.length === 0 && styles.addButtonDisabled,
                ]}
                disabled={selectedStudentIds.length === 0 || addingMembers}
                onPress={handleAddMembers}
              >
                {addingMembers ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="person-add" size={19} color="#FFFFFF" />

                    <Text style={styles.addButtonText}>
                      Thêm {selectedStudentIds.length} người
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* MEDIA PREVIEW */}

        <Modal
          visible={selectedMedia !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedMedia(null)}
        >
          <View style={styles.imagePreview}>
            <TouchableOpacity
              style={styles.previewClose}
              onPress={() => setSelectedMedia(null)}
            >
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            {selectedMedia && (
              <Image
                source={{
                  uri: selectedMedia,
                }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            )}
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F7FB",
  },

  loadingText: {
    marginTop: 10,
    color: "#64748B",
  },

  header: {
    height: 62,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
  },

  headerSpacer: {
    width: 40,
  },

  content: {
    padding: 16,
    paddingBottom: 35,
  },

  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    alignItems: "center",
    padding: 22,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  groupAvatarWrapper: {
    width: 92,
    height: 92,
    position: "relative",
  },

  groupAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: "center",
    justifyContent: "center",
  },

  groupAvatarText: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
  },

  cameraButton: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#2563EB",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  groupNameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
  },

  groupName: {
    fontSize: 19,
    fontWeight: "800",
    color: "#111827",
  },

  editNameButton: {
    marginLeft: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },

  memberCount: {
    marginTop: 5,
    fontSize: 12,
    color: "#64748B",
  },

  section: {
    marginTop: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  settingRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
  },

  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  settingInfo: {
    flex: 1,
    marginLeft: 12,
  },

  settingTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },

  settingDescription: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 3,
  },

  separator: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginVertical: 5,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },

  sectionSubtitle: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 3,
  },

  viewAllText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700",
  },

  mediaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  mediaItem: {
    width: "31.8%",
    aspectRatio: 1,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },

  mediaImage: {
    width: "100%",
    height: "100%",
  },

  mediaEmpty: {
    height: 90,
    alignItems: "center",
    justifyContent: "center",
  },

  mediaEmptyText: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 6,
  },

  memberRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  memberAvatarText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 11,
  },

  memberInfo: {
    flex: 1,
    marginLeft: 11,
  },

  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  memberName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
  },

  memberMeta: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 3,
  },

  adminBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "#EFF6FF",
  },

  adminBadgeText: {
    fontSize: 8,
    color: "#2563EB",
    fontWeight: "700",
  },

  removeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },

  leaveButton: {
    marginTop: 18,
    height: 52,
    borderRadius: 15,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  leaveText: {
    marginLeft: 7,
    color: "#DC2626",
    fontSize: 14,
    fontWeight: "800",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  dialog: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
  },

  dialogTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 14,
  },

  dialogInput: {
    height: 50,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#111827",
  },

  dialogActions: {
    marginTop: 16,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 9,
  },

  cancelButton: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 11,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },

  cancelText: {
    color: "#374151",
    fontWeight: "700",
  },

  saveButton: {
    minWidth: 80,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 11,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },

  saveText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },

  memberModal: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "82%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
  },

  memberModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  memberModalTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#111827",
  },

  memberModalSubtitle: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 3,
  },

  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },

  searchBox: {
    height: 48,
    marginTop: 15,
    backgroundColor: "#F8FAFC",
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#111827",
  },

  modalLoading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  candidateList: {
    flex: 1,
    marginTop: 10,
  },

  candidateRow: {
    minHeight: 62,
    borderRadius: 13,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 7,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  candidateRowSelected: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },

  candidateAvatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  candidateInfo: {
    flex: 1,
    marginLeft: 10,
  },

  addButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 10,
  },

  addButtonDisabled: {
    opacity: 0.4,
  },

  addButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },

  imagePreview: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },

  previewClose: {
    position: "absolute",
    top: 55,
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  previewImage: {
    width: "100%",
    height: "80%",
  },
  memberProfileButton: {
    flex: 1,
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
  },

  memberChevron: {
    marginLeft: 6,
    marginRight: 4,
  },
  ownerBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "#FEF3C7",
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },

  ownerBadgeText: {
    fontSize: 8,
    color: "#B45309",
    fontWeight: "800",
  },

  roleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  dissolveButton: {
    marginTop: 10,
    height: 52,
    borderRadius: 15,
    backgroundColor: "#DC2626",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  dissolveText: {
    marginLeft: 7,
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
