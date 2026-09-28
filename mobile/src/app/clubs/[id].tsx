import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { useMemo, useState } from "react";

import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

// ============================================================
// TYPES
// ============================================================

type ClubCategory = "ACADEMIC" | "SPORT" | "ART" | "VOLUNTEER" | "OTHER";

type ClubMember = {
  id: number;
  name: string;
  role: string;
  initials: string;
};

type ClubEvent = {
  id: number;
  title: string;
  date: string;
  time: string;
  location: string;
};

type ClubPost = {
  id: number;
  content: string;
  time: string;
  likes: number;
  comments: number;
};

type ClubDetail = {
  id: number;

  name: string;
  shortName: string;

  description: string;
  about: string;

  category: ClubCategory;

  members: number;

  joined: boolean;

  icon: keyof typeof Ionicons.glyphMap;

  color: string;

  backgroundColor: string;

  foundedYear: number;

  meetingSchedule: string;

  contact: string;

  membersPreview: ClubMember[];

  events: ClubEvent[];

  posts: ClubPost[];
};

type TabType = "ABOUT" | "POSTS" | "EVENTS" | "MEMBERS";

// ============================================================
// MOCK DATA
// Sau này thay bằng GET /api/clubs/:id
// ============================================================

const CLUBS: ClubDetail[] = [
  {
    id: 1,

    name: "CLB Công nghệ thông tin",
    shortName: "IT Club",

    description:
      "Nơi giao lưu, học hỏi và chia sẻ kiến thức về lập trình, công nghệ và các dự án thực tế.",

    about:
      "CLB Công nghệ thông tin là cộng đồng dành cho sinh viên yêu thích lập trình, công nghệ, trí tuệ nhân tạo, thiết kế phần mềm và các sản phẩm số. CLB thường xuyên tổ chức workshop, chia sẻ kiến thức, hoạt động nhóm và các dự án thực tế.",

    category: "ACADEMIC",

    members: 128,

    joined: false,

    icon: "code-slash-outline",

    color: "#2563EB",

    backgroundColor: "#EFF6FF",

    foundedYear: 2022,

    meetingSchedule: "Thứ 5 hàng tuần • 17:30",

    contact: "itclub@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Nguyễn Minh Anh",
        role: "Chủ nhiệm",
        initials: "MA",
      },
      {
        id: 2,
        name: "Trần Quốc Huy",
        role: "Phó chủ nhiệm",
        initials: "QH",
      },
      {
        id: 3,
        name: "Lê Hoàng Nam",
        role: "Thành viên",
        initials: "HN",
      },
      {
        id: 4,
        name: "Phạm Gia Bảo",
        role: "Thành viên",
        initials: "GB",
      },
    ],

    events: [
      {
        id: 1,
        title: "Workshop React Native cơ bản",
        date: "05/10/2026",
        time: "14:00",
        location: "PM1",
      },
      {
        id: 2,
        title: "Mini Hackathon UPT 2026",
        date: "18/10/2026",
        time: "08:00",
        location: "Hội trường",
      },
    ],

    posts: [
      {
        id: 1,
        content:
          "CLB đang tuyển thành viên cho nhóm phát triển ứng dụng mobile. Các bạn quan tâm có thể đăng ký tham gia nhé!",
        time: "2 giờ trước",
        likes: 24,
        comments: 8,
      },
      {
        id: 2,
        content:
          "Tài liệu buổi chia sẻ React Native tuần trước đã được cập nhật cho các thành viên.",
        time: "1 ngày trước",
        likes: 17,
        comments: 4,
      },
    ],
  },

  {
    id: 2,

    name: "CLB Tiếng Anh",
    shortName: "English Club",

    description:
      "Cùng luyện giao tiếp, phát triển kỹ năng ngoại ngữ và kết nối sinh viên yêu thích tiếng Anh.",

    about:
      "English Club tạo môi trường giao tiếp tiếng Anh thân thiện thông qua trò chơi, thuyết trình, thảo luận nhóm và các buổi giao lưu theo chủ đề.",

    category: "ACADEMIC",

    members: 96,

    joined: true,

    icon: "language-outline",

    color: "#7C3AED",

    backgroundColor: "#F5F3FF",

    foundedYear: 2021,

    meetingSchedule: "Thứ 4 hàng tuần • 17:00",

    contact: "englishclub@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Nguyễn Thảo Vy",
        role: "Chủ nhiệm",
        initials: "TV",
      },
      {
        id: 2,
        name: "Trần Minh Khang",
        role: "Phó chủ nhiệm",
        initials: "MK",
      },
      {
        id: 3,
        name: "Lê Ngọc Anh",
        role: "Thành viên",
        initials: "NA",
      },
    ],

    events: [
      {
        id: 1,
        title: "English Speaking Day",
        date: "07/10/2026",
        time: "17:00",
        location: "P.201",
      },
    ],

    posts: [
      {
        id: 1,
        content:
          "Chủ đề tuần này: Travel & Culture. Chuẩn bị một câu chuyện ngắn bằng tiếng Anh nhé!",
        time: "5 giờ trước",
        likes: 19,
        comments: 7,
      },
    ],
  },

  {
    id: 3,

    name: "CLB Bóng đá",
    shortName: "Football Club",

    description:
      "Sân chơi dành cho sinh viên yêu bóng đá, rèn luyện thể lực và tham gia các giải đấu sinh viên.",

    about:
      "CLB Bóng đá UPT tổ chức các buổi luyện tập định kỳ, giao lưu giữa các khoa và tham gia các giải bóng đá sinh viên.",

    category: "SPORT",

    members: 82,

    joined: false,

    icon: "football-outline",

    color: "#16A34A",

    backgroundColor: "#F0FDF4",

    foundedYear: 2020,

    meetingSchedule: "Thứ 3 & Thứ 6 • 17:30",

    contact: "football@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Nguyễn Thành Công",
        role: "Đội trưởng",
        initials: "TC",
      },
      {
        id: 2,
        name: "Phạm Quốc Việt",
        role: "Thành viên",
        initials: "QV",
      },
    ],

    events: [
      {
        id: 1,
        title: "Giao hữu Khoa CNTT - Khoa Kinh tế",
        date: "10/10/2026",
        time: "17:30",
        location: "Sân bóng UPT",
      },
    ],

    posts: [
      {
        id: 1,
        content:
          "Chiều thứ 6 tuần này CLB tập luyện bình thường. Mọi người có mặt trước 17:20.",
        time: "3 giờ trước",
        likes: 31,
        comments: 12,
      },
    ],
  },

  {
    id: 4,

    name: "CLB Văn nghệ",
    shortName: "Music Club",

    description:
      "Kết nối những bạn yêu ca hát, nhảy múa, biểu diễn và các hoạt động nghệ thuật trong trường.",

    about:
      "CLB Văn nghệ là nơi các sinh viên có năng khiếu hoặc đam mê âm nhạc, ca hát, nhảy múa và biểu diễn sân khấu cùng nhau luyện tập và phát triển.",

    category: "ART",

    members: 74,

    joined: false,

    icon: "musical-notes-outline",

    color: "#DB2777",

    backgroundColor: "#FDF2F8",

    foundedYear: 2021,

    meetingSchedule: "Thứ 6 hàng tuần • 17:30",

    contact: "musicclub@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Lê Khánh Linh",
        role: "Chủ nhiệm",
        initials: "KL",
      },
      {
        id: 2,
        name: "Nguyễn Hoàng Anh",
        role: "Thành viên",
        initials: "HA",
      },
    ],

    events: [
      {
        id: 1,
        title: "Casting văn nghệ sinh viên",
        date: "12/10/2026",
        time: "17:00",
        location: "Hội trường",
      },
    ],

    posts: [
      {
        id: 1,
        content: "CLB mở đăng ký casting cho chương trình văn nghệ sắp tới.",
        time: "1 ngày trước",
        likes: 42,
        comments: 15,
      },
    ],
  },

  {
    id: 5,

    name: "CLB Tình nguyện",
    shortName: "Volunteer Club",

    description:
      "Cùng nhau thực hiện các hoạt động thiện nguyện, cộng đồng và chiến dịch vì xã hội.",

    about:
      "CLB Tình nguyện tập hợp sinh viên mong muốn đóng góp cho cộng đồng thông qua các chiến dịch môi trường, thiện nguyện và hỗ trợ xã hội.",

    category: "VOLUNTEER",

    members: 145,

    joined: false,

    icon: "heart-outline",

    color: "#EA580C",

    backgroundColor: "#FFF7ED",

    foundedYear: 2019,

    meetingSchedule: "Lịch hoạt động theo chương trình",

    contact: "volunteer@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Trần Ngọc Mai",
        role: "Chủ nhiệm",
        initials: "NM",
      },
      {
        id: 2,
        name: "Nguyễn Đức Huy",
        role: "Thành viên",
        initials: "ĐH",
      },
    ],

    events: [
      {
        id: 1,
        title: "Ngày Chủ nhật xanh",
        date: "11/10/2026",
        time: "07:00",
        location: "Sân trường UPT",
      },
    ],

    posts: [
      {
        id: 1,
        content: "Mở đăng ký tham gia hoạt động Ngày Chủ nhật xanh tháng 10.",
        time: "4 giờ trước",
        likes: 55,
        comments: 21,
      },
    ],
  },

  {
    id: 6,

    name: "CLB Truyền thông",
    shortName: "Media Club",

    description:
      "Dành cho sinh viên yêu thích nhiếp ảnh, quay phim, thiết kế, nội dung và truyền thông.",

    about:
      "Media Club là nơi sinh viên thực hành nhiếp ảnh, quay dựng video, thiết kế và sáng tạo nội dung truyền thông cho các hoạt động sinh viên.",

    category: "ART",

    members: 61,

    joined: false,

    icon: "camera-outline",

    color: "#0891B2",

    backgroundColor: "#ECFEFF",

    foundedYear: 2023,

    meetingSchedule: "Thứ 5 hàng tuần • 17:00",

    contact: "media@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Võ Minh Quân",
        role: "Chủ nhiệm",
        initials: "MQ",
      },
    ],

    events: [],

    posts: [],
  },

  {
    id: 7,

    name: "CLB Cầu lông",
    shortName: "Badminton Club",

    description:
      "Giao lưu và luyện tập cầu lông sau giờ học dành cho sinh viên mọi trình độ.",

    about:
      "CLB Cầu lông tạo sân chơi thể thao lành mạnh, thường xuyên tổ chức các buổi giao lưu và giải đấu nội bộ.",

    category: "SPORT",

    members: 57,

    joined: false,

    icon: "fitness-outline",

    color: "#059669",

    backgroundColor: "#ECFDF5",

    foundedYear: 2022,

    meetingSchedule: "Thứ 4 & Thứ 7 • 17:30",

    contact: "badminton@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Phan Anh Tuấn",
        role: "Chủ nhiệm",
        initials: "AT",
      },
    ],

    events: [],

    posts: [],
  },

  {
    id: 8,

    name: "CLB Khởi nghiệp",
    shortName: "Startup Club",

    description:
      "Môi trường trao đổi ý tưởng, kỹ năng xây dựng dự án và phát triển tư duy khởi nghiệp.",

    about:
      "Startup Club kết nối những sinh viên quan tâm đến kinh doanh, đổi mới sáng tạo và phát triển sản phẩm.",

    category: "ACADEMIC",

    members: 68,

    joined: false,

    icon: "rocket-outline",

    color: "#D97706",

    backgroundColor: "#FFFBEB",

    foundedYear: 2023,

    meetingSchedule: "Thứ 7 hàng tuần • 14:00",

    contact: "startup@stu.upt.edu.vn",

    membersPreview: [
      {
        id: 1,
        name: "Lê Minh Huy",
        role: "Chủ nhiệm",
        initials: "MH",
      },
    ],

    events: [],

    posts: [],
  },
];

