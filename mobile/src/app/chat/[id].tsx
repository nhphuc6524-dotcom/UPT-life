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
  Modal,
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

// Bộ màu thống nhất với UPT Life – Campus Hub.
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

function getMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
}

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
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

function formatTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const formatted = date.toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  console.log("TIME CHECK:", dateString, formatted);

  return formatted;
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

  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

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

        avatarColor: UPT.navy,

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

      console.log("SEND TIME:", {
        deviceUTC: new Date().toISOString(),
        messageUTC: newMessage.createdAt,
        displayedTime: formatTime(newMessage.createdAt),
      });

      console.log("=== KIEM TRA GIO GUI TIN NHAN ===");
      console.log("Gio thiet bi UTC:", new Date().toISOString());
      console.log("Gio Backend:", newMessage.createdAt);
      console.log("Gio hien thi:", formatTime(newMessage.createdAt));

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
        <ActivityIndicator size="large" color={UPT.jade} />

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
          {/* HEADER – Campus Hub */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Quay lại danh sách tin nhắn"
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={21} color={UPT.white} />
            </TouchableOpacity>

            <View style={styles.headerUser}>
              <View style={styles.headerAvatarWrapper}>
                {chatInfo.avatarUrl ? (
                  <Image
                    source={{ uri: getMediaUrl(chatInfo.avatarUrl) }}
                    style={styles.headerAvatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.headerAvatar,
                      { backgroundColor: chatInfo.avatarColor },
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
                <Text style={styles.headerEyebrow}>
                  UPT LIFE / {chatInfo.isGroup ? "NHÓM" : "TRÒ CHUYỆN"}
                </Text>
                <Text style={styles.headerName} numberOfLines={1}>
                  {chatInfo.name}
                </Text>
                <View style={styles.headerStatusRow}>
                  <View
                    style={[
                      styles.statusMiniDot,
                      !chatInfo.online && styles.statusMiniDotOffline,
                    ]}
                  />
                  <Text
                    style={[
                      styles.headerStatus,
                      !chatInfo.online && styles.headerStatusOffline,
                    ]}
                    numberOfLines={1}
                  >
                    {typingName
                      ? `${typingName} đang nhập...`
                      : chatInfo.isGroup
                        ? chatInfo.major
                        : chatInfo.online
                          ? "Đang hoạt động"
                          : "Ngoại tuyến"}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.moreButton}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Cài đặt cuộc trò chuyện"
              onPress={handleMore}
            >
              <Ionicons
                name="ellipsis-horizontal"
                size={22}
                color={UPT.white}
              />
            </TouchableOpacity>
          </View>

          {/* CHAT */}

          <ScrollView
            ref={scrollViewRef}
            style={styles.chat}
            contentContainerStyle={styles.chatContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === "ios" ? "interactive" : "on-drag"
            }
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
              <Ionicons name="school-outline" size={12} color={UPT.jade} />
              <Text style={styles.todayText}>KHÔNG GIAN KẾT NỐI UPT</Text>
            </View>

            {messages.length === 0 && (
              <View style={styles.profileIntro}>
                <View style={styles.introBadge}>
                  <Ionicons
                    name="sparkles-outline"
                    size={13}
                    color={UPT.navy}
                  />
                  <Text style={styles.introBadgeText}>
                    CÂU CHUYỆN SÂN TRƯỜNG
                  </Text>
                </View>
                {chatInfo.avatarUrl ? (
                  <Image
                    source={{ uri: getMediaUrl(chatInfo.avatarUrl) }}
                    style={styles.largeAvatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.largeAvatar,
                      { backgroundColor: chatInfo.avatarColor },
                    ]}
                  >
                    <Text style={styles.largeAvatarText}>
                      {chatInfo.avatar}
                    </Text>
                  </View>
                )}
                <Text style={styles.introName}>{chatInfo.name}</Text>
                <Text style={styles.introMajor}>{chatInfo.major}</Text>
                <Text style={styles.introText}>
                  {chatInfo.isGroup
                    ? "Nơi cả nhóm chia sẻ, học tập và giữ liên lạc."
                    : "Một lời chào nhỏ có thể bắt đầu tình bạn lớn."}
                </Text>
              </View>
            )}

            {loadingMessages && messages.length === 0 ? (
              <View style={styles.messagesLoading}>
                <ActivityIndicator size="small" color={UPT.jade} />

                <Text style={styles.messagesLoadingText}>
                  Đang tải tin nhắn...
                </Text>
              </View>
            ) : messages.length === 0 ? (
              <View style={styles.noMessages}>
                <View style={styles.noMessagesIcon}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={25}
                    color={UPT.navy}
                  />
                </View>
                <Text style={styles.noMessagesText}>Chưa có tin nhắn</Text>
                <Text style={styles.noMessagesHint}>
                  Gửi lời chào đầu tiên nhé!
                </Text>
              </View>
            ) : (
              messages.map((message) => {
                const isMine = message.senderId === currentUserId;
                const attachedImages = Array.isArray(message.images)
                  ? message.images
                  : [];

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
                              uri: getMediaUrl(message.sender.avatarUrl),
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

                      {/* Ảnh gửi trong hội thoại */}
                      {attachedImages.length > 0 && (
                        <View style={styles.imageMessageContainer}>
                          <View
                            style={[
                              styles.messageImagesGrid,
                              attachedImages.length === 1 &&
                                styles.messageImagesGridSingle,
                            ]}
                          >
                            {attachedImages.map((image) => (
                              <TouchableOpacity
                                key={image.id}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                accessibilityLabel="Xem ảnh toàn màn hình"
                                onPress={() =>
                                  setPreviewImageUrl(
                                    getMediaUrl(image.imageUrl),
                                  )
                                }
                              >
                                <Image
                                  source={{ uri: getMediaUrl(image.imageUrl) }}
                                  style={[
                                    styles.messageImage,
                                    attachedImages.length === 1 &&
                                      styles.messageImageSingle,
                                  ]}
                                  resizeMode="cover"
                                />
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      )}

                      {/* Chỉ một lớp bubble, tránh padding chồng nhau */}
                      {Boolean(message.content?.trim()) && (
                        <View
                          style={[
                            styles.messageBubble,
                            isMine
                              ? styles.messageBubbleMine
                              : styles.messageBubbleOther,
                            attachedImages.length > 0 &&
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
                              color={message.isRead ? UPT.jade : UPT.muted}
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
                <ActivityIndicator size="small" color={UPT.jade} />
              ) : (
                <Ionicons name="images-outline" size={22} color={UPT.navy} />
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
                onFocus={() => {
                  isNearBottomRef.current = true;
                  scrollToBottom(true);
                }}
                placeholder="Gửi lời nhắn đến UPT..."
                placeholderTextColor={UPT.muted}
                style={styles.input}
                multiline
                maxLength={2000}
                editable={!sending}
              />

              {messageText.length >= 1800 && (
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
                <ActivityIndicator size="small" color={UPT.white} />
              ) : (
                <Ionicons
                  name="send"
                  size={19}
                  color={messageText.trim() ? UPT.white : UPT.muted}
                />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal
        visible={Boolean(previewImageUrl)}
        transparent={false}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPreviewImageUrl(null)}
      >
        <SafeAreaView style={styles.viewerScreen} edges={["top", "bottom"]}>
          <View style={styles.viewerHeader}>
            <View style={styles.viewerBrand}>
              <Ionicons name="images-outline" size={16} color={UPT.gold} />
              <Text style={styles.viewerBrandText}>ẢNH TRÒ CHUYỆN</Text>
            </View>
            <TouchableOpacity
              style={styles.viewerClose}
              onPress={() => setPreviewImageUrl(null)}
              accessibilityRole="button"
              accessibilityLabel="Đóng ảnh"
            >
              <Ionicons name="close" size={24} color={UPT.white} />
            </TouchableOpacity>
          </View>
          {previewImageUrl ? (
            <Image
              source={{ uri: previewImageUrl }}
              style={styles.viewerImage}
              resizeMode="contain"
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: UPT.navy },
  container: { flex: 1, backgroundColor: UPT.paper },
  loadingScreen: {
    flex: 1,
    backgroundColor: UPT.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    color: UPT.muted,
    fontSize: 13,
    fontWeight: "600",
  },

  // Header dành riêng cho UPT Life
  header: {
    minHeight: 78,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 2,
    borderBottomColor: UPT.gold,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#275675",
    alignItems: "center",
    justifyContent: "center",
  },
  headerUser: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 9,
  },
  headerAvatarWrapper: { width: 43, height: 43, position: "relative" },
  headerAvatar: {
    width: 43,
    height: 43,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatarText: { color: UPT.white, fontSize: 13, fontWeight: "900" },
  onlineDot: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: UPT.jade,
    borderWidth: 2.5,
    borderColor: UPT.navy,
  },
  headerInfo: { flex: 1, minWidth: 0, marginLeft: 9, justifyContent: "center" },
  headerEyebrow: {
    fontSize: 8.5,
    letterSpacing: 1.25,
    color: UPT.gold,
    fontWeight: "900",
    marginBottom: 3,
  },
  headerName: { fontSize: 14.5, fontWeight: "900", color: UPT.white },
  headerStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 3,
  },
  statusMiniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.mint,
  },
  statusMiniDotOffline: { backgroundColor: "#9AB4C6" },
  headerStatus: {
    flex: 1,
    minWidth: 0,
    fontSize: 10.5,
    color: UPT.mint,
    fontWeight: "700",
  },
  headerStatusOffline: { color: "#C0D0DC" },
  moreButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#275675",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },

  chat: { flex: 1, backgroundColor: UPT.paper },
  chatContent: {
    flexGrow: 1,
    paddingHorizontal: 13,
    paddingTop: 15,
    paddingBottom: 23,
  },
  todayBadge: {
    alignSelf: "center",
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#E9F4EF",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#D8E9E3",
  },
  todayText: {
    color: UPT.jade,
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 0.9,
  },

  // Card giới thiệu chỉ hiện khi chưa có tin nhắn
  profileIntro: {
    marginHorizontal: 3,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 20,
    alignItems: "center",
    marginBottom: 20,
  },
  introBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: UPT.mint,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 9,
    marginBottom: 13,
  },
  introBadgeText: {
    color: UPT.navy,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  largeAvatar: {
    width: 66,
    height: 66,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
    borderWidth: 2,
    borderColor: UPT.gold,
  },
  largeAvatarText: { color: UPT.white, fontSize: 20, fontWeight: "900" },
  introName: {
    color: UPT.navy,
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  introMajor: {
    color: UPT.jade,
    fontSize: 11.5,
    marginTop: 4,
    textAlign: "center",
    fontWeight: "700",
  },
  introText: {
    color: UPT.muted,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 9,
    textAlign: "center",
  },
  messagesLoading: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 25,
  },
  messagesLoadingText: { marginTop: 8, color: UPT.muted, fontSize: 12 },
  noMessages: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },
  noMessagesIcon: {
    height: 52,
    width: 52,
    borderRadius: 17,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  noMessagesText: { fontSize: 13, color: UPT.navy, fontWeight: "900" },
  noMessagesHint: { fontSize: 11.5, color: UPT.muted, marginTop: 4 },

  messageRow: { width: "100%", flexDirection: "row", marginBottom: 14 },
  messageRowMine: { justifyContent: "flex-end" },
  messageRowOther: { justifyContent: "flex-start" },
  smallAvatarWrapper: { width: 31, height: 31, marginRight: 7, marginTop: 2 },
  smallAvatar: {
    width: 31,
    height: 31,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  smallAvatarText: { color: UPT.white, fontSize: 9, fontWeight: "900" },
  messageGroup: { maxWidth: "81%", minWidth: 0 },
  messageGroupMine: { alignItems: "flex-end" },
  messageGroupOther: { alignItems: "flex-start" },
  senderName: {
    fontSize: 10,
    color: UPT.jade,
    fontWeight: "800",
    marginLeft: 8,
    marginBottom: 4,
  },
  messageBubble: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
  },
  messageBubbleMine: { backgroundColor: UPT.navy, borderBottomRightRadius: 4 },
  messageBubbleOther: {
    backgroundColor: UPT.white,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  messageText: { fontSize: 14, lineHeight: 21 },
  messageTextMine: { color: UPT.white },
  messageTextOther: { color: UPT.ink },
  messageMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  messageMetaMine: { justifyContent: "flex-end" },
  messageMetaOther: { justifyContent: "flex-start" },
  messageTime: { color: UPT.muted, fontSize: 10 },
  messageStatus: {
    marginLeft: 2,
    justifyContent: "center",
    alignItems: "center",
  },

  // Trình soạn tin nhắn luôn nằm dưới nội dung và trong KeyboardAvoidingView
  inputArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: UPT.white,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
  },
  attachButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
  },
  inputWrapper: {
    flex: 1,
    minWidth: 0,
    minHeight: 43,
    maxHeight: 126,
    borderRadius: 15,
    backgroundColor: UPT.paper,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingLeft: 13,
    paddingRight: 8,
    justifyContent: "center",
  },
  input: {
    minHeight: 43,
    maxHeight: 107,
    fontSize: 13.5,
    lineHeight: 20,
    color: UPT.ink,
    paddingVertical: 10,
    paddingRight: 3,
    textAlignVertical: "center",
  },
  inputCount: {
    fontSize: 9,
    alignSelf: "flex-end",
    paddingBottom: 3,
    paddingRight: 5,
    color: UPT.muted,
  },
  sendButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: UPT.jade,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: { backgroundColor: "#E1E7E9" },

  imageMessageContainer: { maxWidth: 250 },
  messageImagesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    maxWidth: 230,
  },
  messageImagesGridSingle: { maxWidth: 230 },
  messageImage: {
    width: 109,
    height: 109,
    borderRadius: 13,
    backgroundColor: UPT.border,
  },
  messageImageSingle: { width: 218, height: 218, borderRadius: 16 },
  messageTextWithImages: { marginTop: 6 },

  viewerScreen: { flex: 1, backgroundColor: "#0D2132" },
  viewerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  viewerBrand: { flexDirection: "row", alignItems: "center", gap: 7 },
  viewerBrandText: {
    color: UPT.white,
    fontWeight: "900",
    letterSpacing: 1,
    fontSize: 10,
  },
  viewerClose: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: UPT.navySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  viewerImage: { flex: 1, width: "100%", height: "100%" },
});
