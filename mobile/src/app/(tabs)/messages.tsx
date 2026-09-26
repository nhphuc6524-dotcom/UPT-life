import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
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
  markConversationAsRead,
} from "../../services/api";

import { getCurrentUserId } from "../../services/auth";
import { styles } from "../../style/messages.styles";

type Conversation = {
  id: number;
  name: string;
  initials: string;
  avatarUrl: string | null;
  color: string;
  message: string;
  time: string;
  unread: number;
  online: boolean;
  sentByMe?: boolean;
  isGroup: boolean;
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

    unread: conversation.unread,

    online: conversation.isGroup
      ? conversation.members.some(
          (member) => member.id !== currentUserId && member.isOnline,
        )
      : conversation.members.some(
          (member) => member.id !== currentUserId && member.isOnline,
        ),

    sentByMe: lastMessage?.senderId === currentUserId,

    isGroup: conversation.isGroup,
  };
}

export default function MessagesScreen() {
  const router = useRouter();

  const [search, setSearch] = useState("");

  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [markingRead, setMarkingRead] = useState(false);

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

  useEffect(() => {
    const interval = setInterval(() => {
      loadConversations(false);
    }, 4000);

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

  const totalUnread = conversations.reduce(
    (total, conversation) => total + conversation.unread,
    0,
  );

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

  const handleMarkAllRead = async () => {
    const unreadConversations = conversations.filter(
      (conversation) => conversation.unread > 0,
    );

    if (unreadConversations.length === 0) {
      return;
    }

    try {
      setMarkingRead(true);

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
        return;
      }

      await Promise.all(
        unreadConversations.map((conversation) =>
          markConversationAsRead(conversation.id, currentUserId),
        ),
      );

      setConversations((current) =>
        current.map((conversation) => ({
          ...conversation,
          unread: 0,
        })),
      );
    } catch (error) {
      console.error("Mark all messages read error:", error);

      Alert.alert("Lỗi", "Không thể đánh dấu tin nhắn đã đọc.");
    } finally {
      setMarkingRead(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadConversations(false);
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
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#2563EB"
            colors={["#2563EB"]}
          />
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Tin nhắn</Text>

            <Text style={styles.subtitle}>
              Trò chuyện và kết nối với bạn bè
            </Text>
          </View>

          <TouchableOpacity
            style={styles.newMessageButton}
            activeOpacity={0.7}
            onPress={handleNewMessage}
          >
            <Ionicons name="create-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* SEARCH */}
        <View style={styles.search}>
          <Ionicons name="search-outline" size={21} color="#777" />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm kiếm cuộc trò chuyện..."
            placeholderTextColor="#999"
            style={styles.searchInput}
          />

          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        {/* MESSAGE SUMMARY */}
        <View style={styles.summary}>
          <View style={styles.summaryLeft}>
            <View style={styles.messageIcon}>
              <Ionicons name="chatbubbles" size={20} color="#2563EB" />
            </View>

            <View>
              <Text style={styles.summaryTitle}>Tin nhắn</Text>

              <Text style={styles.summaryText}>
                {totalUnread} tin nhắn chưa đọc
              </Text>
            </View>
          </View>

          <TouchableOpacity
            disabled={markingRead || totalUnread === 0}
            onPress={handleMarkAllRead}
          >
            {markingRead ? (
              <ActivityIndicator size="small" color="#2563EB" />
            ) : (
              <Text
                style={[
                  styles.markRead,
                  totalUnread === 0 && styles.markReadDisabled,
                ]}
              >
                Đánh dấu đã đọc
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* LOADING */}
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#2563EB" />

            <Text style={styles.loadingText}>Đang tải tin nhắn...</Text>
          </View>
        ) : (
          <>
            {/* ONLINE */}
            {onlineConversations.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Đang hoạt động</Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.onlineList}
                >
                  {onlineConversations.map((conversation) => (
                    <TouchableOpacity
                      key={conversation.id}
                      style={styles.onlinePerson}
                      activeOpacity={0.7}
                      onPress={() => openChat(conversation.id)}
                    >
                      <View style={styles.onlineAvatarWrapper}>
                        {conversation.avatarUrl ? (
                          <Image
                            source={{
                              uri: `${API_URL}${conversation.avatarUrl}`,
                            }}
                            style={styles.onlineAvatar}
                          />
                        ) : (
                          <View
                            style={[
                              styles.onlineAvatar,
                              {
                                backgroundColor: conversation.color,
                              },
                            ]}
                          >
                            <Text style={styles.avatarText}>
                              {conversation.initials}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text style={styles.onlineName} numberOfLines={1}>
                        {conversation.isGroup
                          ? conversation.name
                          : conversation.name.split(" ").slice(-1)[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {/* CONVERSATIONS */}
            <View style={styles.conversationHeader}>
              <Text style={styles.sectionTitle}>Cuộc trò chuyện</Text>

              <TouchableOpacity onPress={() => setSearch("")}>
                <Text style={styles.viewAll}>Xem tất cả</Text>
              </TouchableOpacity>
            </View>

            {filteredConversations.length > 0 ? (
              filteredConversations.map((conversation) => (
                <TouchableOpacity
                  key={conversation.id}
                  style={[
                    styles.conversation,
                    conversation.unread > 0 && styles.unreadConversation,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => openChat(conversation.id)}
                >
                  <View style={styles.avatarWrapper}>
                    {conversation.avatarUrl ? (
                      <Image
                        source={{
                          uri: `${API_URL}${conversation.avatarUrl}`,
                        }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatar,
                          {
                            backgroundColor: conversation.color,
                          },
                        ]}
                      >
                        <Text style={styles.avatarText}>
                          {conversation.initials}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* MESSAGE INFO */}
                  <View style={styles.messageInfo}>
                    {/* NAME + ONLINE + TIME */}
                    <View style={styles.nameRow}>
                      <View style={styles.nameContainer}>
                        <Text
                          style={[
                            styles.name,
                            conversation.unread > 0 && styles.unreadName,
                          ]}
                          numberOfLines={1}
                        >
                          {conversation.name}
                        </Text>

                        {conversation.online && (
                          <View style={styles.activeStatus}>
                            <View style={styles.activeStatusDot} />

                            <Text style={styles.activeStatusText}>
                              Đang hoạt động
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text
                        style={[
                          styles.time,
                          conversation.unread > 0 && styles.unreadTime,
                        ]}
                      >
                        {conversation.time}
                      </Text>
                    </View>

                    {/* MESSAGE PREVIEW */}
                    <View style={styles.messageRow}>
                      <View style={styles.messagePreview}>
                        {conversation.sentByMe && (
                          <Ionicons
                            name="checkmark-done"
                            size={16}
                            color="#2563EB"
                            style={styles.readIcon}
                          />
                        )}

                        <Text
                          style={[
                            styles.message,
                            conversation.unread > 0 && styles.unreadMessage,
                          ]}
                          numberOfLines={1}
                        >
                          {conversation.message}
                        </Text>
                      </View>

                      {conversation.unread > 0 && (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadBadgeText}>
                            {conversation.unread > 99
                              ? "99+"
                              : conversation.unread}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* CHEVRON */}
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#C4C7CC"
                    style={styles.chevron}
                  />
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={34}
                    color="#2563EB"
                  />
                </View>

                <Text style={styles.emptyTitle}>
                  {conversations.length === 0
                    ? "Chưa có cuộc trò chuyện"
                    : "Không tìm thấy cuộc trò chuyện"}
                </Text>

                <Text style={styles.emptyText}>
                  {conversations.length === 0
                    ? "Hãy bắt đầu trò chuyện với sinh viên khác."
                    : "Hãy thử tìm kiếm với tên khác."}
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={showNewMessage}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!creatingConversation) {
            setShowNewMessage(false);
            setMessageMode("direct");
            setGroupName("");
            setSelectedStudentIds([]);
            setStudentSearch("");
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* ================================================= */}
            {/* HEADER */}
            {/* ================================================= */}

            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {messageMode === "group" ? "Tạo nhóm" : "Tin nhắn mới"}
                </Text>

                <Text style={styles.modalSubtitle}>
                  {messageMode === "group"
                    ? "Chọn thành viên để tạo nhóm trò chuyện"
                    : "Chọn sinh viên để bắt đầu trò chuyện"}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalClose}
                disabled={creatingConversation}
                onPress={() => {
                  setShowNewMessage(false);
                  setMessageMode("direct");
                  setGroupName("");
                  setSelectedStudentIds([]);
                  setStudentSearch("");
                }}
              >
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            {/* ================================================= */}
            {/* DIRECT / GROUP */}
            {/* ================================================= */}

            <View style={styles.messageModeContainer}>
              <TouchableOpacity
                style={[
                  styles.messageModeButton,
                  messageMode === "direct" && styles.messageModeButtonActive,
                ]}
                activeOpacity={0.7}
                disabled={creatingConversation}
                onPress={() => {
                  setMessageMode("direct");
                  setSelectedStudentIds([]);
                  setGroupName("");
                }}
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={messageMode === "direct" ? "#FFFFFF" : "#64748B"}
                />

                <Text
                  style={[
                    styles.messageModeText,
                    messageMode === "direct" && styles.messageModeTextActive,
                  ]}
                >
                  Cá nhân
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.messageModeButton,
                  messageMode === "group" && styles.messageModeButtonActive,
                ]}
                activeOpacity={0.7}
                disabled={creatingConversation}
                onPress={() => {
                  setMessageMode("group");
                  setSelectedStudentIds([]);
                }}
              >
                <Ionicons
                  name="people-outline"
                  size={18}
                  color={messageMode === "group" ? "#FFFFFF" : "#64748B"}
                />

                <Text
                  style={[
                    styles.messageModeText,
                    messageMode === "group" && styles.messageModeTextActive,
                  ]}
                >
                  Tạo nhóm
                </Text>
              </TouchableOpacity>
            </View>

            {/* ================================================= */}
            {/* GROUP NAME */}
            {/* ================================================= */}

            {messageMode === "group" && (
              <View style={styles.groupNameContainer}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={20}
                  color="#2563EB"
                />

                <TextInput
                  value={groupName}
                  onChangeText={setGroupName}
                  placeholder="Nhập tên nhóm..."
                  placeholderTextColor="#9CA3AF"
                  style={styles.groupNameInput}
                  maxLength={100}
                  editable={!creatingConversation}
                />
              </View>
            )}

            {/* ================================================= */}
            {/* SEARCH STUDENT */}
            {/* ================================================= */}

            <View style={styles.modalSearch}>
              <Ionicons name="search-outline" size={20} color="#9CA3AF" />

              <TextInput
                value={studentSearch}
                onChangeText={setStudentSearch}
                placeholder="Tìm theo tên, MSSV, lớp..."
                placeholderTextColor="#9CA3AF"
                style={styles.modalSearchInput}
                editable={!creatingConversation}
              />

              {studentSearch.length > 0 && (
                <TouchableOpacity
                  disabled={creatingConversation}
                  onPress={() => setStudentSearch("")}
                >
                  <Ionicons name="close-circle" size={19} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>

            {/* ================================================= */}
            {/* STUDENT LIST */}
            {/* ================================================= */}

            {loadingStudents ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="large" color="#2563EB" />

                <Text style={styles.modalLoadingText}>
                  Đang tải sinh viên...
                </Text>
              </View>
            ) : filteredStudents.length === 0 ? (
              <View style={styles.modalEmpty}>
                <View style={styles.modalEmptyIcon}>
                  <Ionicons name="people-outline" size={30} color="#2563EB" />
                </View>

                <Text style={styles.modalEmptyTitle}>
                  Không tìm thấy sinh viên
                </Text>

                <Text style={styles.modalEmptyText}>
                  Thử tìm kiếm bằng tên hoặc mã sinh viên.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.studentList}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {filteredStudents.map((student, index) => {
                  const selected = selectedStudentIds.includes(student.id);

                  return (
                    <TouchableOpacity
                      key={student.id}
                      style={[
                        styles.studentItem,

                        messageMode === "group" &&
                          selected &&
                          styles.studentItemSelected,
                      ]}
                      activeOpacity={0.7}
                      disabled={creatingConversation}
                      onPress={() => {
                        if (messageMode === "group") {
                          handleToggleGroupMember(student.id);

                          return;
                        }

                        handleSelectStudent(student);
                      }}
                    >
                      {/* AVATAR */}

                      <View style={styles.studentAvatarWrapper}>
                        {student.avatarUrl ? (
                          <Image
                            source={{
                              uri: `${API_URL}${student.avatarUrl}`,
                            }}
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
                      </View>

                      {/* INFO */}

                      <View style={styles.studentInfo}>
                        <View style={styles.studentNameRow}>
                          <Text style={styles.studentName} numberOfLines={1}>
                            {student.fullName}
                          </Text>

                          {connectedStudentIds.includes(student.id) && (
                            <View style={styles.friendBadge}>
                              <Ionicons
                                name="people"
                                size={10}
                                color="#2563EB"
                              />

                              <Text style={styles.friendBadgeText}>
                                Đã kết nối
                              </Text>
                            </View>
                          )}
                        </View>

                        <Text style={styles.studentMeta} numberOfLines={1}>
                          {student.studentId}

                          {student.className ? ` • ${student.className}` : ""}
                        </Text>

                        {student.major && (
                          <Text style={styles.studentMajor} numberOfLines={1}>
                            {student.major}
                          </Text>
                        )}
                      </View>

                      {/* ACTION */}

                      {messageMode === "group" ? (
                        <Ionicons
                          name={
                            selected ? "checkmark-circle" : "ellipse-outline"
                          }
                          size={24}
                          color={selected ? "#2563EB" : "#CBD5E1"}
                        />
                      ) : creatingConversation ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : (
                        <Ionicons
                          name="chatbubble-outline"
                          size={21}
                          color="#2563EB"
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* ================================================= */}
            {/* GROUP FOOTER */}
            {/* ================================================= */}

            {messageMode === "group" && !loadingStudents && (
              <View style={styles.groupFooter}>
                <Text style={styles.selectedCount}>
                  Đã chọn {selectedStudentIds.length} sinh viên
                </Text>

                <TouchableOpacity
                  style={[
                    styles.createGroupButton,

                    (!groupName.trim() || selectedStudentIds.length < 2) &&
                      styles.createGroupButtonIncomplete,

                    creatingConversation && styles.createGroupButtonDisabled,
                  ]}
                  activeOpacity={0.8}
                  disabled={creatingConversation}
                  onPress={handleCreateGroup}
                >
                  {creatingConversation ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="people" size={19} color="#FFFFFF" />
                  )}

                  <Text style={styles.createGroupText}>
                    {creatingConversation ? "Đang tạo..." : "Tạo nhóm"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
