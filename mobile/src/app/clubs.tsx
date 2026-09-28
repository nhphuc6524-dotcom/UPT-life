import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";

import { useMemo, useState } from "react";

import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

// ============================================================
// TYPES
// ============================================================

type ClubCategory = "ACADEMIC" | "SPORT" | "ART" | "VOLUNTEER" | "OTHER";

type Club = {
  id: number;

  name: string;
  shortName: string;

  description: string;

  category: ClubCategory;

  members: number;

  featured: boolean;

  joined: boolean;

  icon: keyof typeof Ionicons.glyphMap;

  color: string;

  backgroundColor: string;
};

type CategoryFilter = "ALL" | ClubCategory;

// ============================================================
// CATEGORIES
// ============================================================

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

// ============================================================
// DEMO DATA
// Sau này thay bằng API /api/clubs
// ============================================================

const INITIAL_CLUBS: Club[] = [
  {
    id: 1,

    name: "CLB Công nghệ thông tin",
    shortName: "IT Club",

    description:
      "Nơi giao lưu, học hỏi và chia sẻ kiến thức về lập trình, công nghệ và các dự án thực tế.",

    category: "ACADEMIC",

    members: 128,

    featured: true,

    joined: false,

    icon: "code-slash-outline",

    color: "#2563EB",

    backgroundColor: "#EFF6FF",
  },

  {
    id: 2,

    name: "CLB Tiếng Anh",
    shortName: "English Club",

    description:
      "Cùng luyện giao tiếp, phát triển kỹ năng ngoại ngữ và kết nối sinh viên yêu thích tiếng Anh.",

    category: "ACADEMIC",

    members: 96,

    featured: true,

    joined: true,

    icon: "language-outline",

    color: "#7C3AED",

    backgroundColor: "#F5F3FF",
  },

  {
    id: 3,

    name: "CLB Bóng đá",
    shortName: "Football Club",

    description:
      "Sân chơi dành cho sinh viên yêu bóng đá, rèn luyện thể lực và tham gia các giải đấu sinh viên.",

    category: "SPORT",

    members: 82,

    featured: true,

    joined: false,

    icon: "football-outline",

    color: "#16A34A",

    backgroundColor: "#F0FDF4",
  },

  {
    id: 4,

    name: "CLB Văn nghệ",
    shortName: "Music Club",

    description:
      "Kết nối những bạn yêu ca hát, nhảy múa, biểu diễn và các hoạt động nghệ thuật trong trường.",

    category: "ART",

    members: 74,

    featured: false,

    joined: false,

    icon: "musical-notes-outline",

    color: "#DB2777",

    backgroundColor: "#FDF2F8",
  },

  {
    id: 5,

    name: "CLB Tình nguyện",
    shortName: "Volunteer Club",

    description:
      "Cùng nhau thực hiện các hoạt động thiện nguyện, cộng đồng và chiến dịch vì xã hội.",

    category: "VOLUNTEER",

    members: 145,

    featured: true,

    joined: false,

    icon: "heart-outline",

    color: "#EA580C",

    backgroundColor: "#FFF7ED",
  },

  {
    id: 6,

    name: "CLB Truyền thông",
    shortName: "Media Club",

    description:
      "Dành cho sinh viên yêu thích nhiếp ảnh, quay phim, thiết kế, nội dung và truyền thông.",

    category: "ART",

    members: 61,

    featured: false,

    joined: false,

    icon: "camera-outline",

    color: "#0891B2",

    backgroundColor: "#ECFEFF",
  },

  {
    id: 7,

    name: "CLB Cầu lông",
    shortName: "Badminton Club",

    description:
      "Giao lưu và luyện tập cầu lông sau giờ học dành cho sinh viên mọi trình độ.",

    category: "SPORT",

    members: 57,

    featured: false,

    joined: false,

    icon: "fitness-outline",

    color: "#059669",

    backgroundColor: "#ECFDF5",
  },

  {
    id: 8,

    name: "CLB Khởi nghiệp",
    shortName: "Startup Club",

    description:
      "Môi trường trao đổi ý tưởng, kỹ năng xây dựng dự án và phát triển tư duy khởi nghiệp.",

    category: "ACADEMIC",

    members: 68,

    featured: false,

    joined: false,

    icon: "rocket-outline",

    color: "#D97706",

    backgroundColor: "#FFFBEB",
  },
];

// ============================================================
// HELPERS
// ============================================================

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

// ============================================================
// SCREEN
// ============================================================

