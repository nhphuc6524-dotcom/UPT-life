import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

import { Club, ClubCategory, getClubs } from "../services/api";

type CategoryFilter = "ALL" | ClubCategory;

const CATEGORIES: {
  id: CategoryFilter;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: "ALL",
    label: "Tất cả",
    icon: "grid-outline",
  },
  {
    id: "ACADEMIC",
    label: "Học thuật",
    icon: "school-outline",
  },
  {
    id: "SPORT",
    label: "Thể thao",
    icon: "football-outline",
  },
  {
    id: "ART",
    label: "Nghệ thuật",
    icon: "musical-notes-outline",
  },
  {
    id: "VOLUNTEER",
    label: "Tình nguyện",
    icon: "heart-outline",
  },
];

function normalizeText(value: string) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function getCategoryLabel(category: ClubCategory) {
  switch (category) {
    case "ACADEMIC":
      return "Học thuật";
    case "SPORT":
      return "Thể thao";
    case "ART":
      return "Nghệ thuật";
    case "VOLUNTEER":
      return "Tình nguyện";
    default:
      return "Khác";
  }
}

function getClubIcon(icon?: string | null): keyof typeof Ionicons.glyphMap {
  if (icon && icon in Ionicons.glyphMap) {
    return icon as keyof typeof Ionicons.glyphMap;
  }

  return "people-outline";
}

