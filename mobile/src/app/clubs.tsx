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

import { getClubs, type Club, type ClubCategory } from "../services/api";

// UPT Life · Campus Hub — dùng cùng hệ màu với Trang chủ, Sinh viên và Cài đặt.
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
};

type CategoryFilter = "ALL" | ClubCategory;

type CategoryOption = {
  id: CategoryFilter;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const CATEGORIES: CategoryOption[] = [
  { id: "ALL", label: "Tất cả", icon: "grid-outline" },
  { id: "ACADEMIC", label: "Học thuật", icon: "school-outline" },
  { id: "SPORT", label: "Thể thao", icon: "football-outline" },
  { id: "ART", label: "Nghệ thuật", icon: "color-palette-outline" },
  { id: "VOLUNTEER", label: "Tình nguyện", icon: "heart-outline" },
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

function StatItem({
  icon,
  count,
  label,
  tone = "navy",
}: {
  icon: keyof typeof Ionicons.glyphMap;
  count: number;
  label: string;
  tone?: "navy" | "jade" | "gold";
}) {
  const iconColor =
    tone === "jade" ? UPT.jade : tone === "gold" ? "#9E711C" : UPT.navy;
  const iconBg =
    tone === "jade" ? "#E4F4EE" : tone === "gold" ? "#FFF4D6" : UPT.mist;

  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={styles.statValue}>{count}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export default function ClubsScreen() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("ALL");
  const [onlyJoined, setOnlyJoined] = useState(false);

  const loadClubs = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const data = await getClubs();
      setClubs(data);
    } catch (loadError) {
      console.error("LOAD CLUBS ERROR:", loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải câu lạc bộ.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadClubs();
    }, [loadClubs]),
  );

  const filteredClubs = useMemo(() => {
    const keyword = normalizeText(searchText);
    return clubs.filter((club) => {
      if (onlyJoined && !club.joined) return false;
      if (selectedCategory !== "ALL" && club.category !== selectedCategory)
        return false;
      if (!keyword) return true;
      return normalizeText(
        [
          club.name,
          club.shortName,
          club.description,
          getCategoryLabel(club.category),
        ].join(" "),
      ).includes(keyword);
    });
  }, [clubs, selectedCategory, searchText, onlyJoined]);

  const featuredClubs = useMemo(
    () => clubs.filter((club) => club.featured),
    [clubs],
  );
  const joinedCount = useMemo(
    () => clubs.filter((club) => club.joined).length,
    [clubs],
  );
  const totalMembers = useMemo(
    () => clubs.reduce((total, club) => total + (club.members || 0), 0),
    [clubs],
  );
  const hasFilters =
    !!searchText.trim() || selectedCategory !== "ALL" || onlyJoined;
  const showFeatured = !hasFilters && featuredClubs.length > 0;

  const resetFilters = () => {
    setSearchText("");
    setSelectedCategory("ALL");
    setOnlyJoined(false);
  };

  const openClub = (clubId: number) => {
    router.push(`/clubs/${clubId}` as any);
  };

  const openCreateClub = () => router.push("/create-club" as any);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.headerAccent} />
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerBack}
            activeOpacity={0.75}
            onPress={() => router.back()}
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={21} color={UPT.white} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot} />
              <Text style={styles.brandText}>UPT LIFE / CAMPUS HUB</Text>
            </View>
            <Text style={styles.headerTitle}>Câu lạc bộ sinh viên</Text>
            <Text style={styles.headerSubtitle}>
              Cùng học hỏi, cùng trưởng thành
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerAction}
            activeOpacity={0.75}
            onPress={openCreateClub}
            accessibilityLabel="Tạo câu lạc bộ"
          >
            <Ionicons name="add" size={25} color={UPT.navy} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.loadingText}>Đang tải câu lạc bộ...</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void loadClubs(true)}
                tintColor={UPT.jade}
                colors={[UPT.jade]}
              />
            }
          >
            <View style={styles.hero}>
              <View style={styles.heroTop}>
                <View style={styles.heroIcon}>
                  <Ionicons
                    name="people-circle-outline"
                    size={27}
                    color={UPT.gold}
                  />
                </View>
                <View style={styles.heroPill}>
                  <Ionicons
                    name="sparkles-outline"
                    size={12}
                    color={UPT.gold}
                  />
                  <Text style={styles.heroPillText}>CỘNG ĐỒNG UPT</Text>
                </View>
              </View>
              <Text style={styles.heroTitle}>Tìm đội nhóm của bạn</Text>
              <Text style={styles.heroDescription}>
                Khám phá câu lạc bộ, kết nối bạn cùng sở thích và chia sẻ những
                trải nghiệm tại UPT.
              </Text>
            </View>

            <View style={styles.statsRow}>
              <StatItem
                icon="albums-outline"
                count={clubs.length}
                label="Câu lạc bộ"
              />
              <StatItem
                icon="people-outline"
                count={totalMembers}
                label="Lượt thành viên"
                tone="jade"
              />
              <StatItem
                icon="checkmark-circle-outline"
                count={joinedCount}
                label="Đã tham gia"
                tone="gold"
              />
            </View>

            <TouchableOpacity
              style={styles.createClubButton}
              activeOpacity={0.78}
              onPress={openCreateClub}
            >
              <View style={styles.createClubIcon}>
                <Ionicons
                  name="add-circle-outline"
                  size={23}
                  color={UPT.jade}
                />
              </View>
              <View style={styles.createClubInfo}>
                <Text style={styles.createClubTitle}>Tạo câu lạc bộ mới</Text>
                <Text style={styles.createClubSubtitle}>
                  Tạo không gian chung cho những người cùng đam mê
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={UPT.jade} />
            </TouchableOpacity>

            {error ? (
              <TouchableOpacity
                style={styles.errorBox}
                activeOpacity={0.8}
                onPress={() => void loadClubs(true)}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={19}
                  color="#9B6616"
                />
                <Text style={styles.errorText} numberOfLines={3}>
                  {error}. Nhấn để tải lại.
                </Text>
                <Ionicons name="refresh-outline" size={18} color="#9B6616" />
              </TouchableOpacity>
            ) : null}

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={20} color={UPT.jade} />
              <TextInput
                style={styles.searchInput}
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Tìm tên hoặc lĩnh vực CLB..."
                placeholderTextColor={UPT.muted}
                autoCorrect={false}
                returnKeyType="search"
              />
              {!!searchText && (
                <TouchableOpacity
                  onPress={() => setSearchText("")}
                  accessibilityLabel="Xóa tìm kiếm"
                >
                  <Ionicons name="close-circle" size={19} color={UPT.muted} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.filterHeader}>
              <Text style={styles.filterTitle}>Khám phá theo lĩnh vực</Text>
              {hasFilters && (
                <TouchableOpacity onPress={resetFilters} activeOpacity={0.7}>
                  <Text style={styles.resetText}>Đặt lại</Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.categoryList}
            >
              {CATEGORIES.map((category) => {
                const active = category.id === selectedCategory;
                return (
                  <TouchableOpacity
                    key={category.id}
                    style={[
                      styles.categoryChip,
                      active && styles.categoryChipActive,
                    ]}
                    activeOpacity={0.78}
                    onPress={() => setSelectedCategory(category.id)}
                  >
                    <Ionicons
                      name={category.icon}
                      size={16}
                      color={active ? UPT.white : UPT.navy}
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

            {showFeatured && (
              <>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionHeading}>
                    <View style={styles.sectionMark} />
                    <View>
                      <Text style={styles.sectionTitle}>
                        Câu lạc bộ nổi bật
                      </Text>
                      <Text style={styles.sectionSubtitle}>
                        Những cộng đồng đáng khám phá
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="sparkles-outline" size={20} color="#C69425" />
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
                      activeOpacity={0.8}
                      onPress={() => openClub(club.id)}
                    >
                      <View style={styles.featuredBanner}>
                        <View style={styles.featuredIcon}>
                          <Ionicons
                            name={getClubIcon(club.icon)}
                            size={26}
                            color={UPT.jade}
                          />
                        </View>
                        <View style={styles.featuredBadge}>
                          <Ionicons name="star" size={11} color="#996C22" />
                          <Text style={styles.featuredBadgeText}>Nổi bật</Text>
                        </View>
                      </View>
                      <View style={styles.featuredBody}>
                        <Text style={styles.featuredName} numberOfLines={2}>
                          {club.name}
                        </Text>
                        <Text style={styles.featuredCategory}>
                          {getCategoryLabel(club.category)}
                        </Text>
                        <View style={styles.featuredFooter}>
                          <Ionicons
                            name="people-outline"
                            size={14}
                            color={UPT.jade}
                          />
                          <Text style={styles.featuredMembers}>
                            {club.members} thành viên
                          </Text>
                          {club.joined && (
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
                              color={UPT.jade}
                            />
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeading}>
                <View style={styles.sectionMark} />
                <View>
                  <Text style={styles.sectionTitle}>
                    {onlyJoined
                      ? "Câu lạc bộ đã tham gia"
                      : selectedCategory === "ALL"
                        ? "Tất cả câu lạc bộ"
                        : getCategoryLabel(selectedCategory)}
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    {filteredClubs.length} câu lạc bộ
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.scopeRow}>
              <TouchableOpacity
                style={[
                  styles.scopeButton,
                  !onlyJoined && styles.scopeButtonActive,
                ]}
                onPress={() => setOnlyJoined(false)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.scopeText,
                    !onlyJoined && styles.scopeTextActive,
                  ]}
                >
                  Tất cả
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.scopeButton,
                  onlyJoined && styles.scopeButtonActive,
                ]}
                onPress={() => setOnlyJoined(true)}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={15}
                  color={onlyJoined ? UPT.white : UPT.navy}
                />
                <Text
                  style={[
                    styles.scopeText,
                    onlyJoined && styles.scopeTextActive,
                  ]}
                >
                  Đã tham gia ({joinedCount})
                </Text>
              </TouchableOpacity>
            </View>

            {filteredClubs.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name={onlyJoined ? "people-outline" : "search-outline"}
                    size={29}
                    color={UPT.jade}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {error && clubs.length === 0
                    ? "Chưa tải được câu lạc bộ"
                    : onlyJoined
                      ? "Chưa có CLB phù hợp"
                      : "Không tìm thấy câu lạc bộ"}
                </Text>
                <Text style={styles.emptyText}>
                  {error && clubs.length === 0
                    ? "Kiểm tra kết nối rồi thử tải lại."
                    : hasFilters
                      ? "Thử đổi danh mục hoặc xóa bộ lọc để khám phá thêm."
                      : "Các câu lạc bộ sẽ xuất hiện ở đây khi có dữ liệu."}
                </Text>
                <TouchableOpacity
                  style={styles.emptyAction}
                  onPress={
                    error && clubs.length === 0
                      ? () => void loadClubs(true)
                      : hasFilters
                        ? resetFilters
                        : openCreateClub
                  }
                >
                  <Ionicons
                    name={
                      error && clubs.length === 0
                        ? "refresh-outline"
                        : hasFilters
                          ? "refresh-outline"
                          : "add-outline"
                    }
                    size={17}
                    color={UPT.white}
                  />
                  <Text style={styles.emptyActionText}>
                    {error && clubs.length === 0
                      ? "Thử lại"
                      : hasFilters
                        ? "Xóa bộ lọc"
                        : "Tạo câu lạc bộ"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              filteredClubs.map((club) => (
                <TouchableOpacity
                  key={club.id}
                  style={styles.clubCard}
                  activeOpacity={0.82}
                  onPress={() => openClub(club.id)}
                >
                  <View style={styles.clubMainRow}>
                    <View style={styles.clubIcon}>
                      <Ionicons
                        name={getClubIcon(club.icon)}
                        size={25}
                        color={UPT.navy}
                      />
                    </View>
                    <View style={styles.clubInfo}>
                      <View style={styles.clubTitleRow}>
                        <Text style={styles.clubName} numberOfLines={2}>
                          {club.name}
                        </Text>
                        {club.joined && (
                          <Ionicons
                            name="checkmark-circle"
                            size={17}
                            color={UPT.jade}
                          />
                        )}
                      </View>
                      <View style={styles.clubBadgeRow}>
                        <View style={styles.categoryBadge}>
                          <Text style={styles.categoryBadgeText}>
                            {getCategoryLabel(club.category)}
                          </Text>
                        </View>
                        {!!club.shortName && (
                          <Text style={styles.shortName} numberOfLines={1}>
                            {club.shortName}
                          </Text>
                        )}
                      </View>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={19}
                      color="#9AAAB6"
                    />
                  </View>
                  {!!club.description && (
                    <Text style={styles.clubDescription} numberOfLines={2}>
                      {club.description}
                    </Text>
                  )}
                  <View style={styles.clubFooter}>
                    <View style={styles.clubMetric}>
                      <Ionicons
                        name="people-outline"
                        size={15}
                        color={UPT.muted}
                      />
                      <Text style={styles.clubMetricText}>
                        {club.members} thành viên
                      </Text>
                    </View>
                    <View style={styles.clubMetric}>
                      <Ionicons
                        name="newspaper-outline"
                        size={15}
                        color={UPT.muted}
                      />
                      <Text style={styles.clubMetricText}>
                        {club.posts} bài viết
                      </Text>
                    </View>
                    {club.joined && (
                      <View style={styles.joinedPill}>
                        <Ionicons name="checkmark" size={13} color={UPT.jade} />
                        <Text style={styles.joinedText}>Đã tham gia</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))
            )}
            <View style={styles.footerNote}>
              <Ionicons name="heart-outline" size={15} color={UPT.jade} />
              <Text style={styles.footerText}>
                Cộng đồng sinh viên • UPT Life
              </Text>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: UPT.paper },
  headerAccent: { height: 3, backgroundColor: UPT.gold },
  header: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
  },
  headerBack: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#285476",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerCenter: { flex: 1, minWidth: 0 },
  brandRow: { flexDirection: "row", alignItems: "center", marginBottom: 5 },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: UPT.gold,
    marginRight: 6,
  },
  brandText: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.mint,
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24,
    color: UPT.white,
  },
  headerSubtitle: { marginTop: 3, fontSize: 10, color: "#D1E6E8" },
  headerAction: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 12, fontSize: 12, color: UPT.muted },
  content: { paddingHorizontal: 15, paddingTop: 14, paddingBottom: 42 },
  hero: { backgroundColor: UPT.navySoft, borderRadius: 20, padding: 17 },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#315D7F",
    alignItems: "center",
    justifyContent: "center",
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#315D7F",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 9,
    gap: 5,
  },
  heroPillText: {
    fontSize: 9,
    fontWeight: "900",
    color: UPT.mint,
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "900",
    color: UPT.white,
    marginTop: 12,
  },
  heroDescription: {
    fontSize: 11,
    lineHeight: 17,
    color: "#DEECED",
    marginTop: 5,
  },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  statCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 16,
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 2,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 17, fontWeight: "900", color: UPT.ink, marginTop: 5 },
  statLabel: { fontSize: 9, color: UPT.muted, marginTop: 2 },
  createClubButton: {
    marginTop: 12,
    minHeight: 70,
    backgroundColor: "#E7F4EE",
    borderWidth: 1,
    borderColor: "#CCE6DC",
    borderRadius: 17,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  createClubIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
  },
  createClubInfo: { flex: 1, marginLeft: 11, marginRight: 7, minWidth: 0 },
  createClubTitle: { fontSize: 13, fontWeight: "900", color: UPT.navy },
  createClubSubtitle: {
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
    color: UPT.muted,
  },
  errorBox: {
    marginTop: 12,
    backgroundColor: "#FFF5DE",
    padding: 12,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  errorText: { flex: 1, fontSize: 11, color: "#895E25", lineHeight: 17 },
  searchBox: {
    height: 48,
    marginTop: 15,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    marginHorizontal: 9,
    fontSize: 13,
    color: UPT.ink,
    paddingVertical: 0,
  },
  filterHeader: {
    marginTop: 20,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterTitle: { fontSize: 13, fontWeight: "900", color: UPT.ink },
  resetText: { color: UPT.jade, fontSize: 12, fontWeight: "800" },
  categoryList: { gap: 8, paddingRight: 18, paddingBottom: 2 },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 38,
    backgroundColor: UPT.white,
    borderColor: UPT.border,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
  },
  categoryChipActive: { backgroundColor: UPT.navy, borderColor: UPT.navy },
  categoryText: { fontSize: 11, fontWeight: "700", color: UPT.navy },
  categoryTextActive: { color: UPT.white },
  sectionHeader: {
    marginTop: 22,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionHeading: { flexDirection: "row", alignItems: "center", flex: 1 },
  sectionMark: {
    width: 4,
    height: 30,
    borderRadius: 3,
    backgroundColor: UPT.jade,
    marginRight: 9,
  },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  sectionSubtitle: { fontSize: 10, color: UPT.muted, marginTop: 3 },
  featuredList: { gap: 10, paddingRight: 18, paddingBottom: 2 },
  featuredCard: {
    width: 230,
    overflow: "hidden",
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
  },
  featuredBanner: {
    backgroundColor: "#E6F2ED",
    height: 89,
    padding: 11,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  featuredIcon: {
    width: 53,
    height: 53,
    backgroundColor: UPT.white,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  featuredBadge: {
    backgroundColor: "#FFF1C9",
    borderRadius: 11,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
  },
  featuredBadgeText: { fontSize: 9, fontWeight: "800", color: "#996C22" },
  featuredBody: { padding: 12 },
  featuredName: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "900",
    color: UPT.ink,
    minHeight: 20,
  },
  featuredCategory: {
    fontSize: 10,
    color: UPT.jade,
    marginTop: 4,
    fontWeight: "700",
  },
  featuredFooter: {
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  featuredMembers: { flex: 1, fontSize: 10, color: UPT.muted },
  scopeRow: { flexDirection: "row", gap: 9, marginBottom: 11 },
  scopeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 13,
    minHeight: 36,
    borderRadius: 12,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  scopeButtonActive: { backgroundColor: UPT.jade, borderColor: UPT.jade },
  scopeText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
  scopeTextActive: { color: UPT.white },
  clubCard: {
    padding: 13,
    marginBottom: 10,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
  },
  clubMainRow: { flexDirection: "row", alignItems: "center" },
  clubIcon: {
    width: 56,
    height: 56,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.mint,
    marginRight: 11,
  },
  clubInfo: { flex: 1, minWidth: 0, marginRight: 5 },
  clubTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  clubName: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "900",
    color: UPT.ink,
  },
  clubBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
    gap: 7,
  },
  categoryBadge: {
    backgroundColor: "#E5F3EE",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  categoryBadgeText: { fontSize: 9, fontWeight: "800", color: UPT.jade },
  shortName: { flex: 1, fontSize: 10, color: UPT.muted },
  clubDescription: {
    fontSize: 11,
    color: UPT.muted,
    lineHeight: 17,
    marginTop: 10,
  },
  clubFooter: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: UPT.border,
    marginTop: 12,
    paddingTop: 10,
    gap: 12,
    flexWrap: "wrap",
  },
  clubMetric: { flexDirection: "row", alignItems: "center", gap: 5 },
  clubMetricText: { fontSize: 10, color: UPT.muted },
  joinedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E3F4EB",
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginLeft: "auto",
  },
  joinedText: { fontSize: 9, color: UPT.jade, fontWeight: "900" },
  emptyState: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 19,
    paddingHorizontal: 22,
    paddingVertical: 30,
    alignItems: "center",
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E4F4EE",
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: UPT.ink,
    textAlign: "center",
    marginTop: 14,
  },
  emptyText: {
    fontSize: 11,
    lineHeight: 17,
    color: UPT.muted,
    textAlign: "center",
    marginTop: 6,
  },
  emptyAction: {
    marginTop: 15,
    height: 39,
    borderRadius: 12,
    backgroundColor: UPT.navy,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
  },
  emptyActionText: { fontSize: 11, fontWeight: "800", color: UPT.white },
  footerNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingTop: 14,
    paddingBottom: 4,
  },
  footerText: { fontSize: 10, color: UPT.muted },
});
