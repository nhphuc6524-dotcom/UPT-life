import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
  createConversation,
  getConnections,
  type Connection,
} from "../services/api";
import { getCurrentUserId } from "../services/auth";

// Bộ nhận diện UPT Life – Campus Hub, thống nhất với Trang chủ và Sinh viên.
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

const AVATAR_TONES = [
  { bg: "#DDF4ED", fg: "#147765" },
  { bg: "#E0E7FF", fg: "#4338CA" },
  { bg: "#FFEFD2", fg: "#9D631A" },
  { bg: "#FCE7F3", fg: "#9D2861" },
  { bg: "#E8E9FB", fg: "#5552A5" },
  { bg: "#DFF4F8", fg: "#176C80" },
];

type OptionalStudentFields = {
  major?: string | null;
  className?: string | null;
  isOnline?: boolean;
};

function getInitials(name: string) {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
}

export default function MyConnectionsScreen() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [search, setSearch] = useState("");
  const [ascending, setAscending] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [openingChatId, setOpeningChatId] = useState<number | null>(null);

  // Chỉ lấy các kết nối đã chấp nhận; không đưa lời mời PENDING vào danh sách.
  const loadData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setLoadError(false);

    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }

      const data = await getConnections(userId);
      setConnections(data.filter((item) => item.status === "ACCEPTED"));
    } catch (error) {
      console.error("LOAD MY CONNECTIONS ERROR:", error);
      setLoadError(true);
      if (showLoading) {
        Alert.alert(
          "Không thể tải bạn bè",
          "Vui lòng kiểm tra kết nối rồi thử lại.",
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData(true);
    }, [loadData]),
  );

  const filteredConnections = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase("vi-VN");

    return connections
      .filter((item) => {
        if (!keyword) return true;
        const user = item.user as typeof item.user & OptionalStudentFields;
        const fields = [
          user.fullName,
          user.studentId,
          user.major,
          user.className,
        ];
        return fields.some((value) =>
          String(value ?? "")
            .toLocaleLowerCase("vi-VN")
            .includes(keyword),
        );
      })
      .sort((a, b) =>
        ascending
          ? a.user.fullName.localeCompare(b.user.fullName, "vi")
          : b.user.fullName.localeCompare(a.user.fullName, "vi"),
      );
  }, [connections, search, ascending]);

  const onlineCount = connections.filter((item) =>
    Boolean((item.user as typeof item.user & OptionalStudentFields).isOnline),
  ).length;
  const hasOnlineInfo = connections.some(
    (item) =>
      typeof (item.user as typeof item.user & OptionalStudentFields)
        .isOnline === "boolean",
  );

  const openProfile = (studentId: number) => {
    router.push({
      pathname: "/students/[id]",
      params: { id: String(studentId) },
    });
  };

  const handleMessage = async (studentId: number) => {
    if (openingChatId !== null) return;

    try {
      setOpeningChatId(studentId);
      const userId = await getCurrentUserId();
      if (!userId) {
        router.replace("/login");
        return;
      }

      const conversation = await createConversation(studentId, userId);
      router.push({
        pathname: "/chat/[id]",
        params: { id: String(conversation.id) },
      });
    } catch (error) {
      console.error("OPEN FRIEND CHAT ERROR:", error);
      Alert.alert(
        "Không thể mở tin nhắn",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setOpeningChatId(null);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    void loadData(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* Header cùng thiết kế với Campus Hub. */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.75}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <Ionicons name="arrow-back" size={21} color={UPT.white} />
        </TouchableOpacity>
        <View style={styles.headerMiddle}>
          <Text style={styles.headerEyebrow}>UPT LIFE · CAMPUS HUB</Text>
          <Text style={styles.headerTitle}>Kết nối của tôi</Text>
        </View>
        <TouchableOpacity
          style={styles.exploreHeaderButton}
          onPress={() => router.push("/(tabs)/students")}
          accessibilityRole="button"
          accessibilityLabel="Khám phá sinh viên"
        >
          <Ionicons name="person-add-outline" size={20} color={UPT.navy} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={UPT.navy}
            colors={[UPT.navy]}
          />
        }
      >
        {/* Card thống kê gọn, không dùng lớp trang trí tuyệt đối. */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="people" size={23} color={UPT.navy} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>MẠNG LƯỚI SINH VIÊN</Text>
            <Text style={styles.heroTitle}>Những người bạn ở UPT</Text>
            <Text style={styles.heroDescription}>
              Giữ liên lạc và đồng hành cùng nhau trong những năm đại học.
            </Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countNumber}>{connections.length}</Text>
            <Text style={styles.countLabel}>bạn bè</Text>
          </View>
        </View>

        {/* Tìm kiếm chỉ trên danh sách đã kết bạn. */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color={UPT.navy} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm tên, MSSV, ngành hoặc lớp..."
            placeholderTextColor="#91A0AC"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            accessibilityLabel="Tìm kiếm trong danh sách bạn bè"
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch("")}
              accessibilityRole="button"
              accessibilityLabel="Xóa tìm kiếm"
            >
              <Ionicons name="close-circle" size={20} color="#A3AFB8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.listHeader}>
          <View style={styles.listHeading}>
            <View style={styles.listHeadingIcon}>
              <Ionicons name="people-outline" size={17} color={UPT.jade} />
            </View>
            <View>
              <Text style={styles.listTitle}>Bạn bè đã kết nối</Text>
              <Text style={styles.listSubtitle}>
                {search.trim()
                  ? `${filteredConnections.length} kết quả tìm kiếm`
                  : hasOnlineInfo
                    ? `${connections.length} bạn bè · ${onlineCount} đang hoạt động`
                    : `${connections.length} người trong danh sách`}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.sortButton}
            activeOpacity={0.75}
            onPress={() => setAscending((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel={`Sắp xếp tên ${ascending ? "từ A đến Z" : "từ Z đến A"}`}
          >
            <Ionicons name="swap-vertical" size={14} color={UPT.navy} />
            <Text style={styles.sortText}>{ascending ? "A – Z" : "Z – A"}</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.stateTitle}>Đang tải danh sách bạn bè...</Text>
          </View>
        ) : loadError && connections.length === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Ionicons
                name="cloud-offline-outline"
                size={27}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.stateTitle}>Chưa tải được kết nối</Text>
            <Text style={styles.stateDescription}>
              Hãy kiểm tra Internet và thử tải danh sách một lần nữa.
            </Text>
            <TouchableOpacity
              style={styles.stateAction}
              onPress={() => void loadData(true)}
            >
              <Ionicons name="refresh-outline" size={17} color={UPT.white} />
              <Text style={styles.stateActionText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : filteredConnections.length === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Ionicons
                name={search.trim() ? "search-outline" : "people-outline"}
                size={28}
                color={UPT.navy}
              />
            </View>
            <Text style={styles.stateTitle}>
              {search.trim() ? "Không tìm thấy bạn bè" : "Chưa có kết nối nào"}
            </Text>
            <Text style={styles.stateDescription}>
              {search.trim()
                ? "Thử tìm bằng tên, mã sinh viên hoặc lớp khác."
                : "Khám phá sinh viên UPT và gửi lời mời kết nối đầu tiên."}
            </Text>
            {search.trim() ? (
              <TouchableOpacity
                style={styles.stateAction}
                onPress={() => setSearch("")}
              >
                <Text style={styles.stateActionText}>Xóa tìm kiếm</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.stateAction}
                onPress={() => router.push("/(tabs)/students")}
              >
                <Ionicons
                  name="person-add-outline"
                  size={17}
                  color={UPT.white}
                />
                <Text style={styles.stateActionText}>Tìm bạn ở UPT</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredConnections.map((item, index) => {
            const user = item.user as typeof item.user & OptionalStudentFields;
            const avatar = getMediaUrl(user.avatarUrl);
            const palette =
              AVATAR_TONES[user.id % AVATAR_TONES.length] ||
              AVATAR_TONES[index % AVATAR_TONES.length];
            const isOnline = Boolean(user.isOnline);
            const hasOnlineStatus = typeof user.isOnline === "boolean";
            const detail = [user.major, user.className]
              .filter(Boolean)
              .join(" · ");
            const isOpening = openingChatId === user.id;

            return (
              <View key={item.id} style={styles.friendCard}>
                <TouchableOpacity
                  style={styles.friendTop}
                  activeOpacity={0.75}
                  onPress={() => openProfile(user.id)}
                >
                  <View style={styles.avatarWrapper}>
                    {avatar ? (
                      <Image style={styles.avatar} source={{ uri: avatar }} />
                    ) : (
                      <View
                        style={[styles.avatar, { backgroundColor: palette.bg }]}
                      >
                        <Text
                          style={[styles.avatarText, { color: palette.fg }]}
                        >
                          {getInitials(user.fullName)}
                        </Text>
                      </View>
                    )}
                    {hasOnlineStatus && isOnline && (
                      <View style={styles.onlineDot} />
                    )}
                  </View>

                  <View style={styles.friendInfo}>
                    <Text style={styles.friendName} numberOfLines={1}>
                      {user.fullName}
                    </Text>
                    <View style={styles.studentIdRow}>
                      <Ionicons
                        name="id-card-outline"
                        size={13}
                        color={UPT.muted}
                      />
                      <Text style={styles.studentId} numberOfLines={1}>
                        {user.studentId || "Sinh viên UPT"}
                      </Text>
                    </View>
                    {detail ? (
                      <Text style={styles.friendMeta} numberOfLines={1}>
                        {detail}
                      </Text>
                    ) : (
                      <Text style={styles.friendMeta}>
                        Cộng đồng sinh viên UPT
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#A8B7BE" />
                </TouchableOpacity>

                <View style={styles.cardDivider} />
                <View style={styles.friendBottom}>
                  <View style={styles.friendBadge}>
                    <Ionicons
                      name="checkmark-circle"
                      size={15}
                      color={UPT.jade}
                    />
                    <Text style={styles.friendBadgeText}>Đã kết bạn</Text>
                  </View>
                  <View style={styles.friendActions}>
                    <TouchableOpacity
                      style={styles.profileButton}
                      activeOpacity={0.75}
                      onPress={() => openProfile(user.id)}
                    >
                      <Ionicons
                        name="person-outline"
                        size={16}
                        color={UPT.navy}
                      />
                      <Text style={styles.profileButtonText}>Hồ sơ</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.messageButton,
                        isOpening && styles.messageButtonBusy,
                      ]}
                      disabled={openingChatId !== null}
                      activeOpacity={0.75}
                      onPress={() => void handleMessage(user.id)}
                    >
                      {isOpening ? (
                        <ActivityIndicator size="small" color={UPT.white} />
                      ) : (
                        <Ionicons
                          name="chatbubble-ellipses-outline"
                          size={16}
                          color={UPT.white}
                        />
                      )}
                      <Text style={styles.messageButtonText}>
                        {isOpening ? "Đang mở..." : "Nhắn tin"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}

        {!loading && connections.length > 0 && (
          <TouchableOpacity
            style={styles.discoverCard}
            activeOpacity={0.8}
            onPress={() => router.push("/(tabs)/students")}
          >
            <View style={styles.discoverIcon}>
              <Ionicons name="person-add-outline" size={21} color={UPT.navy} />
            </View>
            <View style={styles.discoverText}>
              <Text style={styles.discoverTitle}>Mở rộng vòng kết nối</Text>
              <Text style={styles.discoverSubtitle}>
                Khám phá thêm sinh viên UPT
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={19} color={UPT.navy} />
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 15,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#244F73",
  },
  headerMiddle: { flex: 1, paddingHorizontal: 12 },
  headerEyebrow: {
    color: UPT.gold,
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: "800",
  },
  headerTitle: {
    color: UPT.white,
    fontSize: 19,
    fontWeight: "900",
    marginTop: 3,
  },
  exploreHeaderButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.gold,
  },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  hero: {
    backgroundColor: UPT.mint,
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  heroIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.white,
    marginRight: 10,
  },
  heroCopy: { flex: 1 },
  heroEyebrow: {
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: "900",
    color: UPT.jade,
  },
  heroTitle: { fontSize: 15, fontWeight: "900", color: UPT.navy, marginTop: 4 },
  heroDescription: {
    color: "#4B6B6D",
    fontSize: 10.5,
    lineHeight: 16,
    marginTop: 5,
  },
  countPill: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.gold,
    borderRadius: 16,
    minWidth: 59,
    minHeight: 64,
    marginLeft: 9,
    paddingHorizontal: 7,
  },
  countNumber: { fontSize: 22, fontWeight: "900", color: UPT.navy },
  countLabel: { fontSize: 9.5, fontWeight: "800", color: UPT.navy },
  searchBox: {
    height: 49,
    borderRadius: 15,
    backgroundColor: UPT.white,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: UPT.border,
    marginTop: 15,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: UPT.ink,
    fontSize: 13,
    paddingVertical: 0,
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 19,
    marginBottom: 12,
  },
  listHeading: { flex: 1, flexDirection: "row", alignItems: "center" },
  listHeadingIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DDF4ED",
    marginRight: 10,
  },
  listTitle: { color: UPT.ink, fontSize: 15, fontWeight: "900" },
  listSubtitle: { color: UPT.muted, fontSize: 10.5, marginTop: 4 },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 11,
    marginLeft: 8,
  },
  sortText: { color: UPT.navy, marginLeft: 5, fontWeight: "800", fontSize: 11 },
  stateCard: {
    backgroundColor: UPT.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingVertical: 34,
    paddingHorizontal: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  stateIcon: {
    width: 62,
    height: 62,
    backgroundColor: UPT.mint,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  stateTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: UPT.ink,
    marginTop: 9,
    textAlign: "center",
  },
  stateDescription: {
    color: UPT.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 7,
  },
  stateAction: {
    minHeight: 42,
    backgroundColor: UPT.navy,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  stateActionText: { color: UPT.white, fontWeight: "800", fontSize: 12 },
  friendCard: {
    backgroundColor: UPT.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 12,
    marginBottom: 11,
  },
  friendTop: { flexDirection: "row", alignItems: "center", minHeight: 58 },
  avatarWrapper: {
    width: 55,
    height: 55,
    marginRight: 12,
    position: "relative",
  },
  avatar: {
    width: 55,
    height: 55,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "900" },
  onlineDot: {
    position: "absolute",
    right: -2,
    bottom: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: "#23B36E",
    borderWidth: 2,
    borderColor: UPT.white,
  },
  friendInfo: { flex: 1, minWidth: 0, marginRight: 6 },
  friendName: { fontSize: 14, fontWeight: "900", color: UPT.ink },
  studentIdRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  studentId: { marginLeft: 4, fontSize: 10.5, color: UPT.muted },
  friendMeta: { fontSize: 10.5, color: "#8798A6", marginTop: 4 },
  cardDivider: {
    height: 1,
    backgroundColor: UPT.mist,
    marginTop: 11,
    marginBottom: 10,
  },
  friendBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  friendBadge: {
    backgroundColor: "#E6F6F0",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
  },
  friendBadgeText: { color: UPT.jade, fontSize: 10, fontWeight: "800" },
  friendActions: { flexDirection: "row", alignItems: "center", gap: 7 },
  profileButton: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: UPT.mist,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  profileButtonText: { fontSize: 10.5, color: UPT.navy, fontWeight: "800" },
  messageButton: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  messageButtonBusy: { opacity: 0.65 },
  messageButtonText: { fontSize: 10.5, color: UPT.white, fontWeight: "800" },
  discoverCard: {
    marginTop: 4,
    backgroundColor: "#FDF1D5",
    borderRadius: 18,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
  },
  discoverIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  discoverText: { flex: 1 },
  discoverTitle: { color: UPT.navy, fontSize: 13, fontWeight: "900" },
  discoverSubtitle: { marginTop: 4, color: "#786E5B", fontSize: 10.5 },
});
