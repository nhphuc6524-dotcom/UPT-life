import { Ionicons } from "@expo/vector-icons";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  API_URL,
  type Conversation,
  type ConversationMediaItem,
  getConversation,
  getConversationMedia,
  setConversationMuted,
} from "../../services/api";
import { getCurrentUserId } from "../../services/auth";

// Chung bảng màu với Home, Tin nhắn và Chi tiết trò chuyện Campus Hub.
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

const avatarColors = ["#216789", "#188978", "#996C22", "#9D4C82", "#436F98"];

function getInitials(name: string): string {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "SV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (
    words[words.length - 2][0] + words[words.length - 1][0]
  ).toUpperCase();
}

function getMediaUrl(value?: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_URL.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
}

type InformationRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value: string;
  tone?: "navy" | "jade" | "gold";
  last?: boolean;
};

function InformationRow({
  icon,
  title,
  value,
  tone = "navy",
  last = false,
}: InformationRowProps) {
  const iconColor =
    tone === "jade" ? UPT.jade : tone === "gold" ? "#916B19" : UPT.navy;
  const iconBackground =
    tone === "jade" ? "#E4F4EE" : tone === "gold" ? "#FFF5D9" : UPT.mist;

  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <View style={[styles.infoIcon, { backgroundColor: iconBackground }]}>
        <Ionicons name={icon} size={19} color={iconColor} />
      </View>
      <View style={styles.infoBody}>
        <Text style={styles.infoLabel}>{title}</Text>
        <Text style={styles.infoValue} selectable>
          {value || "Chưa cập nhật"}
        </Text>
      </View>
    </View>
  );
}

