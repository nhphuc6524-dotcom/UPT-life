
import { Ionicons } from "@expo/vector-icons";
import {
  router,
  useFocusEffect,
} from "expo-router";
import {
  useCallback,
  useMemo,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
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

const filters = [
  "Tất cả",
  "CNTT",
  "Kinh tế",
  "Thiết kế",
  "Ngoại ngữ",
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (
    words[words.length - 2][0] +
    words[words.length - 1][0]
  ).toUpperCase();
}

export default function StudentsScreen() {
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] =
    useState("Tất cả");

  const [students, setStudents] = useState<Student[]>(
    []
  );

  const [connections, setConnections] = useState<
    Connection[]
  >([]);

  const [currentUserId, setCurrentUserId] =
    useState<number | null>(null);

  const [loading, setLoading] = useState(true);

  const [connectingId, setConnectingId] =
    useState<number | null>(null);

  // ============================================================
  // LOAD DATA
  // ============================================================

  const loadData = useCallback(
    async (showLoading = true) => {
      try {
        if (showLoading) {
          setLoading(true);
        }

      const userId = await getCurrentUserId();

      if (!userId) {
        Alert.alert(
          "Phiên đăng nhập",
          "Vui lòng đăng nhập lại."
        );
        return;
      }

      setCurrentUserId(userId);

      const [studentData, connectionData] =
        await Promise.all([
          getStudents(),
          getConnections(userId),
        ]);

      const formattedStudents = studentData
        .filter(
          (student) => student.id !== userId
        )
        .map((student, index) => ({
          id: student.id,
          name: student.fullName,
          major:
            student.major || "Chưa cập nhật",
          className:
            student.className ||
            "Chưa cập nhật",
          initials: getInitials(
            student.fullName
          ),
          color:
            avatarColors[
              index % avatarColors.length
            ],
          online: student.isOnline,
        }));

      setStudents(formattedStudents);
      setConnections(connectionData);
    } catch (error) {
      console.error(
        "Load students error:",
        error
      );

      Alert.alert(
        "Lỗi",
        "Không thể tải dữ liệu sinh viên."
      );
        } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  },
  []
);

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
  }, [loadData])
);
  // ============================================================
  // FIND CONNECTION
  // ============================================================

  const getConnection = (
    studentId: number
  ) => {
    return connections.find(
      (connection) =>
        connection.user.id === studentId
    );
  };

  // ============================================================
  // FILTER STUDENTS
  // ============================================================

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const keyword = search
        .toLowerCase()
        .trim();

      const matchesSearch =
        student.name
          .toLowerCase()
          .includes(keyword) ||
        student.major
          .toLowerCase()
          .includes(keyword) ||
        student.className
          .toLowerCase()
          .includes(keyword);

      let matchesFilter = true;

      if (selectedFilter === "CNTT") {
        matchesFilter =
          student.major ===
            "Công nghệ thông tin" ||
          student.major ===
            "Kỹ thuật phần mềm";
      }

      if (selectedFilter === "Kinh tế") {
        matchesFilter =
          student.major ===
          "Kinh doanh quốc tế";
      }

      if (selectedFilter === "Thiết kế") {
        matchesFilter =
          student.major ===
          "Thiết kế đồ họa";
      }

      if (selectedFilter === "Ngoại ngữ") {
        matchesFilter =
          student.major === "Ngôn ngữ Anh";
      }

      return (
        matchesSearch &&
        matchesFilter
      );
    });
  }, [
    students,
    search,
    selectedFilter,
  ]);

  // ============================================================
  // SEND CONNECTION
  // ============================================================

  const handleConnect = async (
    studentId: number
  ) => {
    if (!currentUserId) {
      Alert.alert(
        "Phiên đăng nhập",
        "Vui lòng đăng nhập lại."
      );
      return;
    }

    const connection =
      getConnection(studentId);

    if (connection) {
      if (
        connection.status === "ACCEPTED"
      ) {
        Alert.alert(
          "Đã kết nối",
          "Hai bạn đã là bạn bè."
        );
        return;
      }

      if (
        connection.status === "PENDING"
      ) {
        if (
          connection.receiverId ===
          currentUserId
        ) {
          return;
        }

        Alert.alert(
          "Đã gửi lời mời",
          "Bạn đã gửi lời mời kết nối cho sinh viên này."
        );
        return;
      }
    }

    try {
      setConnectingId(studentId);

      const newConnection =
        await sendConnection(
          studentId,
          currentUserId
        );

      setConnections((current) => [
        ...current,
        {
          id: newConnection.id,
          senderId:
            newConnection.senderId,
          receiverId:
            newConnection.receiverId,
          status:
            newConnection.status,
          createdAt:
            newConnection.createdAt,
          user: newConnection.receiver,
        },
      ]);

      Alert.alert(
        "Đã gửi lời mời",
        "Lời mời kết nối đã được gửi thành công."
      );
    } catch (error) {
      console.error(
        "Connect error:",
        error
      );

      Alert.alert(
        "Không thể kết nối",
        error instanceof Error
          ? error.message
          : "Vui lòng thử lại."
      );
    } finally {
      setConnectingId(null);
    }
  };

  // ============================================================
  // ACCEPT CONNECTION
  // ============================================================

  const handleAccept = async (
    connection: Connection
  ) => {
    if (!currentUserId) {
      Alert.alert(
        "Phiên đăng nhập",
        "Vui lòng đăng nhập lại."
      );
      return;
    }

    try {
      setConnectingId(
        connection.user.id
      );

      await updateConnection(
        connection.id,
        "ACCEPTED",
        currentUserId
      );

      setConnections((current) =>
        current.map((item) =>
          item.id === connection.id
            ? {
                ...item,
                status: "ACCEPTED",
              }
            : item
        )
      );

      Alert.alert(
        "Thành công",
        "Đã chấp nhận lời mời kết nối."
      );
    } catch (error) {
      console.error(
        "Accept connection error:",
        error
      );

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể chấp nhận lời mời."
      );
    } finally {
      setConnectingId(null);
    }
  };

  // ============================================================
  // REMOVE PENDING INVITATION
  // ============================================================

  const handleRemoveInvitation = (
    connection: Connection
  ) => {
    if (!currentUserId) {
      Alert.alert(
        "Phiên đăng nhập",
        "Vui lòng đăng nhập lại."
      );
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
              setConnectingId(
                connection.user.id
              );

              await deleteConnection(
                connection.id,
                currentUserId
              );

              setConnections((current) =>
                current.filter(
                  (item) =>
                    item.id !==
                    connection.id
                )
              );

              Alert.alert(
                "Đã gỡ",
                "Đã gỡ lời mời kết nối."
              );
            } catch (error) {
              console.error(
                "Remove invitation error:",
                error
              );

              Alert.alert(
                "Lỗi",
                error instanceof Error
                  ? error.message
                  : "Không thể gỡ lời mời."
              );
            } finally {
              setConnectingId(null);
            }
          },
        },
      ]
    );
  };

  // ============================================================
  // UNFRIEND
  // ============================================================

  const handleUnfriend = (
    connection: Connection
  ) => {
    if (!currentUserId) {
      Alert.alert(
        "Phiên đăng nhập",
        "Vui lòng đăng nhập lại."
      );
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
              setConnectingId(
                connection.user.id
              );

              await deleteConnection(
                connection.id,
                currentUserId
              );

              setConnections((current) =>
                current.filter(
                  (item) =>
                    item.id !==
                    connection.id
                )
              );

              Alert.alert(
                "Đã hủy kết bạn",
                "Hai bạn đã hủy kết nối. Lịch sử tin nhắn vẫn được giữ nguyên."
              );
            } catch (error) {
              console.error(
                "Unfriend error:",
                error
              );

              Alert.alert(
                "Lỗi",
                error instanceof Error
                  ? error.message
                  : "Không thể hủy kết bạn."
              );
            } finally {
              setConnectingId(null);
            }
          },
        },
      ]
    );
  };

  // ============================================================
  // OPEN CHAT
  // ============================================================

  const handleMessage = async (
    studentId: number
  ) => {
    if (!currentUserId) {
      Alert.alert(
        "Phiên đăng nhập",
        "Vui lòng đăng nhập lại."
      );
      return;
    }

    try {
      setConnectingId(studentId);

      const conversation =
        await createConversation(
          studentId,
          currentUserId
        );

      router.push({
        pathname: "/chat/[id]",
        params: {
          id: String(
            conversation.id
          ),
        },
      });
    } catch (error) {
      console.error(
        "Open chat error:",
        error
      );

      Alert.alert(
        "Lỗi",
        error instanceof Error
          ? error.message
          : "Không thể mở cuộc trò chuyện."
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
    connection:
      | Connection
      | undefined
  ) => {
    if (!connection) {
      handleConnect(student.id);
      return;
    }

    if (
      connection.status === "PENDING"
    ) {
      const isIncoming =
        connection.receiverId ===
        currentUserId;

      if (isIncoming) {
        handleAccept(connection);
      } else {
        handleRemoveInvitation(
          connection
        );
      }

      return;
    }

    if (
      connection.status === "ACCEPTED"
    ) {
      Alert.alert(
        "Bạn bè",
        `Bạn và ${student.name} đang là bạn bè.`,
        [
          {
            text: "Đóng",
            style: "cancel",
          },
          {
            text: "Nhắn tin",
            onPress: () =>
              handleMessage(
                student.id
              ),
          },
          {
            text: "Hủy kết bạn",
            style: "destructive",
            onPress: () =>
              handleUnfriend(
                connection
              ),
          },
        ]
      );
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.content
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>
              Sinh viên
            </Text>

            <Text style={styles.subtitle}>
              Kết nối với sinh viên trong trường
            </Text>
          </View>

          <TouchableOpacity
            style={styles.filterButton}
            activeOpacity={0.7}
          >
            <Ionicons
              name="options-outline"
              size={22}
              color="#2563EB"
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
            placeholder="Tìm kiếm sinh viên..."
            placeholderTextColor="#999"
            style={styles.searchInput}
          />

          {search.length > 0 && (
            <TouchableOpacity
              onPress={() =>
                setSearch("")
              }
            >
              <Ionicons
                name="close-circle"
                size={20}
                color="#999"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* FILTER */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={
            styles.filterContent
          }
        >
          {filters.map((filter) => {
            const active =
              selectedFilter === filter;

            return (
              <TouchableOpacity
                key={filter}
                activeOpacity={0.7}
                onPress={() =>
                  setSelectedFilter(
                    filter
                  )
                }
                style={[
                  styles.filterChip,
                  active &&
                    styles.filterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active &&
                      styles.filterTextActive,
                  ]}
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
            <Text style={styles.sortText}>
              Mới nhất
            </Text>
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
              Đang tải danh sách sinh viên...
            </Text>
          </View>
        ) : filteredStudents.length >
          0 ? (
          filteredStudents.map(
            (student) => {
              const connection =
                getConnection(
                  student.id
                );

              const status =
                connection?.status;

              const isConnecting =
                connectingId ===
                student.id;

              const isFriend =
                status === "ACCEPTED";

              const isPending =
                status === "PENDING";

              const isIncomingPending =
                isPending &&
                connection?.receiverId ===
                  currentUserId;

              const isOutgoingPending =
                isPending &&
                connection?.senderId ===
                  currentUserId;

              return (
                <View
                  key={student.id}
                  style={
                    styles.studentCard
                  }
                >
                  {/* AVATAR */}
                  <View
                    style={[
                      styles.avatar,
                      {
                        backgroundColor:
                          student.color,
                      },
                    ]}
                  >
                    <Text
                      style={
                        styles.avatarText
                      }
                    >
                      {student.initials}
                    </Text>

                    {student.online && (
                      <View
                        style={
                          styles.onlineDot
                        }
                      />
                    )}
                  </View>

                  {/* INFO */}
                  <View
                    style={
                      styles.studentInfo
                    }
                  >
                    <Text
                      style={
                        styles.studentName
                      }
                    >
                      {student.name}
                    </Text>

                    <Text
                      style={
                        styles.major
                      }
                    >
                      {student.major}
                    </Text>

                    <View
                      style={
                        styles.classRow
                      }
                    >
                      <Ionicons
                        name="school-outline"
                        size={14}
                        color="#777"
                      />

                      <Text
                        style={
                          styles.classText
                        }
                      >
                        {
                          student.className
                        }
                      </Text>
                    </View>
                  </View>

                  {/* ACTIONS */}
                  <View
                    style={
                      styles.actionContainer
                    }
                  >
                    {/* CHAT */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      disabled={
                        isConnecting
                      }
                      onPress={() =>
                        handleMessage(
                          student.id
                        )
                      }
                      style={
                        styles.messageButton
                      }
                    >
                      <Ionicons
                        name="chatbubble-outline"
                        size={17}
                        color="#2563EB"
                      />
                    </TouchableOpacity>

                    {/* CONNECTION */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      disabled={
                        isConnecting
                      }
                      onPress={() =>
                        handleAction(
                          student,
                          connection
                        )
                      }
                      style={[
                        styles.connectButton,

                        isFriend &&
                          styles.connectedButton,

                        isOutgoingPending &&
                          styles.pendingButton,

                        isIncomingPending &&
                          styles.acceptButton,
                      ]}
                    >
                      {isConnecting ? (
                        <ActivityIndicator
                          size="small"
                          color="#2563EB"
                        />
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

                              isFriend &&
                                styles.connectedText,

                              isOutgoingPending &&
                                styles.removeText,

                              isIncomingPending &&
                                styles.acceptText,
                            ]}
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
            }
          )
        ) : (
          /* EMPTY */
          <View style={styles.empty}>
            <View
              style={
                styles.emptyIcon
              }
            >
              <Ionicons
                name="search-outline"
                size={35}
                color="#2563EB"
              />
            </View>

            <Text
              style={
                styles.emptyTitle
              }
            >
              Không tìm thấy sinh viên
            </Text>

            <Text
              style={styles.emptyText}
            >
              Hãy thử tìm kiếm với từ khóa khác.
            </Text>
          </View>
        )}
      </ScrollView>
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
    justifyContent:
      "space-between",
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

  filterButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#fff",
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

  filterScroll: {
    marginTop: 15,
  },

  filterContent: {
    paddingRight: 10,
  },

  filterChip: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  filterChipActive: {
    backgroundColor: "#2563EB",
  },

  filterText: {
    color: "#555",
    fontSize: 12,
    fontWeight: "600",
  },

  filterTextActive: {
    color: "#fff",
  },

  resultHeader: {
    flexDirection: "row",
    justifyContent:
      "space-between",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 12,
  },

  resultText: {
    fontSize: 13,
    color: "#777",
    fontWeight: "600",
  },

  sortText: {
    fontSize: 13,
    color: "#2563EB",
    fontWeight: "600",
  },

  loading: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 70,
  },

  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: "#777",
  },

  studentCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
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
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#22C55E",
    borderWidth: 2,
    borderColor: "#fff",
    right: 0,
    bottom: 0,
  },

  studentInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },

  studentName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#222",
  },

  major: {
    fontSize: 12,
    color: "#777",
    marginTop: 4,
  },

  classRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
  },

  classText: {
    color: "#999",
    fontSize: 11,
    marginLeft: 4,
  },

  actionContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  messageButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },

  connectButton: {
    minWidth: 42,
    height: 38,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },

  connectedButton: {
    backgroundColor: "#F0FDF4",
  },

  pendingButton: {
    backgroundColor: "#FEF2F2",
  },

  acceptButton: {
    backgroundColor: "#EFF6FF",
  },

  connectText: {
    color: "#2563EB",
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 4,
  },

  connectedText: {
    color: "#16A34A",
  },

  removeText: {
    color: "#DC2626",
  },

  acceptText: {
    color: "#2563EB",
  },

  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 70,
  },

  emptyIcon: {
    width: 75,
    height: 75,
    borderRadius: 38,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },

  emptyText: {
    fontSize: 13,
    color: "#999",
    marginTop: 6,
  },
});

