import { Ionicons } from "@expo/vector-icons";

import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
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

import * as ImagePicker from "expo-image-picker";

import {
  API_URL,
  ChatMessage,
  Conversation,
  getConversation,
  getMessages,
  markConversationAsRead,
  sendImageMessage,
  sendMessage,
} from "../../services/api";

import { getAuthToken, getCurrentUserId } from "../../services/auth";

import {
  SocketMessage,
  connectSocket,
  isSocketConnected,
  joinConversation,
  markMessagesAsRead as markSocketMessagesAsRead,
  onMessageRead,
  onNewMessage,
  onPresenceUpdate,
  onTypingUpdate,
  sendSocketMessage,
  startTyping,
  stopTyping,
} from "../../services/socket";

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

function getOtherMember(conversation: Conversation, currentUserId: number) {
  return conversation.members.find((member) => member.id !== currentUserId);
}

/**

 * Gộp message theo ID.

 *

 * Nếu server trả lại cùng một message nhưng

 * isRead đã thay đổi từ false -> true,

 * object mới từ server sẽ được giữ lại.

 */

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const map = new Map<number, ChatMessage>();

  for (const message of current) {
    map.set(message.id, message);
  }

  for (const message of incoming) {
    map.set(message.id, message);
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

function mapSocketMessage(message: SocketMessage): ChatMessage {
  return message as unknown as ChatMessage;
}

export default function ChatDetailScreen() {
  const router = useRouter();

  const { id } = useLocalSearchParams<{ id: string }>();

  const conversationId = Number(id);

  const scrollViewRef = useRef<ScrollView>(null);

  const firstLoadRef = useRef(true);

  const isNearBottomRef = useRef(true);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [typingUserId, setTypingUserId] = useState<number | null>(null);

  const [conversation, setConversation] = useState<Conversation | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);

  const [sending, setSending] = useState(false);

  const [sendingImage, setSendingImage] = useState(false);

  const [loadingMessages, setLoadingMessages] = useState(false);

  /*

   * Cuộn xuống cuối.

   */

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({
        animated,
      });
    }, 100);
  }, []);

  /*

   * Lấy ID người dùng đang đăng nhập.

   */

  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const userId = await getCurrentUserId();

        if (!userId) {
          Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.", [
            {
              text: "Đăng nhập",

              onPress: () => router.replace("/login"),
            },
          ]);

          return;
        }

        setCurrentUserId(userId);
      } catch (error) {
        console.error("Load current user error:", error);

        router.replace("/login");
      }
    };

    loadCurrentUser();
  }, [router]);

  /*

   * Load conversation.

   */

  const loadConversation = useCallback(async () => {
    if (!Number.isInteger(conversationId) || !currentUserId) {
      return;
    }

    try {
      const data = await getConversation(conversationId, currentUserId);

      setConversation(data);
    } catch (error) {
      console.error("Load conversation error:", error);

      Alert.alert("Lỗi", "Không thể tải cuộc trò chuyện.", [
        {
          text: "Quay lại",

          onPress: () => router.back(),
        },
      ]);
    }
  }, [conversationId, currentUserId, router]);

  /*

   * Đánh dấu các tin nhắn người khác gửi

   * thành đã đọc.

   *

   * Đồng thời cập nhật state local ngay lập tức

   * để UI chuyển từ ✓? sang ✓✓ ở phía người gửi

   * sau lần polling tiếp theo.

   */

  const markIncomingMessagesAsRead = useCallback(async () => {
    if (!Number.isInteger(conversationId) || !currentUserId) {
      return;
    }

    const unreadIncoming = messages.filter(
      (message) => message.senderId !== currentUserId && !message.isRead,
    );

    if (unreadIncoming.length === 0) {
      return;
    }

    const upToMessageId = Math.max(
      ...unreadIncoming.map((message) => message.id),
    );

    try {
      let markedBySocket = false;

      if (isSocketConnected()) {
        const response = await markSocketMessagesAsRead({
          conversationId,
          upToMessageId,
        });

        markedBySocket = response.success;
      }

      if (!markedBySocket) {
        await markConversationAsRead(conversationId, currentUserId);
      }

      setMessages((current) =>
        current.map((message) => {
          if (
            message.senderId !== currentUserId &&
            message.id <= upToMessageId &&
            !message.isRead
          ) {
            return {
              ...message,
              isRead: true,
            };
          }

          return message;
        }),
      );
    } catch (error) {
      console.error("Mark messages as read error:", error);
    }
  }, [conversationId, currentUserId, messages]);

  /*

   * Load messages.

   *

   * Luôn merge theo ID để tránh duplicate.

   * Nếu server trả isRead mới nhất thì object

   * từ server sẽ ghi đè object cũ.

   */

  const loadMessages = useCallback(
    async (showLoading = false) => {
      if (!Number.isInteger(conversationId) || !currentUserId) {
        return;
      }

      try {
        if (showLoading) {
          setLoadingMessages(true);
        }

        const data = await getMessages(conversationId, currentUserId);

        setMessages((current) => {
          const oldIds = new Set(current.map((message) => message.id));

          const merged = mergeMessages(current, data);

          const hasNewMessage = data.some((message) => !oldIds.has(message.id));

          if (hasNewMessage && isNearBottomRef.current) {
            isNearBottomRef.current = true;

            scrollToBottom(true);
          }

          return merged;
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Không thể tải tin nhắn.";

        // User đã bị kick hoặc đã rời nhóm

        if (
          message.toLowerCase().includes("không phải thành viên") ||
          message.toLowerCase().includes("không còn là thành viên")
        ) {
          router.replace("/(tabs)/messages");

          return;
        }

        // Nhóm đã bị giải tán

        if (message.toLowerCase().includes("không tồn tại")) {
          router.replace("/(tabs)/messages");

          return;
        }

        console.error("Load messages error:", error);

        if (showLoading) {
          Alert.alert("Lỗi", message);
        }
      } finally {
        setLoadingMessages(false);
      }
    },

    [conversationId, currentUserId, router, scrollToBottom],
  );

  /*

   * Load toàn bộ chat lần đầu.

   */

  const loadChat = useCallback(
    async (showLoading = true) => {
      if (!Number.isInteger(conversationId) || !currentUserId) {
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

        const conversationData = await getConversation(
          conversationId,

          currentUserId,
        );

        console.log("CHAT: conversation =", conversationData);

        setConversation(conversationData);

        const messagesData = await getMessages(conversationId, currentUserId);

        console.log("CHAT: messages =", messagesData);

        setMessages(messagesData);

        setLoading(false);
      } catch (error) {
        console.error("CHAT LOAD ERROR:", error);

        setLoading(false);

        const message =
          error instanceof Error
            ? error.message
            : "Không thể tải cuộc trò chuyện.";

        if (
          message.toLowerCase().includes("không phải thành viên") ||
          message.toLowerCase().includes("không còn là thành viên") ||
          message.toLowerCase().includes("không tồn tại")
        ) {
          router.replace("/(tabs)/messages");

          return;
        }

        Alert.alert("Lỗi tải cuộc trò chuyện", message, [
          {
            text: "Quay lại",

            onPress: () => router.back(),
          },
        ]);
      }
    },

    [conversationId, currentUserId, router],
  );

  useEffect(() => {
    if (currentUserId && Number.isInteger(conversationId)) {
      loadChat(true);
    }
  }, [currentUserId, conversationId, loadChat]);

  /*

   * Khi quay lại màn hình chat:

   * tải lại conversation + messages.

   */

  useFocusEffect(
    useCallback(() => {
      if (!loading && currentUserId && Number.isInteger(conversationId)) {
        loadConversation();

        loadMessages(false);

        setTimeout(() => {
          markIncomingMessagesAsRead();
        }, 100);
      }
    }, [
      conversationId,

      currentUserId,

      loadConversation,

      loadMessages,

      loading,

      markIncomingMessagesAsRead,
    ]),
  );

  /*

   * REST reconciliation mỗi 15 giây; Socket.IO là realtime chính.

   *

   * Không gọi PUT /read liên tục.

   * Chỉ gọi khi thực sự có unread message.

   */

  useFocusEffect(
    useCallback(() => {
      if (loading || !currentUserId || !Number.isInteger(conversationId)) {
        return;
      }

      const interval = setInterval(() => {
        loadMessages(false);
      }, 15000);

      return () => {
        clearInterval(interval);
      };
    }, [conversationId, currentUserId, loadMessages, loading]),
  );

  /*

   * Khi messages thay đổi và có unread message,

   * tự động mark read.

   *

   * Điều này xử lý cả trường hợp:

   * - người khác gửi tin mới

   * - polling nhận được tin mới

   */

  useEffect(() => {
    if (loading || !currentUserId || messages.length === 0) {
      return;
    }

    const hasUnreadIncoming = messages.some(
      (message) => message.senderId !== currentUserId && !message.isRead,
    );

    if (hasUnreadIncoming) {
      markIncomingMessagesAsRead();
    }
  }, [messages, currentUserId, loading, markIncomingMessagesAsRead]);

  /*
   * SOCKET.IO REALTIME
   */
  useEffect(() => {
    if (!currentUserId || !Number.isInteger(conversationId)) {
      return;
    }

    let cancelled = false;
    let cleanupNewMessage: (() => void) | undefined;
    let cleanupTyping: (() => void) | undefined;
    let cleanupRead: (() => void) | undefined;
    let cleanupPresence: (() => void) | undefined;

    const setupSocket = async () => {
      const token = await getAuthToken();

      if (!token || cancelled) {
        return;
      }

      const socket = connectSocket(token);

      const joinCurrentConversation = async () => {
        const response = await joinConversation(conversationId);

        if (!response.success) {
          console.log("SOCKET JOIN ERROR:", response);
        }
      };

      if (socket?.connected) {
        void joinCurrentConversation();
      } else {
        socket?.once("connect", joinCurrentConversation);
      }

      cleanupNewMessage = onNewMessage((socketMessage) => {
        if (socketMessage.conversationId !== conversationId) {
          return;
        }

        const message = mapSocketMessage(socketMessage);

        setMessages((current) => mergeMessages(current, [message]));

        if (
          socketMessage.senderId === currentUserId ||
          isNearBottomRef.current
        ) {
          isNearBottomRef.current = true;
          scrollToBottom(true);
        }
      });

      cleanupTyping = onTypingUpdate((data) => {
        if (
          data.conversationId !== conversationId ||
          data.userId === currentUserId
        ) {
          return;
        }

        setTypingUserId(data.isTyping ? data.userId : null);
      });

      cleanupRead = onMessageRead((data) => {
        if (
          data.conversationId !== conversationId ||
          data.userId === currentUserId
        ) {
          return;
        }

        setMessages((current) =>
          current.map((message) => {
            if (
              message.senderId === currentUserId &&
              message.id <= data.upToMessageId
            ) {
              return {
                ...message,
                isRead: true,
              };
            }

            return message;
          }),
        );
      });

      cleanupPresence = onPresenceUpdate((presence) => {
        if (presence.userId === currentUserId) {
          return;
        }

        setConversation((current) => {
          if (!current) {
            return current;
          }

          return {
            ...current,
            members: current.members.map((member) =>
              member.id === presence.userId
                ? {
                    ...member,
                    isOnline: presence.isOnline,
                  }
                : member,
            ),
          };
        });
      });
    };

    void setupSocket();

    return () => {
      cancelled = true;

      cleanupNewMessage?.();
      cleanupTyping?.();
      cleanupRead?.();
      cleanupPresence?.();

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      stopTyping(conversationId);
      setTypingUserId(null);
    };
  }, [conversationId, currentUserId, scrollToBottom]);

  const chatInfo = useMemo(() => {
    if (!conversation || !currentUserId) {
      return {
        name: "Cuộc trò chuyện",

        major: "",

        avatar: "??",

        avatarUrl: null,

        avatarColor: "#2563EB",

        online: false,

        isGroup: false,
      };
    }

    const otherMember = getOtherMember(conversation, currentUserId);

    if (conversation.isGroup) {
      const online = conversation.members.some(
        (member) => member.id !== currentUserId && member.isOnline,
      );

      return {
        name: conversation.name || "Nhóm trò chuyện",

        major: `${conversation.members.length} thành viên`,

        avatar: getInitials(conversation.name || "Nhóm trò chuyện"),

        avatarUrl: conversation.avatarUrl ?? null,

        avatarColor: avatarColors[conversation.id % avatarColors.length],

        online,

        isGroup: true,
      };
    }

    return {
      name: otherMember?.fullName || conversation.name,

      major: otherMember?.major || "Sinh viên UPT",

      avatar: getInitials(otherMember?.fullName || conversation.name),

      avatarUrl: otherMember?.avatarUrl ?? null,

      avatarColor: avatarColors[conversation.id % avatarColors.length],

      online: otherMember?.isOnline ?? false,

      isGroup: false,
    };
  }, [conversation, currentUserId]);

  const typingName = useMemo(() => {
    if (!typingUserId || !conversation) {
      return null;
    }

    return (
      conversation.members.find((member) => member.id === typingUserId)
        ?.fullName ?? "Ai đó"
    );
  }, [conversation, typingUserId]);

  /*

   * Gửi tin nhắn.

   */

  const handleSend = async () => {
    const text = messageText.trim();

    if (!text || sending) {
      return;
    }

    if (!Number.isInteger(conversationId) || !currentUserId) {
      Alert.alert("Phiên đăng nhập", "Không xác định được tài khoản hiện tại.");
      return;
    }

    try {
      setSending(true);
      stopTyping(conversationId);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      let newMessage: ChatMessage;

      if (isSocketConnected()) {
        const response = await sendSocketMessage({
          conversationId,
          content: text,
        });

        if (!response.success || !response.data) {
          throw new Error(
            response.message || "Không thể gửi tin nhắn realtime.",
          );
        }

        newMessage = mapSocketMessage(response.data);
      } else {
        newMessage = await sendMessage(conversationId, text, currentUserId);
      }

      setMessages((current) => mergeMessages(current, [newMessage]));

      setMessageText("");
      isNearBottomRef.current = true;
      scrollToBottom(true);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể gửi tin nhắn.";

      Alert.alert("Không thể gửi tin nhắn", message);
    } finally {
      setSending(false);
    }
  };

  const handlePickImages = async () => {
    if (sendingImage || !currentUserId || !Number.isInteger(conversationId)) {
      return;
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Quyền truy cập",

          "UPT Life cần quyền truy cập thư viện ảnh để gửi ảnh.",
        );

        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],

        allowsMultipleSelection: true,

        selectionLimit: 6,

        quality: 0.85,
      });

      if (result.canceled || result.assets.length === 0) {
        return;
      }

      const imageUris = result.assets.map((asset) => asset.uri);

      setSendingImage(true);

      const newMessage = await sendImageMessage(
        conversationId,

        imageUris,

        currentUserId,
      );

      setMessages((current) => mergeMessages(current, [newMessage]));

      isNearBottomRef.current = true;

      scrollToBottom(true);
    } catch (error) {
      console.error("SEND IMAGE MESSAGE ERROR:", error);

      Alert.alert(
        "Không thể gửi ảnh",

        error instanceof Error ? error.message : "Đã xảy ra lỗi khi gửi ảnh.",
      );
    } finally {
      setSendingImage(false);
    }
  };

  const handleMore = () => {
    if (!conversation || !currentUserId) {
      return;
    }

    if (conversation.isGroup) {
      router.push({
        pathname: "/chat/group-settings",

        params: {
          id: String(conversationId),
        },
      });

      return;
    }

    router.push({
      pathname: "/chat/personal-settings",

      params: {
        id: String(conversationId),
      },
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#2563EB" />

        <Text style={styles.loadingText}>Đang tải cuộc trò chuyện...</Text>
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

      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          {/* HEADER */}

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color="#111827" />
            </TouchableOpacity>

            <View style={styles.headerUser}>
              <View style={styles.headerAvatarWrapper}>
                {chatInfo.avatarUrl ? (
                  <Image
                    source={{
                      uri: `${API_URL}${chatInfo.avatarUrl}`,
                    }}
                    style={styles.headerAvatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.headerAvatar,

                      {
                        backgroundColor: chatInfo.avatarColor,
                      },
                    ]}
                  >
                    <Text style={styles.headerAvatarText}>
                      {chatInfo.avatar}
                    </Text>
                  </View>
                )}

                {chatInfo.online && <View style={styles.onlineDot} />}
              </View>

              <View style={styles.headerInfo}>
                <Text style={styles.headerName} numberOfLines={1}>
                  {chatInfo.name}
                </Text>

                <Text
                  style={[
                    styles.headerStatus,

                    !chatInfo.online && styles.headerStatusOffline,
                  ]}
                >
                  {typingName
                    ? `${typingName} đang nhập...`
                    : chatInfo.online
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
              <Ionicons name="ellipsis-horizontal" size={23} color="#374151" />
            </TouchableOpacity>
          </View>

          {/* CHAT */}

          <ScrollView
            ref={scrollViewRef}
            style={styles.chat}
            contentContainerStyle={styles.chatContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={({ nativeEvent }) => {
              const { contentOffset, contentSize, layoutMeasurement } =
                nativeEvent;

              const distanceFromBottom =
                contentSize.height -
                (contentOffset.y + layoutMeasurement.height);

              /*

               * Cách cuối dưới 120px

               * thì xem như đang ở cuối chat.

               */

              isNearBottomRef.current = distanceFromBottom < 120;
            }}
            onContentSizeChange={() => {
              /*

               * Chỉ tự xuống cuối DUY NHẤT

               * ở lần load đầu tiên.

               */

              if (firstLoadRef.current) {
                firstLoadRef.current = false;

                scrollToBottom(false);

                isNearBottomRef.current = true;
              }
            }}
          >
            <View style={styles.todayBadge}>
              <Text style={styles.todayText}>Hôm nay</Text>
            </View>

            <View style={styles.profileIntro}>
              {chatInfo.avatarUrl ? (
                <Image
                  source={{
                    uri: `${API_URL}${chatInfo.avatarUrl}`,
                  }}
                  style={styles.largeAvatar}
                />
              ) : (
                <View
                  style={[
                    styles.largeAvatar,

                    {
                      backgroundColor: chatInfo.avatarColor,
                    },
                  ]}
                >
                  <Text style={styles.largeAvatarText}>{chatInfo.avatar}</Text>
                </View>
              )}

              <Text style={styles.introName}>{chatInfo.name}</Text>

              <Text style={styles.introMajor}>{chatInfo.major}</Text>

              <Text style={styles.introText}>
                {chatInfo.isGroup
                  ? "Cuộc trò chuyện nhóm trên UPT Life"
                  : "Hai bạn đã kết nối trên UPT Life"}
              </Text>
            </View>

            {loadingMessages && messages.length === 0 ? (
              <View style={styles.messagesLoading}>
                <ActivityIndicator size="small" color="#2563EB" />

                <Text style={styles.messagesLoadingText}>
                  Đang tải tin nhắn...
                </Text>
              </View>
            ) : messages.length === 0 ? (
              <View style={styles.noMessages}>
                <Ionicons name="chatbubble-outline" size={30} color="#9CA3AF" />

                <Text style={styles.noMessagesText}>Chưa có tin nhắn</Text>
              </View>
            ) : (
              messages.map((message) => {
                const isMine = message.senderId === currentUserId;

                return (
                  <View
                    key={message.id}
                    style={[
                      styles.messageRow,

                      isMine ? styles.messageRowMine : styles.messageRowOther,
                    ]}
                  >
                    {!isMine && (
                      <View style={styles.smallAvatarWrapper}>
                        {message.sender.avatarUrl ? (
                          <Image
                            source={{
                              uri: `${API_URL}${message.sender.avatarUrl}`,
                            }}
                            style={styles.smallAvatar}
                          />
                        ) : (
                          <View
                            style={[
                              styles.smallAvatar,

                              {
                                backgroundColor: chatInfo.avatarColor,
                              },
                            ]}
                          >
                            <Text style={styles.smallAvatarText}>
                              {getInitials(message.sender.fullName)}
                            </Text>
                          </View>
                        )}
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
                      {chatInfo.isGroup && !isMine && (
                        <Text style={styles.senderName}>
                          {message.sender.fullName}
                        </Text>
                      )}

                      <View
                        style={[
                          message.images?.length > 0
                            ? styles.imageMessageContainer
                            : styles.messageBubble,

                          message.images?.length === 0 &&
                            (isMine
                              ? styles.messageBubbleMine
                              : styles.messageBubbleOther),
                        ]}
                      >
                        {/* ẢNH */}

                        {message.images?.length > 0 && (
                          <View
                            style={[
                              styles.messageImagesGrid,

                              message.images.length === 1 &&
                                styles.messageImagesGridSingle,
                            ]}
                          >
                            {message.images.map((image) => (
                              <TouchableOpacity
                                key={image.id}
                                activeOpacity={0.9}
                              >
                                <Image
                                  source={{
                                    uri: `${API_URL}${image.imageUrl}`,
                                  }}
                                  style={[
                                    styles.messageImage,

                                    message.images.length === 1 &&
                                      styles.messageImageSingle,
                                  ]}
                                  resizeMode="cover"
                                />
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}

                        {/* TEXT */}

                        {message.content.trim().length > 0 && (
                          <View
                            style={[
                              styles.messageBubble,

                              isMine
                                ? styles.messageBubbleMine
                                : styles.messageBubbleOther,

                              message.images?.length > 0 &&
                                styles.messageTextWithImages,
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
                        )}
                      </View>

                      <View
                        style={[
                          styles.messageMeta,

                          isMine
                            ? styles.messageMetaMine
                            : styles.messageMetaOther,
                        ]}
                      >
                        <Text style={styles.messageTime}>
                          {formatTime(message.createdAt)}
                        </Text>

                        {isMine && (
                          <View style={styles.messageStatus}>
                            <Ionicons
                              name={
                                message.isRead ? "checkmark-done" : "checkmark"
                              }
                              size={14}
                              color={message.isRead ? "#2563EB" : "#9CA3AF"}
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
              disabled={sendingImage}
              onPress={handlePickImages}
            >
              {sendingImage ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Ionicons name="images-outline" size={25} color="#2563EB" />
              )}
            </TouchableOpacity>

            <View style={styles.inputWrapper}>
              <TextInput
                value={messageText}
                onChangeText={(value) => {
                  setMessageText(value);

                  if (!Number.isInteger(conversationId)) {
                    return;
                  }

                  if (value.trim().length === 0) {
                    stopTyping(conversationId);

                    if (typingTimeoutRef.current) {
                      clearTimeout(typingTimeoutRef.current);
                      typingTimeoutRef.current = null;
                    }

                    return;
                  }

                  startTyping(conversationId);

                  if (typingTimeoutRef.current) {
                    clearTimeout(typingTimeoutRef.current);
                  }

                  typingTimeoutRef.current = setTimeout(() => {
                    stopTyping(conversationId);
                    typingTimeoutRef.current = null;
                  }, 1000);
                }}
                onBlur={() => {
                  if (Number.isInteger(conversationId)) {
                    stopTyping(conversationId);
                  }
                }}
                placeholder="Nhập tin nhắn..."
                placeholderTextColor="#9CA3AF"
                style={styles.input}
                multiline
                maxLength={2000}
                editable={!sending}
              />

              {messageText.length > 0 && (
                <Text style={styles.inputCount}>{messageText.length}/2000</Text>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.sendButton,

                (!messageText.trim() || sending) && styles.sendButtonDisabled,
              ]}
              activeOpacity={0.8}
              onPress={handleSend}
              disabled={!messageText.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons
                  name="send"
                  size={19}
                  color={messageText.trim() ? "#fff" : "#9CA3AF"}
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

    backgroundColor: "#F5F7FB",
  },

  /* =========================

     LOADING

  ========================= */

  loadingScreen: {
    flex: 1,

    backgroundColor: "#F5F7FB",

    alignItems: "center",

    justifyContent: "center",
  },

  loadingText: {
    marginTop: 12,

    color: "#64748B",

    fontSize: 14,

    fontWeight: "500",
  },

  /* =========================

     HEADER

  ========================= */

  header: {
    minHeight: 68,

    backgroundColor: "#FFFFFF",

    flexDirection: "row",

    alignItems: "center",

    paddingHorizontal: 12,

    borderBottomWidth: 1,

    borderBottomColor: "#E8ECF3",

    shadowColor: "#000",

    shadowOffset: {
      width: 0,

      height: 2,
    },

    shadowOpacity: 0.04,

    shadowRadius: 5,

    elevation: 2,
  },

  backButton: {
    width: 42,

    height: 42,

    borderRadius: 21,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#F5F7FB",
  },

  headerUser: {
    flex: 1,

    flexDirection: "row",

    alignItems: "center",

    marginLeft: 10,
  },

  headerAvatarWrapper: {
    width: 44,

    height: 44,

    position: "relative",
  },

  headerAvatar: {
    width: 44,

    height: 44,

    borderRadius: 22,

    alignItems: "center",

    justifyContent: "center",
  },

  headerAvatarText: {
    color: "#FFFFFF",

    fontSize: 13,

    fontWeight: "800",
  },

  onlineDot: {
    position: "absolute",

    width: 12,

    height: 12,

    borderRadius: 6,

    right: -1,

    bottom: 1,

    backgroundColor: "#22C55E",

    borderWidth: 2,

    borderColor: "#FFFFFF",
  },

  headerInfo: {
    flex: 1,

    marginLeft: 10,

    justifyContent: "center",
  },

  headerName: {
    fontSize: 15,

    fontWeight: "700",

    color: "#111827",

    maxWidth: "95%",
  },

  headerStatus: {
    marginTop: 3,

    fontSize: 12,

    color: "#16A34A",

    fontWeight: "500",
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

    backgroundColor: "#F5F7FB",

    marginLeft: 6,
  },

  /* =========================

     CHAT

  ========================= */

  chat: {
    flex: 1,

    backgroundColor: "#F5F7FB",
  },

  chatContent: {
    paddingHorizontal: 15,

    paddingTop: 18,

    paddingBottom: 24,
  },

  /* =========================

     TODAY

  ========================= */

  todayBadge: {
    alignSelf: "center",

    backgroundColor: "#E9EDF5",

    borderRadius: 20,

    paddingHorizontal: 13,

    paddingVertical: 6,

    marginBottom: 20,
  },

  todayText: {
    color: "#64748B",

    fontSize: 11,

    fontWeight: "600",
  },

  /* =========================

     PROFILE INTRO

  ========================= */

  profileIntro: {
    alignItems: "center",

    marginBottom: 25,

    paddingHorizontal: 20,
  },

  largeAvatar: {
    width: 72,

    height: 72,

    borderRadius: 36,

    alignItems: "center",

    justifyContent: "center",

    marginBottom: 10,
  },

  largeAvatarText: {
    color: "#FFFFFF",

    fontSize: 20,

    fontWeight: "800",
  },

  introName: {
    color: "#111827",

    fontSize: 16,

    fontWeight: "700",

    textAlign: "center",
  },

  introMajor: {
    color: "#64748B",

    fontSize: 12,

    marginTop: 4,

    textAlign: "center",
  },

  introText: {
    color: "#94A3B8",

    fontSize: 11,

    marginTop: 7,

    textAlign: "center",
  },

  /* =========================

     MESSAGE LOADING

  ========================= */

  messagesLoading: {
    alignItems: "center",

    justifyContent: "center",

    paddingVertical: 25,
  },

  messagesLoadingText: {
    marginTop: 8,

    color: "#94A3B8",

    fontSize: 12,
  },

  /* =========================

     NO MESSAGE

  ========================= */

  noMessages: {
    alignItems: "center",

    justifyContent: "center",

    paddingVertical: 35,
  },

  noMessagesText: {
    marginTop: 9,

    color: "#94A3B8",

    fontSize: 12,

    fontWeight: "500",
  },

  /* =========================

     MESSAGE ROW

  ========================= */

  messageRow: {
    width: "100%",

    flexDirection: "row",

    marginBottom: 14,
  },

  messageRowMine: {
    justifyContent: "flex-end",
  },

  messageRowOther: {
    justifyContent: "flex-start",
  },

  /* =========================

     SMALL AVATAR

  ========================= */

  smallAvatarWrapper: {
    width: 32,

    height: 32,

    marginRight: 8,

    marginTop: 2,
  },

  smallAvatar: {
    width: 32,

    height: 32,

    borderRadius: 16,

    alignItems: "center",

    justifyContent: "center",
  },

  smallAvatarText: {
    color: "#FFFFFF",

    fontSize: 9,

    fontWeight: "800",
  },

  /* =========================

     MESSAGE GROUP

  ========================= */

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
    color: "#64748B",

    fontSize: 10,

    fontWeight: "600",

    marginBottom: 4,

    marginLeft: 5,
  },

  /* =========================

     MESSAGE BUBBLE

  ========================= */

  messageBubble: {
    paddingHorizontal: 14,

    paddingVertical: 10,

    borderRadius: 18,
  },

  messageBubbleMine: {
    backgroundColor: "#2563EB",

    borderBottomRightRadius: 5,

    shadowColor: "#2563EB",

    shadowOffset: {
      width: 0,

      height: 2,
    },

    shadowOpacity: 0.12,

    shadowRadius: 4,

    elevation: 2,
  },

  messageBubbleOther: {
    backgroundColor: "#FFFFFF",

    borderBottomLeftRadius: 5,

    borderWidth: 1,

    borderColor: "#E7EAF0",

    shadowColor: "#000",

    shadowOffset: {
      width: 0,

      height: 1,
    },

    shadowOpacity: 0.03,

    shadowRadius: 3,

    elevation: 1,
  },

  messageText: {
    fontSize: 14,

    lineHeight: 21,
  },

  messageTextMine: {
    color: "#FFFFFF",
  },

  messageTextOther: {
    color: "#1F2937",
  },

  /* =========================

     MESSAGE META

  ========================= */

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
    color: "#94A3B8",

    fontSize: 10,
  },

  messageStatus: {
    marginLeft: 3,

    alignItems: "center",

    justifyContent: "center",
  },

  /* =========================

     INPUT AREA

  ========================= */

  inputArea: {
    minHeight: 70,

    backgroundColor: "#FFFFFF",

    borderTopWidth: 1,

    borderTopColor: "#E8ECF3",

    flexDirection: "row",

    alignItems: "flex-end",

    paddingHorizontal: 11,

    paddingVertical: 10,

    gap: 7,

    shadowColor: "#000",

    shadowOffset: {
      width: 0,

      height: -2,
    },

    shadowOpacity: 0.03,

    shadowRadius: 5,

    elevation: 3,
  },

  attachButton: {
    width: 40,

    height: 43,

    borderRadius: 21,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#EEF3FF",
  },

  inputWrapper: {
    flex: 1,

    minHeight: 43,

    maxHeight: 110,

    borderRadius: 22,

    backgroundColor: "#F3F5F8",

    borderWidth: 1,

    borderColor: "#E7EAF0",

    paddingLeft: 15,

    paddingRight: 10,

    justifyContent: "center",
  },

  input: {
    minHeight: 43,

    maxHeight: 90,

    color: "#111827",

    fontSize: 14,

    lineHeight: 20,

    paddingTop: 10,

    paddingBottom: 10,

    paddingRight: 3,
  },

  inputCount: {
    position: "absolute",

    right: 10,

    bottom: 2,

    color: "#94A3B8",

    fontSize: 9,
  },

  sendButton: {
    width: 43,

    height: 43,

    borderRadius: 22,

    backgroundColor: "#2563EB",

    alignItems: "center",

    justifyContent: "center",

    shadowColor: "#2563EB",

    shadowOffset: {
      width: 0,

      height: 3,
    },

    shadowOpacity: 0.2,

    shadowRadius: 5,

    elevation: 3,
  },

  sendButtonDisabled: {
    backgroundColor: "#E5E7EB",

    shadowOpacity: 0,

    elevation: 0,
  },

  imageMessageContainer: {
    maxWidth: 250,
  },

  messageImagesGrid: {
    flexDirection: "row",

    flexWrap: "wrap",

    gap: 4,

    maxWidth: 230,
  },

  messageImagesGridSingle: {
    maxWidth: 230,
  },

  messageImage: {
    width: 110,

    height: 110,

    borderRadius: 12,

    backgroundColor: "#E5E7EB",
  },

  messageImageSingle: {
    width: 220,

    height: 220,

    borderRadius: 16,
  },

  messageTextWithImages: {
    marginTop: 5,
  },
});