export default function PersonalSettingsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = Number(Array.isArray(id) ? id[0] : id);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [media, setMedia] = useState<ConversationMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mediaLoadFailed, setMediaLoadFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [updatingMute, setUpdatingMute] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);
  const [showAllMedia, setShowAllMedia] = useState(false);

  useEffect(() => {
    let active = true;
    const start = async () => {
      try {
        const userId = await getCurrentUserId();
        if (!active) return;
        if (!userId) {
          router.replace("/login");
          return;
        }
        setCurrentUserId(userId);
      } catch (error) {
        console.error("LOAD PERSONAL SETTINGS USER ERROR:", error);
        if (active) router.replace("/login");
      }
    };
    void start();
    return () => {
      active = false;
    };
  }, [router]);

  const loadData = useCallback(async () => {
    if (!currentUserId) return;
    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      setLoadError("Mã cuộc trò chuyện không hợp lệ.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setLoadError("");
      setMediaLoadFailed(false);

      const [conversationData, mediaData] = await Promise.all([
        getConversation(conversationId, currentUserId),
        getConversationMedia(conversationId, currentUserId).catch((error) => {
          console.error("LOAD PERSONAL MEDIA ERROR:", error);
          setMediaLoadFailed(true);
          return [] as ConversationMediaItem[];
        }),
      ]);

      if (conversationData.isGroup) {
        router.replace({
          pathname: "/chat/group-settings",
          params: { id: String(conversationId) },
        });
        return;
      }

      setConversation(conversationData);
      setMuted(conversationData.isMuted ?? false);
      setMedia(Array.isArray(mediaData) ? mediaData : []);
    } catch (error) {
      console.error("LOAD PERSONAL SETTINGS ERROR:", error);
      setLoadError(
        error instanceof Error
          ? error.message
          : "Không thể tải thông tin trò chuyện.",
      );
    } finally {
      setLoading(false);
    }
  }, [conversationId, currentUserId, router]);

  useFocusEffect(
    useCallback(() => {
      if (currentUserId) void loadData();
    }, [currentUserId, loadData]),
  );

  const otherMember = useMemo(() => {
    if (!conversation || !currentUserId) return null;
    return (
      conversation.members.find((member) => member.id !== currentUserId) ?? null
    );
  }, [conversation, currentUserId]);

  const visibleMedia = showAllMedia ? media : media.slice(0, 6);

  const handleMute = async (nextValue: boolean) => {
    if (!currentUserId || updatingMute) return;
    try {
      setUpdatingMute(true);
      await setConversationMuted(conversationId, currentUserId, nextValue);
      setMuted(nextValue);
    } catch (error) {
      console.error("UPDATE PERSONAL MUTE ERROR:", error);
      Alert.alert(
        "Không thể cập nhật",
        "Vui lòng kiểm tra kết nối và thử lại.",
      );
    } finally {
      setUpdatingMute(false);
    }
  };

  const openProfile = () => {
    if (!otherMember) return;
    router.push({
      pathname: "/students/[id]",
      params: { id: String(otherMember.id) },
    });
  };

  const screenOptions = {
    headerShown: false,
    animation: "slide_from_right" as const,
    gestureEnabled: true,
  };

  if (loading || (!currentUserId && !loadError)) {
    return (
      <>
        <Stack.Screen options={screenOptions} />
        <SafeAreaView style={styles.loadingScreen}>
          <ActivityIndicator size="large" color={UPT.jade} />
          <Text style={styles.loadingText}>
            Đang tải thông tin trò chuyện...
          </Text>
        </SafeAreaView>
      </>
    );
  }

  if (loadError || !conversation || !otherMember) {
    return (
      <>
        <Stack.Screen options={screenOptions} />
        <SafeAreaView style={styles.loadingScreen}>
          <View style={styles.errorIcon}>
            <Ionicons name="alert-circle-outline" size={30} color={UPT.navy} />
          </View>
          <Text style={styles.errorTitle}>
            Không thể mở thông tin trò chuyện
          </Text>
          <Text style={styles.errorDescription}>
            {loadError || "Không tìm thấy sinh viên trong cuộc trò chuyện."}
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => router.back()}
          >
            <Text style={styles.errorButtonText}>Quay lại</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </>
    );
  }

  const avatar = getMediaUrl(otherMember.avatarUrl);
  const fallbackColor = avatarColors[otherMember.id % avatarColors.length];

  return (
    <>
      <Stack.Screen options={screenOptions} />
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Quay lại trò chuyện"
          >
            <Ionicons name="arrow-back" size={22} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>UPT LIFE · CAMPUS HUB</Text>
            <Text style={styles.headerTitle}>Thông tin trò chuyện</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* THẺ HỒ SƠ KẾT NỐI */}
          <View style={styles.profileCard}>
            <View style={styles.profileRibbon}>
              <View style={styles.ribbonIcon}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={18}
                  color={UPT.gold}
                />
              </View>
              <View style={styles.ribbonTextWrap}>
                <Text style={styles.ribbonEyebrow}>GÓC KẾT NỐI</Text>
                <Text style={styles.ribbonText}>
                  Câu chuyện giữa những sinh viên UPT
                </Text>
              </View>
              <Ionicons name="sparkles-outline" size={20} color={UPT.gold} />
            </View>

            <TouchableOpacity
              style={styles.profileIdentity}
              activeOpacity={0.8}
              onPress={openProfile}
              accessibilityRole="button"
              accessibilityLabel={`Xem hồ sơ ${otherMember.fullName}`}
            >
              <View style={styles.avatarFrame}>
                {avatar ? (
                  <Image source={{ uri: avatar }} style={styles.avatar} />
                ) : (
                  <View
                    style={[styles.avatar, { backgroundColor: fallbackColor }]}
                  >
                    <Text style={styles.avatarText}>
                      {getInitials(otherMember.fullName)}
                    </Text>
                  </View>
                )}
                {otherMember.isOnline && <View style={styles.onlineDot} />}
              </View>
              <View style={styles.identityInfo}>
                <Text style={styles.name} numberOfLines={2}>
                  {otherMember.fullName}
                </Text>
                <Text style={styles.studentId} numberOfLines={1}>
                  {otherMember.studentId || "Sinh viên UPT"}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    !otherMember.isOnline && styles.statusPillOffline,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      !otherMember.isOnline && styles.statusDotOffline,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      !otherMember.isOnline && styles.statusTextOffline,
                    ]}
                  >
                    {otherMember.isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileButton}
              activeOpacity={0.8}
              onPress={openProfile}
            >
              <Ionicons name="person-outline" size={18} color={UPT.white} />
              <Text style={styles.profileButtonText}>Xem trang cá nhân</Text>
              <Ionicons name="arrow-forward" size={17} color={UPT.white} />
            </TouchableOpacity>
          </View>

          {/* CÀI ĐẶT THÔNG BÁO */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>TÙY CHỈNH</Text>
          </View>
          <View style={styles.section}>
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons
                  name={
                    muted
                      ? "notifications-off-outline"
                      : "notifications-outline"
                  }
                  size={22}
                  color={UPT.navy}
                />
              </View>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>Tắt thông báo</Text>
                <Text style={styles.settingDescription}>
                  {muted
                    ? "Đã tắt thông báo cho cuộc trò chuyện này"
                    : "Nhận thông báo khi có tin nhắn mới"}
                </Text>
              </View>
              {updatingMute ? (
                <ActivityIndicator
                  size="small"
                  color={UPT.jade}
                  style={styles.muteLoader}
                />
              ) : (
                <Switch
                  value={muted}
                  disabled={updatingMute}
                  onValueChange={handleMute}
                  trackColor={{ false: "#DCE5E9", true: UPT.mint }}
                  thumbColor={muted ? UPT.jade : UPT.white}
                  ios_backgroundColor="#DCE5E9"
                  accessibilityLabel="Tắt thông báo cuộc trò chuyện"
                />
              )}
            </View>
          </View>

          {/* THÔNG TIN HỌC TẬP */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>THÔNG TIN SINH VIÊN</Text>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleIcon}>
                <Ionicons name="school-outline" size={17} color={UPT.navy} />
              </View>
              <View>
                <Text style={styles.sectionTitle}>Cùng giảng đường UPT</Text>
                <Text style={styles.sectionSubtitle}>
                  Thông tin công khai của sinh viên
                </Text>
              </View>
            </View>
            <InformationRow
              icon="id-card-outline"
              title="Mã sinh viên"
              value={otherMember.studentId || "Chưa cập nhật"}
            />
            <InformationRow
              icon="book-outline"
              title="Ngành học"
              value={otherMember.major || "Chưa cập nhật"}
              tone="jade"
            />
            <InformationRow
              icon="people-outline"
              title="Lớp"
              value={otherMember.className || "Chưa cập nhật"}
              tone="gold"
              last
            />
          </View>

          {/* THƯ VIỆN ẢNH */}
          <View style={styles.sectionHeading}>
            <View style={styles.sectionHeadingLine} />
            <Text style={styles.sectionHeadingText}>KỶ NIỆM CHUNG</Text>
          </View>
          <View style={styles.section}>
            <View style={styles.mediaHeader}>
              <View style={styles.mediaHeaderLeft}>
                <View style={styles.sectionTitleIcon}>
                  <Ionicons name="images-outline" size={18} color={UPT.navy} />
                </View>
                <View style={styles.mediaTitleBox}>
                  <Text style={styles.sectionTitle}>Ảnh đã gửi</Text>
                  <Text style={styles.sectionSubtitle}>
                    {mediaLoadFailed
                      ? "Chưa thể tải thư viện ảnh"
                      : `${media.length} ảnh trong cuộc trò chuyện`}
                  </Text>
                </View>
              </View>
              {media.length > 6 && (
                <TouchableOpacity
                  style={styles.viewAllButton}
                  onPress={() => setShowAllMedia((current) => !current)}
                  accessibilityRole="button"
                >
                  <Text style={styles.viewAllText}>
                    {showAllMedia ? "Thu gọn" : "Xem tất cả"}
                  </Text>
                  <Ionicons
                    name={showAllMedia ? "chevron-up" : "chevron-forward"}
                    size={14}
                    color={UPT.jade}
                  />
                </TouchableOpacity>
              )}
            </View>

            {media.length === 0 ? (
              <View style={styles.mediaEmpty}>
                <View style={styles.mediaEmptyIcon}>
                  <Ionicons
                    name={
                      mediaLoadFailed
                        ? "cloud-offline-outline"
                        : "images-outline"
                    }
                    size={26}
                    color={UPT.jade}
                  />
                </View>
                <Text style={styles.mediaEmptyTitle}>
                  {mediaLoadFailed ? "Không tải được ảnh" : "Chưa có ảnh nào"}
                </Text>
                <Text style={styles.mediaEmptyText}>
                  {mediaLoadFailed
                    ? "Hãy quay lại màn hình này để thử lại."
                    : "Những bức ảnh hai bạn chia sẻ sẽ xuất hiện tại đây."}
                </Text>
              </View>
            ) : (
              <View style={styles.mediaGrid}>
                {visibleMedia.map((item) => {
                  const uri = getMediaUrl(item.imageUrl);
                  if (!uri) return null;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.mediaItem}
                      activeOpacity={0.85}
                      onPress={() => setSelectedMedia(uri)}
                      accessibilityRole="button"
                      accessibilityLabel="Xem ảnh đã gửi"
                    >
                      <Image
                        source={{ uri }}
                        style={styles.mediaImage}
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.footerMark}>
            <Ionicons name="heart-outline" size={13} color={UPT.jade} />
            <Text style={styles.footerText}>UPT LIFE · GIỮ TRỌN KẾT NỐI</Text>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* XEM ẢNH TOÀN MÀN HÌNH */}
      <Modal
        visible={selectedMedia !== null}
        transparent={false}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelectedMedia(null)}
      >
        <SafeAreaView style={styles.preview} edges={["top", "bottom"]}>
          <View style={styles.previewHeader}>
            <View style={styles.previewLabelWrap}>
              <Ionicons name="images-outline" size={17} color={UPT.gold} />
              <Text style={styles.previewLabel}>ẢNH TRÒ CHUYỆN</Text>
            </View>
            <TouchableOpacity
              style={styles.previewClose}
              onPress={() => setSelectedMedia(null)}
              accessibilityRole="button"
              accessibilityLabel="Đóng ảnh toàn màn hình"
            >
              <Ionicons name="close" size={24} color={UPT.white} />
            </TouchableOpacity>
          </View>
          {selectedMedia && (
            <Image
              source={{ uri: selectedMedia }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          )}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: UPT.navy },
  scroll: { flex: 1, backgroundColor: UPT.paper },
  content: { paddingHorizontal: 14, paddingTop: 15, paddingBottom: 30 },
  loadingScreen: {
    flex: 1,
    backgroundColor: UPT.paper,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  loadingText: {
    marginTop: 12,
    color: UPT.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  errorTitle: {
    color: UPT.navy,
    fontSize: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  errorDescription: {
    color: UPT.muted,
    fontSize: 13,
    marginTop: 7,
    textAlign: "center",
    lineHeight: 19,
  },
  errorButton: {
    backgroundColor: UPT.navy,
    paddingVertical: 12,
    paddingHorizontal: 25,
    borderRadius: 12,
    marginTop: 17,
  },
  errorButtonText: { color: UPT.white, fontWeight: "800", fontSize: 13 },

  header: {
    minHeight: 74,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderBottomWidth: 2,
    borderBottomColor: UPT.gold,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#275675",
    justifyContent: "center",
    alignItems: "center",
  },
  headerCenter: { flex: 1, alignItems: "center", paddingHorizontal: 5 },
  headerEyebrow: {
    fontSize: 9,
    color: UPT.gold,
    fontWeight: "900",
    letterSpacing: 1.25,
  },
  headerTitle: {
    color: UPT.white,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 4,
  },
  headerSpacer: { width: 40 },

  profileCard: {
    borderRadius: 20,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    padding: 14,
  },
  profileRibbon: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    gap: 9,
  },
  ribbonIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "#275675",
    alignItems: "center",
    justifyContent: "center",
  },
  ribbonTextWrap: { flex: 1, minWidth: 0 },
  ribbonEyebrow: {
    color: UPT.gold,
    fontSize: 9,
    letterSpacing: 1.4,
    fontWeight: "900",
  },
  ribbonText: {
    color: UPT.white,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "600",
    marginTop: 3,
  },
  profileIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 17,
  },
  avatarFrame: { width: 73, height: 73, position: "relative" },
  avatar: {
    width: 73,
    height: 73,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.navySoft,
  },
  avatarText: { color: UPT.white, fontWeight: "900", fontSize: 20 },
  onlineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: UPT.jade,
    borderWidth: 2.5,
    borderColor: UPT.white,
    position: "absolute",
    bottom: 0,
    right: 0,
  },
  identityInfo: { flex: 1, minWidth: 0, justifyContent: "center" },
  name: { fontSize: 17, fontWeight: "900", color: UPT.navy, lineHeight: 22 },
  studentId: {
    marginTop: 5,
    fontSize: 11.5,
    color: UPT.muted,
    fontWeight: "600",
  },
  statusPill: {
    alignSelf: "flex-start",
    marginTop: 8,
    backgroundColor: "#E9F5EF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 5,
  },
  statusPillOffline: { backgroundColor: UPT.mist },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.jade,
  },
  statusDotOffline: { backgroundColor: UPT.muted },
  statusText: { color: UPT.jade, fontSize: 10, fontWeight: "800" },
  statusTextOffline: { color: UPT.muted },
  profileButton: {
    height: 44,
    backgroundColor: UPT.navy,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  profileButtonText: { fontSize: 13, fontWeight: "800", color: UPT.white },

  sectionHeading: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginTop: 20,
    marginBottom: 10,
  },
  sectionHeadingLine: {
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: UPT.gold,
  },
  sectionHeadingText: {
    fontWeight: "900",
    fontSize: 10.5,
    color: UPT.navy,
    letterSpacing: 1,
  },
  section: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  settingRow: { flexDirection: "row", alignItems: "center", minHeight: 53 },
  settingIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  settingInfo: { flex: 1, minWidth: 0, marginLeft: 11, marginRight: 8 },
  settingTitle: { fontSize: 13.5, fontWeight: "800", color: UPT.navy },
  settingDescription: {
    color: UPT.muted,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 3,
  },
  muteLoader: { marginHorizontal: 10 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 6,
  },
  sectionTitleIcon: {
    width: 37,
    height: 37,
    backgroundColor: UPT.mint,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
  },
  sectionTitle: { fontWeight: "900", color: UPT.navy, fontSize: 14 },
  sectionSubtitle: {
    marginTop: 3,
    color: UPT.muted,
    fontSize: 10.5,
    lineHeight: 15,
  },
  infoRow: { flexDirection: "row", alignItems: "center", paddingVertical: 11 },
  infoRowBorder: { borderBottomWidth: 1, borderBottomColor: UPT.border },
  infoIcon: {
    width: 39,
    height: 39,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBody: { flex: 1, minWidth: 0, marginLeft: 10 },
  infoLabel: { color: UPT.muted, fontSize: 10.5 },
  infoValue: {
    color: UPT.ink,
    fontSize: 13.5,
    fontWeight: "700",
    marginTop: 3,
  },

  mediaHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  mediaHeaderLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  mediaTitleBox: { flex: 1, minWidth: 0 },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    padding: 6,
  },
  viewAllText: { color: UPT.jade, fontSize: 11, fontWeight: "800" },
  mediaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  mediaItem: {
    width: "31%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    overflow: "hidden",
  },
  mediaImage: { width: "100%", height: "100%" },
  mediaEmpty: {
    paddingVertical: 22,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 15,
  },
  mediaEmptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  mediaEmptyTitle: { color: UPT.navy, fontSize: 13.5, fontWeight: "800" },
  mediaEmptyText: {
    textAlign: "center",
    color: UPT.muted,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 4,
  },
  footerMark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 22,
  },
  footerText: {
    color: UPT.muted,
    letterSpacing: 1.1,
    fontSize: 9,
    fontWeight: "800",
  },

  preview: { flex: 1, backgroundColor: "#0D2132" },
  previewHeader: {
    minHeight: 64,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 15,
  },
  previewLabelWrap: { flexDirection: "row", alignItems: "center", gap: 7 },
  previewLabel: {
    color: UPT.white,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  previewClose: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#29445B",
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: { flex: 1, width: "100%" },
});
