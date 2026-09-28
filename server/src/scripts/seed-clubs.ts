import { prisma } from "../lib/prisma.js";

const clubs = [
  {
    name: "CLB Công nghệ thông tin",
    shortName: "IT Club",
    description:
      "Nơi giao lưu, học hỏi và chia sẻ kiến thức về lập trình, công nghệ và các dự án thực tế.",
    about:
      "Cộng đồng dành cho sinh viên yêu thích lập trình, công nghệ, trí tuệ nhân tạo, thiết kế phần mềm và các sản phẩm số.",
    category: "ACADEMIC" as const,
    icon: "code-slash-outline",
    color: "#2563EB",
    backgroundColor: "#EFF6FF",
    foundedYear: 2022,
    meetingSchedule: "Thứ 5 hàng tuần • 17:30",
    contact: "itclub@stu.upt.edu.vn",
    isFeatured: true,
  },
  {
    name: "CLB Tiếng Anh",
    shortName: "English Club",
    description:
      "Cùng luyện giao tiếp, phát triển kỹ năng ngoại ngữ và kết nối sinh viên yêu thích tiếng Anh.",
    about:
      "Môi trường giao tiếp tiếng Anh thân thiện thông qua trò chơi, thuyết trình, thảo luận nhóm và giao lưu.",
    category: "ACADEMIC" as const,
    icon: "language-outline",
    color: "#7C3AED",
    backgroundColor: "#F5F3FF",
    foundedYear: 2021,
    meetingSchedule: "Thứ 4 hàng tuần • 17:00",
    contact: "englishclub@stu.upt.edu.vn",
    isFeatured: true,
  },
  {
    name: "CLB Bóng đá",
    shortName: "Football Club",
    description:
      "Sân chơi dành cho sinh viên yêu bóng đá, rèn luyện thể lực và tham gia các giải đấu sinh viên.",
    about:
      "Tổ chức luyện tập định kỳ, giao lưu giữa các khoa và tham gia các giải bóng đá sinh viên.",
    category: "SPORT" as const,
    icon: "football-outline",
    color: "#16A34A",
    backgroundColor: "#F0FDF4",
    foundedYear: 2020,
    meetingSchedule: "Thứ 3 & Thứ 6 • 17:30",
    contact: "football@stu.upt.edu.vn",
    isFeatured: true,
  },
  {
    name: "CLB Văn nghệ",
    shortName: "Music Club",
    description:
      "Kết nối những bạn yêu ca hát, nhảy múa, biểu diễn và các hoạt động nghệ thuật trong trường.",
    about:
      "Nơi sinh viên có năng khiếu hoặc đam mê âm nhạc, ca hát, nhảy múa và biểu diễn cùng nhau luyện tập.",
    category: "ART" as const,
    icon: "musical-notes-outline",
    color: "#DB2777",
    backgroundColor: "#FDF2F8",
    foundedYear: 2021,
    meetingSchedule: "Thứ 6 hàng tuần • 17:30",
    contact: "musicclub@stu.upt.edu.vn",
    isFeatured: false,
  },
  {
    name: "CLB Tình nguyện",
    shortName: "Volunteer Club",
    description:
      "Cùng nhau thực hiện các hoạt động thiện nguyện, cộng đồng và chiến dịch vì xã hội.",
    about:
      "Tập hợp sinh viên mong muốn đóng góp cho cộng đồng thông qua các chiến dịch môi trường và thiện nguyện.",
    category: "VOLUNTEER" as const,
    icon: "heart-outline",
    color: "#EA580C",
    backgroundColor: "#FFF7ED",
    foundedYear: 2019,
    meetingSchedule: "Lịch hoạt động theo chương trình",
    contact: "volunteer@stu.upt.edu.vn",
    isFeatured: true,
  },
  {
    name: "CLB Truyền thông",
    shortName: "Media Club",
    description:
      "Dành cho sinh viên yêu thích nhiếp ảnh, quay phim, thiết kế, nội dung và truyền thông.",
    about:
      "Nơi sinh viên thực hành nhiếp ảnh, quay dựng video, thiết kế và sáng tạo nội dung truyền thông.",
    category: "ART" as const,
    icon: "camera-outline",
    color: "#0891B2",
    backgroundColor: "#ECFEFF",
    foundedYear: 2023,
    meetingSchedule: "Thứ 5 hàng tuần • 17:00",
    contact: "media@stu.upt.edu.vn",
    isFeatured: false,
  },
  {
    name: "CLB Cầu lông",
    shortName: "Badminton Club",
    description:
      "Giao lưu và luyện tập cầu lông sau giờ học dành cho sinh viên mọi trình độ.",
    about:
      "Sân chơi thể thao lành mạnh, thường xuyên tổ chức các buổi giao lưu và giải đấu nội bộ.",
    category: "SPORT" as const,
    icon: "fitness-outline",
    color: "#059669",
    backgroundColor: "#ECFDF5",
    foundedYear: 2022,
    meetingSchedule: "Thứ 4 & Thứ 7 • 17:30",
    contact: "badminton@stu.upt.edu.vn",
    isFeatured: false,
  },
  {
    name: "CLB Khởi nghiệp",
    shortName: "Startup Club",
    description:
      "Môi trường trao đổi ý tưởng, kỹ năng xây dựng dự án và phát triển tư duy khởi nghiệp.",
    about:
      "Kết nối sinh viên quan tâm đến kinh doanh, đổi mới sáng tạo và phát triển sản phẩm.",
    category: "ACADEMIC" as const,
    icon: "rocket-outline",
    color: "#D97706",
    backgroundColor: "#FFFBEB",
    foundedYear: 2023,
    meetingSchedule: "Thứ 7 hàng tuần • 14:00",
    contact: "startup@stu.upt.edu.vn",
    isFeatured: false,
  },
];

async function main() {
  for (const input of clubs) {
    const club = await prisma.club.upsert({
      where: {
        name: input.name,
      },
      update: input,
      create: input,
    });

    await prisma.conversation.upsert({
      where: {
        clubId: club.id,
      },
      update: {
        name: club.name,
        isGroup: true,
        updatedAt: new Date(),
      },
      create: {
        name: club.name,
        isGroup: true,
        clubId: club.id,
        updatedAt: new Date(),
      },
    });

    console.log(`Seeded: ${club.name}`);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Seed clubs completed.");
  })
  .catch(async (error) => {
    console.error("SEED CLUBS ERROR:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
