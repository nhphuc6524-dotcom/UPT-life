
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ActivityIndicator,
  Alert,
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
  Conversation as ApiConversation,
  Student,
  createConversation,
  getConversations,
  getStudents,
  markConversationAsRead,
} from "../../services/api";

import { getCurrentUserId } from "../../services/auth";

type Conversation = {
  id: number;
  name: string;
  initials: string;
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

  return (
    words[0].charAt(0) +
    words[words.length - 1].charAt(0)
  ).toUpperCase();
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
  currentUserId: number
): Conversation {
  const lastMessage = conversation.lastMessage;

  return {
    id: conversation.id,
    name: conversation.name,
    initials: getInitials(conversation.name),
    color: avatarColors[index % avatarColors.length],

    message: lastMessage
      ? lastMessage.content
      : "Chưa có tin nhắn.",

    time: lastMessage
      ? formatMessageTime(lastMessage.createdAt)
      : formatMessageTime(conversation.updatedAt),

    unread: conversation.unread,

    online: conversation.isGroup
      ? conversation.members.some(
          (member) =>
            member.id !== currentUserId &&
            member.isOnline
        )
      : conversation.members.some(
          (member) =>
            member.id !== currentUserId &&
            member.isOnline
        ),

    sentByMe:
      lastMessage?.senderId === currentUserId,

    isGroup: conversation.isGroup,
  };
}

