import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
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
import {
  API_URL,
  type Connection,
  createConversation,
  deleteConnection,
  getConnections,
  getStudents,
  sendConnection,
  updateConnection,
} from "../../services/api";
import { getCurrentUserId } from "../../services/auth";

// Cùng bộ nhận diện với Home / Thông báo / Tạo bài viết của UPT Life.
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
  redLight: "#FFF0F0",
};

const MAJOR_FILTERS = [
  "Tất cả",
  "CNTT",
  "Kinh tế",
  "Thiết kế",
  "Ngoại ngữ",
] as const;
type MajorFilter = (typeof MAJOR_FILTERS)[number];
type FriendTab = "FRIENDS" | "DISCOVER";

type Student = {
  id: number;
  name: string;
  major: string;
  className: string;
  initials: string;
  avatarBg: string;
  avatarFg: string;
  avatarUrl: string | null;
  online: boolean;
};

const AVATAR_TONES = [
  { bg: "#E0E7FF", fg: "#4338CA" },
  { bg: "#DDF4ED", fg: "#147765" },
  { bg: "#FFEFD2", fg: "#9D631A" },
  { bg: "#FCE7F3", fg: "#9D2861" },
  { bg: "#E8E9FB", fg: "#5552A5" },
  { bg: "#DFF4F8", fg: "#176C80" },
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getAvatarUrl(path: string) {
  return path.startsWith("http://") || path.startsWith("https://")
    ? path
    : `${API_URL}${path}`;
}

function matchesMajor(major: string, filter: MajorFilter) {
  if (filter === "Tất cả") return true;
  const value = major.toLocaleLowerCase("vi-VN");
  if (filter === "CNTT") {
    return (
      value.includes("công nghệ thông tin") ||
      value.includes("kỹ thuật phần mềm")
    );
  }
  if (filter === "Kinh tế") {
    return ["kinh doanh", "kinh tế", "kế toán", "tài chính", "quản trị"].some(
      (item) => value.includes(item),
    );
  }
  if (filter === "Thiết kế") return value.includes("thiết kế");
  return value.includes("ngôn ngữ") || value.includes("ngoại ngữ");
}

export default function StudentsScreen() {
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<MajorFilter>("Tất cả");
  const [friendTab, setFriendTab] = useState<FriendTab>("DISCOVER");
  const [sortAscending, setSortAscending] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectingId, setConnectingId] = useState<number | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<Student | null>(null);

  const loadData = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }
      setCurrentUserId(userId);

      const [studentData, connectionData] = await Promise.all([
        getStudents(),
        getConnections(userId),
      ]);

      const mapped: Student[] = studentData
        .filter((student) => student.id !== userId)
        .map((student, index) => {
          const tone = AVATAR_TONES[index % AVATAR_TONES.length];
          return {
            id: student.id,
            name: student.fullName,
            major: student.major || "Chưa cập nhật ngành học",
            className: student.className || "Chưa cập nhật lớp",
            initials: getInitials(student.fullName),
            avatarBg: tone.bg,
            avatarFg: tone.fg,
            avatarUrl: student.avatarUrl ?? null,
            online: Boolean(student.isOnline),
          };
        });

      setStudents(mapped);
      setConnections(connectionData);
    } catch (error) {
      console.error("Load students error:", error);
      // Không bật Alert liên tục trong lúc tự đồng bộ mỗi 3 giây.
      if (showLoading) Alert.alert("Lỗi", "Không thể tải dữ liệu sinh viên.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData(true);
      const interval = setInterval(() => void loadData(false), 3000);
      return () => clearInterval(interval);
    }, [loadData]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData(false);
    } finally {
      setRefreshing(false);
    }
  };

  const getConnection = (studentId: number) =>
    connections.find((connection) => connection.user.id === studentId);

  // Chỉ xem ACCEPTED là đã kết bạn. Lời mời PENDING vẫn thuộc mục
  // "Chưa kết bạn" để người dùng có thể chấp nhận hoặc gỡ lời mời.
  const friendIds = useMemo(
    () =>
      new Set(
        connections
          .filter((connection) => connection.status === "ACCEPTED")
          .map((connection) => connection.user.id),
      ),
    [connections],
  );

  const friendCount = useMemo(
    () => students.filter((student) => friendIds.has(student.id)).length,
    [students, friendIds],
  );
  const notFriendCount = students.length - friendCount;

  const filteredStudents = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("vi-VN");
    return students
      .filter((student) => {
        const matchesTab =
          friendTab === "FRIENDS"
            ? friendIds.has(student.id)
            : !friendIds.has(student.id);
        const matchesSearch =
          student.name.toLocaleLowerCase("vi-VN").includes(keyword) ||
          student.major.toLocaleLowerCase("vi-VN").includes(keyword) ||
          student.className.toLocaleLowerCase("vi-VN").includes(keyword);
        return (
          matchesTab &&
          matchesSearch &&
          matchesMajor(student.major, selectedFilter)
        );
      })
      .sort((a, b) => {
        // Ưu tiên lời mời nhận được, rồi lời mời đã gửi trong mục chưa kết bạn.
        if (friendTab === "DISCOVER") {
          const rank = (id: number) => {
            const item = connections.find(
              (connection) => connection.user.id === id,
            );
            if (item?.status === "PENDING" && item.receiverId === currentUserId)
              return 0;
            if (item?.status === "PENDING" && item.senderId === currentUserId)
              return 1;
            return 2;
          };
          const priority = rank(a.id) - rank(b.id);
          if (priority !== 0) return priority;
        }
        return sortAscending
          ? a.name.localeCompare(b.name, "vi")
          : b.name.localeCompare(a.name, "vi");
      });
  }, [
    students,
    friendIds,
    friendTab,
    connections,
    currentUserId,
    search,
    selectedFilter,
    sortAscending,
  ]);

  const handleConnect = async (studentId: number) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }
    const connection = getConnection(studentId);
    if (connection?.status === "ACCEPTED") {
      setSelectedFriend(students.find((item) => item.id === studentId) ?? null);
      return;
    }
    if (connection?.status === "PENDING") {
      Alert.alert("Lời mời kết nối", "Lời mời kết nối này đang được xử lý.");
      return;
    }
    try {
      setConnectingId(studentId);
      await sendConnection(studentId, currentUserId);
      await loadData(false);
      Alert.alert("Đã gửi lời mời", "Lời mời kết nối đã được gửi thành công.");
    } catch (error) {
      console.error("Connect error:", error);
      Alert.alert(
        "Không thể kết nối",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setConnectingId(null);
    }
  };

  const handleAccept = async (connection: Connection) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }
    try {
      setConnectingId(connection.user.id);
      await updateConnection(connection.id, "ACCEPTED", currentUserId);
      setConnections((current) =>
        current.map((item) =>
          item.id === connection.id ? { ...item, status: "ACCEPTED" } : item,
        ),
      );
      Alert.alert("Đã kết nối", "Hai bạn đã trở thành bạn bè trên UPT Life.");
    } catch (error) {
      console.error("Accept connection error:", error);
      Alert.alert(
        "Lỗi",
        error instanceof Error ? error.message : "Không thể chấp nhận lời mời.",
      );
    } finally {
      setConnectingId(null);
    }
  };

  const handleRemoveInvitation = (connection: Connection) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }
    Alert.alert(
      "Gỡ lời mời",
      `Gỡ lời mời kết nối với ${connection.user.fullName}?`,
      [
        { text: "Không", style: "cancel" },
        {
          text: "Gỡ lời mời",
          style: "destructive",
          onPress: async () => {
            try {
              setConnectingId(connection.user.id);
              await deleteConnection(connection.id, currentUserId);
              setConnections((current) =>
                current.filter((item) => item.id !== connection.id),
              );
            } catch (error) {
              console.error("Remove invitation error:", error);
              Alert.alert(
                "Lỗi",
                error instanceof Error
                  ? error.message
                  : "Không thể gỡ lời mời.",
              );
            } finally {
              setConnectingId(null);
            }
          },
        },
      ],
    );
  };

  const handleUnfriend = (connection: Connection) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }
    Alert.alert(
      "Hủy kết bạn",
      `Bạn có chắc muốn hủy kết bạn với ${connection.user.fullName}?`,
      [
        { text: "Không", style: "cancel" },
        {
          text: "Hủy kết bạn",
          style: "destructive",
          onPress: async () => {
            try {
              setConnectingId(connection.user.id);
              await deleteConnection(connection.id, currentUserId);
              setConnections((current) =>
                current.filter((item) => item.id !== connection.id),
              );
              Alert.alert(
                "Đã hủy kết bạn",
                "Lịch sử tin nhắn vẫn được giữ nguyên.",
              );
            } catch (error) {
              console.error("Unfriend error:", error);
              Alert.alert(
                "Lỗi",
                error instanceof Error
                  ? error.message
                  : "Không thể hủy kết bạn.",
              );
            } finally {
              setConnectingId(null);
            }
          },
        },
      ],
    );
  };

  const handleMessage = async (studentId: number) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }
    try {
      setConnectingId(studentId);
      const conversation = await createConversation(studentId, currentUserId);
      router.push({
        pathname: "/chat/[id]",
        params: { id: String(conversation.id) },
      });
    } catch (error) {
      console.error("Open chat error:", error);
      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể mở cuộc trò chuyện.",
      );
    } finally {
      setConnectingId(null);
    }
  };

  const handleAction = (student: Student, connection?: Connection) => {
    if (!connection) {
      void handleConnect(student.id);
      return;
    }
    if (connection.status === "PENDING") {
      if (connection.receiverId === currentUserId)
        void handleAccept(connection);
      else handleRemoveInvitation(connection);
      return;
    }
    if (connection.status === "ACCEPTED") {
      setSelectedFriend(student);
      return;
    }
    // Với trạng thái kết nối khác, vẫn để nút Kết nối có phản hồi.
    void handleConnect(student.id);
  };

  const renderStudent = (student: Student) => {
    const connection = getConnection(student.id);
    const status = connection?.status;
    const busy = connectingId === student.id;
    const isFriend = status === "ACCEPTED";
    const incoming =
      status === "PENDING" && connection?.receiverId === currentUserId;
    const outgoing =
      status === "PENDING" && connection?.senderId === currentUserId;

    const actionLabel = isFriend
      ? "Bạn bè"
      : incoming
        ? "Chấp nhận"
        : outgoing
          ? "Gỡ lời mời"
          : "Kết nối";
    const actionIcon: keyof typeof Ionicons.glyphMap = isFriend
      ? "checkmark-circle-outline"
      : incoming
        ? "checkmark-outline"
        : outgoing
          ? "close-circle-outline"
          : "person-add-outline";
    const actionColor = outgoing ? UPT.red : isFriend ? UPT.jade : UPT.white;

    const openProfile = () =>
      router.push({
        pathname: "/students/[id]",
        params: { id: String(student.id) },
      });

    return (
      <View key={student.id} style={styles.studentCard}>
        <View style={styles.cardTop}>
          <TouchableOpacity
            onPress={openProfile}
            activeOpacity={0.75}
            style={[styles.avatarWrap, { backgroundColor: student.avatarBg }]}
            accessibilityLabel={`Xem hồ sơ ${student.name}`}
          >
            {student.avatarUrl ? (
              <Image
                source={{ uri: getAvatarUrl(student.avatarUrl) }}
                style={styles.avatarImage}
              />
            ) : (
              <Text style={[styles.avatarText, { color: student.avatarFg }]}>
                {student.initials}
              </Text>
            )}
            {student.online && <View style={styles.onlineDot} />}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={openProfile}
            activeOpacity={0.75}
            style={styles.studentInfo}
          >
            <Text style={styles.studentName} numberOfLines={1}>
              {student.name}
            </Text>
            <Text style={styles.studentMajor} numberOfLines={1}>
              {student.major}
            </Text>
            <View style={styles.classRow}>
              <Ionicons name="school-outline" color={UPT.muted} size={14} />
              <Text style={styles.classText} numberOfLines={1}>
                {student.className}
              </Text>
            </View>
            {(isFriend || incoming || outgoing) && (
              <View
                style={[
                  styles.studentStatusPill,
                  incoming && styles.studentStatusIncoming,
                ]}
              >
                <Ionicons
                  name={
                    isFriend
                      ? "checkmark-circle"
                      : incoming
                        ? "mail-unread-outline"
                        : "time-outline"
                  }
                  size={12}
                  color={incoming ? UPT.navy : UPT.jade}
                />
                <Text
                  style={[
                    styles.studentStatusText,
                    incoming && styles.studentStatusIncomingText,
                  ]}
                >
                  {isFriend
                    ? "Đã kết bạn"
                    : incoming
                      ? "Có lời mời kết bạn"
                      : "Đang chờ phản hồi"}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.cardDivider} />
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.messageButton}
            activeOpacity={0.8}
            disabled={busy}
            onPress={() => void handleMessage(student.id)}
            accessibilityLabel={`Nhắn tin với ${student.name}`}
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              color={UPT.navy}
              size={18}
            />
            <Text style={styles.messageButtonText}>Nhắn tin</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.connectionButton,
              (isFriend || outgoing) && styles.connectionButtonSoft,
            ]}
            activeOpacity={0.8}
            disabled={busy}
            onPress={() => handleAction(student, connection)}
            accessibilityLabel={`${actionLabel} ${student.name}`}
          >
            {busy ? (
              <ActivityIndicator
                color={isFriend || outgoing ? UPT.navy : UPT.white}
                size="small"
              />
            ) : (
              <>
                <Ionicons name={actionIcon} size={18} color={actionColor} />
                <Text
                  style={[
                    styles.connectionButtonText,
                    (isFriend || outgoing) && styles.connectionButtonTextSoft,
                    outgoing && styles.connectionButtonTextDanger,
                  ]}
                  numberOfLines={1}
                >
                  {actionLabel}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const activeFriendConnection = selectedFriend
    ? getConnection(selectedFriend.id)
    : undefined;

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.topbar}>
        <View style={styles.brandBlock}>
          <View style={styles.brandDot} />
          <View>
            <Text style={styles.topbarTitle}>
              Sinh viên<Text style={styles.titleDot}>.</Text>
            </Text>
            <Text style={styles.topbarCaption}>
              UPT LIFE · CAMPUS CONNECTION
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={() => void loadData(true)}
          activeOpacity={0.75}
          accessibilityLabel="Làm mới danh sách sinh viên"
        >
          <Ionicons name="refresh-outline" size={21} color={UPT.navy} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[UPT.jade]}
            tintColor={UPT.jade}
          />
        }
      >
        {/* Banner vừa phải, không dùng overflow/elevation để tránh lỗi Android che nội dung. */}
        <View style={styles.hero}>
          <View style={styles.heroEyebrow}>
            <Ionicons name="people-outline" size={13} color={UPT.gold} />
            <Text style={styles.heroEyebrowText}>CỘNG ĐỒNG SINH VIÊN UPT</Text>
          </View>
          <Text style={styles.heroTitle}>Gặp gỡ. Kết nối. Cùng tiến xa.</Text>
          <Text style={styles.heroSubtitle}>
            Tìm người bạn đồng hành ngay tại ngôi trường của bạn.
          </Text>
          <View style={styles.heroStatistics}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatNumber}>
                {loading ? "—" : students.length}
              </Text>
              <Text style={styles.heroStatLabel}>Sinh viên khác</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatNumber}>
                {loading ? "—" : friendCount}
              </Text>
              <Text style={styles.heroStatLabel}>Bạn bè của bạn</Text>
            </View>
          </View>
        </View>

        <View style={styles.searchCard}>
          <Ionicons name="search-outline" size={21} color={UPT.jade} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm theo tên, ngành học hoặc lớp..."
            placeholderTextColor={UPT.muted}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Tìm kiếm sinh viên"
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch("")}
              accessibilityLabel="Xóa từ khóa tìm kiếm"
            >
              <Ionicons name="close-circle" size={20} color={UPT.muted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.eyebrow}>KHÁM PHÁ THEO NGÀNH</Text>
          <View style={styles.sectionRule} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          keyboardShouldPersistTaps="handled"
        >
          {MAJOR_FILTERS.map((filter) => {
            const active = selectedFilter === filter;
            return (
              <TouchableOpacity
                key={filter}
                activeOpacity={0.8}
                onPress={() => setSelectedFilter(filter)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                {filter === "Tất cả" && (
                  <Ionicons
                    name="grid-outline"
                    size={15}
                    color={active ? UPT.white : UPT.muted}
                  />
                )}
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {filter}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Tách danh sách bạn bè và sinh viên chưa kết bạn. */}
        <View style={styles.friendTabs}>
          <TouchableOpacity
            style={[
              styles.friendTabButton,
              friendTab === "FRIENDS" && styles.friendTabButtonActive,
            ]}
            activeOpacity={0.82}
            onPress={() => setFriendTab("FRIENDS")}
            accessibilityRole="tab"
            accessibilityState={{ selected: friendTab === "FRIENDS" }}
            accessibilityLabel={`Đã kết bạn, ${friendCount} sinh viên`}
          >
            <Ionicons
              name={friendTab === "FRIENDS" ? "people" : "people-outline"}
              size={17}
              color={friendTab === "FRIENDS" ? UPT.white : UPT.navy}
            />
            <Text
              style={[
                styles.friendTabText,
                friendTab === "FRIENDS" && styles.friendTabTextActive,
              ]}
            >
              Đã kết bạn
            </Text>
            <View
              style={[
                styles.friendTabCount,
                friendTab === "FRIENDS" && styles.friendTabCountActive,
              ]}
            >
              <Text
                style={[
                  styles.friendTabCountText,
                  friendTab === "FRIENDS" && styles.friendTabCountTextActive,
                ]}
              >
                {loading ? "—" : friendCount}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.friendTabButton,
              friendTab === "DISCOVER" && styles.friendTabButtonActive,
            ]}
            activeOpacity={0.82}
            onPress={() => setFriendTab("DISCOVER")}
            accessibilityRole="tab"
            accessibilityState={{ selected: friendTab === "DISCOVER" }}
            accessibilityLabel={`Chưa kết bạn, ${notFriendCount} sinh viên`}
          >
            <Ionicons
              name={
                friendTab === "DISCOVER" ? "person-add" : "person-add-outline"
              }
              size={17}
              color={friendTab === "DISCOVER" ? UPT.white : UPT.navy}
            />
            <Text
              style={[
                styles.friendTabText,
                friendTab === "DISCOVER" && styles.friendTabTextActive,
              ]}
            >
              Chưa kết bạn
            </Text>
            <View
              style={[
                styles.friendTabCount,
                friendTab === "DISCOVER" && styles.friendTabCountActive,
              ]}
            >
              <Text
                style={[
                  styles.friendTabCountText,
                  friendTab === "DISCOVER" && styles.friendTabCountTextActive,
                ]}
              >
                {loading ? "—" : notFriendCount}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.resultsHeader}>
          <View>
            <Text style={styles.resultsTitle}>
              {friendTab === "FRIENDS" ? "Bạn bè UPT" : "Khám phá bạn mới"}
              <Text style={styles.titleDot}>.</Text>
            </Text>
            <Text style={styles.resultsSubtitle}>
              {loading
                ? "Đang tải sinh viên..."
                : `${filteredStudents.length} sinh viên phù hợp`}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.sortButton}
            onPress={() => setSortAscending((value) => !value)}
            accessibilityLabel={`Đổi sắp xếp tên, hiện tại ${sortAscending ? "A đến Z" : "Z đến A"}`}
          >
            <Ionicons name="swap-vertical-outline" size={16} color={UPT.navy} />
            <Text style={styles.sortText}>
              {sortAscending ? "A – Z" : "Z – A"}
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.statusCard}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.statusText}>
              Đang kết nối với cộng đồng UPT...
            </Text>
          </View>
        ) : filteredStudents.length === 0 ? (
          <View style={styles.statusCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name={
                  friendTab === "FRIENDS"
                    ? "people-outline"
                    : "person-add-outline"
                }
                size={30}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.statusTitle}>
              {search.trim() || selectedFilter !== "Tất cả"
                ? "Không tìm thấy sinh viên phù hợp"
                : friendTab === "FRIENDS"
                  ? "Bạn chưa kết bạn với ai"
                  : "Không còn sinh viên chưa kết bạn"}
            </Text>
            <Text style={styles.statusText}>
              {search.trim() || selectedFilter !== "Tất cả"
                ? "Thử từ khóa hoặc nhóm ngành khác để tìm người phù hợp nhé."
                : friendTab === "FRIENDS"
                  ? "Hãy khám phá và kết nối với những người bạn mới tại UPT Life."
                  : "Bạn đã kết nối với tất cả sinh viên trong danh sách hiện tại."}
            </Text>
            {search.trim().length > 0 || selectedFilter !== "Tất cả" ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={() => {
                  setSearch("");
                  setSelectedFilter("Tất cả");
                }}
              >
                <Text style={styles.resetButtonText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            ) : friendTab === "FRIENDS" ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={() => setFriendTab("DISCOVER")}
              >
                <Text style={styles.resetButtonText}>Khám phá sinh viên</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          filteredStudents.map(renderStudent)
        )}

        <View style={styles.footer}>
          <Ionicons name="heart-outline" size={14} color={UPT.jade} />
          <Text style={styles.footerText}>
            Mỗi kết nối là một câu chuyện mới tại UPT
          </Text>
        </View>
      </ScrollView>

      {/* Menu người bạn: đồng bộ bottom sheet với menu dấu ba chấm ở Trang chủ. */}
      <Modal
        visible={selectedFriend !== null}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSelectedFriend(null)}
      >
        <View style={styles.sheetRoot}>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedFriend(null)}
          />
          <View style={styles.sheetPanel}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Bạn bè UPT Life</Text>
            <Text style={styles.sheetDescription}>{selectedFriend?.name}</Text>
            <TouchableOpacity
              style={styles.sheetAction}
              onPress={() => {
                const id = selectedFriend?.id;
                setSelectedFriend(null);
                if (id) void handleMessage(id);
              }}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={21}
                color={UPT.jade}
              />
              <Text style={styles.sheetActionText}>Nhắn tin</Text>
              <Ionicons name="chevron-forward" size={17} color={UPT.muted} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sheetAction}
              onPress={() => {
                setSelectedFriend(null);
                if (activeFriendConnection)
                  handleUnfriend(activeFriendConnection);
              }}
            >
              <Ionicons
                name="person-remove-outline"
                size={21}
                color={UPT.red}
              />
              <Text style={[styles.sheetActionText, styles.sheetDangerText]}>
                Hủy kết bạn
              </Text>
              <Ionicons name="chevron-forward" size={17} color={UPT.muted} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.sheetClose}
              onPress={() => setSelectedFriend(null)}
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
  topbar: {
    height: 76,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: UPT.white,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  brandBlock: { flexDirection: "row", alignItems: "center", flex: 1 },
  brandDot: {
    width: 9,
    height: 35,
    borderRadius: 5,
    backgroundColor: UPT.gold,
    marginRight: 12,
  },
  topbarTitle: {
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: -0.7,
    color: UPT.navy,
  },
  titleDot: { color: UPT.jade },
  topbarCaption: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: UPT.muted,
    marginTop: 3,
  },
  refreshButton: {
    width: 41,
    height: 41,
    borderRadius: 14,
    backgroundColor: UPT.mist,
    justifyContent: "center",
    alignItems: "center",
  },
  content: { paddingHorizontal: 15, paddingTop: 14, paddingBottom: 32 },
  hero: {
    borderRadius: 23,
    paddingHorizontal: 19,
    paddingTop: 17,
    paddingBottom: 18,
    backgroundColor: UPT.navy,
  },
  heroEyebrow: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: UPT.navySoft,
  },
  heroEyebrowText: {
    color: UPT.white,
    fontSize: 9,
    letterSpacing: 1.0,
    fontWeight: "900",
  },
  heroTitle: {
    color: UPT.white,
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 27,
    marginTop: 11,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: "#E2EBF2",
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 5,
  },
  heroStatistics: {
    flexDirection: "row",
    marginTop: 15,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: "#315D7E",
  },
  heroStat: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: 8 },
  heroStatNumber: { color: UPT.gold, fontSize: 21, fontWeight: "900" },
  heroStatLabel: {
    color: "#E2EBF2",
    fontSize: 10.5,
    fontWeight: "600",
    flexShrink: 1,
  },
  heroStatDivider: {
    width: 1,
    backgroundColor: "#315D7E",
    marginRight: 15,
    marginLeft: 5,
  },
  searchCard: {
    height: 54,
    marginTop: 15,
    backgroundColor: UPT.white,
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: UPT.border,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: UPT.ink,
    fontSize: 13,
    paddingVertical: 0,
    minWidth: 0,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 11,
    gap: 11,
  },
  eyebrow: {
    fontSize: 10,
    color: UPT.jade,
    fontWeight: "900",
    letterSpacing: 1.25,
  },
  sectionRule: { flex: 1, height: 1, backgroundColor: UPT.border },
  filterRow: { gap: 8, paddingRight: 7 },
  filterChip: {
    height: 38,
    backgroundColor: UPT.white,
    paddingHorizontal: 14,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  filterChipActive: { backgroundColor: UPT.navy, borderColor: UPT.navy },
  filterChipText: { fontSize: 12, fontWeight: "800", color: UPT.muted },
  filterChipTextActive: { color: UPT.white },
  friendTabs: {
    marginTop: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 5,
    borderRadius: 18,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  friendTabButton: {
    flex: 1,
    minWidth: 0,
    height: 48,
    paddingHorizontal: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 14,
  },
  friendTabButtonActive: { backgroundColor: UPT.navy },
  friendTabText: { color: UPT.navy, fontSize: 11.5, fontWeight: "800" },
  friendTabTextActive: { color: UPT.white },
  friendTabCount: {
    minWidth: 21,
    height: 21,
    paddingHorizontal: 5,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  friendTabCountActive: { backgroundColor: UPT.gold },
  friendTabCountText: { color: UPT.navy, fontWeight: "900", fontSize: 10.5 },
  friendTabCountTextActive: { color: UPT.navy },
  resultsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 19,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  resultsTitle: {
    fontSize: 23,
    color: UPT.ink,
    letterSpacing: -0.5,
    fontWeight: "900",
  },
  resultsSubtitle: { color: UPT.muted, fontSize: 11.5, marginTop: 4 },
  sortButton: {
    height: 37,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flexDirection: "row",
  },
  sortText: { fontSize: 11.5, fontWeight: "800", color: UPT.navy },
  studentCard: {
    backgroundColor: UPT.white,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 15,
    paddingBottom: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  cardTop: { flexDirection: "row", alignItems: "center" },
  avatarWrap: {
    width: 54,
    height: 54,
    borderRadius: 17,
    flexShrink: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: { width: 54, height: 54, borderRadius: 17 },
  avatarText: { fontSize: 17, fontWeight: "900" },
  onlineDot: {
    position: "absolute",
    bottom: -3,
    right: -3,
    height: 13,
    width: 13,
    backgroundColor: "#22A96E",
    borderRadius: 7,
    borderWidth: 2,
    borderColor: UPT.white,
  },
  studentInfo: { flex: 1, minWidth: 0, marginLeft: 12 },
  studentName: { color: UPT.ink, fontSize: 15, fontWeight: "900" },
  studentMajor: {
    color: UPT.jade,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  classRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
    gap: 5,
  },
  classText: { color: UPT.muted, fontSize: 11.5, flex: 1 },
  studentStatusPill: {
    alignSelf: "flex-start",
    marginTop: 7,
    backgroundColor: UPT.mint,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  studentStatusIncoming: { backgroundColor: "#FFF0C8" },
  studentStatusText: { color: UPT.jade, fontSize: 10, fontWeight: "800" },
  studentStatusIncomingText: { color: UPT.navy },
  cardDivider: { height: 1, backgroundColor: UPT.border, marginVertical: 12 },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  messageButton: {
    height: 40,
    flex: 1,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 7,
  },
  messageButtonText: { fontWeight: "800", color: UPT.navy, fontSize: 12 },
  connectionButton: {
    height: 40,
    flex: 1.1,
    borderRadius: 12,
    paddingHorizontal: 9,
    backgroundColor: UPT.jade,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  connectionButtonSoft: { backgroundColor: UPT.mint },
  connectionButtonText: { color: UPT.white, fontWeight: "800", fontSize: 12 },
  connectionButtonTextSoft: { color: UPT.jade },
  connectionButtonTextDanger: { color: UPT.red },
  statusCard: {
    backgroundColor: UPT.white,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: UPT.border,
    minHeight: 178,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  statusTitle: {
    color: UPT.ink,
    fontWeight: "900",
    fontSize: 16,
    textAlign: "center",
  },
  statusText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 19,
    color: UPT.muted,
    textAlign: "center",
  },
  resetButton: {
    marginTop: 15,
    backgroundColor: UPT.gold,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  resetButtonText: { color: UPT.navy, fontSize: 12, fontWeight: "900" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    justifyContent: "center",
    paddingTop: 17,
    paddingBottom: 10,
  },
  footerText: { fontSize: 11, color: UPT.muted },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheetBackdrop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    left: 0,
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
  sheetTitle: { fontSize: 19, fontWeight: "900", color: UPT.navy },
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
  sheetActionText: { color: UPT.ink, fontSize: 14, fontWeight: "700", flex: 1 },
  sheetDangerText: { color: UPT.red },
  sheetClose: {
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mist,
    marginTop: 17,
  },
  sheetCloseText: { color: UPT.navy, fontSize: 13, fontWeight: "800" },
});
