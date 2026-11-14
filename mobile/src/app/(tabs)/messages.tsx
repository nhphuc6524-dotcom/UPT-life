import { Ionicons } from "@expo/vector-icons";

import { useFocusEffect, useRouter } from "expo-router";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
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

import {
  API_URL,
  Conversation as ApiConversation,
  Student,
  createConversation,
  createGroupConversation,
  getConnections,
  getConversations,
  getStudents,
} from "../../services/api";

import { getAuthToken, getCurrentUserId } from "../../services/auth";

import {
  connectSocket,
  getSocket,
  joinConversation,
  onNewMessage,
  onPresenceUpdate,
} from "../../services/socket";

// Nhận diện thiết kế dùng chung UPT Life – Campus Hub.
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

type Conversation = {
  id: number;

  name: string;

  initials: string;

  avatarUrl: string | null;

  color: string;

  message: string;

  time: string;

  online: boolean;

  sentByMe?: boolean;

  isGroup: boolean;

  memberIds: number[];
};

const avatarColors = [
  "#216789",
  "#188978",
  "#996C22",
  "#9D4C82",
  "#436F98",
  "#5A728C",
  "#147765",
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) return "SV";
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

function formatMessageTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString("vi-VN", {
      hour: "2-digit",

      minute: "2-digit",
    });
  }

  const yesterday = new Date(now);

  yesterday.setDate(now.getDate() - 1);

  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) {
    return "Hôm qua";
  }

  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",

    month: "2-digit",
  });
}

function getAvatarUrl(path: string) {
  return /^https?:\/\//i.test(path) ? path : `${API_URL}${path}`;
}

function mapConversation(
  conversation: ApiConversation,

  index: number,

  currentUserId: number,
): Conversation {
  const lastMessage = conversation.lastMessage;

  return {
    id: conversation.id,

    name: conversation.name,

    initials: getInitials(conversation.name),

    avatarUrl: conversation.isGroup
      ? (conversation.avatarUrl ?? null)
      : (conversation.members.find((member) => member.id !== currentUserId)
          ?.avatarUrl ?? null),

    color: avatarColors[index % avatarColors.length],

    message: lastMessage ? lastMessage.content : "Chưa có tin nhắn.",

    time: lastMessage
      ? formatMessageTime(lastMessage.createdAt)
      : formatMessageTime(conversation.updatedAt),

    online: conversation.isGroup
      ? conversation.members.some(
          (member) => member.id !== currentUserId && member.isOnline,
        )
      : conversation.members.some(
          (member) => member.id !== currentUserId && member.isOnline,
        ),

    sentByMe: lastMessage?.senderId === currentUserId,

    isGroup: conversation.isGroup,

    memberIds: conversation.members.map((member) => member.id),
  };
}

