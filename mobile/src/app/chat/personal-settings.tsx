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
    Conversation,
    ConversationMediaItem,
    getConversation,
    getConversationMedia,
    setConversationMuted,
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

  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

function getMediaUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  return `${API_URL}${value}`;
}

export default function PersonalSettingsScreen() {
  const router = useRouter();

  const { id } = useLocalSearchParams<{
    id: string;
  }>();

  const conversationId = Number(id);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [conversation, setConversation] = useState<Conversation | null>(null);

  const [media, setMedia] = useState<ConversationMediaItem[]>([]);

  const [loading, setLoading] = useState(true);

  const [muted, setMuted] = useState(false);

  const [updatingMute, setUpdatingMute] = useState(false);

  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);

  const [showAllMedia, setShowAllMedia] = useState(false);

  // ==========================================
  // CURRENT USER
  // ==========================================

  useEffect(() => {
    const start = async () => {
      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");

        return;
      }

      setCurrentUserId(userId);
    };

    start();
  }, [router]);

  // ==========================================
  // LOAD DATA
  // ==========================================

  const loadData = useCallback(async () => {
    if (!Number.isInteger(conversationId) || !currentUserId) {
      return;
    }

    try {
      setLoading(true);

      const [conversationData, mediaData] = await Promise.all([
        getConversation(conversationId, currentUserId),

        getConversationMedia(conversationId, currentUserId).catch((error) => {
          console.error("LOAD PERSONAL MEDIA ERROR:", error);

          return [];
        }),
      ]);

      if (conversationData.isGroup) {
        router.replace({
          pathname: "/chat/group-settings",

          params: {
            id: String(conversationId),
          },
        });

        return;
      }

      setConversation(conversationData);

      setMuted(conversationData.isMuted ?? false);

      setMedia(mediaData);
    } catch (error) {
      console.error("LOAD PERSONAL SETTINGS ERROR:", error);

      router.back();
    } finally {
      setLoading(false);
    }
  }, [conversationId, currentUserId, router]);

  useFocusEffect(
    useCallback(() => {
      if (currentUserId) {
        loadData();
      }
    }, [currentUserId, loadData]),
  );

  // ==========================================
  // OTHER USER
  // ==========================================

  const otherMember = useMemo(() => {
    if (!conversation || !currentUserId) {
      return null;
    }

    return (
      conversation.members.find((member) => member.id !== currentUserId) ?? null
    );
  }, [conversation, currentUserId]);

  const visibleMedia = showAllMedia ? media : media.slice(0, 6);

  // ==========================================
  // MUTE
  // ==========================================

  const handleMute = async (nextValue: boolean) => {
    if (!currentUserId || updatingMute) {
      return;
    }

    try {
      setUpdatingMute(true);

      await setConversationMuted(conversationId, currentUserId, nextValue);

      setMuted(nextValue);
    } catch (error) {
      console.error("UPDATE PERSONAL MUTE ERROR:", error);
    } finally {
      setUpdatingMute(false);
    }
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading || !conversation || !otherMember) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.loadingScreen}>
          <ActivityIndicator size="large" color="#2563EB" />

          <Text style={styles.loadingText}>Đang tải thông tin...</Text>
        </SafeAreaView>
      </>
    );
  }

  const avatar = getMediaUrl(otherMember.avatarUrl);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,

          animation: "slide_from_right",

          gestureEnabled: true,
        }}
      />

      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color="#111827" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Thông tin trò chuyện</Text>

          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* PROFILE */}

          <View style={styles.profileCard}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                router.push({
                  pathname: "/students/[id]",

                  params: {
                    id: String(otherMember.id),
                  },
                });
              }}
            >
              <View style={styles.avatarWrapper}>
                {avatar ? (
                  <Image
                    source={{
                      uri: avatar,
                    }}
                    style={styles.avatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatar,

                      {
                        backgroundColor:
                          avatarColors[otherMember.id % avatarColors.length],
                      },
                    ]}
                  >
                    <Text style={styles.avatarText}>
                      {getInitials(otherMember.fullName)}
                    </Text>
                  </View>
                )}

                {otherMember.isOnline && <View style={styles.onlineDot} />}
              </View>
            </TouchableOpacity>

            <Text style={styles.name}>{otherMember.fullName}</Text>

            <Text style={styles.studentId}>{otherMember.studentId}</Text>

            <Text
              style={[
                styles.status,

                otherMember.isOnline ? styles.onlineText : styles.offlineText,
              ]}
            >
              {otherMember.isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
            </Text>

            <TouchableOpacity
              style={styles.profileButton}
              activeOpacity={0.8}
              onPress={() => {
                router.push({
                  pathname: "/students/[id]",

                  params: {
                    id: String(otherMember.id),
                  },
                });
              }}
            >
              <Ionicons name="person-outline" size={18} color="#2563EB" />

              <Text style={styles.profileButtonText}>Xem trang cá nhân</Text>
            </TouchableOpacity>
          </View>

          {/* SETTINGS */}

          <View style={styles.section}>
            <View style={styles.settingRow}>
              <View
                style={[
                  styles.settingIcon,

                  {
                    backgroundColor: "#FFF7ED",
                  },
                ]}
              >
                <Ionicons
                  name={
                    muted
                      ? "notifications-off-outline"
                      : "notifications-outline"
                  }
                  size={21}
                  color="#EA580C"
                />
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>Tắt thông báo</Text>

                <Text style={styles.settingDescription}>
                  Không nhận thông báo từ cuộc trò chuyện này
                </Text>
              </View>

              <Switch
                value={muted}
                disabled={updatingMute}
                onValueChange={handleMute}
              />
            </View>
          </View>

          {/* STUDENT INFO */}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin sinh viên</Text>

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="id-card-outline" size={19} color="#2563EB" />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Mã sinh viên</Text>

                <Text style={styles.infoValue}>{otherMember.studentId}</Text>
              </View>
            </View>

            <View style={styles.separator} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="school-outline" size={19} color="#7C3AED" />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Ngành</Text>

                <Text style={styles.infoValue}>
                  {otherMember.major || "Chưa cập nhật"}
                </Text>
              </View>
            </View>

            <View style={styles.separator} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="people-outline" size={19} color="#059669" />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Lớp</Text>

                <Text style={styles.infoValue}>
                  {otherMember.className || "Chưa cập nhật"}
                </Text>
              </View>
            </View>
          </View>

          {/* MEDIA */}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Ảnh đã gửi</Text>

                <Text style={styles.sectionSubtitle}>
                  {media.length} ảnh trong cuộc trò chuyện
                </Text>
              </View>

              {media.length > 6 && (
                <TouchableOpacity
                  onPress={() => setShowAllMedia((current) => !current)}
                >
                  <Text style={styles.viewAllText}>
                    {showAllMedia ? "Thu gọn" : "Xem tất cả"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {media.length === 0 ? (
              <View style={styles.mediaEmpty}>
                <Ionicons name="images-outline" size={28} color="#94A3B8" />

                <Text style={styles.mediaEmptyText}>Chưa có ảnh được gửi</Text>
              </View>
            ) : (
              <View style={styles.mediaGrid}>
                {visibleMedia.map((item) => {
                  const uri = getMediaUrl(item.imageUrl);

                  if (!uri) {
                    return null;
                  }

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.mediaItem}
                      activeOpacity={0.9}
                      onPress={() => setSelectedMedia(uri)}
                    >
                      <Image
                        source={{
                          uri,
                        }}
                        style={styles.mediaImage}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>

        {/* IMAGE PREVIEW */}

        <Modal
          visible={selectedMedia !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedMedia(null)}
        >
          <View style={styles.preview}>
            <TouchableOpacity
              style={styles.previewClose}
              onPress={() => setSelectedMedia(null)}
            >
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>

            {selectedMedia && (
              <Image
                source={{
                  uri: selectedMedia,
                }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            )}
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F7FB",
  },

  loadingText: {
    marginTop: 10,
    color: "#64748B",
  },

  header: {
    height: 62,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
  },

  headerSpacer: {
    width: 40,
  },

  content: {
    padding: 16,
    paddingBottom: 35,
  },

  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  avatarWrapper: {
    width: 96,
    height: 96,
    position: "relative",
  },

  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
  },

  onlineDot: {
    position: "absolute",
    right: 3,
    bottom: 5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#22C55E",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },

  name: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },

  studentId: {
    marginTop: 5,
    fontSize: 12,
    color: "#64748B",
  },

  status: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: "600",
  },

  onlineText: {
    color: "#16A34A",
  },

  offlineText: {
    color: "#94A3B8",
  },

  profileButton: {
    marginTop: 16,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 13,
    backgroundColor: "#EFF6FF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  profileButtonText: {
    marginLeft: 7,
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "700",
  },

  section: {
    marginTop: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  settingRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
  },

  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  settingInfo: {
    flex: 1,
    marginLeft: 12,
  },

  settingTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },

  settingDescription: {
    marginTop: 3,
    fontSize: 11,
    color: "#94A3B8",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },

  sectionSubtitle: {
    marginTop: 3,
    fontSize: 11,
    color: "#94A3B8",
  },

  viewAllText: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "700",
  },

  infoRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
  },

  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },

  infoContent: {
    flex: 1,
    marginLeft: 12,
  },

  infoLabel: {
    fontSize: 10,
    color: "#94A3B8",
  },

  infoValue: {
    marginTop: 3,
    fontSize: 13,
    color: "#111827",
    fontWeight: "600",
  },

  separator: {
    height: 1,
    backgroundColor: "#F1F5F9",
  },

  mediaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  mediaItem: {
    width: "31.8%",
    aspectRatio: 1,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },

  mediaImage: {
    width: "100%",
    height: "100%",
  },

  mediaEmpty: {
    height: 95,
    alignItems: "center",
    justifyContent: "center",
  },

  mediaEmptyText: {
    marginTop: 7,
    fontSize: 11,
    color: "#94A3B8",
  },

  preview: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },

  previewClose: {
    position: "absolute",
    top: 55,
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  previewImage: {
    width: "100%",
    height: "80%",
  },
});
