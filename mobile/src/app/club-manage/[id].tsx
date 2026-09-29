import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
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
  ClubCategory,
  ClubMember,
  deleteClub,
  getClub,
  getClubMembers,
  removeClubMember,
  transferClubOwner,
  updateClub,
  updateClubMemberRole,
} from "../../services/api";

const CATEGORIES: {
  id: ClubCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: "ACADEMIC",
    label: "Học thuật",
    icon: "school-outline",
  },
  {
    id: "SPORT",
    label: "Thể thao",
    icon: "football-outline",
  },
  {
    id: "ART",
    label: "Nghệ thuật",
    icon: "color-palette-outline",
  },
  {
    id: "VOLUNTEER",
    label: "Tình nguyện",
    icon: "heart-outline",
  },
  {
    id: "OTHER",
    label: "Khác",
    icon: "people-outline",
  },
];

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

function getRoleLabel(role: ClubMember["role"]) {
  switch (role) {
    case "OWNER":
      return "Chủ nhiệm";
    case "ADMIN":
      return "Phó chủ nhiệm / Quản trị viên";
    default:
      return "Thành viên";
  }
}

export default function ClubManagementScreen() {
  const params = useLocalSearchParams<{
    id?: string;
  }>();

  const clubId = Number(params.id);

  const [club, setClub] = useState<Club | null>(null);

  const [members, setMembers] = useState<ClubMember[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [saving, setSaving] = useState(false);

  const [actingUserId, setActingUserId] = useState<number | null>(null);

  const [editMode, setEditMode] = useState(false);

  const [name, setName] = useState("");

  const [shortName, setShortName] = useState("");

  const [description, setDescription] = useState("");

  const [about, setAbout] = useState("");

  const [category, setCategory] = useState<ClubCategory>("OTHER");

  const [meetingSchedule, setMeetingSchedule] = useState("");

  const [contact, setContact] = useState("");

  const syncForm = useCallback((value: Club) => {
    setName(value.name);
    setShortName(value.shortName);
    setDescription(value.description);
    setAbout(value.about || "");
    setCategory(value.category);
    setMeetingSchedule(value.meetingSchedule || "");
    setContact(value.contact || "");
  }, []);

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

        const [clubData, memberData] = await Promise.all([
          getClub(clubId),
          getClubMembers(clubId),
        ]);

        if (
          clubData.memberRole !== "OWNER" &&
          clubData.memberRole !== "ADMIN"
        ) {
          Alert.alert(
            "Không có quyền",
            "Chỉ chủ nhiệm hoặc quản trị viên mới được mở trang quản lý CLB.",
            [
              {
                text: "Quay lại",
                onPress: () => router.back(),
              },
            ],
          );

          return;
        }

        setClub(clubData);
        setMembers(memberData);

        if (!editMode) {
          syncForm(clubData);
        }
      } catch (error) {
        Alert.alert(
          "Lỗi",
          error instanceof Error
            ? error.message
            : "Không thể tải dữ liệu quản lý CLB.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [clubId, editMode, syncForm],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isOwner = club?.memberRole === "OWNER";

  const handleCancelEdit = () => {
    if (club) {
      syncForm(club);
    }

    setEditMode(false);
  };

  const handleSaveClub = async () => {
    if (!club || saving) {
      return;
    }

    if (name.trim().length < 3) {
      Alert.alert("Tên CLB không hợp lệ", "Tên CLB phải có ít nhất 3 ký tự.");
      return;
    }

    if (!shortName.trim()) {
      Alert.alert("Thiếu tên viết tắt", "Vui lòng nhập tên viết tắt.");
      return;
    }

    if (!description.trim()) {
      Alert.alert("Thiếu mô tả", "Vui lòng nhập mô tả CLB.");
      return;
    }

    try {
      setSaving(true);

      await updateClub(club.id, {
        name: name.trim(),
        shortName: shortName.trim(),
        description: description.trim(),
        about: about.trim(),
        category,
        meetingSchedule: meetingSchedule.trim(),
        contact: contact.trim(),
      });

      setEditMode(false);

      await loadData();

      Alert.alert("Đã lưu", "Thông tin CLB đã được cập nhật.");
    } catch (error) {
      Alert.alert(
        "Không thể lưu",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleMemberAction = (member: ClubMember) => {
    if (!club) {
      return;
    }

    if (!isOwner) {
      Alert.alert(
        "Quyền quản lý",
        "Chỉ chủ nhiệm mới được thay đổi vai trò, chuyển quyền hoặc xóa thành viên.",
      );
      return;
    }

    if (member.role === "OWNER") {
      Alert.alert("Chủ nhiệm CLB", "Đây là chủ nhiệm hiện tại.");
      return;
    }

    const options: {
      text: string;
      style?: "default" | "cancel" | "destructive";
      onPress?: () => void;
    }[] = [];

    if (member.role === "MEMBER") {
      options.push({
        text: "Bổ nhiệm Phó chủ nhiệm / Quản trị viên",
        onPress: () => changeMemberRole(member, "ADMIN"),
      });
    }

    if (member.role === "ADMIN") {
      options.push({
        text: "Chuyển về Thành viên",
        onPress: () => changeMemberRole(member, "MEMBER"),
      });
    }

    options.push({
      text: "Chuyển quyền Chủ nhiệm",
      onPress: () => confirmTransferOwner(member),
    });

    options.push({
      text: "Xóa khỏi CLB",
      style: "destructive",
      onPress: () => confirmRemoveMember(member),
    });

    options.push({
      text: "Hủy",
      style: "cancel",
    });

    Alert.alert(member.fullName, getRoleLabel(member.role), options);
  };

  const changeMemberRole = async (
    member: ClubMember,
    role: "ADMIN" | "MEMBER",
  ) => {
    if (!club || actingUserId !== null) {
      return;
    }

    try {
      setActingUserId(member.id);

      await updateClubMemberRole(club.id, member.id, role);

      await loadData();

      Alert.alert(
        "Đã cập nhật",
        role === "ADMIN"
          ? `${member.fullName} đã trở thành Phó chủ nhiệm / Quản trị viên.`
          : `${member.fullName} đã trở lại vai trò Thành viên.`,
      );
    } catch (error) {
      Alert.alert(
        "Không thể cập nhật",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setActingUserId(null);
    }
  };

  const confirmTransferOwner = (member: ClubMember) => {
    if (!club) {
      return;
    }

    Alert.alert(
      "Chuyển quyền chủ nhiệm",
      `Bạn có chắc muốn chuyển quyền Chủ nhiệm cho ${member.fullName}?\n\nSau khi chuyển, bạn sẽ trở thành Phó chủ nhiệm / Quản trị viên.`,
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Chuyển quyền",
          onPress: async () => {
            if (actingUserId !== null) {
              return;
            }

            try {
              setActingUserId(member.id);

              await transferClubOwner(club.id, member.id);

              await loadData();

              Alert.alert(
                "Đã chuyển quyền",
                `${member.fullName} hiện là Chủ nhiệm CLB. Bạn đã trở thành Phó chủ nhiệm / Quản trị viên.`,
              );
            } catch (error) {
              Alert.alert(
                "Không thể chuyển quyền",
                error instanceof Error ? error.message : "Vui lòng thử lại.",
              );
            } finally {
              setActingUserId(null);
            }
          },
        },
      ],
    );
  };

  const confirmRemoveMember = (member: ClubMember) => {
    if (!club) {
      return;
    }

    Alert.alert(
      "Xóa thành viên",
      `Xóa ${member.fullName} khỏi CLB?\n\nThành viên này cũng sẽ bị xóa khỏi nhóm chat CLB.`,
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            if (actingUserId !== null) {
              return;
            }

            try {
              setActingUserId(member.id);

              await removeClubMember(club.id, member.id);

              await loadData();
            } catch (error) {
              Alert.alert(
                "Không thể xóa",
                error instanceof Error ? error.message : "Vui lòng thử lại.",
              );
            } finally {
              setActingUserId(null);
            }
          },
        },
      ],
    );
  };

  const confirmDeleteClub = () => {
    if (!club || !isOwner) {
      return;
    }

    Alert.alert(
      "Xóa câu lạc bộ",
      `Bạn có chắc muốn xóa "${club.name}"?\n\nThao tác này sẽ xóa CLB, thành viên, nhóm chat và các bài viết thuộc CLB. Không thể hoàn tác.`,
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Xóa CLB",
          style: "destructive",
          onPress: async () => {
            try {
              setSaving(true);

              await deleteClub(club.id);

              Alert.alert("Đã xóa CLB", "Câu lạc bộ đã được xóa.", [
                {
                  text: "OK",
                  onPress: () => {
                    // Xóa toàn bộ stack CLB cũ:
                    // /clubs -> /clubs/[id] -> /club-manage/[id]
                    // Nếu chỉ replace("/clubs"), màn detail CLB đã xóa
                    // vẫn còn phía dưới và nút Back sẽ quay lại đó.
                    router.dismissAll();
                    router.replace("/clubs" as any);
                  },
                },
              ]);
            } catch (error) {
              setSaving(false);

              Alert.alert(
                "Không thể xóa CLB",
                error instanceof Error ? error.message : "Vui lòng thử lại.",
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
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header />

          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />

            <Text style={styles.loadingText}>Đang tải quản lý CLB...</Text>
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
            <Text style={styles.emptyTitle}>
              Không thể mở trang quản lý CLB.
            </Text>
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

        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadData(true)}
              />
            }
            contentContainerStyle={styles.content}
          >
            <View style={styles.roleCard}>
              <View style={styles.roleIcon}>
                <Ionicons
                  name={isOwner ? "ribbon-outline" : "shield-checkmark-outline"}
                  size={25}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.roleInfo}>
                <Text style={styles.roleTitle}>
                  {isOwner
                    ? "Bạn là Chủ nhiệm"
                    : "Bạn là Phó chủ nhiệm / Quản trị viên"}
                </Text>

                <Text style={styles.roleDescription}>
                  {isOwner
                    ? "Bạn có toàn quyền quản lý CLB, thành viên và chuyển quyền chủ nhiệm."
                    : "Bạn có thể chỉnh sửa thông tin CLB và đăng bài. Quản lý vai trò thành viên dành cho Chủ nhiệm."}
                </Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Thông tin CLB</Text>

                <Text style={styles.sectionSubtitle}>
                  Tên, mô tả và lịch sinh hoạt
                </Text>
              </View>

              {!editMode ? (
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => setEditMode(true)}
                >
                  <Ionicons
                    name="create-outline"
                    size={16}
                    color={COLORS.primary}
                  />

                  <Text style={styles.editButtonText}>Chỉnh sửa</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.cancelButton}
                  disabled={saving}
                  onPress={handleCancelEdit}
                >
                  <Text style={styles.cancelButtonText}>Hủy</Text>
                </TouchableOpacity>
              )}
            </View>

            {editMode ? (
              <View style={styles.editCard}>
                <Field
                  label="Tên CLB"
                  value={name}
                  onChangeText={setName}
                  placeholder="Tên câu lạc bộ"
                  maxLength={100}
                />

                <Field
                  label="Tên viết tắt"
                  value={shortName}
                  onChangeText={setShortName}
                  placeholder="Tên viết tắt"
                  maxLength={50}
                />

                <Text style={styles.fieldLabel}>Danh mục</Text>

                <View style={styles.categoryWrap}>
                  {CATEGORIES.map((item) => {
                    const active = category === item.id;

                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.categoryChip,
                          active && styles.categoryChipActive,
                        ]}
                        onPress={() => setCategory(item.id)}
                      >
                        <Ionicons
                          name={item.icon}
                          size={14}
                          color={active ? "#FFFFFF" : COLORS.textSecondary}
                        />

                        <Text
                          style={[
                            styles.categoryText,
                            active && styles.categoryTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Field
                  label="Mô tả"
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Mô tả CLB"
                  multiline
                  maxLength={500}
                />

                <Field
                  label="Giới thiệu chi tiết"
                  value={about}
                  onChangeText={setAbout}
                  placeholder="Giới thiệu CLB"
                  multiline
                />

                <Field
                  label="Lịch sinh hoạt"
                  value={meetingSchedule}
                  onChangeText={setMeetingSchedule}
                  placeholder="VD: Thứ 5 • 17:30"
                />

                <Field
                  label="Liên hệ"
                  value={contact}
                  onChangeText={setContact}
                  placeholder="Email, số điện thoại..."
                />

                <TouchableOpacity
                  style={styles.saveButton}
                  disabled={saving}
                  onPress={handleSaveClub}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={17} color="#FFFFFF" />

                      <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.infoCard}>
                <InfoRow label="Tên CLB" value={club.name} />

                <InfoRow label="Tên viết tắt" value={club.shortName} />

                <InfoRow label="Mô tả" value={club.description} />

                <InfoRow
                  label="Lịch sinh hoạt"
                  value={club.meetingSchedule || "Chưa cập nhật"}
                />

                <InfoRow
                  label="Liên hệ"
                  value={club.contact || "Chưa cập nhật"}
                  last
                />
              </View>
            )}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Thành viên</Text>

                <Text style={styles.sectionSubtitle}>
                  {members.length} thành viên
                </Text>
              </View>
            </View>

            <View style={styles.memberCard}>
              {members.map((member, index) => {
                const avatar = getMediaUrl(member.avatarUrl);

                const isBusy = actingUserId === member.id;

                return (
                  <View
                    key={member.id}
                    style={[
                      styles.memberItem,
                      index === members.length - 1 && styles.memberItemLast,
                    ]}
                  >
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

                      <Text
                        style={[
                          styles.memberRole,
                          member.role === "OWNER" && styles.ownerRole,
                          member.role === "ADMIN" && styles.adminRole,
                        ]}
                      >
                        {getRoleLabel(member.role)}
                      </Text>

                      <Text style={styles.memberMeta}>
                        {member.studentId}
                        {member.className ? ` • ${member.className}` : ""}
                      </Text>
                    </View>

                    {isOwner && member.role !== "OWNER" ? (
                      <TouchableOpacity
                        style={styles.memberAction}
                        disabled={isBusy}
                        onPress={() => handleMemberAction(member)}
                      >
                        {isBusy ? (
                          <ActivityIndicator
                            size="small"
                            color={COLORS.primary}
                          />
                        ) : (
                          <Ionicons
                            name="ellipsis-horizontal"
                            size={20}
                            color={COLORS.primary}
                          />
                        )}
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.memberAction}>
                        {member.role === "OWNER" && (
                          <Ionicons name="ribbon" size={19} color="#F59E0B" />
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {isOwner && (
              <View style={styles.dangerSection}>
                <Text style={styles.dangerTitle}>Khu vực nguy hiểm</Text>

                <Text style={styles.dangerDescription}>
                  Bạn có thể chuyển quyền Chủ nhiệm cho thành viên khác hoặc xóa
                  vĩnh viễn CLB.
                </Text>

                <TouchableOpacity
                  style={styles.deleteButton}
                  disabled={saving}
                  onPress={confirmDeleteClub}
                >
                  <Ionicons name="trash-outline" size={18} color="#DC2626" />

                  <Text style={styles.deleteButtonText}>Xóa câu lạc bộ</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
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

      <Text style={styles.headerTitle}>Quản lý CLB</Text>

      <View style={styles.headerButton} />
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>

      <TextInput
        style={[styles.input, multiline && styles.inputMultiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        multiline={multiline}
        maxLength={maxLength}
        textAlignVertical={multiline ? "top" : "center"}
      />
    </View>
  );
}

function InfoRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <Text style={styles.infoLabel}>{label}</Text>

      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  keyboard: {
    flex: 1,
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

  content: {
    padding: 15,
    paddingBottom: 50,
  },

  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  loadingText: {
    marginTop: 10,
    fontSize: 10,
    color: COLORS.textSecondary,
  },

  emptyTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },

  roleCard: {
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
  },

  roleIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  roleInfo: {
    flex: 1,
    marginLeft: 11,
  },

  roleTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: COLORS.text,
  },

  roleDescription: {
    marginTop: 4,
    fontSize: 9,
    lineHeight: 14,
    color: COLORS.textSecondary,
  },

  sectionHeader: {
    marginTop: 22,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.text,
  },

  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  editButton: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
  },

  editButtonText: {
    marginLeft: 5,
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.primary,
  },

  cancelButton: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
  },

  cancelButtonText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  infoCard: {
    paddingHorizontal: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  infoRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  infoRowLast: {
    borderBottomWidth: 0,
  },

  infoLabel: {
    fontSize: 8,
    color: COLORS.textSecondary,
  },

  infoValue: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 15,
    fontWeight: "700",
    color: COLORS.text,
  },

  editCard: {
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  field: {
    marginBottom: 13,
  },

  fieldLabel: {
    marginBottom: 6,
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.text,
  },

  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 10,
    color: COLORS.text,
    backgroundColor: "#F8FAFC",
  },

  inputMultiline: {
    minHeight: 100,
    paddingTop: 11,
  },

  categoryWrap: {
    marginBottom: 13,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  categoryChip: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  categoryChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },

  categoryText: {
    marginLeft: 4,
    fontSize: 8,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  categoryTextActive: {
    color: "#FFFFFF",
  },

  saveButton: {
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },

  saveButtonText: {
    marginLeft: 6,
    fontSize: 10,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  memberCard: {
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  memberItem: {
    minHeight: 76,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },

  memberItemLast: {
    borderBottomWidth: 0,
  },

  avatar: {
    width: 46,
    height: 46,
    borderRadius: 15,
  },

  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },

  avatarText: {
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
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "900",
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
    fontSize: 8,
    fontWeight: "700",
    color: "#64748B",
  },

  ownerRole: {
    color: "#D97706",
  },

  adminRole: {
    color: COLORS.primary,
  },

  memberMeta: {
    marginTop: 3,
    fontSize: 8,
    color: COLORS.textSecondary,
  },

  memberAction: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  dangerSection: {
    marginTop: 24,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },

  dangerTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: "#B91C1C",
  },

  dangerDescription: {
    marginTop: 5,
    fontSize: 9,
    lineHeight: 14,
    color: "#7F1D1D",
  },

  deleteButton: {
    height: 43,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  deleteButtonText: {
    marginLeft: 6,
    fontSize: 10,
    fontWeight: "900",
    color: "#DC2626",
  },
});
