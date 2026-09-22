import { Ionicons } from "@expo/vector-icons";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ChatMessage,
  Conversation,
  getConversation,
  getMessages,
  markConversationAsRead,
  sendMessage,
} from "../../services/api";
import { getCurrentUserId } from "../../services/auth";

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

function formatTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOtherMember(
  conversation: Conversation,
  currentUserId: number
) {
  return conversation.members.find(
    (member) => member.id !== currentUserId
  );
}

/**
 * Gộp message theo ID.
 *
 * Nếu server trả lại cùng một message nhưng
 * isRead đã thay đổi từ false -> true,
 * object mới từ server sẽ được giữ lại.
 */
function mergeMessages(
  current: ChatMessage[],
  incoming: ChatMessage[]
) {
  const map = new Map<number, ChatMessage>();

  for (const message of current) {
    map.set(message.id, message);
  }

  for (const message of incoming) {
    map.set(message.id, message);
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      new Date(a.createdAt).getTime() -
      new Date(b.createdAt).getTime()
  );
}

export default function ChatDetailScreen() {
  const router = useRouter();

  const { id } =
    useLocalSearchParams<{ id: string }>();

  const conversationId = Number(id);

  const scrollViewRef =
    useRef<ScrollView>(null);

  const firstLoadRef = useRef(true);

  const [currentUserId, setCurrentUserId] =
    useState<number | null>(null);

  const [conversation, setConversation] =
    useState<Conversation | null>(null);

  const [messages, setMessages] =
    useState<ChatMessage[]>([]);

  const [messageText, setMessageText] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [sending, setSending] =
    useState(false);

  const [loadingMessages, setLoadingMessages] =
    useState(false);

  /*
   * Cuộn xuống cuối.
   */
  const scrollToBottom = useCallback(
    (animated = true) => {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({
          animated,
        });
      }, 100);
    },
    []
  );

  /*
   * Lấy ID người dùng đang đăng nhập.
   */
  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const userId = await getCurrentUserId();

        if (!userId) {
          Alert.alert(
            "Phiên đăng nhập",
            "Vui lòng đăng nhập lại.",
            [
              {
                text: "Đăng nhập",
                onPress: () =>
                  router.replace("/login"),
              },
            ]
          );

          return;
        }

        setCurrentUserId(userId);
      } catch (error) {
        console.error(
          "Load current user error:",
          error
        );

        router.replace("/login");
      }
    };

    loadCurrentUser();
  }, [router]);

  /*
   * Load conversation.
   */
  const loadConversation = useCallback(
    async () => {
      if (
        !Number.isInteger(conversationId) ||
        !currentUserId
      ) {
        return;
      }

      try {
        const data = await getConversation(
          conversationId,
          currentUserId
        );

        setConversation(data);
      } catch (error) {
        console.error(
          "Load conversation error:",
          error
        );

        Alert.alert(
          "Lỗi",
          "Không thể tải cuộc trò chuyện.",
          [
            {
              text: "Quay lại",
              onPress: () => router.back(),
            },
          ]
        );
      }
    },
    [
      conversationId,
      currentUserId,
      router,
    ]
  );

  /*
   * Đánh dấu các tin nhắn người khác gửi
   * thành đã đọc.
   *
   * Đồng thời cập nhật state local ngay lập tức
   * để UI chuyển từ ✓? sang ✓✓ ở phía người gửi
   * sau lần polling tiếp theo.
   */
  const markMessagesAsRead = useCallback(
    async () => {
      if (
        !Number.isInteger(conversationId) ||
        !currentUserId
      ) {
        return;
      }

      const hasUnreadIncoming =
        messages.some(
          (message) =>
            message.senderId !== currentUserId &&
            !message.isRead
        );

      if (!hasUnreadIncoming) {
        return;
      }

      try {
        await markConversationAsRead(
          conversationId,
          currentUserId
        );

        /*
         * Cập nhật local state ngay.
         */
        setMessages((current) =>
          current.map((message) => {
            if (
              message.senderId !==
                currentUserId &&
              !message.isRead
            ) {
              return {
                ...message,
                isRead: true,
              };
            }

            return message;
          })
        );
      } catch (error) {
        console.error(
          "Mark messages as read error:",
          error
        );
      }
    },
    [
      conversationId,
      currentUserId,
      messages,
    ]
  );

  /*
   * Load messages.
   *
   * Luôn merge theo ID để tránh duplicate.
   * Nếu server trả isRead mới nhất thì object
   * từ server sẽ ghi đè object cũ.
   */
  const loadMessages = useCallback(
    async (showLoading = false) => {
      if (
        !Number.isInteger(conversationId) ||
        !currentUserId
      ) {
        return;
      }

      try {
        if (showLoading) {
          setLoadingMessages(true);
        }

        const data = await getMessages(
          conversationId,
          currentUserId
        );

        setMessages((current) => {
          const oldIds = new Set(
            current.map(
              (message) => message.id
            )
          );

          const merged = mergeMessages(
            current,
            data
          );

          const hasNewMessage = data.some(
            (message) =>
              !oldIds.has(message.id)
          );

          if (hasNewMessage) {
            scrollToBottom(true);
          }

          return merged;
        });
      } catch (error) {
        console.error(
          "Load messages error:",
          error
        );

        if (showLoading) {
          Alert.alert(
            "Lỗi",
            "Không thể tải tin nhắn."
          );
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    [
      conversationId,
      currentUserId,
      scrollToBottom,
    ]
  );

  /*
   * Load toàn bộ chat lần đầu.
   */
      const loadChat = useCallback(
      async (showLoading = true) => {
        if (
          !Number.isInteger(conversationId) ||
          !currentUserId
        ) {
          console.log("CHAT: thiếu conversationId hoặc currentUserId", {
            conversationId,
            currentUserId,
          });

          setLoading(false);
          return;
        }

        try {
          if (showLoading) {
            setLoading(true);
          }

          console.log("CHAT: bắt đầu tải", {
            conversationId,
            currentUserId,
          });

          const conversationData =
            await getConversation(
              conversationId,
              currentUserId
            );

          console.log(
            "CHAT: conversation =",
            conversationData
          );

          setConversation(conversationData);

          const messagesData =
            await getMessages(
              conversationId,
              currentUserId
            );

          console.log(
            "CHAT: messages =",
            messagesData
          );

          setMessages(messagesData);

          setLoading(false);
        } catch (error) {
          console.error(
            "CHAT LOAD ERROR:",
            error
          );

          setLoading(false);

          Alert.alert(
            "Lỗi tải cuộc trò chuyện",
            error instanceof Error
              ? error.message
              : "Không thể tải cuộc trò chuyện.",
            [
              {
                text: "Quay lại",
                onPress: () => router.back(),
              },
            ]
          );
        }
      },
      [
        conversationId,
        currentUserId,
        router,
      ]
    );

  useEffect(() => {
  if (
    currentUserId &&
    Number.isInteger(conversationId)
  ) {
    loadChat(true);
  }
}, [
  currentUserId,
  conversationId,
  loadChat,
]);

  /*
   * Khi quay lại màn hình chat:
   * tải lại conversation + messages.
   */
  useFocusEffect(
    useCallback(() => {
      if (
        !loading &&
        currentUserId &&
        Number.isInteger(conversationId)
      ) {
        loadConversation();

        loadMessages(false);

        /*
         * Chờ messages được load rồi mới
         * đánh dấu unread thành read.
         */
        setTimeout(() => {
          markMessagesAsRead();
        }, 100);

        scrollToBottom(false);
      }
    }, [
      conversationId,
      currentUserId,
      loadConversation,
      loadMessages,
      loading,
      markMessagesAsRead,
      scrollToBottom,
    ])
  );

  /*
   * Tự động kiểm tra tin nhắn mới mỗi 4 giây.
   *
   * Không gọi PUT /read liên tục.
   * Chỉ gọi khi thực sự có unread message.
   */
  useEffect(() => {
    if (
      loading ||
      !currentUserId ||
      !Number.isInteger(conversationId)
    ) {
      return;
    }

    const interval = setInterval(async () => {
      await loadMessages(false);

      /*
       * loadMessages cập nhật state bất đồng bộ.
       * markMessagesAsRead ở lần render tiếp theo
       * sẽ xử lý unread nếu có.
       */
    }, 4000);

    return () => {
      clearInterval(interval);
    };
  }, [
    conversationId,
    currentUserId,
    loadMessages,
    loading,
  ]);

  /*
   * Khi messages thay đổi và có unread message,
   * tự động mark read.
   *
   * Điều này xử lý cả trường hợp:
   * - người khác gửi tin mới
   * - polling nhận được tin mới
   */
  useEffect(() => {
    if (
      loading ||
      !currentUserId ||
      messages.length === 0
    ) {
      return;
    }

    const hasUnreadIncoming =
      messages.some(
        (message) =>
          message.senderId !== currentUserId &&
          !message.isRead
      );

    if (hasUnreadIncoming) {
      markMessagesAsRead();
    }
  }, [
    messages,
    currentUserId,
    loading,
    markMessagesAsRead,
  ]);

  const chatInfo = useMemo(() => {
    if (!conversation || !currentUserId) {
      return {
        name: "Cuộc trò chuyện",
        major: "",
        avatar: "??",
        avatarColor: "#2563EB",
        online: false,
        isGroup: false,
      };
    }

    const otherMember =
      getOtherMember(
        conversation,
        currentUserId
      );

    if (conversation.isGroup) {
      const online =
        conversation.members.some(
          (member) =>
            member.id !== currentUserId &&
            member.isOnline
        );

      return {
        name:
          conversation.name ||
          "Nhóm trò chuyện",
        major: `${conversation.members.length} thành viên`,
        avatar: getInitials(
          conversation.name ||
            "Nhóm trò chuyện"
        ),
        avatarColor:
          avatarColors[
            conversation.id %
              avatarColors.length
          ],
        online,
        isGroup: true,
      };
    }

    return {
      name:
        otherMember?.fullName ||
        conversation.name,
      major:
        otherMember?.major ||
        "Sinh viên UPT",
      avatar: getInitials(
        otherMember?.fullName ||
          conversation.name
      ),
      avatarColor:
        avatarColors[
          conversation.id %
            avatarColors.length
        ],
      online:
        otherMember?.isOnline ?? false,
      isGroup: false,
    };
  }, [
    conversation,
    currentUserId,
  ]);

  /*
   * Gửi tin nhắn.
   */
  const handleSend = async () => {
    const text = messageText.trim();

    if (!text || sending) {
      return;
    }

    if (
      !Number.isInteger(conversationId) ||
      !currentUserId
    ) {
      Alert.alert(
        "Phiên đăng nhập",
        "Không xác định được tài khoản hiện tại."
      );

      return;
    }

    try {
      setSending(true);

      const newMessage =
        await sendMessage(
          conversationId,
          text,
          currentUserId
        );

      /*
       * Merge thay vì append trực tiếp.
       */
      setMessages((current) => {
        return mergeMessages(
          current,
          [newMessage]
        );
      });

      setMessageText("");

      scrollToBottom(true);
    } catch (error) {
      console.error(
        "Send message error:",
        error
      );

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể gửi tin nhắn."
      );
    } finally {
      setSending(false);
    }
  };

  const handleMore = () => {
    Alert.alert(
      "Tùy chọn",
      "",
      [
        {
          text: "Xem trang cá nhân",
          onPress: () => {
            if (chatInfo.isGroup) {
              Alert.alert(
                "Nhóm",
                "Đây là cuộc trò chuyện nhóm."
              );

              return;
            }

            router.push(
              "/(tabs)/profile"
            );
          },
        },
        {
          text: "Tắt thông báo",
          onPress: () => {
            Alert.alert(
              "Đã tắt",
              "Thông báo cuộc trò chuyện đã được tắt."
            );
          },
        },
        {
          text: "Hủy",
          style: "cancel",
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator
          size="large"
          color="#2563EB"
        />

        <Text style={styles.loadingText}>
          Đang tải cuộc trò chuyện...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView
        style={styles.safeArea}
        edges={["top", "bottom"]}
      >
        <KeyboardAvoidingView
          style={styles.container}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : undefined
          }
          keyboardVerticalOffset={
            Platform.OS === "ios" ? 8 : 0
          }
        >
          {/* HEADER */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              onPress={() => router.back()}
            >
              <Ionicons
                name="arrow-back"
                size={24}
                color="#111827"
              />
            </TouchableOpacity>

            <View style={styles.headerUser}>
              <View
                style={[
                  styles.headerAvatar,
                  {
                    backgroundColor:
                      chatInfo.avatarColor,
                  },
                ]}
              >
                <Text
                  style={
                    styles.headerAvatarText
                  }
                >
                  {chatInfo.avatar}
                </Text>

                {chatInfo.online && (
                  <View
                    style={styles.onlineDot}
                  />
                )}
              </View>

              <View style={styles.headerInfo}>
                <Text
                  style={styles.headerName}
                  numberOfLines={1}
                >
                  {chatInfo.name}
                </Text>

                <Text
                  style={[
                    styles.headerStatus,
                    !chatInfo.online &&
                      styles.headerStatusOffline,
                  ]}
                >
                  {chatInfo.online
                    ? "Đang hoạt động"
                    : "Ngoại tuyến"}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.moreButton}
              activeOpacity={0.7}
              onPress={handleMore}
            >
              <Ionicons
                name="ellipsis-horizontal"
                size={23}
                color="#374151"
              />
            </TouchableOpacity>
          </View>

          {/* CHAT */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.chat}
            contentContainerStyle={
              styles.chatContent
            }
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              if (firstLoadRef.current) {
                scrollToBottom(false);
              }
            }}
          >
            <View style={styles.todayBadge}>
              <Text style={styles.todayText}>
                Hôm nay
              </Text>
            </View>

            <View style={styles.profileIntro}>
              <View
                style={[
                  styles.largeAvatar,
                  {
                    backgroundColor:
                      chatInfo.avatarColor,
                  },
                ]}
              >
                <Text
                  style={
                    styles.largeAvatarText
                  }
                >
                  {chatInfo.avatar}
                </Text>
              </View>

              <Text style={styles.introName}>
                {chatInfo.name}
              </Text>

              <Text style={styles.introMajor}>
                {chatInfo.major}
              </Text>

              <Text style={styles.introText}>
                {chatInfo.isGroup
                  ? "Cuộc trò chuyện nhóm trên UPT Life"
                  : "Hai bạn đã kết nối trên UPT Life"}
              </Text>
            </View>

            {loadingMessages &&
            messages.length === 0 ? (
              <View
                style={styles.messagesLoading}
              >
                <ActivityIndicator
                  size="small"
                  color="#2563EB"
                />

                <Text
                  style={
                    styles.messagesLoadingText
                  }
                >
                  Đang tải tin nhắn...
                </Text>
              </View>
            ) : messages.length === 0 ? (
              <View style={styles.noMessages}>
                <Ionicons
                  name="chatbubble-outline"
                  size={30}
                  color="#9CA3AF"
                />

                <Text
                  style={
                    styles.noMessagesText
                  }
                >
                  Chưa có tin nhắn
                </Text>
              </View>
            ) : (
              messages.map((message) => {
                const isMine =
                  message.senderId ===
                  currentUserId;

                return (
                  <View
                    key={message.id}
                    style={[
                      styles.messageRow,
                      isMine
                        ? styles.messageRowMine
                        : styles.messageRowOther,
                    ]}
                  >
                    {!isMine && (
                      <View
                        style={[
                          styles.smallAvatar,
                          {
                            backgroundColor:
                              chatInfo.avatarColor,
                          },
                        ]}
                      >
                        <Text
                          style={
                            styles.smallAvatarText
                          }
                        >
                          {getInitials(
                            message.sender
                              .fullName
                          )}
                        </Text>
                      </View>
                    )}

                    <View
                      style={[
                        styles.messageGroup,
                        isMine
                          ? styles.messageGroupMine
                          : styles.messageGroupOther,
                      ]}
                    >
                      {chatInfo.isGroup &&
                        !isMine && (
                          <Text
                            style={
                              styles.senderName
                            }
                          >
                            {
                              message.sender
                                .fullName
                            }
                          </Text>
                        )}

                      <View
                        style={[
                          styles.messageBubble,
                          isMine
                            ? styles.messageBubbleMine
                            : styles.messageBubbleOther,
                        ]}
                      >
                        <Text
                          style={[
                            styles.messageText,
                            isMine
                              ? styles.messageTextMine
                              : styles.messageTextOther,
                          ]}
                        >
                          {message.content}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.messageMeta,
                          isMine
                            ? styles.messageMetaMine
                            : styles.messageMetaOther,
                        ]}
                      >
                        <Text
                          style={
                            styles.messageTime
                          }
                        >
                          {formatTime(
                            message.createdAt
                          )}
                        </Text>

                        {isMine && (
                          <View
                            style={
                              styles.messageStatus
                            }
                          >
                            <Ionicons
                              name={
                                message.isRead
                                  ? "checkmark-done"
                                  : "checkmark"
                              }
                              size={14}
                              color={
                                message.isRead
                                  ? "#2563EB"
                                  : "#9CA3AF"
                              }
                            />
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* INPUT */}
          <View style={styles.inputArea}>
            <TouchableOpacity
              style={styles.attachButton}
              activeOpacity={0.7}
              onPress={() =>
                Alert.alert(
                  "Đính kèm",
                  "Tính năng gửi ảnh và tệp sẽ được kết nối với server sau."
                )
              }
            >
              <Ionicons
                name="add-circle-outline"
                size={28}
                color="#2563EB"
              />
            </TouchableOpacity>

            <View
              style={styles.inputWrapper}
            >
              <TextInput
                value={messageText}
                onChangeText={setMessageText}
                placeholder="Nhập tin nhắn..."
                placeholderTextColor="#9CA3AF"
                style={styles.input}
                multiline
                maxLength={2000}
                editable={!sending}
              />

              {messageText.length > 0 && (
                <Text
                  style={styles.inputCount}
                >
                  {messageText.length}/2000
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.sendButton,
                (!messageText.trim() ||
                  sending) &&
                  styles.sendButtonDisabled,
              ]}
              activeOpacity={0.8}
              onPress={handleSend}
              disabled={
                !messageText.trim() ||
                sending
              }
            >
              {sending ? (
                <ActivityIndicator
                  size="small"
                  color="#fff"
                />
              ) : (
                <Ionicons
                  name="send"
                  size={19}
                  color={
                    messageText.trim()
                      ? "#fff"
                      : "#9CA3AF"
                  }
                />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  container: {
    flex: 1,
  },

  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },



  header: {
    height: 68,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },

  headerUser: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 3,
  },

  headerAvatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  headerAvatarText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },

  onlineDot: {
    position: "absolute",
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: "#22C55E",
    right: -1,
    bottom: 1,
    borderWidth: 2,
    borderColor: "#fff",
  },

  headerInfo: {
    marginLeft: 10,
    flex: 1,
  },

  headerName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },

  headerStatus: {
    fontSize: 12,
    color: "#16A34A",
    marginTop: 2,
  },

  headerStatusOffline: {
    color: "#9CA3AF",
  },

  moreButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },

  chat: {
    flex: 1,
  },

  chatContent: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 20,
  },

  todayBadge: {
    alignSelf: "center",
    backgroundColor: "#E5E7EB",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 18,
  },

  todayText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "600",
  },

  profileIntro: {
    alignItems: "center",
    marginBottom: 25,
  },

  largeAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },

  largeAvatarText: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "800",
  },

  introName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },

  introMajor: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 3,
  },

  introText: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 6,
  },

  messagesLoading: {
    alignItems: "center",
    paddingVertical: 20,
  },

  messagesLoadingText: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 7,
  },

  noMessages: {
    alignItems: "center",
    paddingVertical: 30,
  },

  noMessagesText: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 8,
  },

  messageRow: {
    width: "100%",
    flexDirection: "row",
    marginBottom: 13,
  },

  messageRowMine: {
    justifyContent: "flex-end",
  },

  messageRowOther: {
    justifyContent: "flex-start",
  },

  smallAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
    marginTop: 2,
  },

  smallAvatarText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "800",
  },

  messageGroup: {
    maxWidth: "78%",
  },

  messageGroupMine: {
    alignItems: "flex-end",
  },

  messageGroupOther: {
    alignItems: "flex-start",
  },

  senderName: {
    fontSize: 10,
    color: "#6B7280",
    marginBottom: 3,
    marginLeft: 4,
  },

  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },

  messageBubbleMine: {
    backgroundColor: "#2563EB",
    borderBottomRightRadius: 5,
  },

  messageBubbleOther: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },

  messageTextMine: {
    color: "#fff",
  },

  messageTextOther: {
    color: "#1F2937",
  },

  messageMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 3,
  },

  messageMetaMine: {
    justifyContent: "flex-end",
  },

  messageMetaOther: {
    justifyContent: "flex-start",
  },

  messageTime: {
    fontSize: 10,
    color: "#9CA3AF",
  },

  messageStatus: {
    marginLeft: 4,
    justifyContent: "center",
    alignItems: "center",
  },

  inputArea: {
    minHeight: 68,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 7,
  },

  attachButton: {
    width: 38,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  inputWrapper: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    borderRadius: 21,
    backgroundColor: "#F3F4F6",
    paddingLeft: 15,
    paddingRight: 10,
    justifyContent: "center",
  },

  input: {
    minHeight: 42,
    maxHeight: 90,
    fontSize: 14,
    color: "#111827",
    paddingTop: 10,
    paddingBottom: 10,
  },

  inputCount: {
    fontSize: 9,
    color: "#9CA3AF",
    position: "absolute",
    right: 10,
    bottom: 2,
  },

  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },

  sendButtonDisabled: {
    backgroundColor: "#E5E7EB",
  },


loadingText: {
  marginTop: 12,
  color: "#64748B",
  fontSize: 15,
},
});