export default function ClubsScreen() {
  const [clubs, setClubs] = useState<Club[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [searchText, setSearchText] = useState("");

  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("ALL");

  const loadClubs = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const data = await getClubs();

      setClubs(data);
    } catch (error) {
      console.error("LOAD CLUBS ERROR:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadClubs();
    }, [loadClubs]),
  );

  const filteredClubs = useMemo(() => {
    const keyword = normalizeText(searchText);

    return clubs.filter((club) => {
      if (selectedCategory !== "ALL" && club.category !== selectedCategory) {
        return false;
      }

      if (!keyword) {
        return true;
      }

      return normalizeText(
        [
          club.name,
          club.shortName,
          club.description,
          getCategoryLabel(club.category),
        ].join(" "),
      ).includes(keyword);
    });
  }, [clubs, searchText, selectedCategory]);

  const featuredClubs = useMemo(
    () => clubs.filter((club) => club.featured),
    [clubs],
  );

  const joinedCount = useMemo(
    () => clubs.filter((club) => club.joined).length,
    [clubs],
  );

  const totalMembers = useMemo(
    () => clubs.reduce((total, club) => total + club.members, 0),
    [clubs],
  );

  const openClub = (clubId: number) => {
    router.push(`/clubs/${clubId}` as any);
  };

  if (loading) {
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: false,
          }}
        />

        <SafeAreaView style={styles.container} edges={["top"]}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={23} color={COLORS.text} />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>CLB sinh viên</Text>

            <View style={styles.headerButton} />
          </View>

          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />

            <Text style={styles.loadingText}>Đang tải câu lạc bộ...</Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>CLB sinh viên</Text>

            <Text style={styles.headerSubtitle}>
              Kết nối • Tham gia • Trải nghiệm
            </Text>
          </View>

          <View style={styles.headerButton}>
            <View style={styles.myClubIcon}>
              <Ionicons
                name="people-outline"
                size={21}
                color={COLORS.primary}
              />

              {joinedCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{joinedCount}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadClubs(true)}
            />
          }
          contentContainerStyle={styles.content}
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons
                name="people-circle-outline"
                size={40}
                color="#FFFFFF"
              />
            </View>

            <View style={styles.heroInfo}>
              <Text style={styles.heroTitle}>Khám phá cộng đồng UPT</Text>

              <Text style={styles.heroDescription}>
                Tham gia câu lạc bộ, trao đổi trong nhóm chat và theo dõi bài
                đăng của CLB.
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.createClubButton}
            activeOpacity={0.85}
            onPress={() => router.push("/create-club" as any)}
          >
            <View style={styles.createClubIcon}>
              <Ionicons
                name="add-circle-outline"
                size={22}
                color={COLORS.primary}
              />
            </View>

            <View style={styles.createClubInfo}>
              <Text style={styles.createClubTitle}>Tạo câu lạc bộ mới</Text>

              <Text style={styles.createClubSubtitle}>
                Sinh viên có thể tự tạo CLB và trở thành chủ nhiệm
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={19} color="#94A3B8" />
          </TouchableOpacity>

          <View style={styles.statsRow}>
            <StatCard
              icon="albums-outline"
              value={String(clubs.length)}
              label="Câu lạc bộ"
            />

            <StatCard
              icon="people-outline"
              value={String(totalMembers)}
              label="Thành viên"
            />

            <StatCard
              icon="checkmark-circle-outline"
              value={String(joinedCount)}
              label="Đã tham gia"
            />
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={20} color="#94A3B8" />

            <TextInput
              style={styles.searchInput}
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Tìm câu lạc bộ..."
              placeholderTextColor="#94A3B8"
              autoCorrect={false}
            />

            {!!searchText && (
              <TouchableOpacity onPress={() => setSearchText("")}>
                <Ionicons name="close-circle" size={20} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.sectionLabel}>Danh mục</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryList}
          >
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;

              return (
                <TouchableOpacity
                  key={category.id}
                  style={[
                    styles.categoryChip,
                    active && styles.categoryChipActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setSelectedCategory(category.id)}
                >
                  <Ionicons
                    name={category.icon}
                    size={15}
                    color={active ? "#FFFFFF" : COLORS.textSecondary}
                  />

                  <Text
                    style={[
                      styles.categoryText,
                      active && styles.categoryTextActive,
                    ]}
                  >
                    {category.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {selectedCategory === "ALL" &&
            !searchText &&
            featuredClubs.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>CLB nổi bật</Text>

                    <Text style={styles.sectionSubtitle}>
                      Các CLB được đề xuất
                    </Text>
                  </View>

                  <Ionicons name="sparkles-outline" size={21} color="#F59E0B" />
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredList}
                >
                  {featuredClubs.map((club) => (
                    <TouchableOpacity
                      key={club.id}
                      style={styles.featuredCard}
                      activeOpacity={0.9}
                      onPress={() => openClub(club.id)}
                    >
                      <View
                        style={[
                          styles.featuredBanner,
                          {
                            backgroundColor: club.backgroundColor || "#EFF6FF",
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.featuredIcon,
                            {
                              backgroundColor: club.color || COLORS.primary,
                            },
                          ]}
                        >
                          <Ionicons
                            name={getClubIcon(club.icon)}
                            size={28}
                            color="#FFFFFF"
                          />
                        </View>

                        <View style={styles.featuredBadge}>
                          <Ionicons name="star" size={11} color="#D97706" />

                          <Text style={styles.featuredBadgeText}>Nổi bật</Text>
                        </View>
                      </View>

                      <View style={styles.featuredContent}>
                        <Text style={styles.featuredName} numberOfLines={1}>
                          {club.name}
                        </Text>

                        <Text style={styles.featuredCategory}>
                          {getCategoryLabel(club.category)}
                        </Text>

                        <View style={styles.memberRow}>
                          <Ionicons
                            name="people-outline"
                            size={14}
                            color="#64748B"
                          />

                          <Text style={styles.memberText}>
                            {club.members} thành viên
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                {selectedCategory === "ALL"
                  ? "Tất cả câu lạc bộ"
                  : CATEGORIES.find((item) => item.id === selectedCategory)
                      ?.label || "Câu lạc bộ"}
              </Text>

              <Text style={styles.sectionSubtitle}>
                {filteredClubs.length} kết quả
              </Text>
            </View>
          </View>

          {filteredClubs.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={32} color="#94A3B8" />

              <Text style={styles.emptyTitle}>Không tìm thấy CLB</Text>

              <Text style={styles.emptyText}>
                Thử thay đổi từ khóa hoặc danh mục.
              </Text>
            </View>
          ) : (
            filteredClubs.map((club) => (
              <TouchableOpacity
                key={club.id}
                style={styles.clubCard}
                activeOpacity={0.88}
                onPress={() => openClub(club.id)}
              >
                <View
                  style={[
                    styles.clubIcon,
                    {
                      backgroundColor: club.backgroundColor || "#EFF6FF",
                    },
                  ]}
                >
                  <Ionicons
                    name={getClubIcon(club.icon)}
                    size={27}
                    color={club.color || COLORS.primary}
                  />
                </View>

                <View style={styles.clubInfo}>
                  <View style={styles.clubTitleRow}>
                    <Text style={styles.clubName} numberOfLines={1}>
                      {club.name}
                    </Text>

                    {club.joined && (
                      <Ionicons
                        name="checkmark-circle"
                        size={16}
                        color="#16A34A"
                      />
                    )}
                  </View>

                  <View style={styles.clubMetaRow}>
                    <Text style={styles.categorySmall}>
                      {getCategoryLabel(club.category)}
                    </Text>

                    <View style={styles.dot} />

                    <Ionicons name="people-outline" size={13} color="#64748B" />

                    <Text style={styles.clubMemberText}>{club.members}</Text>

                    <View style={styles.dot} />

                    <Ionicons
                      name="newspaper-outline"
                      size={13}
                      color="#64748B"
                    />

                    <Text style={styles.clubMemberText}>{club.posts}</Text>
                  </View>

                  <Text style={styles.clubDescription} numberOfLines={2}>
                    {club.description}
                  </Text>

                  <View style={styles.clubFooter}>
                    {club.joined ? (
                      <View style={styles.joinedPill}>
                        <Ionicons name="checkmark" size={14} color="#15803D" />

                        <Text style={styles.joinedPillText}>Đã tham gia</Text>
                      </View>
                    ) : (
                      <Text style={styles.openText}>Xem CLB</Text>
                    )}

                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color="#94A3B8"
                    />
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

function StatCard({
  icon,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
}) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon} size={20} color={COLORS.primary} />

      <Text style={styles.statValue}>{value}</Text>

      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    height: 62,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  headerCenter: {
    flex: 1,
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.text,
  },

  headerSubtitle: {
    marginTop: 2,
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  myClubIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },

  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  badgeText: {
    fontSize: 8,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 12,
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  content: {
    padding: 15,
    paddingBottom: 45,
  },

  hero: {
    padding: 16,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primary,
  },

  heroIcon: {
    width: 62,
    height: 62,
    marginRight: 14,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },

  heroInfo: {
    flex: 1,
  },

  heroTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  heroDescription: {
    marginTop: 5,
    fontSize: 10,
    lineHeight: 15,
    color: "rgba(255,255,255,0.86)",
  },

  createClubButton: {
    minHeight: 66,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  createClubIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },

  createClubInfo: {
    flex: 1,
    marginLeft: 10,
  },

  createClubTitle: {
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.text,
  },

  createClubSubtitle: {
    marginTop: 3,
    fontSize: 9,
    lineHeight: 13,
    color: COLORS.textSecondary,
  },

  statsRow: {
    marginTop: 12,
    flexDirection: "row",
    gap: 8,
  },

  statCard: {
    flex: 1,
    minHeight: 88,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  statValue: {
    marginTop: 4,
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.text,
  },

  statLabel: {
    marginTop: 2,
    fontSize: 8,
    color: COLORS.textSecondary,
  },

  searchBox: {
    height: 50,
    marginTop: 15,
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  searchInput: {
    flex: 1,
    marginHorizontal: 9,
    fontSize: 12,
    color: COLORS.text,
  },

  sectionLabel: {
    marginTop: 19,
    marginBottom: 9,
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  categoryList: {
    gap: 8,
    paddingRight: 10,
  },

  categoryChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  categoryChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },

  categoryText: {
    marginLeft: 5,
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },

  categoryTextActive: {
    color: "#FFFFFF",
  },

  sectionHeader: {
    marginTop: 22,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.text,
  },

  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  featuredList: {
    gap: 10,
    paddingRight: 10,
  },

  featuredCard: {
    width: 210,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  featuredBanner: {
    height: 95,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  featuredIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  featuredBadge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  featuredBadgeText: {
    marginLeft: 3,
    fontSize: 8,
    fontWeight: "800",
    color: "#92400E",
  },

  featuredContent: {
    padding: 12,
  },

  featuredName: {
    fontSize: 13,
    fontWeight: "900",
    color: COLORS.text,
  },

  featuredCategory: {
    marginTop: 3,
    fontSize: 9,
    color: COLORS.textSecondary,
  },

  memberRow: {
    marginTop: 9,
    flexDirection: "row",
    alignItems: "center",
  },

  memberText: {
    marginLeft: 5,
    fontSize: 9,
    color: "#64748B",
  },

  clubCard: {
    marginBottom: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
  },

  clubIcon: {
    width: 56,
    height: 56,
    marginRight: 12,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  clubInfo: {
    flex: 1,
  },

  clubTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  clubName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "900",
    color: COLORS.text,
  },

  clubMetaRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
  },

  categorySmall: {
    fontSize: 8,
    fontWeight: "700",
    color: "#475569",
  },

  dot: {
    width: 3,
    height: 3,
    marginHorizontal: 6,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
  },

  clubMemberText: {
    marginLeft: 3,
    fontSize: 9,
    color: "#64748B",
  },

  clubDescription: {
    marginTop: 7,
    fontSize: 9,
    lineHeight: 14,
    color: COLORS.textSecondary,
  },

  clubFooter: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  joinedPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDF4",
  },

  joinedPillText: {
    marginLeft: 4,
    fontSize: 9,
    fontWeight: "800",
    color: "#15803D",
  },

  openText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.primary,
  },

  emptyState: {
    paddingVertical: 50,
    alignItems: "center",
  },

  emptyTitle: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.text,
  },

  emptyText: {
    marginTop: 4,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
});