export default function ClubsScreen() {
  const [clubs, setClubs] = useState<Club[]>(INITIAL_CLUBS);

  const [searchText, setSearchText] = useState("");

  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("ALL");

  // ==========================================================
  // FILTER
  // ==========================================================

  const filteredClubs = useMemo(() => {
    const keyword = normalizeText(searchText);

    return clubs.filter((club) => {
      const categoryMatch =
        selectedCategory === "ALL" || club.category === selectedCategory;

      if (!categoryMatch) {
        return false;
      }

      if (!keyword) {
        return true;
      }

      const searchable = normalizeText(
        [
          club.name,
          club.shortName,
          club.description,
          getCategoryLabel(club.category),
        ].join(" "),
      );

      return searchable.includes(keyword);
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

  // ==========================================================
  // JOIN / LEAVE
  // ==========================================================

  const toggleJoinClub = (clubId: number) => {
    const club = clubs.find((item) => item.id === clubId);

    if (!club) {
      return;
    }

    if (club.joined) {
      Alert.alert("Rời câu lạc bộ", `Bạn có muốn rời ${club.name}?`, [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Rời CLB",
          style: "destructive",

          onPress: () => {
            setClubs((current) =>
              current.map((item) =>
                item.id === clubId
                  ? {
                      ...item,

                      joined: false,

                      members: Math.max(0, item.members - 1),
                    }
                  : item,
              ),
            );
          },
        },
      ]);

      return;
    }

    setClubs((current) =>
      current.map((item) =>
        item.id === clubId
          ? {
              ...item,

              joined: true,

              members: item.members + 1,
            }
          : item,
      ),
    );

    Alert.alert("Tham gia thành công 🎉", `Bạn đã tham gia ${club.name}.`);
  };

  // ==========================================================
  // OPEN DETAIL
  // ==========================================================

  const openClub = (clubId: number) => {
    router.push(`/clubs/${clubId}` as any);
  };

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        {/* HEADER */}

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

          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => {
              Alert.alert(
                "CLB của tôi",
                joinedCount > 0
                  ? `Bạn đang tham gia ${joinedCount} câu lạc bộ.`
                  : "Bạn chưa tham gia câu lạc bộ nào.",
              );
            }}
          >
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
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* HERO */}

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
                Tìm một câu lạc bộ phù hợp với sở thích và kết nối với nhiều
                sinh viên hơn.
              </Text>
            </View>
          </View>

          {/* STATS */}

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  {
                    backgroundColor: "#EFF6FF",
                  },
                ]}
              >
                <Ionicons name="albums-outline" size={19} color="#2563EB" />
              </View>

              <Text style={styles.statValue}>{clubs.length}</Text>

              <Text style={styles.statLabel}>Câu lạc bộ</Text>
            </View>

            <View style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  {
                    backgroundColor: "#ECFDF5",
                  },
                ]}
              >
                <Ionicons name="people-outline" size={19} color="#059669" />
              </View>

              <Text style={styles.statValue}>
                {clubs.reduce((total, club) => total + club.members, 0)}
              </Text>

              <Text style={styles.statLabel}>Thành viên</Text>
            </View>

            <View style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  {
                    backgroundColor: "#F5F3FF",
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={19}
                  color="#7C3AED"
                />
              </View>

              <Text style={styles.statValue}>{joinedCount}</Text>

              <Text style={styles.statLabel}>Đã tham gia</Text>
            </View>
          </View>

          {/* SEARCH */}

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={20} color="#94A3B8" />

            <TextInput
              style={styles.searchInput}
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Tìm câu lạc bộ..."
              placeholderTextColor="#94A3B8"
              autoCorrect={false}
              returnKeyType="search"
            />

            {!!searchText && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setSearchText("")}
              >
                <Ionicons name="close-circle" size={20} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          {/* CATEGORY */}

          <Text style={styles.sectionTitle}>Danh mục</Text>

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

          {/* FEATURED */}

          {selectedCategory === "ALL" && !searchText && (
            <>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitleLarge}>CLB nổi bật</Text>

                  <Text style={styles.sectionSubtitle}>
                    Được nhiều sinh viên quan tâm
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
                          backgroundColor: club.backgroundColor,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.featuredIcon,

                          {
                            backgroundColor: club.color,
                          },
                        ]}
                      >
                        <Ionicons name={club.icon} size={28} color="#FFFFFF" />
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

          {/* ALL CLUBS */}

          <View style={styles.listHeader}>
            <View>
              <Text style={styles.sectionTitleLarge}>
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
              <View style={styles.emptyIcon}>
                <Ionicons name="search-outline" size={30} color="#94A3B8" />
              </View>

              <Text style={styles.emptyTitle}>Không tìm thấy CLB</Text>

              <Text style={styles.emptyText}>
                Thử thay đổi từ khóa hoặc danh mục tìm kiếm.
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
                      backgroundColor: club.backgroundColor,
                    },
                  ]}
                >
                  <Ionicons name={club.icon} size={27} color={club.color} />
                </View>

                <View style={styles.clubInfo}>
                  <View style={styles.clubTitleRow}>
                    <Text style={styles.clubName} numberOfLines={1}>
                      {club.name}
                    </Text>

                    {club.featured && (
                      <Ionicons name="star" size={13} color="#F59E0B" />
                    )}
                  </View>

                  <View style={styles.clubMetaRow}>
                    <View style={styles.categoryBadgeSmall}>
                      <Text style={styles.categoryBadgeSmallText}>
                        {getCategoryLabel(club.category)}
                      </Text>
                    </View>

                    <View style={styles.dot} />

                    <Ionicons name="people-outline" size={13} color="#64748B" />

                    <Text style={styles.clubMemberText}>{club.members}</Text>
                  </View>

                  <Text style={styles.clubDescription} numberOfLines={2}>
                    {club.description}
                  </Text>

                  <View style={styles.clubActions}>
                    <TouchableOpacity
                      style={[
                        styles.joinButton,

                        club.joined && styles.joinedButton,
                      ]}
                      activeOpacity={0.8}
                      onPress={(event) => {
                        event.stopPropagation();

                        toggleJoinClub(club.id);
                      }}
                    >
                      <Ionicons
                        name={
                          club.joined
                            ? "checkmark-circle"
                            : "add-circle-outline"
                        }
                        size={16}
                        color={club.joined ? "#16A34A" : "#FFFFFF"}
                      />

                      <Text
                        style={[
                          styles.joinButtonText,

                          club.joined && styles.joinedButtonText,
                        ]}
                      >
                        {club.joined ? "Đã tham gia" : "Tham gia"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.detailButton}
                      activeOpacity={0.8}
                      onPress={(event) => {
                        event.stopPropagation();

                        openClub(club.id);
                      }}
                    >
                      <Text style={styles.detailButtonText}>Xem CLB</Text>

                      <Ionicons
                        name="chevron-forward"
                        size={15}
                        color={COLORS.primary}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}

          {/* FOOTER */}

          <View style={styles.footer}>
            <Ionicons name="school-outline" size={17} color={COLORS.primary} />

            <Text style={styles.footerText}>Cộng đồng sinh viên UPT Life</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

