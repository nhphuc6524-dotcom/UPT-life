import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
  Connection,
  createConversation,
  deleteConnection,
  getConnections,
  getStudents,
  sendConnection,
  updateConnection,
} from "../../services/api";
import { getCurrentUserId } from "../../services/auth";

type Student = {
  id: number;
  name: string;
  major: string;
  className: string;
  initials: string;
  color: string;
  avatarUrl: string | null;
  online: boolean;
};

const avatarColors = [
  "#2563EB",
  "#7C3AED",
  "#059669",
  "#DB2777",
  "#EA580C",
  "#0891B2",
];

const filters = ["Tất cả", "CNTT", "Kinh tế", "Thiết kế", "Ngoại ngữ"];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

export default function StudentsScreen() {
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("Tất cả");

  const [students, setStudents] = useState<Student[]>([]);

  const [connections, setConnections] = useState<Connection[]>([]);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);

  const [connectingId, setConnectingId] = useState<number | null>(null);

  // ============================================================
  // LOAD DATA
  // ============================================================

  const loadData = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      const userId = await getCurrentUserId();

      if (!userId) {
        Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
        return;
      }

      setCurrentUserId(userId);

      const [studentData, connectionData] = await Promise.all([
        getStudents(),
        getConnections(userId),
      ]);

      const formattedStudents = studentData
        .filter((student) => student.id !== userId)
        .map((student, index) => ({
          id: student.id,
          name: student.fullName,
          major: student.major || "Chưa cập nhật",
          className: student.className || "Chưa cập nhật",

          initials: getInitials(student.fullName),

          avatarUrl: student.avatarUrl ?? null,

          color: avatarColors[index % avatarColors.length],

          online: student.isOnline,
        }));

      setStudents(formattedStudents);
      setConnections(connectionData);
    } catch (error) {
      console.error("Load students error:", error);

      Alert.alert("Lỗi", "Không thể tải dữ liệu sinh viên.");
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, []);

  // ============================================================
  // AUTO REFRESH CONNECTIONS
  // ============================================================

  useFocusEffect(
    useCallback(() => {
      // Tải ngay khi mở màn hình
      loadData(true);

      // Kiểm tra lại mỗi 3 giây
      const interval = setInterval(() => {
        loadData(false);
      }, 3000);

      return () => {
        clearInterval(interval);
      };
    }, [loadData]),
  );
  // ============================================================
  // FIND CONNECTION
  // ============================================================

  const getConnection = (studentId: number) => {
    return connections.find((connection) => connection.user.id === studentId);
  };

  // ============================================================
  // FILTER STUDENTS
  // ============================================================

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const keyword = search.toLowerCase().trim();

      const matchesSearch =
        student.name.toLowerCase().includes(keyword) ||
        student.major.toLowerCase().includes(keyword) ||
        student.className.toLowerCase().includes(keyword);

      let matchesFilter = true;

      if (selectedFilter === "CNTT") {
        matchesFilter =
          student.major === "Công nghệ thông tin" ||
          student.major === "Kỹ thuật phần mềm";
      }

      if (selectedFilter === "Kinh tế") {
        matchesFilter = student.major === "Kinh doanh quốc tế";
      }

      if (selectedFilter === "Thiết kế") {
        matchesFilter = student.major === "Thiết kế đồ họa";
      }

      if (selectedFilter === "Ngoại ngữ") {
        matchesFilter = student.major === "Ngôn ngữ Anh";
      }

      return matchesSearch && matchesFilter;
    });
  }, [students, search, selectedFilter]);

  // ============================================================
  // SEND CONNECTION
  // ============================================================

  const handleConnect = async (studentId: number) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }

    const connection = getConnection(studentId);

    if (connection) {
      if (connection.status === "ACCEPTED") {
        Alert.alert("Đã kết nối", "Hai bạn đã là bạn bè.");
        return;
      }

      if (connection.status === "PENDING") {
        if (connection.receiverId === currentUserId) {
          return;
        }

        Alert.alert(
          "Đã gửi lời mời",
          "Bạn đã gửi lời mời kết nối cho sinh viên này.",
        );
        return;
      }
    }

    try {
      setConnectingId(studentId);

      const newConnection = await sendConnection(studentId, currentUserId);

      setConnections((current) => [
        ...current,
        {
          id: newConnection.id,
          senderId: newConnection.senderId,
          receiverId: newConnection.receiverId,
          status: newConnection.status,
          createdAt: newConnection.createdAt,
          user: newConnection.receiver,
        },
      ]);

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

  // ============================================================
  // ACCEPT CONNECTION
  // ============================================================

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
          item.id === connection.id
            ? {
                ...item,
                status: "ACCEPTED",
              }
            : item,
        ),
      );

      Alert.alert("Thành công", "Đã chấp nhận lời mời kết nối.");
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

  // ============================================================
  // REMOVE PENDING INVITATION
  // ============================================================

  const handleRemoveInvitation = (connection: Connection) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }

    Alert.alert(
      "Gỡ lời mời",
      `Bạn có chắc muốn gỡ lời mời kết nối với ${connection.user.fullName}?`,
      [
        {
          text: "Không",
          style: "cancel",
        },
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

              Alert.alert("Đã gỡ", "Đã gỡ lời mời kết nối.");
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

  // ============================================================
  // UNFRIEND
  // ============================================================

  const handleUnfriend = (connection: Connection) => {
    if (!currentUserId) {
      Alert.alert("Phiên đăng nhập", "Vui lòng đăng nhập lại.");
      return;
    }

    Alert.alert(
      "Hủy kết bạn",
      `Bạn có chắc muốn hủy kết bạn với ${connection.user.fullName}?`,
      [
        {
          text: "Không",
          style: "cancel",
        },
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
                "Hai bạn đã hủy kết nối. Lịch sử tin nhắn vẫn được giữ nguyên.",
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

  // ============================================================
  // OPEN CHAT
  // ============================================================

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
        params: {
          id: String(conversation.id),
        },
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

  // ============================================================
  // BUTTON HANDLER
  // ============================================================

  const handleAction = (
    student: Student,
    connection: Connection | undefined,
  ) => {
    if (!connection) {
      handleConnect(student.id);
      return;
    }

    if (connection.status === "PENDING") {
      const isIncoming = connection.receiverId === currentUserId;

      if (isIncoming) {
        handleAccept(connection);
      } else {
        handleRemoveInvitation(connection);
      }

      return;
    }

    if (connection.status === "ACCEPTED") {
      Alert.alert("Bạn bè", `Bạn và ${student.name} đang là bạn bè.`, [
        {
          text: "Đóng",
          style: "cancel",
        },
        {
          text: "Nhắn tin",
          onPress: () => handleMessage(student.id),
        },
        {
          text: "Hủy kết bạn",
          style: "destructive",
          onPress: () => handleUnfriend(connection),
        },
      ]);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Sinh viên</Text>

            <Text style={styles.subtitle}>
              Kết nối với sinh viên trong trường
            </Text>
          </View>

          <TouchableOpacity style={styles.filterButton} activeOpacity={0.7}>
            <Ionicons name="options-outline" size={22} color="#2563EB" />
          </TouchableOpacity>
        </View>

        {/* SEARCH */}
        <View style={styles.search}>
          <Ionicons name="search-outline" size={21} color="#777" />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm kiếm sinh viên..."
            placeholderTextColor="#999"
            style={styles.searchInput}
          />

          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={20} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        {/* FILTER */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterContent}
        >
          {filters.map((filter) => {
            const active = selectedFilter === filter;

            return (
              <TouchableOpacity
                key={filter}
                activeOpacity={0.7}
                onPress={() => setSelectedFilter(filter)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {filter}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* RESULT HEADER */}
        <View style={styles.resultHeader}>
          <Text style={styles.resultText}>
            {filteredStudents.length} sinh viên
          </Text>

          <TouchableOpacity>
            <Text style={styles.sortText}>Mới nhất</Text>
          </TouchableOpacity>
        </View>

        {/* LOADING */}
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#2563EB" />

            <Text style={styles.loadingText}>
              Đang tải danh sách sinh viên...
            </Text>
          </View>
        ) : filteredStudents.length > 0 ? (
          filteredStudents.map((student) => {
            const connection = getConnection(student.id);

            const status = connection?.status;

            const isConnecting = connectingId === student.id;

            const isFriend = status === "ACCEPTED";

            const isPending = status === "PENDING";

            const isIncomingPending =
              isPending && connection?.receiverId === currentUserId;

            const isOutgoingPending =
              isPending && connection?.senderId === currentUserId;

            return (
              <View key={student.id} style={styles.studentCard}>
                {/* ============================= */}
                {/* TOP: AVATAR + INFO */}
                {/* ============================= */}

                <View style={styles.studentTopRow}>
                  {/* AVATAR */}
                  <TouchableOpacity
                    style={styles.avatarWrapper}
                    activeOpacity={0.8}
                    onPress={() =>
                      router.push({
                        pathname: "/students/[id]",
                        params: {
                          id: String(student.id),
                        },
                      })
                    }
                  >
                    {student.avatarUrl ? (
                      <Image
                        source={{
                          uri: student.avatarUrl.startsWith("http")
                            ? student.avatarUrl
                            : `${API_URL}${student.avatarUrl}`,
                        }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatar,
                          {
                            backgroundColor: student.color,
                          },
                        ]}
                      >
                        <Text style={styles.avatarText}>
                          {student.initials}
                        </Text>
                      </View>
                    )}

                    {student.online && <View style={styles.onlineDot} />}
                  </TouchableOpacity>

                  {/* INFO */}
                  <TouchableOpacity
                    style={styles.studentInfo}
                    activeOpacity={0.8}
                    onPress={() =>
                      router.push({
                        pathname: "/students/[id]",
                        params: {
                          id: String(student.id),
                        },
                      })
                    }
                  >
                    <Text
                      style={styles.studentName}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {student.name}
                    </Text>

                    <Text
                      style={styles.major}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {student.major}
                    </Text>

                    <View style={styles.classRow}>
                      <Ionicons name="school-outline" size={14} color="#777" />

                      <Text
                        style={styles.classText}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {student.className}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* ============================= */}
                {/* ACTIONS */}
                {/* ============================= */}

                <View style={styles.actionContainer}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    disabled={isConnecting}
                    onPress={() => handleMessage(student.id)}
                    style={styles.messageButton}
                  >
                    <Ionicons
                      name="chatbubble-outline"
                      size={18}
                      color="#2563EB"
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    disabled={isConnecting}
                    onPress={() => handleAction(student, connection)}
                    style={[
                      styles.connectButton,
                      isFriend && styles.connectedButton,
                      isOutgoingPending && styles.pendingButton,
                      isIncomingPending && styles.acceptButton,
                    ]}
                  >
                    {isConnecting ? (
                      <ActivityIndicator size="small" color="#2563EB" />
                    ) : (
                      <>
                        <Ionicons
                          name={
                            isFriend
                              ? "checkmark"
                              : isIncomingPending
                                ? "checkmark-circle-outline"
                                : isOutgoingPending
                                  ? "close-circle-outline"
                                  : "person-add-outline"
                          }
                          size={16}
                          color={
                            isFriend
                              ? "#16A34A"
                              : isIncomingPending
                                ? "#2563EB"
                                : isOutgoingPending
                                  ? "#DC2626"
                                  : "#2563EB"
                          }
                        />

                        <Text
                          style={[
                            styles.connectText,
                            isFriend && styles.connectedText,
                            isOutgoingPending && styles.removeText,
                            isIncomingPending && styles.acceptText,
                          ]}
                          numberOfLines={1}
                        >
                          {isFriend
                            ? "Bạn bè"
                            : isIncomingPending
                              ? "Chấp nhận"
                              : isOutgoingPending
                                ? "Gỡ lời mời"
                                : "Kết nối"}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        ) : (
          /* EMPTY */
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="search-outline" size={35} color="#2563EB" />
            </View>

            <Text style={styles.emptyTitle}>Không tìm thấy sinh viên</Text>

            <Text style={styles.emptyText}>
              Hãy thử tìm kiếm với từ khóa khác.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  /* =========================
     CONTAINER
  ========================= */

  container: {
    flex: 1,
    backgroundColor: "#FFFDF2",
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 30,
  },

  /* =========================
     HEADER
  ========================= */

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  title: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1238F5",
  },

  subtitle: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    fontWeight: "500",
  },

  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",

    alignItems: "center",
    justifyContent: "center",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  /* =========================
     SEARCH
  ========================= */

  search: {
    height: 52,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 16,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  searchInput: {
    flex: 1,
    marginLeft: 10,

    fontSize: 14,
    color: "#171717",

    paddingVertical: 0,
  },

  /* =========================
     FILTER
  ========================= */

  filterScroll: {
    marginTop: 16,
  },

  filterContent: {
    paddingRight: 10,
  },

  filterChip: {
    height: 36,

    paddingHorizontal: 16,

    borderRadius: 18,

    backgroundColor: "#FFFFFF",

    alignItems: "center",
    justifyContent: "center",

    marginRight: 8,

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  filterChipActive: {
    backgroundColor: "#1238F5",
    borderColor: "#1238F5",
  },

  filterText: {
    color: "#555",
    fontSize: 12,
    fontWeight: "600",
  },

  filterTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  /* =========================
     RESULT HEADER
  ========================= */

  resultHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",

    marginTop: 22,
    marginBottom: 12,
  },

  resultText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "600",
  },

  sortText: {
    fontSize: 13,
    color: "#1238F5",
    fontWeight: "700",
  },

  /* =========================
     LOADING
  ========================= */

  loading: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,

    alignItems: "center",
    justifyContent: "center",

    paddingVertical: 45,

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: "#6B7280",
  },

  /* =========================
     STUDENT CARD
  ========================= */

  studentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,

    padding: 14,
    marginBottom: 12,

    borderWidth: 1,
    borderColor: "#E5E7EB",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  studentTopRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },

  avatarWrapper: {
    width: 52,
    height: 52,
    position: "relative",
    flexShrink: 0,
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,

    alignItems: "center",
    justifyContent: "center",

    overflow: "hidden",
  },

  avatarText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },

  onlineDot: {
    position: "absolute",

    width: 12,
    height: 12,
    borderRadius: 6,

    backgroundColor: "#22C55E",

    borderWidth: 2,
    borderColor: "#FFFFFF",

    right: 0,
    bottom: 0,
  },

  studentInfo: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
  },

  studentName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#171717",

    width: "100%",
  },

  major: {
    fontSize: 12.5,
    color: "#6B7280",

    marginTop: 3,

    width: "100%",
  },

  classRow: {
    flexDirection: "row",
    alignItems: "center",

    marginTop: 5,

    minWidth: 0,
  },

  classText: {
    flex: 1,

    color: "#9CA3AF",
    fontSize: 11,

    marginLeft: 4,
  },

  actionContainer: {
    flexDirection: "row",
    alignItems: "center",

    width: "100%",

    gap: 8,

    marginTop: 12,
    paddingTop: 11,

    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },

  messageButton: {
    width: 42,
    height: 40,

    borderRadius: 11,

    backgroundColor: "#E8EDFF",

    alignItems: "center",
    justifyContent: "center",

    borderWidth: 1,
    borderColor: "#DCE4FF",

    flexShrink: 0,
  },

  connectButton: {
    flex: 1,
    height: 40,

    paddingHorizontal: 12,

    borderRadius: 11,

    backgroundColor: "#E8EDFF",

    alignItems: "center",
    justifyContent: "center",

    flexDirection: "row",

    borderWidth: 1,
    borderColor: "#DCE4FF",
  },

  connectText: {
    color: "#1238F5",

    fontSize: 12,
    fontWeight: "700",

    marginLeft: 5,
  },

  connectedButton: {
    backgroundColor: "#F0FDF4",
    borderColor: "#DCFCE7",
  },

  pendingButton: {
    backgroundColor: "#FFF1F2",
    borderColor: "#FFE4E6",
  },

  acceptButton: {
    backgroundColor: "#E8EDFF",
    borderColor: "#DCE4FF",
  },

  connectedText: {
    color: "#16A34A",
  },

  removeText: {
    color: "#DC2626",
  },

  acceptText: {
    color: "#1238F5",
  },

  /* =========================
     EMPTY
  ========================= */

  empty: {
    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    alignItems: "center",
    justifyContent: "center",

    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 50,

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  emptyIcon: {
    width: 76,
    height: 76,

    borderRadius: 38,

    backgroundColor: "#E8EDFF",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",

    color: "#171717",
  },

  emptyText: {
    fontSize: 13,

    color: "#9CA3AF",

    marginTop: 6,

    textAlign: "center",
  },
});