export default function MessagesScreen() {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [messageFilter, setMessageFilter] = useState<
    "all" | "direct" | "group"
  >("all");

  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [showNewMessage, setShowNewMessage] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);

  const [studentSearch, setStudentSearch] = useState("");

  const [loadingStudents, setLoadingStudents] = useState(false);

  const [creatingConversation, setCreatingConversation] = useState(false);

  const [messageMode, setMessageMode] = useState<"direct" | "group">("direct");

  const [groupName, setGroupName] = useState("");

  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);

  const [connectedStudentIds, setConnectedStudentIds] = useState<number[]>([]);

  const loadConversations = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");

        return;
      }

      setCurrentUserId(currentUserId);

      const data = await getConversations(currentUserId);

      const mapped = data.map((conversation, index) =>
        mapConversation(conversation, index, currentUserId),
      );

      setConversations(mapped);
    } catch (error) {
      console.error("Load conversations error:", error);

      Alert.alert("Lỗi", "Không thể tải danh sách tin nhắn.");
    } finally {
      setLoading(false);

      setRefreshing(false);
    }
  }, []);

  const handleNewMessage = async () => {
    try {
      setShowNewMessage(true);

      setStudentSearch("");

      setMessageMode("direct");

      setGroupName("");

      setSelectedStudentIds([]);

      setLoadingStudents(true);

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        setShowNewMessage(false);

        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");

        return;
      }

      // Lấy sinh viên + danh sách kết nối cùng lúc

      const [studentData, connectionData] = await Promise.all([
        getStudents(),

        getConnections(currentUserId).catch((error) => {
          console.error("LOAD CONNECTIONS FOR MESSAGE ERROR:", error);

          return [];
        }),
      ]);

      // Chỉ lấy kết nối đã ACCEPTED

      const friendIds = connectionData

        .filter((connection) => connection.status === "ACCEPTED")

        .map((connection) => connection.user.id);

      setConnectedStudentIds(friendIds);

      // Không hiện chính mình

      const otherStudents = studentData.filter(
        (student) => student.id !== currentUserId,
      );

      // =====================================================

      // SẮP XẾP:

      // 1. Bạn bè / đã kết nối

      // 2. Người đang online

      // 3. Theo tên

      // =====================================================

      otherStudents.sort((a, b) => {
        const aFriend = friendIds.includes(a.id);

        const bFriend = friendIds.includes(b.id);

        if (aFriend !== bFriend) {
          return aFriend ? -1 : 1;
        }

        if (a.isOnline !== b.isOnline) {
          return a.isOnline ? -1 : 1;
        }

        return a.fullName.localeCompare(b.fullName, "vi");
      });

      setStudents(otherStudents);
    } catch (error) {
      console.error("Load students for new message error:", error);

      Alert.alert("Lỗi", "Không thể tải danh sách sinh viên.");

      setShowNewMessage(false);
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleSelectStudent = async (student: Student) => {
    if (creatingConversation) {
      return;
    }

    try {
      setCreatingConversation(true);

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");

        return;
      }

      const conversation = await createConversation(student.id, currentUserId);

      setShowNewMessage(false);

      setStudentSearch("");

      router.push({
        pathname: "/chat/[id]",

        params: {
          id: String(conversation.id),
        },
      });
    } catch (error) {
      console.error("Create conversation error:", error);

      Alert.alert(
        "Lỗi",

        error instanceof Error
          ? error.message
          : "Không thể tạo cuộc trò chuyện.",
      );
    } finally {
      setCreatingConversation(false);
    }
  };

  const handleToggleGroupMember = (studentId: number) => {
    if (creatingConversation) {
      return;
    }

    setSelectedStudentIds((current) => {
      if (current.includes(studentId)) {
        return current.filter((id) => id !== studentId);
      }

      return [...current, studentId];
    });
  };

  const handleCreateGroup = async () => {
    const name = groupName.trim();

    if (!name) {
      Alert.alert("Tên nhóm", "Vui lòng nhập tên nhóm.");

      return;
    }

    if (selectedStudentIds.length < 2) {
      Alert.alert(
        "Thành viên",

        "Vui lòng chọn ít nhất 2 sinh viên khác để tạo nhóm.",
      );

      return;
    }

    if (creatingConversation) {
      return;
    }

    try {
      setCreatingConversation(true);

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");

        return;
      }

      const conversation = await createGroupConversation(
        name,

        selectedStudentIds,

        currentUserId,
      );

      setShowNewMessage(false);

      setStudentSearch("");

      setGroupName("");

      setSelectedStudentIds([]);

      setMessageMode("direct");

      await loadConversations(false);

      router.push({
        pathname: "/chat/[id]",

        params: {
          id: String(conversation.id),
        },
      });
    } catch (error) {
      console.error("CREATE GROUP ERROR:", error);

      Alert.alert(
        "Không thể tạo nhóm",

        error instanceof Error ? error.message : "Đã xảy ra lỗi khi tạo nhóm.",
      );
    } finally {
      setCreatingConversation(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadConversations();
    }, [loadConversations]),
  );

  /*
   * SOCKET.IO cho danh sách cuộc trò chuyện.
   *
   * message:new -> preview mới ngay lập tức
   * presence:update -> online/offline ngay lập tức
   */
  useEffect(() => {
    if (!currentUserId) {
      return;
    }

    let cleanupNewMessage: (() => void) | undefined;
    let cleanupPresence: (() => void) | undefined;
    let cancelled = false;

    const setupSocket = async () => {
      const token = await getAuthToken();

      if (!token || cancelled) {
        return;
      }

      connectSocket(token);

      cleanupNewMessage = onNewMessage((message) => {
        setConversations((current) => {
          const target = current.find(
            (conversation) => conversation.id === message.conversationId,
          );

          if (!target) {
            return current;
          }

          const updated: Conversation = {
            ...target,
            message: message.content || "Đã gửi một nội dung mới.",
            time: formatMessageTime(message.createdAt),
            sentByMe: message.senderId === currentUserId,
          };

          return [
            updated,
            ...current.filter(
              (conversation) => conversation.id !== message.conversationId,
            ),
          ];
        });
      });

      cleanupPresence = onPresenceUpdate((presence) => {
        if (presence.userId === currentUserId) {
          return;
        }

        setConversations((current) =>
          current.map((conversation) => {
            if (
              conversation.isGroup ||
              !conversation.memberIds.includes(presence.userId)
            ) {
              return conversation;
            }

            return {
              ...conversation,
              online: presence.isOnline,
            };
          }),
        );
      });
    };

    void setupSocket();

    return () => {
      cancelled = true;
      cleanupNewMessage?.();
      cleanupPresence?.();
    };
  }, [currentUserId]);

  /*
   * Join tất cả conversation room để màn danh sách cũng nhận message:new.
   */
  useEffect(() => {
    if (!currentUserId || conversations.length === 0) {
      return;
    }

    const socket = getSocket();

    const joinAll = () => {
      conversations.forEach((conversation) => {
        void joinConversation(conversation.id);
      });
    };

    if (socket?.connected) {
      joinAll();
      return;
    }

    socket?.once("connect", joinAll);

    return () => {
      socket?.off("connect", joinAll);
    };
  }, [currentUserId, conversations]);

  /*
   * REST reconciliation dự phòng.
   * Socket là realtime chính; polling chậm giữ state đồng bộ nếu bỏ lỡ event
   * hoặc khi có message ảnh được gửi bằng REST.
   */
  useEffect(() => {
    const interval = setInterval(() => {
      loadConversations(false);
    }, 15000);

    return () => {
      clearInterval(interval);
    };
  }, [loadConversations]);

  const filteredConversations = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) {
      return conversations;
    }

    return conversations.filter(
      (conversation) =>
        conversation.name.toLowerCase().includes(keyword) ||
        conversation.message.toLowerCase().includes(keyword),
    );
  }, [search, conversations]);

  const onlineConversations = conversations.filter(
    (conversation) => !conversation.isGroup && conversation.online,
  );

  const openChat = (conversationId: number) => {
    router.push({
      pathname: "/chat/[id]",

      params: {
        id: String(conversationId),
      },
    });
  };

  const handleRefresh = async () => {
    setRefreshing(true);

    await loadConversations(false);
  };

  const shownConversations = useMemo(
    () =>
      filteredConversations.filter((item) =>
        messageFilter === "all"
          ? true
          : messageFilter === "group"
            ? item.isGroup
            : !item.isGroup,
      ),
    [filteredConversations, messageFilter],
  );

  const groupCount = conversations.filter((item) => item.isGroup).length;
  const directCount = conversations.length - groupCount;

  const closeComposer = () => {
    if (creatingConversation) return;
    setShowNewMessage(false);
    setStudentSearch("");
    setSelectedStudentIds([]);
    setGroupName("");
    setMessageMode("direct");
  };

  const filteredStudents = useMemo(() => {
    const keyword = studentSearch.trim().toLowerCase();

    if (!keyword) {
      return students;
    }

    return students.filter((student) => {
      return (
        student.fullName.toLowerCase().includes(keyword) ||
        student.studentId.toLowerCase().includes(keyword) ||
        (student.major || "").toLowerCase().includes(keyword) ||
        (student.className || "").toLowerCase().includes(keyword)
      );
    });
  }, [students, studentSearch]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER – cùng cấu trúc nhận diện với màn hình Sinh viên. */}
      <View style={styles.topbar}>
        <View style={styles.brandBlock}>
          <View style={styles.brandDot} />
          <View>
            <Text style={styles.topbarTitle}>
              Tin nhắn<Text style={styles.titleDot}>.</Text>
            </Text>
            <Text style={styles.topbarCaption}>UPT LIFE / CAMPUS CHAT</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.composeButton}
          activeOpacity={0.85}
          onPress={handleNewMessage}
          accessibilityLabel="Tạo cuộc trò chuyện mới"
        >
          <Ionicons name="create-outline" size={22} color={UPT.white} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={UPT.jade}
            colors={[UPT.jade]}
          />
        }
      >
        {/* Banner nhỏ: không dùng lớp trang trí che chữ trên Android. */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroLabel}>
              <Ionicons name="chatbubbles" size={13} color={UPT.gold} />
              <Text style={styles.heroEyebrow}>GÓC TRÒ CHUYỆN UPT</Text>
            </View>
            <View style={styles.heroGraphic}>
              <Ionicons name="paper-plane" size={22} color={UPT.navy} />
            </View>
          </View>
          <Text style={styles.heroTitle}>Kết nối từ giảng đường</Text>
          <Text style={styles.heroSubtitle}>
            Mỗi lời nhắn, thêm một câu chuyện sinh viên.
          </Text>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroNumber}>
                {loading ? "—" : conversations.length}
              </Text>
              <Text style={styles.heroStatLabel}>Cuộc trò chuyện</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroNumber}>
                {loading ? "—" : onlineConversations.length}
              </Text>
              <Text style={styles.heroStatLabel}>Đang hoạt động</Text>
            </View>
          </View>
        </View>

        {/* SEARCH */}
        <View style={styles.searchCard}>
          <Ionicons name="search-outline" size={21} color={UPT.jade} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm cuộc trò chuyện, nội dung..."
            placeholderTextColor={UPT.muted}
            returnKeyType="search"
            accessibilityLabel="Tìm kiếm cuộc trò chuyện"
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch("")}
              accessibilityLabel="Xóa từ khóa tìm kiếm"
            >
              <Ionicons name="close-circle" size={19} color={UPT.muted} />
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={styles.statusCard}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.statusText}>Đang tải cuộc trò chuyện...</Text>
          </View>
        ) : (
          <>
            {onlineConversations.length > 0 && search.trim().length === 0 && (
              <View style={styles.onlineSection}>
                <View style={styles.sectionHeading}>
                  <Text style={styles.eyebrow}>ĐANG HOẠT ĐỘNG</Text>
                  <View style={styles.headingLine} />
                  <View style={styles.onlineCountBadge}>
                    <Text style={styles.onlineCountText}>
                      {onlineConversations.length}
                    </Text>
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.onlineRow}
                >
                  {onlineConversations.map((conversation) => (
                    <TouchableOpacity
                      key={conversation.id}
                      style={styles.onlinePerson}
                      activeOpacity={0.8}
                      onPress={() => openChat(conversation.id)}
                    >
                      <View style={styles.onlineAvatarBox}>
                        {conversation.avatarUrl ? (
                          <Image
                            source={{
                              uri: getAvatarUrl(conversation.avatarUrl),
                            }}
                            style={styles.onlineAvatar}
                          />
                        ) : (
                          <View
                            style={[
                              styles.onlineAvatar,
                              { backgroundColor: conversation.color },
                            ]}
                          >
                            <Text style={styles.onlineInitials}>
                              {conversation.initials}
                            </Text>
                          </View>
                        )}
                        <View style={styles.onlineDot} />
                      </View>
                      <Text style={styles.onlineName} numberOfLines={1}>
                        {conversation.name
                          .split(" ")
                          .filter(Boolean)
                          .slice(-1)[0] || conversation.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <View style={styles.sectionHeading}>
              <Text style={styles.eyebrow}>HỘP THƯ SINH VIÊN</Text>
              <View style={styles.headingLine} />
            </View>
            <View style={styles.filterTabs}>
              {(
                [
                  { key: "all", label: "Tất cả", count: conversations.length },
                  { key: "direct", label: "Cá nhân", count: directCount },
                  { key: "group", label: "Nhóm", count: groupCount },
                ] as const
              ).map((tab) => {
                const active = messageFilter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.filterTab, active && styles.filterTabActive]}
                    onPress={() => setMessageFilter(tab.key)}
                    activeOpacity={0.8}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.filterTabText,
                        active && styles.filterTabTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                    <Text
                      style={[
                        styles.filterTabCount,
                        active && styles.filterTabCountActive,
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.listHeader}>
              <View>
                <Text style={styles.listTitle}>
                  Cuộc trò chuyện<Text style={styles.titleDot}>.</Text>
                </Text>
                <Text style={styles.listCaption}>
                  {shownConversations.length} cuộc trò chuyện phù hợp
                </Text>
              </View>
              <TouchableOpacity
                style={styles.refreshButton}
                onPress={() => void loadConversations(false)}
                accessibilityLabel="Làm mới cuộc trò chuyện"
              >
                <Ionicons name="refresh-outline" size={18} color={UPT.navy} />
              </TouchableOpacity>
            </View>

            {shownConversations.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={31}
                    color={UPT.jade}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {search.trim()
                    ? "Không tìm thấy cuộc trò chuyện"
                    : messageFilter === "group"
                      ? "Chưa có nhóm trò chuyện"
                      : messageFilter === "direct"
                        ? "Chưa có tin nhắn cá nhân"
                        : "Hộp thư đang trống"}
                </Text>
                <Text style={styles.emptyMessage}>
                  {search.trim()
                    ? "Thử từ khóa khác để tìm cuộc trò chuyện."
                    : "Bắt đầu một cuộc trò chuyện để kết nối với sinh viên UPT."}
                </Text>
                {!search.trim() && (
                  <TouchableOpacity
                    style={styles.emptyAction}
                    onPress={handleNewMessage}
                  >
                    <Ionicons name="add" size={18} color={UPT.white} />
                    <Text style={styles.emptyActionText}>Tin nhắn mới</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              shownConversations.map((conversation) => (
                <TouchableOpacity
                  key={conversation.id}
                  style={styles.conversationCard}
                  activeOpacity={0.82}
                  onPress={() => openChat(conversation.id)}
                >
                  <View style={styles.avatarBox}>
                    {conversation.avatarUrl ? (
                      <Image
                        source={{ uri: getAvatarUrl(conversation.avatarUrl) }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatar,
                          { backgroundColor: conversation.color },
                        ]}
                      >
                        <Text style={styles.avatarInitials}>
                          {conversation.initials}
                        </Text>
                      </View>
                    )}
                    {conversation.isGroup ? (
                      <View style={styles.avatarGroupBadge}>
                        <Ionicons name="people" size={11} color={UPT.white} />
                      </View>
                    ) : conversation.online ? (
                      <View style={styles.avatarOnlineBadge} />
                    ) : null}
                  </View>
                  <View style={styles.conversationBody}>
                    <View style={styles.conversationTop}>
                      <Text style={styles.conversationName} numberOfLines={1}>
                        {conversation.name}
                      </Text>
                      <Text style={styles.conversationTime}>
                        {conversation.time}
                      </Text>
                    </View>
                    <View style={styles.conversationPreviewRow}>
                      {conversation.sentByMe && (
                        <Ionicons
                          name="checkmark-done"
                          size={15}
                          color={UPT.jade}
                        />
                      )}
                      <Text
                        style={styles.conversationPreview}
                        numberOfLines={1}
                      >
                        {conversation.message}
                      </Text>
                    </View>
                    <View style={styles.conversationFooter}>
                      <Ionicons
                        name={
                          conversation.isGroup
                            ? "people-outline"
                            : "person-outline"
                        }
                        size={12}
                        color={UPT.muted}
                      />
                      <Text style={styles.conversationFooterText}>
                        {conversation.isGroup
                          ? `Nhóm • ${conversation.memberIds.length} thành viên`
                          : conversation.online
                            ? "Đang hoạt động"
                            : "Tin nhắn cá nhân"}
                      </Text>
                    </View>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={UPT.muted}
                  />
                </TouchableOpacity>
              ))
            )}
          </>
        )}
        <View style={styles.pageFooter}>
          <Ionicons name="heart-outline" size={14} color={UPT.jade} />
          <Text style={styles.pageFooterText}>
            Gần nhau hơn qua mỗi lời nhắn tại UPT
          </Text>
        </View>
      </ScrollView>

      {/* Bottom sheet tạo chat – cùng kiểu menu với Trang chủ. */}
      <Modal
        visible={showNewMessage}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeComposer}
      >
        <KeyboardAvoidingView
          style={styles.sheetRoot}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <TouchableOpacity
            style={styles.sheetBackdrop}
            activeOpacity={1}
            disabled={creatingConversation}
            onPress={closeComposer}
          />
          <View style={styles.sheetPanel}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderIcon}>
                <Ionicons
                  name={
                    messageMode === "group"
                      ? "people-outline"
                      : "chatbubble-ellipses-outline"
                  }
                  size={23}
                  color={UPT.navy}
                />
              </View>
              <View style={styles.sheetHeaderCopy}>
                <Text style={styles.sheetTitle}>
                  {messageMode === "group" ? "Tạo nhóm UPT" : "Tin nhắn mới"}
                </Text>
                <Text style={styles.sheetSubtitle}>
                  {messageMode === "group"
                    ? "Tạo một nhóm học tập, chia sẻ"
                    : "Bắt đầu kết nối cùng sinh viên UPT"}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                disabled={creatingConversation}
                onPress={closeComposer}
                accessibilityLabel="Đóng tạo tin nhắn"
              >
                <Ionicons name="close" size={21} color={UPT.navy} />
              </TouchableOpacity>
            </View>

            <View style={styles.composerTabs}>
              <TouchableOpacity
                style={[
                  styles.composerTab,
                  messageMode === "direct" && styles.composerTabActive,
                ]}
                activeOpacity={0.8}
                disabled={creatingConversation}
                onPress={() => {
                  setMessageMode("direct");
                  setGroupName("");
                  setSelectedStudentIds([]);
                }}
              >
                <Ionicons
                  name="person-outline"
                  size={17}
                  color={messageMode === "direct" ? UPT.white : UPT.navy}
                />
                <Text
                  style={[
                    styles.composerTabText,
                    messageMode === "direct" && styles.composerTabTextActive,
                  ]}
                >
                  Cá nhân
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.composerTab,
                  messageMode === "group" && styles.composerTabActive,
                ]}
                activeOpacity={0.8}
                disabled={creatingConversation}
                onPress={() => {
                  setMessageMode("group");
                  setSelectedStudentIds([]);
                }}
              >
                <Ionicons
                  name="people-outline"
                  size={17}
                  color={messageMode === "group" ? UPT.white : UPT.navy}
                />
                <Text
                  style={[
                    styles.composerTabText,
                    messageMode === "group" && styles.composerTabTextActive,
                  ]}
                >
                  Nhóm
                </Text>
              </TouchableOpacity>
            </View>

            {messageMode === "group" && (
              <View style={styles.sheetInputCard}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={18}
                  color={UPT.jade}
                />
                <TextInput
                  style={styles.sheetInput}
                  placeholder="Tên nhóm học tập / câu lạc bộ..."
                  placeholderTextColor={UPT.muted}
                  value={groupName}
                  onChangeText={setGroupName}
                  maxLength={100}
                  editable={!creatingConversation}
                />
              </View>
            )}

            <View style={styles.sheetInputCard}>
              <Ionicons name="search-outline" size={19} color={UPT.jade} />
              <TextInput
                style={styles.sheetInput}
                placeholder="Tìm tên, MSSV, ngành hoặc lớp..."
                placeholderTextColor={UPT.muted}
                value={studentSearch}
                onChangeText={setStudentSearch}
                editable={!creatingConversation}
              />
              {studentSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => setStudentSearch("")}
                  disabled={creatingConversation}
                >
                  <Ionicons name="close-circle" size={19} color={UPT.muted} />
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.sheetListHeader}>
              <Text style={styles.sheetListTitle}>CHỌN SINH VIÊN</Text>
              {messageMode === "group" && (
                <Text style={styles.sheetSelectionCount}>
                  {selectedStudentIds.length} đã chọn
                </Text>
              )}
            </View>

            {loadingStudents ? (
              <View style={styles.sheetStatus}>
                <ActivityIndicator size="large" color={UPT.jade} />
                <Text style={styles.statusText}>
                  Đang tải danh sách sinh viên...
                </Text>
              </View>
            ) : filteredStudents.length === 0 ? (
              <View style={styles.sheetStatus}>
                <Ionicons name="people-outline" size={30} color={UPT.jade} />
                <Text style={styles.statusText}>
                  Không tìm thấy sinh viên phù hợp.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.sheetStudentList}
                contentContainerStyle={styles.sheetStudentListContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {filteredStudents.map((student, index) => {
                  const selected = selectedStudentIds.includes(student.id);
                  const isFriend = connectedStudentIds.includes(student.id);
                  return (
                    <TouchableOpacity
                      key={student.id}
                      style={[
                        styles.studentRow,
                        selected &&
                          messageMode === "group" &&
                          styles.studentRowSelected,
                      ]}
                      activeOpacity={0.82}
                      disabled={creatingConversation}
                      onPress={() => {
                        if (messageMode === "group")
                          handleToggleGroupMember(student.id);
                        else void handleSelectStudent(student);
                      }}
                    >
                      <View style={styles.studentAvatarBox}>
                        {student.avatarUrl ? (
                          <Image
                            source={{ uri: getAvatarUrl(student.avatarUrl) }}
                            style={styles.studentAvatar}
                          />
                        ) : (
                          <View
                            style={[
                              styles.studentAvatar,
                              {
                                backgroundColor:
                                  avatarColors[index % avatarColors.length],
                              },
                            ]}
                          >
                            <Text style={styles.studentAvatarText}>
                              {getInitials(student.fullName)}
                            </Text>
                          </View>
                        )}
                        {student.isOnline && (
                          <View style={styles.studentOnlineDot} />
                        )}
                      </View>
                      <View style={styles.studentDetails}>
                        <View style={styles.studentTitleRow}>
                          <Text style={styles.studentName} numberOfLines={1}>
                            {student.fullName}
                          </Text>
                          {isFriend && (
                            <View style={styles.friendTag}>
                              <Text style={styles.friendTagText}>Bạn bè</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.studentMeta} numberOfLines={1}>
                          {student.studentId}
                          {student.className ? ` • ${student.className}` : ""}
                        </Text>
                        {student.major ? (
                          <Text style={styles.studentMeta} numberOfLines={1}>
                            {student.major}
                          </Text>
                        ) : null}
                      </View>
                      {messageMode === "group" ? (
                        <Ionicons
                          name={
                            selected ? "checkmark-circle" : "ellipse-outline"
                          }
                          size={25}
                          color={selected ? UPT.jade : UPT.muted}
                        />
                      ) : (
                        <View style={styles.studentChatIcon}>
                          <Ionicons
                            name="chatbubble-outline"
                            size={18}
                            color={UPT.navy}
                          />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {messageMode === "group" && (
              <View style={styles.sheetFooter}>
                <Text style={styles.sheetFooterText}>
                  Chọn tối thiểu 2 sinh viên
                </Text>
                <TouchableOpacity
                  style={[
                    styles.groupButton,
                    (!groupName.trim() ||
                      selectedStudentIds.length < 2 ||
                      creatingConversation) &&
                      styles.groupButtonDisabled,
                  ]}
                  activeOpacity={0.8}
                  disabled={
                    !groupName.trim() ||
                    selectedStudentIds.length < 2 ||
                    creatingConversation
                  }
                  onPress={handleCreateGroup}
                >
                  {creatingConversation ? (
                    <ActivityIndicator color={UPT.white} size="small" />
                  ) : (
                    <Ionicons name="people" size={18} color={UPT.white} />
                  )}
                  <Text style={styles.groupButtonText}>
                    {creatingConversation ? "Đang tạo..." : "Tạo nhóm"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  topbar: {
    height: 76,
    backgroundColor: UPT.white,
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    color: UPT.navy,
    letterSpacing: -0.7,
  },
  titleDot: { color: UPT.jade },
  topbarCaption: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: UPT.muted,
    marginTop: 3,
  },
  composeButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.navy,
  },
  content: { paddingHorizontal: 15, paddingTop: 14, paddingBottom: 36 },
  hero: {
    backgroundColor: UPT.navy,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 17,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroLabel: {
    backgroundColor: UPT.navySoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroEyebrow: {
    fontSize: 9,
    color: UPT.white,
    fontWeight: "900",
    letterSpacing: 0.9,
  },
  heroGraphic: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    justifyContent: "center",
    alignItems: "center",
  },
  heroTitle: {
    fontSize: 20,
    lineHeight: 26,
    color: UPT.white,
    fontWeight: "900",
    marginTop: 8,
  },
  heroSubtitle: {
    fontSize: 11.5,
    lineHeight: 17,
    color: "#E2EBF2",
    marginTop: 3,
  },
  heroStats: {
    flexDirection: "row",
    paddingTop: 13,
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#315D7E",
  },
  heroStat: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: 7 },
  heroNumber: { fontSize: 20, fontWeight: "900", color: UPT.gold },
  heroStatLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#E2EBF2",
    flexShrink: 1,
  },
  heroDivider: { width: 1, backgroundColor: "#315D7E", marginRight: 13 },
  searchCard: {
    height: 52,
    marginTop: 15,
    backgroundColor: UPT.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: UPT.ink,
    paddingVertical: 0,
  },
  onlineSection: { marginTop: 18, marginBottom: 3 },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 19,
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 10,
    color: UPT.jade,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  headingLine: { flex: 1, height: 1, backgroundColor: UPT.border },
  onlineCountBadge: {
    minWidth: 23,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
  },
  onlineCountText: { fontSize: 10, fontWeight: "900", color: UPT.navy },
  onlineRow: { gap: 15, paddingRight: 6, paddingBottom: 2 },
  onlinePerson: { width: 66, alignItems: "center" },
  onlineAvatarBox: { width: 59, height: 59, marginBottom: 5 },
  onlineAvatar: {
    width: 59,
    height: 59,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  onlineInitials: { fontSize: 15, fontWeight: "900", color: UPT.white },
  onlineDot: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: UPT.jade,
    borderWidth: 3,
    borderColor: UPT.paper,
  },
  onlineName: {
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    color: UPT.ink,
    width: "100%",
  },
  filterTabs: {
    flexDirection: "row",
    gap: 5,
    padding: 5,
    backgroundColor: UPT.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  filterTab: {
    flex: 1,
    minWidth: 0,
    height: 42,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    borderRadius: 12,
  },
  filterTabActive: { backgroundColor: UPT.navy },
  filterTabText: { fontSize: 12, color: UPT.navy, fontWeight: "800" },
  filterTabTextActive: { color: UPT.white },
  filterTabCount: { fontSize: 10, color: UPT.muted, fontWeight: "800" },
  filterTabCountActive: { color: UPT.gold },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 12,
  },
  listTitle: { fontSize: 18, fontWeight: "900", color: UPT.navy },
  listCaption: { fontSize: 11, color: UPT.muted, marginTop: 3 },
  refreshButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  statusCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 45,
    gap: 10,
  },
  statusText: { fontSize: 12, color: UPT.muted, textAlign: "center" },
  emptyCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 22,
    paddingVertical: 31,
    alignItems: "center",
  },
  emptyIcon: {
    width: 67,
    height: 67,
    borderRadius: 22,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    color: UPT.ink,
    fontWeight: "900",
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 12,
    color: UPT.muted,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 6,
  },
  emptyAction: {
    marginTop: 14,
    backgroundColor: UPT.navy,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  emptyActionText: { color: UPT.white, fontSize: 12, fontWeight: "800" },
  conversationCard: {
    minHeight: 98,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 17,
    paddingHorizontal: 12,
    paddingVertical: 13,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatarBox: { width: 57, height: 57 },
  avatar: {
    width: 55,
    height: 55,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: { color: UPT.white, fontWeight: "900", fontSize: 15 },
  avatarGroupBadge: {
    width: 19,
    height: 19,
    borderRadius: 7,
    position: "absolute",
    bottom: -1,
    right: 0,
    backgroundColor: UPT.navy,
    borderWidth: 2,
    borderColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarOnlineBadge: {
    width: 13,
    height: 13,
    borderRadius: 7,
    position: "absolute",
    right: 0,
    bottom: 0,
    backgroundColor: UPT.jade,
    borderWidth: 2,
    borderColor: UPT.white,
  },
  conversationBody: { flex: 1, minWidth: 0 },
  conversationTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  conversationName: {
    fontSize: 14,
    color: UPT.ink,
    fontWeight: "800",
    flex: 1,
    minWidth: 0,
  },
  conversationTime: { fontSize: 10, color: UPT.muted },
  conversationPreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  conversationPreview: { fontSize: 12, color: UPT.muted, flex: 1, minWidth: 0 },
  conversationFooter: {
    marginTop: 7,
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
  },
  conversationFooterText: { color: UPT.jade, fontSize: 10, fontWeight: "700" },
  pageFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 23,
  },
  pageFooterText: { fontSize: 10.5, color: UPT.muted },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheetBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(11, 25, 44, 0.52)",
  },
  sheetPanel: {
    height: "85%",
    backgroundColor: UPT.paper,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 16,
    paddingTop: 9,
    paddingBottom: 12,
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#C7D0D4",
    alignSelf: "center",
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  sheetHeaderIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetHeaderCopy: { flex: 1, minWidth: 0 },
  sheetTitle: { fontSize: 17, color: UPT.navy, fontWeight: "900" },
  sheetSubtitle: { fontSize: 11, color: UPT.muted, marginTop: 3 },
  closeButton: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: UPT.white,
    justifyContent: "center",
    alignItems: "center",
  },
  composerTabs: {
    flexDirection: "row",
    backgroundColor: UPT.white,
    padding: 5,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: UPT.border,
    gap: 6,
    marginBottom: 10,
  },
  composerTab: {
    flex: 1,
    height: 40,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  composerTabActive: { backgroundColor: UPT.navy },
  composerTabText: { color: UPT.navy, fontSize: 12, fontWeight: "800" },
  composerTabTextActive: { color: UPT.white },
  sheetInputCard: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  sheetInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
    paddingVertical: 0,
    color: UPT.ink,
  },
  sheetListHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 7,
    marginTop: 2,
  },
  sheetListTitle: {
    color: UPT.jade,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  sheetSelectionCount: { color: UPT.navy, fontSize: 11, fontWeight: "800" },
  sheetStudentList: { flex: 1, minHeight: 100 },
  sheetStudentListContent: { paddingBottom: 9, gap: 8 },
  sheetStatus: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  studentRow: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 14,
    padding: 10,
    minHeight: 73,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  studentRowSelected: { backgroundColor: "#EAF7F2", borderColor: UPT.jade },
  studentAvatarBox: { width: 45, height: 45, position: "relative" },
  studentAvatar: {
    width: 45,
    height: 45,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  studentAvatarText: { color: UPT.white, fontSize: 13, fontWeight: "800" },
  studentOnlineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    position: "absolute",
    right: 0,
    bottom: 0,
    backgroundColor: UPT.jade,
    borderWidth: 2,
    borderColor: UPT.white,
  },
  studentDetails: { flex: 1, minWidth: 0 },
  studentTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  studentName: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 12.5,
    color: UPT.ink,
    fontWeight: "800",
  },
  friendTag: {
    backgroundColor: UPT.mint,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  friendTagText: { color: UPT.navy, fontSize: 9, fontWeight: "900" },
  studentMeta: { color: UPT.muted, fontSize: 10.5, marginTop: 3 },
  studentChatIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: UPT.mint,
  },
  sheetFooter: {
    backgroundColor: UPT.paper,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sheetFooterText: { flex: 1, fontSize: 10.5, color: UPT.muted },
  groupButton: {
    minHeight: 43,
    backgroundColor: UPT.navy,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  groupButtonDisabled: { opacity: 0.5 },
  groupButtonText: { color: UPT.white, fontSize: 12.5, fontWeight: "900" },
});