// ============================================================
// HELPERS
// ============================================================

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

export default function ClubDetailScreen() {
  const params = useLocalSearchParams<{
    id?: string;
  }>();

  const clubId = Number(params.id);

  const clubData = useMemo(
    () => CLUBS.find((item) => item.id === clubId) ?? null,
    [clubId],
  );

  const [activeTab, setActiveTab] = useState<TabType>("ABOUT");

  const [joined, setJoined] = useState(clubData?.joined ?? false);

  const [memberCount, setMemberCount] = useState(clubData?.members ?? 0);

  // ==========================================================
  // NOT FOUND
  // ==========================================================

  if (!clubData) {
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

            <Text style={styles.headerTitle}>Chi tiết CLB</Text>

            <View style={styles.headerButton} />
          </View>

          <View style={styles.notFound}>
            <Ionicons name="alert-circle-outline" size={48} color="#94A3B8" />

            <Text style={styles.notFoundTitle}>Không tìm thấy CLB</Text>

            <TouchableOpacity
              style={styles.backToClubsButton}
              onPress={() => router.replace("/clubs" as any)}
            >
              <Text style={styles.backToClubsText}>Quay lại danh sách</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </>
    );
  }

  // ==========================================================
  // JOIN
  // ==========================================================

  const toggleJoin = () => {
    if (joined) {
      Alert.alert("Rời câu lạc bộ", `Bạn có chắc muốn rời ${clubData.name}?`, [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Rời CLB",
          style: "destructive",

          onPress: () => {
            setJoined(false);

            setMemberCount((current) => Math.max(0, current - 1));
          },
        },
      ]);

      return;
    }

    setJoined(true);

    setMemberCount((current) => current + 1);

    Alert.alert("Tham gia thành công 🎉", `Bạn đã tham gia ${clubData.name}.`);
  };

  // ==========================================================
  // TABS
  // ==========================================================

  const renderAbout = () => (
    <View>
      <Text style={styles.sectionTitle}>Giới thiệu</Text>

      <Text style={styles.aboutText}>{clubData.about}</Text>

      <Text
        style={[
          styles.sectionTitle,
          {
            marginTop: 22,
          },
        ]}
      >
        Thông tin CLB
      </Text>

      <View style={styles.infoCard}>
        <View style={styles.infoItem}>
          <View
            style={[
              styles.infoIcon,
              {
                backgroundColor: clubData.backgroundColor,
              },
            ]}
          >
            <Ionicons
              name="calendar-outline"
              size={18}
              color={clubData.color}
            />
          </View>

          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Thành lập</Text>

            <Text style={styles.infoValue}>{clubData.foundedYear}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoItem}>
          <View
            style={[
              styles.infoIcon,
              {
                backgroundColor: clubData.backgroundColor,
              },
            ]}
          >
            <Ionicons name="time-outline" size={18} color={clubData.color} />
          </View>

          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Lịch sinh hoạt</Text>

            <Text style={styles.infoValue}>{clubData.meetingSchedule}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoItem}>
          <View
            style={[
              styles.infoIcon,
              {
                backgroundColor: clubData.backgroundColor,
              },
            ]}
          >
            <Ionicons name="mail-outline" size={18} color={clubData.color} />
          </View>

          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Liên hệ</Text>

            <Text style={styles.infoValue}>{clubData.contact}</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Thành viên nổi bật</Text>

        <TouchableOpacity onPress={() => setActiveTab("MEMBERS")}>
          <Text style={styles.viewAllText}>Xem tất cả</Text>
        </TouchableOpacity>
      </View>

      {clubData.membersPreview.slice(0, 3).map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          color={clubData.color}
          backgroundColor={clubData.backgroundColor}
        />
      ))}
    </View>
  );

  const renderPosts = () => {
    if (clubData.posts.length === 0) {
      return (
        <EmptySection
          icon="newspaper-outline"
          title="Chưa có bài viết"
          text="CLB chưa đăng bài viết nào."
        />
      );
    }

    return (
      <View>
        {clubData.posts.map((post) => (
          <View key={post.id} style={styles.postCard}>
            <View style={styles.postHeader}>
              <View
                style={[
                  styles.smallClubIcon,
                  {
                    backgroundColor: clubData.backgroundColor,
                  },
                ]}
              >
                <Ionicons
                  name={clubData.icon}
                  size={18}
                  color={clubData.color}
                />
              </View>

              <View style={styles.postHeaderInfo}>
                <Text style={styles.postAuthor}>{clubData.shortName}</Text>

                <Text style={styles.postTime}>{post.time}</Text>
              </View>
            </View>

            <Text style={styles.postContent}>{post.content}</Text>

            <View style={styles.postActions}>
              <View style={styles.postAction}>
                <Ionicons name="heart-outline" size={17} color="#64748B" />

                <Text style={styles.postActionText}>{post.likes}</Text>
              </View>

              <View style={styles.postAction}>
                <Ionicons name="chatbubble-outline" size={16} color="#64748B" />

                <Text style={styles.postActionText}>{post.comments}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderEvents = () => {
    if (clubData.events.length === 0) {
      return (
        <EmptySection
          icon="calendar-outline"
          title="Chưa có sự kiện"
          text="CLB chưa có sự kiện sắp tới."
        />
      );
    }

    return (
      <View>
        {clubData.events.map((event) => (
          <View key={event.id} style={styles.eventCard}>
            <View
              style={[
                styles.eventDateBox,
                {
                  backgroundColor: clubData.backgroundColor,
                },
              ]}
            >
              <Ionicons name="calendar" size={22} color={clubData.color} />
            </View>

            <View style={styles.eventInfo}>
              <Text style={styles.eventTitle}>{event.title}</Text>

              <View style={styles.eventMeta}>
                <Ionicons name="calendar-outline" size={13} color="#64748B" />

                <Text style={styles.eventMetaText}>{event.date}</Text>
              </View>

              <View style={styles.eventMeta}>
                <Ionicons name="time-outline" size={13} color="#64748B" />

                <Text style={styles.eventMetaText}>{event.time}</Text>
              </View>

              <View style={styles.eventMeta}>
                <Ionicons
                  name="location-outline"
                  size={13}
                  color={clubData.color}
                />

                <Text
                  style={[
                    styles.eventMetaText,
                    {
                      color: clubData.color,
                    },
                  ]}
                >
                  {event.location}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderMembers = () => (
    <View>
      <View style={styles.memberSummary}>
        <Ionicons name="people-outline" size={20} color={clubData.color} />

        <Text style={styles.memberSummaryText}>{memberCount} thành viên</Text>
      </View>

      {clubData.membersPreview.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          color={clubData.color}
          backgroundColor={clubData.backgroundColor}
        />
      ))}

      {memberCount > clubData.membersPreview.length && (
        <Text style={styles.moreMembersText}>
          Và {memberCount - clubData.membersPreview.length} thành viên khác
        </Text>
      )}
    </View>
  );

  // ==========================================================
  // UI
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
            <Text style={styles.headerTitle} numberOfLines={1}>
              Chi tiết CLB
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerButton}
            activeOpacity={0.7}
            onPress={() => {
              Alert.alert(
                "Chia sẻ CLB",
                `Chia sẻ ${clubData.name} với bạn bè.`,
              );
            }}
          >
            <Ionicons
              name="share-social-outline"
              size={21}
              color={COLORS.text}
            />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* COVER */}

          <View
            style={[
              styles.cover,
              {
                backgroundColor: clubData.backgroundColor,
              },
            ]}
          >
            <View style={styles.coverDecoration1} />

            <View style={styles.coverDecoration2} />

            <View
              style={[
                styles.mainClubIcon,
                {
                  backgroundColor: clubData.color,
                },
              ]}
            >
              <Ionicons name={clubData.icon} size={40} color="#FFFFFF" />
            </View>
          </View>

          {/* CLUB INFO */}

          <View style={styles.clubInfoSection}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>
                {getCategoryLabel(clubData.category)}
              </Text>
            </View>

            <Text style={styles.clubName}>{clubData.name}</Text>

            <Text style={styles.shortName}>{clubData.shortName}</Text>

            <Text style={styles.description}>{clubData.description}</Text>

            {/* COUNTS */}

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{memberCount}</Text>

                <Text style={styles.statLabel}>Thành viên</Text>
              </View>

              <View style={styles.verticalDivider} />

              <View style={styles.statItem}>
                <Text style={styles.statValue}>{clubData.posts.length}</Text>

                <Text style={styles.statLabel}>Bài viết</Text>
              </View>

              <View style={styles.verticalDivider} />

              <View style={styles.statItem}>
                <Text style={styles.statValue}>{clubData.events.length}</Text>

                <Text style={styles.statLabel}>Sự kiện</Text>
              </View>
            </View>

            {/* JOIN */}

            <TouchableOpacity
              style={[styles.joinButton, joined && styles.joinedButton]}
              activeOpacity={0.85}
              onPress={toggleJoin}
            >
              <Ionicons
                name={joined ? "checkmark-circle" : "add-circle-outline"}
                size={20}
                color={joined ? "#15803D" : "#FFFFFF"}
              />

              <Text
                style={[
                  styles.joinButtonText,

                  joined && styles.joinedButtonText,
                ]}
              >
                {joined ? "Đã tham gia CLB" : "Tham gia CLB"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* TABS */}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabs}
          >
            <TabButton
              title="Giới thiệu"
              active={activeTab === "ABOUT"}
              onPress={() => setActiveTab("ABOUT")}
            />

            <TabButton
              title="Bài viết"
              active={activeTab === "POSTS"}
              onPress={() => setActiveTab("POSTS")}
            />

            <TabButton
              title="Sự kiện"
              active={activeTab === "EVENTS"}
              onPress={() => setActiveTab("EVENTS")}
            />

            <TabButton
              title="Thành viên"
              active={activeTab === "MEMBERS"}
              onPress={() => setActiveTab("MEMBERS")}
            />
          </ScrollView>

          {/* TAB CONTENT */}

          <View style={styles.tabContent}>
            {activeTab === "ABOUT" && renderAbout()}

            {activeTab === "POSTS" && renderPosts()}

            {activeTab === "EVENTS" && renderEvents()}

            {activeTab === "MEMBERS" && renderMembers()}
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

// ============================================================
// COMPONENTS
// ============================================================

function TabButton({
  title,
  active,
  onPress,
}: {
  title: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.tabButton, active && styles.tabButtonActive]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <Text
        style={[styles.tabButtonText, active && styles.tabButtonTextActive]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function MemberRow({
  member,
  color,
  backgroundColor,
}: {
  member: ClubMember;
  color: string;
  backgroundColor: string;
}) {
  return (
    <View style={styles.memberRow}>
      <View
        style={[
          styles.memberAvatar,
          {
            backgroundColor,
          },
        ]}
      >
        <Text
          style={[
            styles.memberAvatarText,
            {
              color,
            },
          ]}
        >
          {member.initials}
        </Text>
      </View>

      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{member.name}</Text>

        <Text style={styles.memberRole}>{member.role}</Text>
      </View>

      <Ionicons name="chevron-forward" size={17} color="#CBD5E1" />
    </View>
  );
}

function EmptySection({
  icon,
  title,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
}) {
  return (
    <View style={styles.emptySection}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color="#94A3B8" />
      </View>

      <Text style={styles.emptyTitle}>{title}</Text>

      <Text style={styles.emptyText}>{text}</Text>
    </View>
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
    height: 60,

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

  content: {
    paddingBottom: 50,
  },

  cover: {
    height: 175,

    alignItems: "center",
    justifyContent: "center",

    overflow: "hidden",
  },

  coverDecoration1: {
    position: "absolute",

    width: 130,
    height: 130,

    top: -45,
    right: -25,

    borderRadius: 65,

    backgroundColor: "rgba(255,255,255,0.50)",
  },

  coverDecoration2: {
    position: "absolute",

    width: 110,
    height: 110,

    bottom: -45,
    left: -30,

    borderRadius: 55,

    backgroundColor: "rgba(255,255,255,0.40)",
  },

  mainClubIcon: {
    width: 88,
    height: 88,

    borderRadius: 28,

    alignItems: "center",
    justifyContent: "center",

    borderWidth: 5,

    borderColor: "#FFFFFF",
  },

  clubInfoSection: {
    padding: 16,

    backgroundColor: "#FFFFFF",
  },

  categoryBadge: {
    alignSelf: "flex-start",

    paddingHorizontal: 9,
    paddingVertical: 4,

    borderRadius: 10,

    backgroundColor: "#F1F5F9",
  },

  categoryBadgeText: {
    fontSize: 9,

    fontWeight: "800",

    color: "#475569",
  },

  clubName: {
    marginTop: 10,

    fontSize: 21,

    fontWeight: "900",

    color: COLORS.text,
  },

  shortName: {
    marginTop: 3,

    fontSize: 11,

    fontWeight: "600",

    color: COLORS.primary,
  },

  description: {
    marginTop: 9,

    fontSize: 11,
    lineHeight: 17,

    color: COLORS.textSecondary,
  },

  statsRow: {
    marginTop: 17,

    paddingVertical: 13,

    borderTopWidth: 1,
    borderBottomWidth: 1,

    borderColor: COLORS.border,

    flexDirection: "row",
  },

  statItem: {
    flex: 1,

    alignItems: "center",
  },

  statValue: {
    fontSize: 16,

    fontWeight: "900",

    color: COLORS.text,
  },

  statLabel: {
    marginTop: 3,

    fontSize: 8,

    color: COLORS.textSecondary,
  },

  verticalDivider: {
    width: 1,

    backgroundColor: COLORS.border,
  },

  joinButton: {
    height: 48,

    marginTop: 15,

    borderRadius: 14,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    backgroundColor: COLORS.primary,
  },

  joinButtonText: {
    marginLeft: 7,

    fontSize: 12,

    fontWeight: "900",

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

  tabs: {
    paddingHorizontal: 15,
    paddingTop: 15,

    gap: 7,
  },

  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,

    borderRadius: 18,

    borderWidth: 1,

    borderColor: COLORS.border,

    backgroundColor: "#FFFFFF",
  },

  tabButtonActive: {
    borderColor: COLORS.primary,

    backgroundColor: COLORS.primary,
  },

  tabButtonText: {
    fontSize: 10,

    fontWeight: "800",

    color: COLORS.textSecondary,
  },

  tabButtonTextActive: {
    color: "#FFFFFF",
  },

  tabContent: {
    marginTop: 12,

    padding: 15,

    backgroundColor: "#FFFFFF",
  },

  sectionTitle: {
    fontSize: 14,

    fontWeight: "900",

    color: COLORS.text,
  },

  aboutText: {
    marginTop: 9,

    fontSize: 11,
    lineHeight: 18,

    color: COLORS.textSecondary,
  },

  infoCard: {
    marginTop: 10,

    paddingHorizontal: 13,

    borderRadius: 16,

    borderWidth: 1,

    borderColor: COLORS.border,

    backgroundColor: "#FFFFFF",
  },

  infoItem: {
    paddingVertical: 12,

    flexDirection: "row",
    alignItems: "center",
  },

  infoIcon: {
    width: 40,
    height: 40,

    borderRadius: 12,

    alignItems: "center",
    justifyContent: "center",
  },

  infoContent: {
    flex: 1,

    marginLeft: 11,
  },

  infoLabel: {
    fontSize: 8,

    color: COLORS.textSecondary,
  },

  infoValue: {
    marginTop: 2,

    fontSize: 11,

    fontWeight: "700",

    color: COLORS.text,
  },

  divider: {
    height: 1,

    backgroundColor: COLORS.border,
  },

  sectionHeader: {
    marginTop: 22,
    marginBottom: 8,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  viewAllText: {
    fontSize: 9,

    fontWeight: "800",

    color: COLORS.primary,
  },

  memberRow: {
    minHeight: 62,

    paddingVertical: 8,

    flexDirection: "row",
    alignItems: "center",

    borderBottomWidth: StyleSheet.hairlineWidth,

    borderBottomColor: COLORS.border,
  },

  memberAvatar: {
    width: 44,
    height: 44,

    borderRadius: 15,

    alignItems: "center",
    justifyContent: "center",
  },

  memberAvatarText: {
    fontSize: 12,

    fontWeight: "900",
  },

  memberInfo: {
    flex: 1,

    marginLeft: 10,
  },

  memberName: {
    fontSize: 11,

    fontWeight: "800",

    color: COLORS.text,
  },

  memberRole: {
    marginTop: 3,

    fontSize: 9,

    color: COLORS.textSecondary,
  },

  memberSummary: {
    marginBottom: 10,

    padding: 12,

    borderRadius: 13,

    flexDirection: "row",
    alignItems: "center",

    backgroundColor: "#F8FAFC",
  },

  memberSummaryText: {
    marginLeft: 7,

    fontSize: 11,

    fontWeight: "800",

    color: COLORS.text,
  },

  moreMembersText: {
    marginTop: 14,

    textAlign: "center",

    fontSize: 9,

    color: COLORS.textSecondary,
  },

  postCard: {
    marginBottom: 12,

    padding: 13,

    borderRadius: 16,

    borderWidth: 1,

    borderColor: COLORS.border,

    backgroundColor: "#FFFFFF",
  },

  postHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  smallClubIcon: {
    width: 38,
    height: 38,

    borderRadius: 12,

    alignItems: "center",
    justifyContent: "center",
  },

  postHeaderInfo: {
    marginLeft: 9,
  },

  postAuthor: {
    fontSize: 11,

    fontWeight: "800",

    color: COLORS.text,
  },

  postTime: {
    marginTop: 2,

    fontSize: 8,

    color: COLORS.textSecondary,
  },

  postContent: {
    marginTop: 11,

    fontSize: 11,
    lineHeight: 17,

    color: COLORS.text,
  },

  postActions: {
    marginTop: 12,
    paddingTop: 10,

    borderTopWidth: StyleSheet.hairlineWidth,

    borderTopColor: COLORS.border,

    flexDirection: "row",

    gap: 20,
  },

  postAction: {
    flexDirection: "row",
    alignItems: "center",
  },

  postActionText: {
    marginLeft: 5,

    fontSize: 9,

    color: "#64748B",
  },

  eventCard: {
    marginBottom: 10,

    padding: 12,

    borderRadius: 16,

    borderWidth: 1,

    borderColor: COLORS.border,

    flexDirection: "row",

    backgroundColor: "#FFFFFF",
  },

  eventDateBox: {
    width: 52,
    height: 52,

    borderRadius: 15,

    alignItems: "center",
    justifyContent: "center",
  },

  eventInfo: {
    flex: 1,

    marginLeft: 11,
  },

  eventTitle: {
    marginBottom: 5,

    fontSize: 12,

    fontWeight: "900",

    color: COLORS.text,
  },

  eventMeta: {
    marginTop: 4,

    flexDirection: "row",
    alignItems: "center",
  },

  eventMetaText: {
    marginLeft: 5,

    fontSize: 9,

    color: "#64748B",
  },

  emptySection: {
    paddingVertical: 50,

    alignItems: "center",
  },

  emptyIcon: {
    width: 65,
    height: 65,

    marginBottom: 12,

    borderRadius: 22,

    alignItems: "center",
    justifyContent: "center",

    backgroundColor: "#F1F5F9",
  },

  emptyTitle: {
    fontSize: 13,

    fontWeight: "900",

    color: COLORS.text,
  },

  emptyText: {
    marginTop: 5,

    fontSize: 10,

    color: COLORS.textSecondary,
  },

  notFound: {
    flex: 1,

    alignItems: "center",
    justifyContent: "center",

    padding: 25,
  },

  notFoundTitle: {
    marginTop: 12,

    fontSize: 16,

    fontWeight: "900",

    color: COLORS.text,
  },

  backToClubsButton: {
    marginTop: 16,

    paddingHorizontal: 16,
    paddingVertical: 10,

    borderRadius: 12,

    backgroundColor: COLORS.primary,
  },

  backToClubsText: {
    fontSize: 10,

    fontWeight: "800",

    color: "#FFFFFF",
  },
});
