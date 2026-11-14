import { Ionicons } from "@expo/vector-icons";
import {
  Stack,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react";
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
import {
  API_URL,
  type Club,
  type ClubCategory,
  type ClubMember,
  deleteClub,
  getClub,
  getClubMembers,
  removeClubMember,
  transferClubOwner,
  updateClub,
  updateClubMemberRole,
} from "../../services/api";

// UPT Life – Campus Hub. Không phụ thuộc cấu hình COLORS của màn hình cũ.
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

type CategoryOption = {
  id: ClubCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const CATEGORIES: CategoryOption[] = [
  { id: "ACADEMIC", label: "Học thuật", icon: "school-outline" },
  { id: "SPORT", label: "Thể thao", icon: "football-outline" },
  { id: "ART", label: "Nghệ thuật", icon: "color-palette-outline" },
  { id: "VOLUNTEER", label: "Tình nguyện", icon: "heart-outline" },
  { id: "OTHER", label: "Khác", icon: "people-outline" },
];

type Confirmation =
  | { kind: "TRANSFER"; member: ClubMember }
  | { kind: "REMOVE"; member: ClubMember }
  | { kind: "DELETE" };

function getMediaUrl(value?: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

function getInitials(name: string) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "UP";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function getRoleLabel(role: ClubMember["role"]) {
  if (role === "OWNER") return "Chủ nhiệm";
  if (role === "ADMIN") return "Phó chủ nhiệm / Quản trị viên";
  return "Thành viên";
}

function normalizeText(value: string) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
}

function SectionHeading({
  icon,
  title,
  subtitle,
  right,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionHeadingIcon}>
        <Ionicons name={icon} size={17} color={UPT.jade} />
      </View>
      <View style={styles.sectionHeadingBody}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
      </View>
      {right}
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
  minHeight,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  maxLength?: number;
  minHeight?: number;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {typeof maxLength === "number" && (
          <Text style={styles.fieldCounter}>
            {value.length}/{maxLength}
          </Text>
        )}
      </View>
      <TextInput
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          !!minHeight && { minHeight },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#99A9B3"
        multiline={multiline}
        maxLength={maxLength}
        textAlignVertical={multiline ? "top" : "center"}
        selectionColor={UPT.jade}
      />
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
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={17} color={UPT.navy} />
      </View>
      <View style={styles.infoBody}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || "Chưa cập nhật"}</Text>
      </View>
    </View>
  );
}

