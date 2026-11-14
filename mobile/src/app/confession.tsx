import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  createConfession,
  getConfessions,
  toggleLike,
  type Post,
} from "../services/api";
import { getCurrentUser } from "../services/auth";

// UPT Life – Campus Hub: đồng bộ với Trang chủ, Câu lạc bộ và Cài đặt.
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
  red: "#D94854",
};

const MAX_LENGTH = 2000;

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Vừa xong";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

function openPost(postId: number) {
  router.push({ pathname: "/post/[id]", params: { id: String(postId) } });
}

export default function ConfessionScreen() {
  const [userId, setUserId] = useState<number | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadedOnce = useRef(false);
  const likingIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    let mounted = true;
    const loadUser = async () => {
      try {
        const user = await getCurrentUser();
        if (!mounted) return;
        if (!user) {
          router.replace("/login");
          return;
        }
        setUserId(user.id);
      } catch (error) {
        console.error("CONFESSION USER ERROR:", error);
        if (mounted) {
          setLoading(false);
          setLoadError("Không thể xác thực tài khoản. Vui lòng thử lại.");
        }
      }
    };
    void loadUser();
    return () => {
      mounted = false;
    };
  }, []);

  const loadConfessions = useCallback(
    async (showSpinner = false) => {
      if (userId === null) return;

      try {
        if (showSpinner || !loadedOnce.current) setLoading(true);
        setLoadError(null);
        const data = await getConfessions(userId);
        setPosts(data);
      } catch (error) {
        console.error("LOAD CONFESSIONS ERROR:", error);
        setLoadError(
          error instanceof Error
            ? error.message
            : "Không thể tải danh sách Confession.",
        );
      } finally {
        loadedOnce.current = true;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId],
  );

  // Tải lại khi quay về màn hình; không làm chớp trắng danh sách cũ.
  useFocusEffect(
    useCallback(() => {
      if (userId !== null) void loadConfessions();
    }, [userId, loadConfessions]),
  );

  const handleRefresh = useCallback(() => {
    if (userId === null || refreshing) return;
    setRefreshing(true);
    void loadConfessions();
  }, [userId, refreshing, loadConfessions]);

  const handleCreateConfession = async () => {
    if (userId === null || posting) return;
    const text = content.trim();
    if (!text) {
      Alert.alert(
        "Chưa có nội dung",
        "Hãy viết nội dung Confession trước khi đăng.",
      );
      return;
    }
    if (text.length > MAX_LENGTH) {
      Alert.alert("Nội dung quá dài", `Tối đa ${MAX_LENGTH} ký tự.`);
      return;
    }

    try {
      setPosting(true);
      const created = await createConfession(text, userId);
      setPosts((current) => [
        created,
        ...current.filter((item) => item.id !== created.id),
      ]);
      setContent("");
      Alert.alert(
        "Đăng thành công",
        created.confessionNumber
          ? `#cfs${created.confessionNumber} đã được đăng.`
          : "Confession đã được đăng.",
      );
    } catch (error) {
      console.error("CREATE CONFESSION ERROR:", error);
      Alert.alert(
        "Không thể đăng",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: number) => {
    if (userId === null || likingIds.current.has(postId)) return;
    const before = posts.find((post) => post.id === postId);
    if (!before) return;

    likingIds.current.add(postId);
    const liked = !before.liked;
    setPosts((current) =>
      current.map((post) =>
        post.id === postId
          ? {
              ...post,
              liked,
              likes: liked ? post.likes + 1 : Math.max(0, post.likes - 1),
            }
          : post,
      ),
    );

    try {
      const result = await toggleLike(postId, userId);
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? { ...post, liked: result.liked, likes: result.likes }
            : post,
        ),
      );
    } catch (error) {
      console.error("CONFESSION LIKE ERROR:", error);
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? { ...post, liked: before.liked, likes: before.likes }
            : post,
        ),
      );
      Alert.alert("Không thể thích bài", "Vui lòng thử lại.");
    } finally {
      likingIds.current.delete(postId);
    }
  };

  const showPrivacyInfo = () => {
    Alert.alert(
      "Ẩn danh trên UPT Life",
      "Tên và hồ sơ thật của người đăng không hiển thị với sinh viên khác. Hệ thống vẫn lưu thông tin tài khoản để phục vụ quản lý và an toàn cộng đồng.",
      [{ text: "Đã hiểu" }],
    );
  };

  const renderPost = ({ item }: ListRenderItemInfo<Post>) => (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <View style={styles.anonAvatar}>
          <Ionicons name="eye-off-outline" size={21} color={UPT.navy} />
        </View>

        <View style={styles.authorInfo}>
          <View style={styles.authorTitleRow}>
            <Text style={styles.confessionNumber}>
              {item.confessionNumber
                ? `#cfs${item.confessionNumber}`
                : "UPT Confession"}
            </Text>
            <View style={styles.anonPill}>
              <Ionicons
                name="shield-checkmark-outline"
                size={12}
                color={UPT.jade}
              />
              <Text style={styles.anonPillText}>Ẩn danh</Text>
            </View>
          </View>
          <Text style={styles.authorMeta}>
            Sinh viên UPT · {formatTime(item.createdAt)}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.postViewButton}
          onPress={() => openPost(item.id)}
          accessibilityRole="button"
          accessibilityLabel="Mở bài viết Confession"
        >
          <Ionicons name="chevron-forward" size={19} color={UPT.muted} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.86}
        onPress={() => openPost(item.id)}
        accessibilityRole="button"
      >
        <Text style={styles.postContent}>{item.content}</Text>
      </TouchableOpacity>

      <View style={styles.statsRow}>
        <View style={styles.statCluster}>
          <Ionicons name="heart" size={14} color={UPT.red} />
          <Text style={styles.statNumber}>{item.likes}</Text>
          <Text style={styles.statLabel}>lượt thích</Text>
        </View>
        <View style={styles.statCluster}>
          <Ionicons name="chatbubble-outline" size={14} color={UPT.navySoft} />
          <Text style={styles.statNumber}>{item.comments}</Text>
          <Text style={styles.statLabel}>bình luận</Text>
        </View>
      </View>

      <View style={styles.actionDivider} />
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() => void handleLike(item.id)}
          accessibilityRole="button"
          accessibilityLabel={
            item.liked ? "Bỏ thích Confession" : "Thích Confession"
          }
        >
          <Ionicons
            name={item.liked ? "heart" : "heart-outline"}
            size={19}
            color={item.liked ? UPT.red : UPT.navySoft}
          />
          <Text style={[styles.actionText, item.liked && styles.likedText]}>
            {item.liked ? "Đã thích" : "Thích"}
          </Text>
        </TouchableOpacity>
        <View style={styles.actionSeparator} />
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() => openPost(item.id)}
          accessibilityRole="button"
          accessibilityLabel="Bình luận Confession"
        >
          <Ionicons name="chatbubble-outline" size={18} color={UPT.navySoft} />
          <Text style={styles.actionText}>Bình luận</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Header của danh sách là một JSX element (không phải component khai báo
  // trong render) để TextInput không mất focus khi gõ từng ký tự.
  const listHeader = (
    <View>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroEyebrow}>
            <View style={styles.heroDot} />
            <Text style={styles.heroEyebrowText}>UPT LIFE / GÓC CHIA SẺ</Text>
          </View>
          <View style={styles.heroSymbol}>
            <Ionicons name="chatbubbles-outline" size={24} color={UPT.navy} />
          </View>
        </View>
        <Text style={styles.heroTitle}>Có điều muốn nói?</Text>
        <Text style={styles.heroDescription}>
          Chia sẻ câu chuyện và góc nhìn của bạn với cộng đồng sinh viên UPT.
        </Text>
        <View style={styles.heroFooter}>
          <Ionicons name="eye-off-outline" size={15} color={UPT.mint} />
          <Text style={styles.heroFooterText}>
            Danh tính không hiển thị công khai
          </Text>
        </View>
      </View>

      <View style={styles.composerCard}>
        <View style={styles.composerHeading}>
          <View style={styles.composerAvatar}>
            <Ionicons name="create-outline" size={19} color={UPT.navy} />
          </View>
          <View style={styles.composerHeadingText}>
            <Text style={styles.composerTitle}>Viết Confession</Text>
            <Text style={styles.composerSubtitle}>
              Một góc nhỏ để chia sẻ điều bạn nghĩ
            </Text>
          </View>
          <View style={styles.composerMarker}>
            <Ionicons name="eye-off-outline" size={16} color={UPT.jade} />
          </View>
        </View>

        <TextInput
          value={content}
          onChangeText={setContent}
          style={styles.composerInput}
          placeholder="Bạn muốn chia sẻ điều gì với sinh viên UPT?"
          placeholderTextColor={UPT.muted}
          multiline
          maxLength={MAX_LENGTH}
          textAlignVertical="top"
          editable={!posting}
          accessibilityLabel="Nội dung Confession"
        />

        <View style={styles.composerMeta}>
          <TouchableOpacity
            style={styles.privacyLink}
            onPress={showPrivacyInfo}
            accessibilityRole="button"
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={15}
              color={UPT.jade}
            />
            <Text style={styles.privacyLinkText}>
              Ẩn danh với sinh viên khác
            </Text>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color={UPT.muted}
            />
          </TouchableOpacity>
          <Text
            style={[
              styles.characterCount,
              content.length > MAX_LENGTH * 0.9 && styles.characterWarning,
            ]}
          >
            {content.length}/{MAX_LENGTH}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.publishButton,
            (!content.trim() || posting || userId === null) &&
              styles.publishDisabled,
          ]}
          activeOpacity={0.82}
          disabled={!content.trim() || posting || userId === null}
          onPress={() => void handleCreateConfession()}
          accessibilityRole="button"
        >
          {posting ? (
            <ActivityIndicator size="small" color={UPT.white} />
          ) : (
            <Ionicons name="paper-plane-outline" size={18} color={UPT.white} />
          )}
          <Text style={styles.publishText}>
            {posting ? "Đang đăng..." : "Đăng Confession"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.guideline}>
        <View style={styles.guidelineIcon}>
          <Ionicons name="heart-outline" size={18} color="#92641B" />
        </View>
        <Text style={styles.guidelineText}>
          Hãy chia sẻ tích cực, tôn trọng người khác và không đăng thông tin
          riêng tư của bất kỳ ai.
        </Text>
      </View>

      <View style={styles.sectionHeading}>
        <View style={styles.sectionHeadingText}>
          <Text style={styles.sectionTitle}>Góc Confession</Text>
          <Text style={styles.sectionSubtitle}>
            Những câu chuyện từ cộng đồng UPT
          </Text>
        </View>
        <View style={styles.countPill}>
          <Ionicons
            name="chatbox-ellipses-outline"
            size={14}
            color={UPT.navy}
          />
          <Text style={styles.countPillText}>{posts.length}</Text>
        </View>
      </View>

      {loadError && (
        <TouchableOpacity
          style={styles.errorBox}
          onPress={() => void loadConfessions(true)}
        >
          <Ionicons name="cloud-offline-outline" size={20} color="#A76427" />
          <Text style={styles.errorText} numberOfLines={3}>
            {loadError} Nhấn để tải lại.
          </Text>
          <Ionicons name="refresh-outline" size={19} color="#A76427" />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <StatusBar barStyle="light-content" backgroundColor={UPT.navy} />
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={22} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>UPT Confession</Text>
            <Text style={styles.headerSubtitle}>
              Chia sẻ ẩn danh trong cộng đồng
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerInfo}
            onPress={showPrivacyInfo}
            accessibilityRole="button"
            accessibilityLabel="Thông tin ẩn danh"
          >
            <Ionicons
              name="information-circle-outline"
              size={23}
              color={UPT.navy}
            />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardArea}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {loading && !loadedOnce.current ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={UPT.jade} />
              <Text style={styles.loadingText}>Đang tải Confession...</Text>
            </View>
          ) : (
            <FlatList
              data={posts}
              renderItem={renderPost}
              keyExtractor={(item) => String(item.id)}
              ListHeaderComponent={listHeader}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <View style={styles.emptyIcon}>
                    <Ionicons
                      name="chatbox-ellipses-outline"
                      size={29}
                      color={UPT.navy}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>
                    {loadError
                      ? "Chưa tải được Confession"
                      : "Chưa có Confession"}
                  </Text>
                  <Text style={styles.emptyDescription}>
                    {loadError
                      ? "Kiểm tra kết nối và nhấn tải lại ở phía trên."
                      : "Hãy mở đầu cuộc trò chuyện bằng một câu chuyện của bạn."}
                  </Text>
                </View>
              }
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor={UPT.jade}
                  colors={[UPT.jade]}
                />
              }
            />
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: UPT.navy },
  keyboardArea: { flex: 1, backgroundColor: UPT.paper },
  topBar: {
    height: 64,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navy,
  },
  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  headerTitle: { fontSize: 17, fontWeight: "900", color: UPT.white },
  headerSubtitle: { fontSize: 10, color: UPT.mint, marginTop: 3 },
  headerInfo: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.gold,
  },
  listContent: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 42 },
  hero: {
    backgroundColor: UPT.navy,
    borderRadius: 19,
    padding: 17,
    marginBottom: 13,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  heroEyebrow: { flexDirection: "row", alignItems: "center", paddingTop: 7 },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 7,
  },
  heroEyebrowText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
    color: UPT.mint,
  },
  heroSymbol: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: "900",
    color: UPT.white,
    marginTop: 2,
  },
  heroDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: "#D3E6E5",
    marginTop: 8,
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#315777",
  },
  heroFooterText: { fontSize: 10, color: UPT.mint, marginLeft: 7 },
  composerCard: {
    backgroundColor: UPT.white,
    borderRadius: 19,
    padding: 14,
    borderWidth: 1,
    borderColor: UPT.border,
    marginBottom: 10,
  },
  composerHeading: { flexDirection: "row", alignItems: "center" },
  composerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  composerHeadingText: { flex: 1 },
  composerTitle: { fontSize: 14, fontWeight: "800", color: UPT.ink },
  composerSubtitle: { fontSize: 10, color: UPT.muted, marginTop: 3 },
  composerMarker: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "#E4F4EE",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },
  composerInput: {
    minHeight: 114,
    maxHeight: 230,
    textAlignVertical: "top",
    marginTop: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
    backgroundColor: "#F8FAF9",
    borderRadius: 13,
    borderColor: UPT.border,
    borderWidth: 1,
    fontSize: 13,
    lineHeight: 20,
    color: UPT.ink,
  },
  composerMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  privacyLink: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  privacyLinkText: {
    color: UPT.jade,
    fontSize: 10,
    fontWeight: "700",
    marginHorizontal: 5,
  },
  characterCount: { color: UPT.muted, fontSize: 10, marginLeft: 7 },
  characterWarning: { color: "#B56A16" },
  publishButton: {
    height: 46,
    marginTop: 13,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.jade,
  },
  publishDisabled: { opacity: 0.5 },
  publishText: {
    fontSize: 13,
    fontWeight: "800",
    color: UPT.white,
    marginLeft: 8,
  },
  guideline: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    borderRadius: 13,
    backgroundColor: "#FFF7E4",
    borderWidth: 1,
    borderColor: "#F8E7B8",
  },
  guidelineIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#FFEABA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  guidelineText: { flex: 1, fontSize: 11, lineHeight: 17, color: "#77582A" },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 24,
    marginBottom: 11,
  },
  sectionHeadingText: { flex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: UPT.ink },
  sectionSubtitle: { fontSize: 10, color: UPT.muted, marginTop: 3 },
  countPill: {
    backgroundColor: UPT.mint,
    minWidth: 46,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  countPillText: {
    color: UPT.navy,
    fontSize: 12,
    fontWeight: "900",
    marginLeft: 5,
  },
  postCard: {
    marginBottom: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  postHeader: { flexDirection: "row", alignItems: "center" },
  anonAvatar: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  authorInfo: { flex: 1, marginLeft: 10 },
  authorTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  confessionNumber: {
    fontSize: 13,
    fontWeight: "900",
    color: UPT.navy,
    marginRight: 7,
  },
  anonPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 4,
    backgroundColor: "#E4F4EE",
  },
  anonPillText: {
    fontSize: 9,
    color: UPT.jade,
    fontWeight: "800",
    marginLeft: 3,
  },
  authorMeta: { color: UPT.muted, fontSize: 10, marginTop: 4 },
  postViewButton: {
    width: 30,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  postContent: { fontSize: 14, lineHeight: 21, color: UPT.ink, marginTop: 14 },
  statsRow: { flexDirection: "row", alignItems: "center", marginTop: 14 },
  statCluster: { flexDirection: "row", alignItems: "center", marginRight: 17 },
  statNumber: {
    marginLeft: 5,
    fontSize: 11,
    fontWeight: "800",
    color: UPT.ink,
  },
  statLabel: { marginLeft: 4, fontSize: 10, color: UPT.muted },
  actionDivider: { height: 1, backgroundColor: UPT.border, marginTop: 13 },
  actions: { flexDirection: "row", alignItems: "center", height: 43 },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 42,
  },
  actionSeparator: { width: 1, height: 22, backgroundColor: UPT.border },
  actionText: {
    fontSize: 12,
    fontWeight: "800",
    color: UPT.navySoft,
    marginLeft: 7,
  },
  likedText: { color: UPT.red },
  emptyState: {
    alignItems: "center",
    paddingVertical: 42,
    paddingHorizontal: 18,
  },
  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 24,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  emptyTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  emptyDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: UPT.muted,
    textAlign: "center",
    marginTop: 6,
  },
  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.paper,
  },
  loadingText: { marginTop: 12, fontSize: 12, color: UPT.muted },
  errorBox: {
    backgroundColor: "#FFF7E4",
    borderRadius: 12,
    padding: 12,
    borderColor: "#F8E7B8",
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 13,
  },
  errorText: {
    flex: 1,
    marginHorizontal: 9,
    fontSize: 11,
    lineHeight: 16,
    color: "#8B5217",
  },
});