export default function MessagesScreen() {
  const router = useRouter();

  const [search, setSearch] = useState("");

  const [conversations, setConversations] =
    useState<Conversation[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [markingRead, setMarkingRead] =
    useState(false);
  
  const [showNewMessage, setShowNewMessage] =
    useState(false);

  const [students, setStudents] =
    useState<Student[]>([]);

  const [studentSearch, setStudentSearch] =
    useState("");

  const [loadingStudents, setLoadingStudents] =
    useState(false);

  const [creatingConversation, setCreatingConversation] =
    useState(false);

  const loadConversations = useCallback(
    async (showLoading = true) => {
      try {
        if (showLoading) {
          setLoading(true);
        }

        const currentUserId = await getCurrentUserId();

        if (!currentUserId) {
          Alert.alert(
            "Phiên đăng nhập",
            "Vui lòng đăng nhập lại."
          );
          return;
        }

        const data = await getConversations(
          currentUserId
        );

        const mapped = data.map(
          (conversation, index) =>
            mapConversation(
              conversation,
              index,
              currentUserId
            )
        );

        setConversations(mapped);
      } catch (error) {
        console.error(
          "Load conversations error:",
          error
        );

        Alert.alert(
          "Lỗi",
          "Không thể tải danh sách tin nhắn."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  const handleNewMessage = async () => {
    try {
      setShowNewMessage(true);
      setStudentSearch("");
      setLoadingStudents(true);

      const currentUserId =
        await getCurrentUserId();

      if (!currentUserId) {
        setShowNewMessage(false);

        Alert.alert(
          "Phiên đăng nhập",
          "Vui lòng đăng nhập lại."
        );

        return;
      }

      const data = await getStudents();

      // Không cho chọn chính mình
      setStudents(
        data.filter(
          (student) =>
            student.id !== currentUserId
        )
      );
    } catch (error) {
      console.error(
        "Load students for new message error:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể tải danh sách sinh viên."
      );

      setShowNewMessage(false);
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleSelectStudent = async (
    student: Student
  ) => {
    if (creatingConversation) {
      return;
    }

    try {
      setCreatingConversation(true);

      const currentUserId =
        await getCurrentUserId();

      if (!currentUserId) {
        Alert.alert(
          "Phiên đăng nhập",
          "Vui lòng đăng nhập lại."
        );
        return;
      }

      const conversation =
        await createConversation(
          student.id,
          currentUserId
        );

      setShowNewMessage(false);

      setStudentSearch("");

      router.push({
        pathname: "/chat/[id]",
        params: {
          id: String(conversation.id),
        },
      });
    } catch (error) {
      console.error(
        "Create conversation error:",
        error
      );

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể tạo cuộc trò chuyện."
      );
    } finally {
      setCreatingConversation(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadConversations();
    }, [loadConversations])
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
    const keyword = search
      .toLowerCase()
      .trim();

    if (!keyword) {
      return conversations;
    }

    return conversations.filter(
      (conversation) =>
        conversation.name
          .toLowerCase()
          .includes(keyword) ||
        conversation.message
          .toLowerCase()
          .includes(keyword)
    );
  }, [search, conversations]);

  const totalUnread = conversations.reduce(
    (total, conversation) =>
      total + conversation.unread,
    0
  );

  const onlineConversations =
    conversations.filter(
      (conversation) => conversation.online
    );

  const openChat = (
    conversationId: number
  ) => {
    router.push({
      pathname: "/chat/[id]",
      params: {
        id: String(conversationId),
      },
    });
  };

  const handleMarkAllRead = async () => {
    const unreadConversations =
      conversations.filter(
        (conversation) =>
          conversation.unread > 0
      );

    if (unreadConversations.length === 0) {
      return;
    }

    try {
    setMarkingRead(true);

    const currentUserId = await getCurrentUserId();

    if (!currentUserId) {
      Alert.alert(
        "Phiên đăng nhập",
        "Vui lòng đăng nhập lại."
      );
      return;
    }

    await Promise.all(
      unreadConversations.map(
        (conversation) =>
          markConversationAsRead(
            conversation.id,
            currentUserId
          )
      )
    );

      setConversations((current) =>
        current.map((conversation) => ({
          ...conversation,
          unread: 0,
        }))
      );
    } catch (error) {
      console.error(
        "Mark all messages read error:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể đánh dấu tin nhắn đã đọc."
      );
    } finally {
      setMarkingRead(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadConversations(false);
  };

  const filteredStudents = useMemo(() => {
  const keyword =
    studentSearch.trim().toLowerCase();

  if (!keyword) {
    return students;
  }

  return students.filter((student) => {
      return (
        student.fullName
          .toLowerCase()
          .includes(keyword) ||
        student.studentId
          .toLowerCase()
          .includes(keyword) ||
        (student.major || "")
          .toLowerCase()
          .includes(keyword) ||
        (student.className || "")
          .toLowerCase()
          .includes(keyword)
      );
    });
  }, [students, studentSearch]);

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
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
            <Text style={styles.title}>
              Tin nhắn
            </Text>

            <Text style={styles.subtitle}>
              Trò chuyện và kết nối với bạn bè
            </Text>
          </View>

          <TouchableOpacity
            style={styles.newMessageButton}
            activeOpacity={0.7}
            onPress={handleNewMessage}
          >
            <Ionicons
              name="create-outline"
              size={22}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>

        {/* SEARCH */}
        <View style={styles.search}>
          <Ionicons
            name="search-outline"
            size={21}
            color="#777"
          />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm kiếm cuộc trò chuyện..."
            placeholderTextColor="#999"
            style={styles.searchInput}
          />

          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch("")}
            >
              <Ionicons
                name="close-circle"
                size={20}
                color="#999"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* MESSAGE SUMMARY */}
        <View style={styles.summary}>
          <View style={styles.summaryLeft}>
            <View style={styles.messageIcon}>
              <Ionicons
                name="chatbubbles"
                size={20}
                color="#2563EB"
              />
            </View>

            <View>
              <Text style={styles.summaryTitle}>
                Tin nhắn
              </Text>

              <Text style={styles.summaryText}>
                {totalUnread} tin nhắn chưa đọc
              </Text>
            </View>
          </View>

          <TouchableOpacity
            disabled={
              markingRead || totalUnread === 0
            }
            onPress={handleMarkAllRead}
          >
            {markingRead ? (
              <ActivityIndicator
                size="small"
                color="#2563EB"
              />
            ) : (
              <Text
                style={[
                  styles.markRead,
                  totalUnread === 0 &&
                    styles.markReadDisabled,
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
            <ActivityIndicator
              size="large"
              color="#2563EB"
            />

            <Text style={styles.loadingText}>
              Đang tải tin nhắn...
            </Text>
          </View>
        ) : (
          <>
            {/* ONLINE */}
            {onlineConversations.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>
                  Đang hoạt động
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={
                    styles.onlineList
                  }
                >
                  {onlineConversations.map(
                    (conversation) => (
                      <TouchableOpacity
                        key={conversation.id}
                        style={
                          styles.onlinePerson
                        }
                        activeOpacity={0.7}
                        onPress={() =>
                          openChat(
                            conversation.id
                          )
                        }
                      >
                        <View
                          style={[
                            styles.onlineAvatar,
                            {
                              backgroundColor:
                                conversation.color,
                            },
                          ]}
                        >
                          <Text
                            style={
                              styles.avatarText
                            }
                          >
                            {conversation.initials}
                          </Text>

                          <View
                            style={
                              styles.onlineDot
                            }
                          />
                        </View>

                        <Text
                          style={
                            styles.onlineName
                          }
                          numberOfLines={1}
                        >
                          {conversation.isGroup
                            ? conversation.name
                            : conversation.name
                                .split(" ")
                                .slice(-1)[0]}
                        </Text>
                      </TouchableOpacity>
                    )
                  )}
                </ScrollView>
              </>
            )}

            {/* CONVERSATIONS */}
            <View
              style={styles.conversationHeader}
            >
              <Text style={styles.sectionTitle}>
                Cuộc trò chuyện
              </Text>

              <TouchableOpacity
                onPress={() => setSearch("")}
              >
                <Text style={styles.viewAll}>
                  Xem tất cả
                </Text>
              </TouchableOpacity>
            </View>

            {filteredConversations.length >
            0 ? (
              filteredConversations.map(
                (conversation) => (
                  <TouchableOpacity
                    key={conversation.id}
                    style={[
                      styles.conversation,
                      conversation.unread > 0 &&
                        styles.unreadConversation,
                    ]}
                    activeOpacity={0.7}
                    onPress={() =>
                      openChat(
                        conversation.id
                      )
                    }
                  >
                    {/* AVATAR */}
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor:
                            conversation.color,
                        },
                      ]}
                    >
                      <Text
                        style={
                          styles.avatarText
                        }
                      >
                        {conversation.initials}
                      </Text>

                      {conversation.online && (
                        <View
                          style={
                            styles.onlineDot
                          }
                        />
                      )}
                    </View>

                    {/* MESSAGE INFO */}
                    <View
                      style={styles.messageInfo}
                    >
                      <View
                        style={styles.nameRow}
                      >
                        <Text
                          style={[
                            styles.name,
                            conversation.unread >
                              0 &&
                              styles.unreadName,
                          ]}
                          numberOfLines={1}
                        >
                          {conversation.name}
                        </Text>

                        <Text
                          style={[
                            styles.time,
                            conversation.unread >
                              0 &&
                              styles.unreadTime,
                          ]}
                        >
                          {conversation.time}
                        </Text>
                      </View>

                      <View
                        style={styles.messageRow}
                      >
                        <View
                          style={
                            styles.messagePreview
                          }
                        >
                          {conversation.sentByMe && (
                            <Ionicons
                              name="checkmark-done"
                              size={16}
                              color="#2563EB"
                              style={
                                styles.readIcon
                              }
                            />
                          )}

                          <Text
                            style={[
                              styles.message,
                              conversation.unread >
                                0 &&
                                styles.unreadMessage,
                            ]}
                            numberOfLines={1}
                          >
                            {conversation.isGroup &&
                            !conversation.sentByMe
                              ? `${
                                  conversations
                                    .find(
                                      (item) =>
                                        item.id ===
                                        conversation.id
                                    )
                                    ?.message || ""
                                }`
                              : conversation.message}
                          </Text>
                        </View>

                        {conversation.unread >
                          0 && (
                          <View
                            style={
                              styles.unreadBadge
                            }
                          >
                            <Text
                              style={
                                styles.unreadBadgeText
                              }
                            >
                              {conversation.unread}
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
                )
              )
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
    }
  }}
>
  <View style={styles.modalOverlay}>
    <View style={styles.modalContainer}>
      {/* HEADER */}
      <View style={styles.modalHeader}>
        <View>
          <Text style={styles.modalTitle}>
            Tin nhắn mới
          </Text>

          <Text style={styles.modalSubtitle}>
            Chọn sinh viên để bắt đầu trò chuyện
          </Text>
        </View>

        <TouchableOpacity
          style={styles.modalClose}
          disabled={creatingConversation}
          onPress={() =>
            setShowNewMessage(false)
          }
        >
          <Ionicons
            name="close"
            size={24}
            color="#374151"
          />
        </TouchableOpacity>
      </View>

      {/* SEARCH */}
      <View style={styles.modalSearch}>
        <Ionicons
          name="search-outline"
          size={20}
          color="#9CA3AF"
        />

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
            onPress={() =>
              setStudentSearch("")
            }
          >
            <Ionicons
              name="close-circle"
              size={19}
              color="#9CA3AF"
            />
          </TouchableOpacity>
        )}
      </View>

          {/* STUDENTS */}
          {loadingStudents ? (
            <View style={styles.modalLoading}>
              <ActivityIndicator
                size="large"
                color="#2563EB"
              />

              <Text style={styles.modalLoadingText}>
                Đang tải sinh viên...
              </Text>
            </View>
          ) : filteredStudents.length === 0 ? (
            <View style={styles.modalEmpty}>
              <View style={styles.modalEmptyIcon}>
                <Ionicons
                  name="people-outline"
                  size={30}
                  color="#2563EB"
                />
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
              {filteredStudents.map((student, index) => (
                <TouchableOpacity
                  key={student.id}
                  style={styles.studentItem}
                  activeOpacity={0.7}
                  disabled={creatingConversation}
                  onPress={() =>
                    handleSelectStudent(student)
                  }
                >
                  <View
                    style={[
                      styles.studentAvatar,
                      {
                        backgroundColor:
                          avatarColors[
                            index %
                              avatarColors.length
                          ],
                      },
                    ]}
                  >
                    <Text style={styles.studentAvatarText}>
                      {getInitials(
                        student.fullName
                      )}
                    </Text>

                    {student.isOnline && (
                      <View
                        style={styles.studentOnlineDot}
                      />
                    )}
                  </View>

                  <View style={styles.studentInfo}>
                    <Text
                      style={styles.studentName}
                      numberOfLines={1}
                    >
                      {student.fullName}
                    </Text>

                    <Text
                      style={styles.studentMeta}
                      numberOfLines={1}
                    >
                      {student.studentId}
                      {student.className
                        ? ` • ${student.className}`
                        : ""}
                    </Text>

                    {student.major && (
                      <Text
                        style={styles.studentMajor}
                        numberOfLines={1}
                      >
                        {student.major}
                      </Text>
                    )}
                  </View>

                  {creatingConversation ? (
                    <ActivityIndicator
                      size="small"
                      color="#2563EB"
                    />
                  ) : (
                    <Ionicons
                      name="chatbubble-outline"
                      size={21}
                      color="#2563EB"
                    />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  content: {
    padding: 16,
    paddingBottom: 30,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#222",
  },

  subtitle: {
    fontSize: 12,
    color: "#777",
    marginTop: 4,
  },

  newMessageButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },

  search: {
    height: 50,
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
  },

  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: "#222",
  },

  summary: {
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 14,
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  summaryLeft: {
    flexDirection: "row",
    alignItems: "center",
  },

  messageIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  summaryTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#222",
  },

  summaryText: {
    fontSize: 11,
    color: "#999",
    marginTop: 3,
  },

  markRead: {
    color: "#2563EB",
    fontSize: 11,
    fontWeight: "600",
  },

  markReadDisabled: {
    color: "#B8C4D8",
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
    marginTop: 22,
    marginBottom: 12,
  },

  onlineList: {
    paddingRight: 10,
  },

  onlinePerson: {
    width: 65,
    alignItems: "center",
    marginRight: 15,
  },

  onlineAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  avatarText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },

  onlineDot: {
    position: "absolute",
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: "#22C55E",
    borderWidth: 2,
    borderColor: "#fff",
    right: 0,
    bottom: 0,
  },

  onlineName: {
    fontSize: 11,
    color: "#555",
    marginTop: 6,
  },

  conversationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  viewAll: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 22,
  },

  conversation: {
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 13,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },

  unreadConversation: {
    backgroundColor: "#F8FBFF",
  },

  messageInfo: {
    flex: 1,
    marginLeft: 12,
  },

  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  name: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginRight: 10,
  },

  unreadName: {
    fontWeight: "800",
    color: "#222",
  },

  time: {
    fontSize: 10,
    color: "#999",
  },

  unreadTime: {
    color: "#2563EB",
    fontWeight: "700",
  },

  messageRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
  },

  messagePreview: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },

  readIcon: {
    marginRight: 3,
  },

  message: {
    flex: 1,
    fontSize: 12,
    color: "#999",
  },

  unreadMessage: {
    color: "#555",
    fontWeight: "600",
  },

  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  unreadBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
  },

  chevron: {
    marginLeft: 5,
  },

  loading: {
    alignItems: "center",
    paddingTop: 60,
    paddingBottom: 60,
  },

  loadingText: {
    fontSize: 12,
    color: "#888",
    marginTop: 10,
  },

  empty: {
    alignItems: "center",
    paddingTop: 60,
  },

  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#333",
  },

  emptyText: {
    fontSize: 12,
    color: "#999",
    marginTop: 6,
  },

  modalOverlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.35)",
  justifyContent: "flex-end",
},

modalContainer: {
  backgroundColor: "#F5F7FB",
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  maxHeight: "88%",
  paddingTop: 18,
  paddingHorizontal: 16,
  paddingBottom: 25,
},

modalHeader: {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 16,
},

modalTitle: {
  fontSize: 20,
  fontWeight: "800",
  color: "#111827",
},

modalSubtitle: {
  fontSize: 11,
  color: "#6B7280",
  marginTop: 4,
},

modalClose: {
  width: 40,
  height: 40,
  borderRadius: 20,
  backgroundColor: "#E5E7EB",
  alignItems: "center",
  justifyContent: "center",
},

modalSearch: {
  height: 48,
  backgroundColor: "#fff",
  borderRadius: 12,
  paddingHorizontal: 14,
  flexDirection: "row",
  alignItems: "center",
  marginBottom: 12,
},

modalSearchInput: {
  flex: 1,
  marginLeft: 9,
  fontSize: 14,
  color: "#111827",
},

modalLoading: {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: 60,
},

modalLoadingText: {
  fontSize: 12,
  color: "#6B7280",
  marginTop: 10,
},

modalEmpty: {
  alignItems: "center",
  justifyContent: "center",
  paddingVertical: 60,
},

modalEmptyIcon: {
  width: 64,
  height: 64,
  borderRadius: 32,
  backgroundColor: "#EFF6FF",
  alignItems: "center",
  justifyContent: "center",
  marginBottom: 12,
},

modalEmptyTitle: {
  fontSize: 14,
  fontWeight: "700",
  color: "#374151",
},

modalEmptyText: {
  fontSize: 11,
  color: "#9CA3AF",
  marginTop: 5,
  textAlign: "center",
},

studentList: {
  maxHeight: 520,
},

studentItem: {
  backgroundColor: "#fff",
  borderRadius: 14,
  padding: 12,
  marginBottom: 9,
  flexDirection: "row",
  alignItems: "center",
},

studentAvatar: {
  width: 48,
  height: 48,
  borderRadius: 24,
  alignItems: "center",
  justifyContent: "center",
  position: "relative",
},

studentAvatarText: {
  color: "#fff",
  fontSize: 13,
  fontWeight: "800",
},

studentOnlineDot: {
  position: "absolute",
  width: 12,
  height: 12,
  borderRadius: 6,
  backgroundColor: "#22C55E",
  borderWidth: 2,
  borderColor: "#fff",
  right: -1,
  bottom: 0,
},

studentInfo: {
  flex: 1,
  marginLeft: 12,
  marginRight: 10,
},

studentName: {
  fontSize: 14,
  fontWeight: "700",
  color: "#111827",
},

studentMeta: {
  fontSize: 11,
  color: "#6B7280",
  marginTop: 3,
},

studentMajor: {
  fontSize: 10,
  color: "#9CA3AF",
  marginTop: 2,
},
});