export default function ClubManagementScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const clubId = Number(id);

  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actingUserId, setActingUserId] = useState<number | null>(null);
  const [editMode, setEditMode] = useState(false);
  const editingRef = useRef(false);

  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [description, setDescription] = useState("");
  const [about, setAbout] = useState("");
  const [category, setCategory] = useState<ClubCategory>("OTHER");
  const [meetingSchedule, setMeetingSchedule] = useState("");
  const [contact, setContact] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberMenu, setMemberMenu] = useState<ClubMember | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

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
    async (silent = false) => {
      if (!Number.isInteger(clubId) || clubId <= 0) {
        setLoadError("Mã câu lạc bộ không hợp lệ.");
        setLoading(false);
        return;
      }
      try {
        if (silent) setRefreshing(true);
        else setLoading(true);
        setLoadError(null);
        const [clubData, memberData] = await Promise.all([
          getClub(clubId),
          getClubMembers(clubId),
        ]);
        if (
          clubData.memberRole !== "OWNER" &&
          clubData.memberRole !== "ADMIN"
        ) {
          setAccessDenied(true);
          setClub(null);
          setMembers([]);
          return;
        }
        setAccessDenied(false);
        setClub(clubData);
        setMembers(memberData);
        // Khi chỉnh sửa, không ghi đè nội dung người dùng đang nhập.
        if (!editingRef.current) syncForm(clubData);
      } catch (error) {
        console.error("LOAD CLUB MANAGEMENT ERROR:", error);
        setLoadError(
          error instanceof Error ? error.message : "Không thể tải quản lý CLB.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [clubId, syncForm],
  );

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const isOwner = club?.memberRole === "OWNER";
  const busy = saving || actingUserId !== null;

  const visibleMembers = useMemo(() => {
    const keyword = normalizeText(memberSearch);
    if (!keyword) return members;
    return members.filter((member) =>
      normalizeText(
        [
          member.fullName,
          member.studentId,
          member.className,
          getRoleLabel(member.role),
        ]
          .filter(Boolean)
          .join(" "),
      ).includes(keyword),
    );
  }, [members, memberSearch]);

  const startEdit = () => {
    if (busy) return;
    editingRef.current = true;
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    if (club) syncForm(club);
    editingRef.current = false;
    setEditMode(false);
  };

  const handleSaveClub = async () => {
    if (!club || busy) return;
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
      editingRef.current = false;
      setEditMode(false);
      await loadData(true);
      Alert.alert("Đã lưu", "Thông tin câu lạc bộ đã được cập nhật.");
    } catch (error) {
      Alert.alert(
        "Không thể lưu",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeMemberRole = async (
    member: ClubMember,
    role: "ADMIN" | "MEMBER",
  ) => {
    if (!club || !isOwner || busy) return;
    try {
      setActingUserId(member.id);
      await updateClubMemberRole(club.id, member.id, role);
      await loadData(true);
      Alert.alert(
        "Đã cập nhật vai trò",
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

  const executeConfirmation = async () => {
    if (!club || !confirmation || busy || !isOwner) return;
    const action = confirmation;
    try {
      if (action.kind === "DELETE") {
        setSaving(true);
        await deleteClub(club.id);
        setConfirmation(null);
        Alert.alert("Đã xóa CLB", "Câu lạc bộ đã được xóa.", [
          {
            text: "OK",
            onPress: () => {
              router.dismissAll();
              router.replace("/clubs" as any);
            },
          },
        ]);
        return;
      }

      setActingUserId(action.member.id);
      if (action.kind === "TRANSFER") {
        await transferClubOwner(club.id, action.member.id);
      } else {
        await removeClubMember(club.id, action.member.id);
      }
      await loadData(true);
      setConfirmation(null);
      if (action.kind === "TRANSFER") {
        Alert.alert(
          "Đã chuyển quyền",
          `${action.member.fullName} là Chủ nhiệm mới. Bạn trở thành Phó chủ nhiệm / Quản trị viên.`,
        );
      }
    } catch (error) {
      Alert.alert(
        action.kind === "DELETE"
          ? "Không thể xóa CLB"
          : action.kind === "TRANSFER"
            ? "Không thể chuyển quyền"
            : "Không thể xóa thành viên",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
      setActingUserId(null);
    }
  };

  const closeSheet = () => {
    if (busy) return;
    setMemberMenu(null);
    setConfirmation(null);
  };

  const categoryLabel =
    CATEGORIES.find((item) => item.id === club?.category)?.label || "Khác";
  const clubIcon: keyof typeof Ionicons.glyphMap =
    club?.icon && club.icon in Ionicons.glyphMap
      ? (club.icon as keyof typeof Ionicons.glyphMap)
      : "people-outline";

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={23} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Quản lý câu lạc bộ</Text>
            <Text style={styles.headerSubtitle}>UPT LIFE / CAMPUS HUB</Text>
          </View>
          <View style={styles.headerBadge}>
            <Ionicons name="settings-outline" size={21} color={UPT.navy} />
          </View>
        </View>

        {loading && !club ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={UPT.navy} />
            <Text style={styles.loadingText}>
              Đang tải thông tin quản lý...
            </Text>
          </View>
        ) : !club ? (
          <View style={styles.loadingBox}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name={
                  accessDenied ? "lock-closed-outline" : "cloud-offline-outline"
                }
                size={29}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {accessDenied
                ? "Bạn không có quyền quản lý"
                : "Không thể mở trang quản lý"}
            </Text>
            <Text style={styles.emptyDescription}>
              {accessDenied
                ? "Chỉ Chủ nhiệm hoặc Quản trị viên mới có thể truy cập màn hình này."
                : loadError || "Vui lòng kiểm tra kết nối và thử lại."}
            </Text>
            {!accessDenied && (
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => void loadData()}
              >
                <Ionicons name="refresh-outline" size={18} color={UPT.white} />
                <Text style={styles.retryText}>Thử lại</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.backLink}
              onPress={() => router.back()}
            >
              <Text style={styles.backLinkText}>Quay lại CLB</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <KeyboardAvoidingView
              style={styles.keyboard}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => void loadData(true)}
                    colors={[UPT.jade]}
                    tintColor={UPT.jade}
                  />
                }
              >
                <View style={styles.hero}>
                  <View style={styles.heroEyebrow}>
                    <View style={styles.heroDot} />
                    <Text style={styles.heroEyebrowText}>
                      KHÔNG GIAN QUẢN TRỊ
                    </Text>
                  </View>
                  <View style={styles.heroMain}>
                    <View style={styles.heroClubIcon}>
                      <Ionicons name={clubIcon} size={28} color={UPT.navy} />
                    </View>
                    <View style={styles.heroInfo}>
                      <Text style={styles.heroName} numberOfLines={2}>
                        {club.name}
                      </Text>
                      <Text style={styles.heroShortName} numberOfLines={1}>
                        {club.shortName || categoryLabel}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.heroBottom}>
                    <View style={styles.heroRolePill}>
                      <Ionicons
                        name={
                          isOwner
                            ? "ribbon-outline"
                            : "shield-checkmark-outline"
                        }
                        size={15}
                        color={UPT.gold}
                      />
                      <Text style={styles.heroRoleText}>
                        {isOwner ? "Chủ nhiệm" : "Quản trị viên"}
                      </Text>
                    </View>
                    <View style={styles.heroMetric}>
                      <Ionicons
                        name="people-outline"
                        size={15}
                        color={UPT.mint}
                      />
                      <Text style={styles.heroMetricText}>
                        {club.members} thành viên
                      </Text>
                    </View>
                  </View>
                </View>

                {!!loadError && (
                  <TouchableOpacity
                    style={styles.errorNotice}
                    onPress={() => void loadData(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="warning-outline"
                      size={18}
                      color="#9C661D"
                    />
                    <Text style={styles.errorNoticeText}>
                      Không cập nhật được dữ liệu. Nhấn để thử lại.
                    </Text>
                    <Ionicons
                      name="refresh-outline"
                      size={17}
                      color="#9C661D"
                    />
                  </TouchableOpacity>
                )}

                <View style={styles.permissionNote}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={20}
                    color={UPT.jade}
                  />
                  <Text style={styles.permissionNoteText}>
                    {isOwner
                      ? "Bạn có thể chỉnh sửa CLB, phân quyền, chuyển Chủ nhiệm và quản lý thành viên."
                      : "Bạn có thể cập nhật thông tin CLB. Chỉ Chủ nhiệm mới được quản lý vai trò thành viên."}
                  </Text>
                </View>

                <SectionHeading
                  icon="create-outline"
                  title="Thông tin câu lạc bộ"
                  subtitle="Nội dung hiển thị trên trang CLB"
                  right={
                    editMode ? (
                      <TouchableOpacity
                        style={styles.cancelEditButton}
                        disabled={saving}
                        onPress={handleCancelEdit}
                      >
                        <Text style={styles.cancelEditText}>Hủy sửa</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.editButton}
                        onPress={startEdit}
                      >
                        <Ionicons
                          name="create-outline"
                          size={15}
                          color={UPT.navy}
                        />
                        <Text style={styles.editButtonText}>Chỉnh sửa</Text>
                      </TouchableOpacity>
                    )
                  }
                />

                {editMode ? (
                  <View style={styles.editCard}>
                    <Field
                      label="Tên câu lạc bộ *"
                      value={name}
                      onChangeText={setName}
                      placeholder="Tên câu lạc bộ"
                      maxLength={100}
                    />
                    <Field
                      label="Tên viết tắt *"
                      value={shortName}
                      onChangeText={setShortName}
                      placeholder="Tên viết tắt"
                      maxLength={50}
                    />
                    <Text style={styles.categoryLabel}>Danh mục hoạt động</Text>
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
                            activeOpacity={0.75}
                            disabled={saving}
                            onPress={() => setCategory(item.id)}
                          >
                            <Ionicons
                              name={item.icon}
                              size={15}
                              color={active ? UPT.white : UPT.navySoft}
                            />
                            <Text
                              style={[
                                styles.categoryChipText,
                                active && styles.categoryChipTextActive,
                              ]}
                            >
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Field
                      label="Mô tả ngắn *"
                      value={description}
                      onChangeText={setDescription}
                      placeholder="Giới thiệu ngắn về CLB"
                      maxLength={500}
                      multiline
                      minHeight={96}
                    />
                    <Field
                      label="Giới thiệu chi tiết"
                      value={about}
                      onChangeText={setAbout}
                      placeholder="Mục tiêu, định hướng và hoạt động..."
                      multiline
                      minHeight={125}
                    />
                    <Field
                      label="Lịch sinh hoạt"
                      value={meetingSchedule}
                      onChangeText={setMeetingSchedule}
                      placeholder="VD: Thứ 5 hằng tuần • 17:30"
                    />
                    <Field
                      label="Thông tin liên hệ"
                      value={contact}
                      onChangeText={setContact}
                      placeholder="Email, số điện thoại..."
                    />
                    <TouchableOpacity
                      style={[
                        styles.saveButton,
                        saving && styles.disabledButton,
                      ]}
                      disabled={saving}
                      onPress={() => void handleSaveClub()}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color={UPT.white} />
                      ) : (
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={19}
                          color={UPT.white}
                        />
                      )}
                      <Text style={styles.saveButtonText}>
                        {saving ? "Đang lưu..." : "Lưu thay đổi"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.infoCard}>
                    <InfoRow
                      icon="flag-outline"
                      label="Tên CLB"
                      value={club.name}
                    />
                    <InfoRow
                      icon="text-outline"
                      label="Tên viết tắt"
                      value={club.shortName}
                    />
                    <InfoRow
                      icon="grid-outline"
                      label="Danh mục"
                      value={categoryLabel}
                    />
                    <InfoRow
                      icon="reader-outline"
                      label="Mô tả"
                      value={club.description}
                    />
                    {!!club.about && (
                      <InfoRow
                        icon="information-circle-outline"
                        label="Giới thiệu"
                        value={club.about}
                      />
                    )}
                    <InfoRow
                      icon="calendar-outline"
                      label="Lịch sinh hoạt"
                      value={club.meetingSchedule || "Chưa cập nhật"}
                    />
                    <InfoRow
                      icon="mail-outline"
                      label="Liên hệ"
                      value={club.contact || "Chưa cập nhật"}
                      last
                    />
                  </View>
                )}

                <SectionHeading
                  icon="people-outline"
                  title="Thành viên câu lạc bộ"
                  subtitle={`${members.length} tài khoản trong danh sách`}
                />

                <View style={styles.memberSearchBox}>
                  <Ionicons name="search-outline" size={19} color={UPT.muted} />
                  <TextInput
                    style={styles.memberSearchInput}
                    value={memberSearch}
                    onChangeText={setMemberSearch}
                    placeholder="Tìm theo tên, MSSV hoặc lớp..."
                    placeholderTextColor={UPT.muted}
                    autoCorrect={false}
                    selectionColor={UPT.jade}
                  />
                  {!!memberSearch && (
                    <TouchableOpacity
                      onPress={() => setMemberSearch("")}
                      accessibilityLabel="Xóa tìm kiếm"
                    >
                      <Ionicons
                        name="close-circle"
                        size={19}
                        color={UPT.muted}
                      />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.memberCard}>
                  {visibleMembers.length === 0 ? (
                    <View style={styles.emptyMembers}>
                      <Ionicons
                        name="people-outline"
                        size={31}
                        color={UPT.muted}
                      />
                      <Text style={styles.emptyMembersTitle}>
                        {memberSearch
                          ? "Không tìm thấy thành viên"
                          : "CLB chưa có thành viên"}
                      </Text>
                      <Text style={styles.emptyMembersText}>
                        {memberSearch
                          ? "Thử tìm bằng từ khóa khác."
                          : "Danh sách thành viên sẽ hiển thị tại đây."}
                      </Text>
                    </View>
                  ) : (
                    visibleMembers.map((member, index) => {
                      const avatar = getMediaUrl(member.avatarUrl);
                      const isBusy = actingUserId === member.id;
                      return (
                        <View
                          key={member.id}
                          style={[
                            styles.memberItem,
                            index === visibleMembers.length - 1 &&
                              styles.memberItemLast,
                          ]}
                        >
                          {avatar ? (
                            <Image
                              source={{ uri: avatar }}
                              style={styles.avatar}
                            />
                          ) : (
                            <View
                              style={[styles.avatar, styles.avatarFallback]}
                            >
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
                              {member.isOnline && (
                                <View style={styles.onlineDot} />
                              )}
                            </View>
                            <Text
                              style={[
                                styles.memberRole,
                                member.role === "OWNER" &&
                                  styles.memberRoleOwner,
                                member.role === "ADMIN" &&
                                  styles.memberRoleAdmin,
                              ]}
                              numberOfLines={1}
                            >
                              {getRoleLabel(member.role)}
                            </Text>
                            <Text style={styles.memberMeta} numberOfLines={1}>
                              {member.studentId || "Sinh viên UPT"}
                              {member.className
                                ? `  ·  ${member.className}`
                                : ""}
                            </Text>
                          </View>
                          {isOwner && member.role !== "OWNER" ? (
                            <TouchableOpacity
                              style={styles.memberAction}
                              disabled={busy}
                              onPress={() => setMemberMenu(member)}
                              accessibilityLabel={`Quản lý ${member.fullName}`}
                            >
                              {isBusy ? (
                                <ActivityIndicator
                                  size="small"
                                  color={UPT.navy}
                                />
                              ) : (
                                <Ionicons
                                  name="ellipsis-horizontal"
                                  size={20}
                                  color={UPT.navy}
                                />
                              )}
                            </TouchableOpacity>
                          ) : (
                            <View style={styles.memberAction}>
                              <Ionicons
                                name={
                                  member.role === "OWNER"
                                    ? "ribbon"
                                    : "shield-checkmark-outline"
                                }
                                size={18}
                                color={
                                  member.role === "OWNER" ? "#BD8A26" : UPT.jade
                                }
                              />
                            </View>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>

                {isOwner && (
                  <View style={styles.dangerCard}>
                    <View style={styles.dangerHeading}>
                      <View style={styles.dangerIcon}>
                        <Ionicons
                          name="warning-outline"
                          size={21}
                          color={UPT.red}
                        />
                      </View>
                      <View style={styles.dangerHeadingBody}>
                        <Text style={styles.dangerTitle}>
                          Khu vực nguy hiểm
                        </Text>
                        <Text style={styles.dangerSubtitle}>
                          Thao tác không thể hoàn tác
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.dangerDescription}>
                      Xóa CLB sẽ xóa dữ liệu của câu lạc bộ, các bài viết và
                      nhóm chat liên quan.
                    </Text>
                    <TouchableOpacity
                      style={styles.deleteButton}
                      disabled={busy}
                      onPress={() => setConfirmation({ kind: "DELETE" })}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={UPT.red}
                      />
                      <Text style={styles.deleteButtonText}>
                        Xóa câu lạc bộ
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.footer}>
                  <View style={styles.footerDot} />
                  <Text style={styles.footerText}>UPT LIFE / CAMPUS HUB</Text>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>

            {/* Chung một Modal cho menu thành viên và xác nhận, tránh 2 Modal chồng nhau trên Android. */}
            <Modal
              transparent
              visible={memberMenu !== null || confirmation !== null}
              animationType="slide"
              onRequestClose={closeSheet}
            >
              <View style={styles.modalRoot}>
                <Pressable style={styles.modalBackdrop} onPress={closeSheet} />
                <SafeAreaView style={styles.sheet} edges={["bottom"]}>
                  <View style={styles.sheetHandle} />
                  {confirmation ? (
                    <>
                      <View
                        style={[
                          styles.sheetMainIcon,
                          styles.sheetMainIconDanger,
                        ]}
                      >
                        <Ionicons
                          name={
                            confirmation.kind === "TRANSFER"
                              ? "ribbon-outline"
                              : "warning-outline"
                          }
                          size={25}
                          color={UPT.red}
                        />
                      </View>
                      <Text style={styles.sheetTitle}>
                        {confirmation.kind === "DELETE"
                          ? "Xóa câu lạc bộ?"
                          : confirmation.kind === "TRANSFER"
                            ? "Chuyển quyền Chủ nhiệm?"
                            : "Xóa thành viên khỏi CLB?"}
                      </Text>
                      <Text style={styles.sheetDescription}>
                        {confirmation.kind === "DELETE"
                          ? `Bạn có chắc muốn xóa “${club.name}”? CLB, thành viên, nhóm chat và bài viết liên quan sẽ bị xóa. Không thể hoàn tác.`
                          : confirmation.kind === "TRANSFER"
                            ? `Chuyển quyền Chủ nhiệm cho ${confirmation.member.fullName}? Sau đó bạn sẽ trở thành Phó chủ nhiệm / Quản trị viên.`
                            : `Xóa ${confirmation.member.fullName} khỏi CLB? Người này cũng sẽ rời nhóm chat CLB.`}
                      </Text>
                      <TouchableOpacity
                        style={styles.confirmButton}
                        disabled={busy}
                        onPress={() => void executeConfirmation()}
                      >
                        {busy ? (
                          <ActivityIndicator size="small" color={UPT.white} />
                        ) : (
                          <Ionicons
                            name={
                              confirmation.kind === "TRANSFER"
                                ? "swap-horizontal-outline"
                                : "trash-outline"
                            }
                            size={18}
                            color={UPT.white}
                          />
                        )}
                        <Text style={styles.confirmButtonText}>
                          {busy
                            ? "Đang xử lý..."
                            : confirmation.kind === "DELETE"
                              ? "Xóa CLB"
                              : confirmation.kind === "TRANSFER"
                                ? "Chuyển quyền"
                                : "Xóa thành viên"}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : memberMenu ? (
                    <>
                      <Text style={styles.sheetEyebrow}>
                        QUẢN LÝ THÀNH VIÊN
                      </Text>
                      <Text style={styles.sheetTitle}>
                        {memberMenu.fullName}
                      </Text>
                      <Text style={styles.sheetMemberRole}>
                        {getRoleLabel(memberMenu.role)}
                      </Text>
                      <View style={styles.sheetMenuList}>
                        <TouchableOpacity
                          style={styles.sheetMenuItem}
                          onPress={() => {
                            const member = memberMenu;
                            setMemberMenu(null);
                            router.push(`/students/${member.id}` as any);
                          }}
                        >
                          <View style={styles.sheetMenuIcon}>
                            <Ionicons
                              name="person-outline"
                              size={19}
                              color={UPT.navy}
                            />
                          </View>
                          <Text style={styles.sheetMenuText}>
                            Xem hồ sơ sinh viên
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={17}
                            color={UPT.muted}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.sheetMenuItem}
                          disabled={busy}
                          onPress={() => {
                            const member = memberMenu;
                            setMemberMenu(null);
                            void changeMemberRole(
                              member,
                              member.role === "ADMIN" ? "MEMBER" : "ADMIN",
                            );
                          }}
                        >
                          <View style={styles.sheetMenuIcon}>
                            <Ionicons
                              name={
                                memberMenu.role === "ADMIN"
                                  ? "person-outline"
                                  : "shield-checkmark-outline"
                              }
                              size={19}
                              color={UPT.navy}
                            />
                          </View>
                          <Text style={styles.sheetMenuText}>
                            {memberMenu.role === "ADMIN"
                              ? "Chuyển về Thành viên"
                              : "Bổ nhiệm Phó chủ nhiệm / Quản trị viên"}
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={17}
                            color={UPT.muted}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.sheetMenuItem}
                          onPress={() => {
                            const member = memberMenu;
                            setMemberMenu(null);
                            setConfirmation({ kind: "TRANSFER", member });
                          }}
                        >
                          <View
                            style={[
                              styles.sheetMenuIcon,
                              styles.sheetMenuIconGold,
                            ]}
                          >
                            <Ionicons
                              name="ribbon-outline"
                              size={19}
                              color="#996C22"
                            />
                          </View>
                          <Text style={styles.sheetMenuText}>
                            Chuyển quyền Chủ nhiệm
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={17}
                            color={UPT.muted}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.sheetMenuItem,
                            styles.sheetMenuItemLast,
                          ]}
                          onPress={() => {
                            const member = memberMenu;
                            setMemberMenu(null);
                            setConfirmation({ kind: "REMOVE", member });
                          }}
                        >
                          <View
                            style={[
                              styles.sheetMenuIcon,
                              styles.sheetMenuIconDanger,
                            ]}
                          >
                            <Ionicons
                              name="person-remove-outline"
                              size={19}
                              color={UPT.red}
                            />
                          </View>
                          <Text
                            style={[
                              styles.sheetMenuText,
                              styles.sheetMenuTextDanger,
                            ]}
                          >
                            Xóa khỏi câu lạc bộ
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={17}
                            color={UPT.red}
                          />
                        </TouchableOpacity>
                      </View>
                    </>
                  ) : null}
                  <TouchableOpacity
                    style={styles.sheetCancelButton}
                    onPress={closeSheet}
                    disabled={busy}
                  >
                    <Text style={styles.sheetCancelText}>Hủy</Text>
                  </TouchableOpacity>
                </SafeAreaView>
              </View>
            </Modal>
          </>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  keyboard: { flex: 1 },
  header: {
    minHeight: 66,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
  },
  headerButton: {
    width: 42,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  headerTitle: { fontSize: 16, fontWeight: "900", color: UPT.white },
  headerSubtitle: {
    marginTop: 4,
    fontSize: 9,
    letterSpacing: 1.1,
    fontWeight: "800",
    color: UPT.mint,
  },
  headerBadge: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 45 },
  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 26,
  },
  loadingText: { marginTop: 13, fontSize: 12, color: UPT.muted },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  emptyTitle: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: "900",
    color: UPT.ink,
    textAlign: "center",
  },
  emptyDescription: {
    marginTop: 7,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    color: UPT.muted,
  },
  retryButton: {
    marginTop: 19,
    height: 44,
    paddingHorizontal: 17,
    borderRadius: 12,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  retryText: { fontSize: 12, fontWeight: "800", color: UPT.white },
  backLink: { marginTop: 16, padding: 8 },
  backLinkText: { fontSize: 12, color: UPT.navy, fontWeight: "800" },
  hero: { padding: 17, borderRadius: 20, backgroundColor: UPT.navy },
  heroEyebrow: { flexDirection: "row", alignItems: "center", marginBottom: 13 },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 8,
  },
  heroEyebrowText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: UPT.mint,
  },
  heroMain: { flexDirection: "row", alignItems: "center" },
  heroClubIcon: {
    width: 57,
    height: 57,
    borderRadius: 18,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  heroInfo: { flex: 1 },
  heroName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "900",
    color: UPT.white,
  },
  heroShortName: { fontSize: 11, color: "#D2E6E7", marginTop: 4 },
  heroBottom: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 17,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.20)",
  },
  heroRolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.13)",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  heroRoleText: { fontSize: 10, fontWeight: "800", color: UPT.white },
  heroMetric: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroMetricText: { fontSize: 11, fontWeight: "700", color: UPT.white },
  errorNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 12,
    padding: 11,
    borderRadius: 13,
    backgroundColor: "#FFF5D9",
  },
  errorNoticeText: { flex: 1, fontSize: 11, lineHeight: 16, color: "#7E581E" },
  permissionNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 12,
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: "#EAF6F1",
  },
  permissionNoteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    color: UPT.navySoft,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 24,
    marginBottom: 11,
  },
  sectionHeadingIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#E4F4EE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  sectionHeadingBody: { flex: 1, paddingRight: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  sectionSubtitle: { marginTop: 2, fontSize: 11, color: UPT.muted },
  editButton: {
    height: 35,
    paddingHorizontal: 12,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: UPT.mint,
  },
  editButtonText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
  cancelEditButton: {
    height: 35,
    paddingHorizontal: 13,
    borderRadius: 11,
    justifyContent: "center",
    backgroundColor: UPT.mist,
  },
  cancelEditText: { fontSize: 11, color: UPT.navy, fontWeight: "800" },
  editCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  field: { marginBottom: 15 },
  fieldLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 7,
  },
  fieldLabel: { fontSize: 12, fontWeight: "800", color: UPT.ink },
  fieldCounter: { fontSize: 10, fontWeight: "700", color: UPT.muted },
  input: {
    minHeight: 48,
    paddingHorizontal: 13,
    backgroundColor: "#FAFCFB",
    borderRadius: 12,
    borderColor: UPT.border,
    borderWidth: 1,
    fontSize: 13,
    color: UPT.ink,
  },
  inputMultiline: {
    minHeight: 95,
    paddingTop: 12,
    paddingBottom: 12,
    lineHeight: 19,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 8,
    color: UPT.ink,
  },
  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  categoryChip: {
    minHeight: 36,
    borderRadius: 20,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: UPT.border,
    backgroundColor: UPT.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  categoryChipActive: { borderColor: UPT.navy, backgroundColor: UPT.navy },
  categoryChipText: { color: UPT.navySoft, fontWeight: "700", fontSize: 11 },
  categoryChipTextActive: { color: UPT.white },
  saveButton: {
    minHeight: 47,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: UPT.jade,
    marginTop: 2,
  },
  disabledButton: { opacity: 0.58 },
  saveButtonText: { fontSize: 13, fontWeight: "900", color: UPT.white },
  infoCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  infoRow: {
    flexDirection: "row",
    paddingVertical: 12,
    alignItems: "flex-start",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: UPT.border,
  },
  infoRowLast: { borderBottomWidth: 0 },
  infoIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
    marginRight: 11,
  },
  infoBody: { flex: 1, paddingTop: 2 },
  infoLabel: { fontSize: 10, color: UPT.muted },
  infoValue: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
    color: UPT.ink,
    marginTop: 3,
  },
  memberSearchBox: {
    minHeight: 48,
    backgroundColor: UPT.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    marginBottom: 10,
  },
  memberSearchInput: {
    flex: 1,
    marginHorizontal: 9,
    fontSize: 12,
    color: UPT.ink,
  },
  memberCard: {
    borderRadius: 18,
    backgroundColor: UPT.white,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  memberItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    minHeight: 76,
    borderBottomColor: UPT.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberItemLast: { borderBottomWidth: 0 },
  avatar: { width: 48, height: 48, borderRadius: 15 },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  avatarText: { fontSize: 14, color: UPT.navy, fontWeight: "900" },
  memberInfo: { flex: 1, marginLeft: 10, paddingRight: 3 },
  memberNameRow: { flexDirection: "row", alignItems: "center" },
  memberName: {
    fontSize: 12,
    fontWeight: "900",
    color: UPT.ink,
    flexShrink: 1,
  },
  onlineDot: {
    width: 7,
    height: 7,
    backgroundColor: "#35B985",
    borderRadius: 4,
    marginLeft: 6,
  },
  memberRole: {
    fontSize: 10,
    fontWeight: "800",
    marginTop: 4,
    color: UPT.muted,
  },
  memberRoleOwner: { color: "#996C22" },
  memberRoleAdmin: { color: UPT.jade },
  memberMeta: { fontSize: 10, color: UPT.muted, marginTop: 4 },
  memberAction: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyMembers: {
    paddingHorizontal: 16,
    paddingVertical: 33,
    alignItems: "center",
  },
  emptyMembersTitle: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: "800",
    color: UPT.ink,
  },
  emptyMembersText: {
    marginTop: 5,
    fontSize: 11,
    color: UPT.muted,
    textAlign: "center",
  },
  dangerCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    padding: 15,
    marginTop: 24,
    borderColor: "#F0D3D6",
    borderWidth: 1,
  },
  dangerHeading: { flexDirection: "row", alignItems: "center" },
  dangerIcon: {
    width: 41,
    height: 41,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF0F0",
    marginRight: 10,
  },
  dangerHeadingBody: { flex: 1 },
  dangerTitle: { fontSize: 13, fontWeight: "900", color: UPT.red },
  dangerSubtitle: { fontSize: 10, color: UPT.muted, marginTop: 3 },
  dangerDescription: {
    fontSize: 11,
    lineHeight: 17,
    color: UPT.muted,
    marginTop: 12,
  },
  deleteButton: {
    minHeight: 45,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#F0D3D6",
    marginTop: 14,
    backgroundColor: "#FFF7F7",
  },
  deleteButtonText: { fontSize: 12, fontWeight: "800", color: UPT.red },
  footer: {
    marginTop: 27,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  footerDot: {
    width: 7,
    height: 7,
    backgroundColor: UPT.gold,
    borderRadius: 4,
  },
  footerText: {
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: "800",
    color: UPT.navySoft,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10,25,38,0.48)",
  },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 11,
    paddingBottom: 13,
    backgroundColor: UPT.white,
  },
  sheetHandle: {
    width: 43,
    height: 5,
    borderRadius: 3,
    alignSelf: "center",
    backgroundColor: "#D9E1E4",
    marginBottom: 17,
  },
  sheetMainIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
  },
  sheetMainIconDanger: { backgroundColor: "#FFF0F0" },
  sheetEyebrow: {
    color: UPT.jade,
    textAlign: "center",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  sheetTitle: {
    textAlign: "center",
    color: UPT.ink,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 23,
    marginTop: 10,
  },
  sheetMemberRole: {
    fontSize: 11,
    color: UPT.muted,
    textAlign: "center",
    marginTop: 5,
  },
  sheetDescription: {
    textAlign: "center",
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 10,
    marginBottom: 18,
  },
  sheetMenuList: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: UPT.border,
    backgroundColor: UPT.white,
    marginTop: 17,
    paddingHorizontal: 12,
  },
  sheetMenuItem: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomColor: UPT.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetMenuItemLast: { borderBottomWidth: 0 },
  sheetMenuIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.mist,
  },
  sheetMenuIconGold: { backgroundColor: "#FFF5D9" },
  sheetMenuIconDanger: { backgroundColor: "#FFF0F0" },
  sheetMenuText: { fontSize: 12, fontWeight: "700", color: UPT.ink, flex: 1 },
  sheetMenuTextDanger: { color: UPT.red },
  confirmButton: {
    marginTop: 4,
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: UPT.red,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  confirmButtonText: { fontWeight: "900", fontSize: 13, color: UPT.white },
  sheetCancelButton: {
    marginTop: 8,
    minHeight: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
  },
  sheetCancelText: { fontSize: 12, fontWeight: "800", color: UPT.navy },
});