// ============================================================
// STYLES
// ============================================================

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

    top: -3,
    right: -3,

    minWidth: 16,
    height: 16,

    paddingHorizontal: 4,

    borderRadius: 8,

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

    color: "rgba(255,255,255,0.85)",
  },

  statsRow: {
    marginTop: 12,

    flexDirection: "row",

    gap: 8,
  },

  statCard: {
    flex: 1,

    paddingVertical: 12,

    borderRadius: 15,

    alignItems: "center",

    borderWidth: 1,
    borderColor: COLORS.border,

    backgroundColor: "#FFFFFF",
  },

  statIcon: {
    width: 34,
    height: 34,

    marginBottom: 6,

    borderRadius: 11,

    alignItems: "center",
    justifyContent: "center",
  },

  statValue: {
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

  sectionTitle: {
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

  sectionTitleLarge: {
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

  listHeader: {
    marginTop: 24,
    marginBottom: 10,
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
  },

  clubName: {
    flex: 1,

    marginRight: 5,

    fontSize: 13,

    fontWeight: "900",

    color: COLORS.text,
  },

  clubMetaRow: {
    marginTop: 5,

    flexDirection: "row",
    alignItems: "center",
  },

  categoryBadgeSmall: {
    paddingHorizontal: 7,
    paddingVertical: 3,

    borderRadius: 8,

    backgroundColor: "#F1F5F9",
  },

  categoryBadgeSmallText: {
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

  clubActions: {
    marginTop: 10,

    flexDirection: "row",
    alignItems: "center",
  },

  joinButton: {
    minHeight: 34,

    paddingHorizontal: 11,

    borderRadius: 11,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    backgroundColor: COLORS.primary,
  },

  joinButtonText: {
    marginLeft: 5,

    fontSize: 9,

    fontWeight: "800",

    color: "#FFFFFF",
  },

  joinedButton: {
    borderWidth: 1,

    borderColor: "#BBF7D0",

    backgroundColor: "#F0FDF4",
  },

  joinedButtonText: {
    color: "#15803D",
  },

  detailButton: {
    marginLeft: 8,

    minHeight: 34,

    paddingHorizontal: 10,

    borderRadius: 11,

    flexDirection: "row",
    alignItems: "center",

    backgroundColor: "#F8FAFC",
  },

  detailButtonText: {
    fontSize: 9,

    fontWeight: "800",

    color: COLORS.primary,
  },

  emptyState: {
    paddingVertical: 45,

    alignItems: "center",
  },

  emptyIcon: {
    width: 64,
    height: 64,

    marginBottom: 12,

    borderRadius: 22,

    alignItems: "center",
    justifyContent: "center",

    backgroundColor: "#F1F5F9",
  },

  emptyTitle: {
    fontSize: 14,

    fontWeight: "800",

    color: COLORS.text,
  },

  emptyText: {
    maxWidth: 240,

    marginTop: 5,

    textAlign: "center",

    fontSize: 10,
    lineHeight: 15,

    color: COLORS.textSecondary,
  },

  footer: {
    marginTop: 15,

    padding: 12,

    borderRadius: 14,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    backgroundColor: "#EFF6FF",
  },

  footerText: {
    marginLeft: 6,

    fontSize: 9,

    fontWeight: "700",

    color: COLORS.primary,
  },
});
