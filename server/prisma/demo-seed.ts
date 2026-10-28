import "dotenv/config";

import bcrypt from "bcryptjs";

import {
  ClubMemberRole,
  ConnectionStatus,
  NotificationType,
  Privacy,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  UserRole,
} from "@prisma/client";

import { prisma } from "../src/lib/prisma.js";

const OWNER_STUDENT_ID = "K14THO0023";
const OWNER_EMAIL = "nguyenhoangphuc.23.k14@stu.upt.edu.vn";
const DEMO_PASSWORD = process.env.DEMO_STUDENT_PASSWORD || "UPTLife@123";
const DEMO_CONVERSATION_PREFIX = "__UPT_DEMO__";

const DEMO_STUDENTS = [
  {
    fullName: "Trần Minh Anh",
    studentId: "K15THO9001",
    email: "tranminhanh.9001.k15@stu.upt.edu.vn",
    className: "K15THO1",
    bio: "Sinh viên CNTT • Quan tâm UI/UX và phát triển ứng dụng.",
  },
  {
    fullName: "Phạm Thùy Linh",
    studentId: "K15THO9002",
    email: "phamthuylinh.9002.k15@stu.upt.edu.vn",
    className: "K15THO1",
    bio: "Sinh viên CNTT • Thích lập trình mobile và công nghệ mới.",
  },
  {
    fullName: "Lê Quốc Bảo",
    studentId: "K15THO9003",
    email: "lequocbao.9003.k15@stu.upt.edu.vn",
    className: "K15THO1",
    bio: "Sinh viên CNTT • Quan tâm Web Development và Backend.",
  },
  {
    fullName: "Đặng Minh Khang",
    studentId: "K15THO9004",
    email: "dangminhkhang.9004.k15@stu.upt.edu.vn",
    className: "K15THO2",
    bio: "Sinh viên CNTT • Đang tìm hiểu AI và Machine Learning.",
  },
  {
    fullName: "Nguyễn Gia Hân",
    studentId: "K15THO9005",
    email: "nguyengiahan.9005.k15@stu.upt.edu.vn",
    className: "K15THO2",
    bio: "Sinh viên CNTT • Yêu thích lập trình web và hoạt động sinh viên.",
  },
] as const;

function dateDaysAgo(days: number, hour = 9, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

async function ensureOwner() {
  let owner = await prisma.user.findUnique({
    where: { studentId: OWNER_STUDENT_ID },
  });

  if (!owner) {
    const ownerPassword = process.env.DEMO_OWNER_PASSWORD || DEMO_PASSWORD;
    const hashedPassword = await bcrypt.hash(ownerPassword, 10);

    owner = await prisma.user.create({
      data: {
        fullName: "Nguyễn Hoàng Phúc",
        studentId: OWNER_STUDENT_ID,
        email: OWNER_EMAIL,
        password: hashedPassword,
        role: UserRole.STUDENT,
        major: "Công nghệ thông tin",
        // MSSV K14 nhưng hiện học lớp K15THO2 do bảo lưu 1 năm.
        className: "K15THO2",
        phone: "0917249011",
        bio: "Sinh viên CNTT • Thích lập trình",
        cohort: "K14",
        educationType: "Chính quy",
        avatarUrl: null,
        isOnline: false,
        lastActiveAt: null,
        isLocked: false,
        lockedAt: null,
        lockedById: null,
        lockReason: null,
      },
    });

    console.log("⚠️ K14THO0023 chưa tồn tại nên demo-seed đã tạo mới.");
  } else {
    if (owner.email !== OWNER_EMAIL) {
      throw new Error(
        [
          "Tìm thấy K14THO0023 nhưng email không khớp.",
          `Database: ${owner.email}`,
          `Mong đợi: ${OWNER_EMAIL}`,
          "Dừng seed để tránh sửa nhầm tài khoản thật.",
        ].join("\n"),
      );
    }

    owner = await prisma.user.update({
      where: { id: owner.id },
      data: {
        fullName: "Nguyễn Hoàng Phúc",
        major: "Công nghệ thông tin",
        className: "K15THO2",
        phone: "0917249011",
        bio: "Sinh viên CNTT • Thích lập trình",
        cohort: "K14",
        isOnline: false,
        lastActiveAt: null,
        isLocked: false,
        lockedAt: null,
        lockedById: null,
        lockReason: null,
        sessionVersion: { increment: 1 },
      },
    });
  }

  return owner;
}

async function ensureDemoStudents() {
  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = [];

  for (const item of DEMO_STUDENTS) {
    const user = await prisma.user.upsert({
      where: { studentId: item.studentId },
      update: {
        fullName: item.fullName,
        email: item.email,
        password: hashedPassword,
        role: UserRole.STUDENT,
        major: "Công nghệ thông tin",
        className: item.className,
        bio: item.bio,
        cohort: "K15",
        educationType: "Chính quy",
        avatarUrl: null,
        isOnline: false,
        lastActiveAt: null,
        showOnlineStatus: true,
        allowMessages: true,
        allowConnectionRequests: true,
        isLocked: false,
        lockedAt: null,
        lockedById: null,
        lockReason: null,
        sessionVersion: { increment: 1 },
      },
      create: {
        fullName: item.fullName,
        studentId: item.studentId,
        email: item.email,
        password: hashedPassword,
        role: UserRole.STUDENT,
        major: "Công nghệ thông tin",
        className: item.className,
        bio: item.bio,
        cohort: "K15",
        educationType: "Chính quy",
        avatarUrl: null,
        isOnline: false,
        lastActiveAt: null,
        showOnlineStatus: true,
        allowMessages: true,
        allowConnectionRequests: true,
        isLocked: false,
        lockedAt: null,
        lockedById: null,
        lockReason: null,
      },
    });

    users.push(user);
  }

  return users;
}

async function ensurePost(authorId: number, content: string, daysAgo: number, hour: number) {
  const existing = await prisma.post.findFirst({
    where: { authorId, content, isAnonymous: false },
  });

  if (existing) return existing;

  const createdAt = dateDaysAgo(daysAgo, hour);
  return prisma.post.create({
    data: {
      content,
      privacy: Privacy.PUBLIC,
      isAnonymous: false,
      authorId,
      createdAt,
      updatedAt: createdAt,
    },
  });
}

async function ensureConfession(
  authorId: number,
  content: string,
  daysAgo: number,
  hour: number,
) {
  const existing = await prisma.post.findFirst({
    where: { authorId, content, isAnonymous: true },
  });

  if (existing) return existing;

  const counter = await prisma.confessionCounter.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, value: 0 },
  });

  const maxResult = await prisma.post.aggregate({
    _max: { confessionNumber: true },
  });

  const nextNumber =
    Math.max(counter.value, maxResult._max.confessionNumber ?? 0) + 1;

  await prisma.confessionCounter.update({
    where: { id: 1 },
    data: { value: nextNumber },
  });

  const createdAt = dateDaysAgo(daysAgo, hour);
  return prisma.post.create({
    data: {
      content,
      privacy: Privacy.PUBLIC,
      isAnonymous: true,
      confessionNumber: nextNumber,
      authorId,
      createdAt,
      updatedAt: createdAt,
    },
  });
}

async function ensureComment(
  postId: number,
  authorId: number,
  content: string,
  daysAgo: number,
  hour: number,
) {
  const existing = await prisma.comment.findFirst({
    where: { postId, authorId, content },
  });

  if (existing) return existing;

  const createdAt = dateDaysAgo(daysAgo, hour);
  return prisma.comment.create({
    data: {
      postId,
      authorId,
      content,
      isAnonymous: false,
      createdAt,
      updatedAt: createdAt,
    },
  });
}

async function ensureLike(postId: number, userId: number, daysAgo: number) {
  return prisma.like.upsert({
    where: { postId_userId: { postId, userId } },
    update: {},
    create: {
      postId,
      userId,
      createdAt: dateDaysAgo(daysAgo, 12),
    },
  });
}

async function ensureConnection(
  senderId: number,
  receiverId: number,
  status: ConnectionStatus,
  daysAgo: number,
) {
  const timestamp = dateDaysAgo(daysAgo, 10);

  return prisma.connection.upsert({
    where: { senderId_receiverId: { senderId, receiverId } },
    update: { status, updatedAt: timestamp },
    create: {
      senderId,
      receiverId,
      status,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  });
}

async function ensureConversation(
  key: string,
  memberIds: number[],
  isGroup: boolean,
  visibleGroupName?: string,
) {
  const name = isGroup
    ? visibleGroupName || "Nhóm học React Native"
    : `${DEMO_CONVERSATION_PREFIX}${key}`;

  let conversation = await prisma.conversation.findFirst({
    where: { name, clubId: null, isGroup },
  });

  if (!conversation) {
    const createdAt = dateDaysAgo(4, 13);
    conversation = await prisma.conversation.create({
      data: {
        name,
        isGroup,
        createdAt,
        updatedAt: createdAt,
      },
    });
  }

  for (const [index, userId] of memberIds.entries()) {
    await prisma.conversationMember.upsert({
      where: {
        conversationId_userId: {
          conversationId: conversation.id,
          userId,
        },
      },
      update: {},
      create: {
        conversationId: conversation.id,
        userId,
        isOwner: isGroup && index === 0,
        isAdmin: isGroup && index === 0,
      },
    });
  }

  return conversation;
}

async function ensureMessage(
  conversationId: number,
  senderId: number,
  content: string,
  daysAgo: number,
  hour: number,
  minute: number,
  isRead = true,
) {
  const existing = await prisma.message.findFirst({
    where: { conversationId, senderId, content },
  });

  if (existing) return existing;

  const createdAt = dateDaysAgo(daysAgo, hour, minute);
  const message = await prisma.message.create({
    data: { conversationId, senderId, content, isRead, createdAt },
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: createdAt },
  });

  return message;
}

async function ensureNotification(input: {
  type: NotificationType;
  title: string;
  message: string;
  receiverId: number;
  creatorId?: number;
  targetId?: number;
  isRead?: boolean;
}) {
  const existing = await prisma.notification.findFirst({
    where: {
      type: input.type,
      title: input.title,
      message: input.message,
      receiverId: input.receiverId,
      creatorId: input.creatorId ?? null,
      targetId: input.targetId ?? null,
    },
  });

  if (existing) return existing;

  return prisma.notification.create({
    data: {
      type: input.type,
      title: input.title,
      message: input.message,
      receiverId: input.receiverId,
      creatorId: input.creatorId,
      targetId: input.targetId,
      isRead: input.isRead ?? false,
    },
  });
}

async function ensureClubMemberships(demoUserIds: number[]) {
  const club = await prisma.club.findFirst({
    orderBy: [{ isFeatured: "desc" }, { id: "asc" }],
  });

  if (!club) {
    console.log("ℹ️ Chưa có CLB trong database. Bỏ qua demo ClubMember.");
    return;
  }

  for (const userId of demoUserIds.slice(0, 3)) {
    await prisma.clubMember.upsert({
      where: { clubId_userId: { clubId: club.id, userId } },
      update: { role: ClubMemberRole.MEMBER },
      create: { clubId: club.id, userId, role: ClubMemberRole.MEMBER },
    });
  }

  console.log(`✅ Đã thêm sinh viên demo vào CLB: ${club.name}`);
}

async function ensurePendingReport(
  reporterId: number,
  post: { id: number; content: string; authorId: number },
) {
  const existing = await prisma.report.findFirst({
    where: { reporterId, postId: post.id },
  });

  if (existing) return existing;

  return prisma.report.create({
    data: {
      targetType: ReportTargetType.POST,
      reason: ReportReason.SPAM,
      description: "Báo cáo mẫu phục vụ kiểm thử luồng Report trên UPT Life.",
      status: ReportStatus.PENDING,
      reporterId,
      postId: post.id,
      targetSnapshot: {
        postId: post.id,
        content: post.content,
        authorId: post.authorId,
        demo: true,
      },
    },
  });
}

async function ensureSchoolNews() {
  const schoolNewsSeed = [
    {
      id: "school-news-001",
      category: "Tuyển sinh Đại học",
      title:
        "ĐỢT XÉT TUYỂN CUỐI RỒI 2K8 ƠI! Học bạ trong tay – Đại học trong tầm tay!",
      summary: "Thông tin tuyển sinh dành cho thí sinh năm 2026.",
      content:
        "Nội dung chi tiết bản tin tuyển sinh. Bạn có thể cập nhật nội dung chính thức từ quản trị viên hoặc nguồn của Trường Đại học Phan Thiết.",
      tagColor: "#EF4444",
      publishedAt: new Date("2026-09-07T08:00:00+07:00"),
    },
    {
      id: "school-news-002",
      category: "Thông báo",
      title:
        "THƯ MỜI THAM GIA NGÀY HỘI KẾT NỐI DOANH NGHIỆP VÀ VIỆC LÀM SINH VIÊN NĂM 2026",
      summary: "Thông báo dành cho sinh viên về ngày hội doanh nghiệp và việc làm.",
      content:
        "Nội dung chi tiết thông báo ngày hội kết nối doanh nghiệp và việc làm sinh viên năm 2026.",
      tagColor: "#2563EB",
      publishedAt: new Date("2026-09-10T08:00:00+07:00"),
    },
    {
      id: "school-news-003",
      category: "Tin hoạt động",
      title:
        "Trường Đại học Phan Thiết ký kết thỏa thuận hợp tác với Sở Giáo dục và Thể thao 04 tỉnh nước CHDCND Lào",
      summary: "Tin hoạt động hợp tác của Trường Đại học Phan Thiết.",
      content:
        "Nội dung chi tiết về hoạt động ký kết thỏa thuận hợp tác.",
      tagColor: "#16A34A",
      publishedAt: new Date("2026-09-11T08:00:00+07:00"),
    },
    {
      id: "school-news-004",
      category: "Tin hoạt động",
      title:
        "Trường Đại học Phan Thiết vinh dự được ARES (Vương quốc Bỉ) phê duyệt 01 dự án ươm mầm năm 2026",
      summary: "Tin hoạt động và hợp tác quốc tế của nhà trường.",
      content:
        "Nội dung chi tiết về dự án ươm mầm được ARES phê duyệt năm 2026.",
      tagColor: "#16A34A",
      publishedAt: new Date("2026-09-12T08:00:00+07:00"),
    },
    {
      id: "school-news-005",
      category: "Việc làm sinh viên",
      title:
        "Thông báo tuyển dụng Phó trưởng Khoa Tài chính – Kế toán – Ngân hàng",
      summary: "Thông tin tuyển dụng được đăng trên cổng thông tin nhà trường.",
      content:
        "Nội dung chi tiết thông báo tuyển dụng.",
      tagColor: "#D97706",
      publishedAt: new Date("2026-09-13T08:00:00+07:00"),
    },
  ];

  for (const item of schoolNewsSeed) {
    await prisma.schoolNews.upsert({
      where: {
        id: item.id,
      },
      update: item,
      create: item,
    });
  }

  console.log(`✅ Đã seed ${schoolNewsSeed.length} bản tin trường.`);
}

async function main() {
  console.log("\n==============================================");
  console.log("       UPT LIFE - PREPARE DEMO DATABASE");
  console.log("==============================================");

  const owner = await ensureOwner();
  const demoUsers = await ensureDemoStudents();
  const [minhAnh, thuyLinh, quocBao, minhKhang, giaHan] = demoUsers;

  console.log(`✅ Tài khoản chính: ${owner.fullName} (${owner.studentId})`);
  console.log(`✅ Sinh viên demo: ${demoUsers.length}`);

  const post1 = await ensurePost(
    minhAnh.id,
    "Có bạn nào đang học React Native không? Mình đang tìm người trao đổi về Expo Router và cách tổ chức project mobile 👨‍💻",
    1,
    8,
  );

  const post2 = await ensurePost(
    thuyLinh.id,
    "Mọi người cho mình xin tài liệu ôn tập môn Cơ sở dữ liệu với ạ. Ai có note hay thì chia sẻ cùng nhau nhé!",
    2,
    10,
  );

  const post3 = await ensurePost(
    quocBao.id,
    "Chiều nay có bạn nào học ở thư viện không? Mình đang làm bài Web API, cần thêm đồng đội ngồi code chung.",
    3,
    14,
  );

  const post4 = await ensurePost(
    minhKhang.id,
    "Có bạn nào quan tâm đến AI và Machine Learning không? Mình muốn lập một nhóm nhỏ để cùng tìm hiểu và chia sẻ tài liệu.",
    4,
    18,
  );

  const post5 = await ensurePost(
    giaHan.id,
    "Chúc mọi người một tuần học tập thật hiệu quả tại UPT ❤️ Đừng quên tham gia các hoạt động CLB để có thêm trải nghiệm nhé!",
    5,
    9,
  );

  const post6 = await ensurePost(
    minhAnh.id,
    "Mình vừa hoàn thành một project React Native đầu tiên. Chạy được cả Android và iOS cảm giác rất vui 😄",
    0,
    8,
  );

  const post7 = await ensurePost(
    thuyLinh.id,
    "Có bạn nào muốn lập nhóm học môn Lập trình Web không? Mỗi tuần mình dự định học chung 2 buổi.",
    0,
    11,
  );

  const post8 = await ensurePost(
    quocBao.id,
    "Cuối tuần mọi người có tham gia hoạt động CLB không? Mình đang muốn tìm thêm các hoạt động để giao lưu với sinh viên trong trường.",
    6,
    15,
  );

  await ensureConfession(
    minhKhang.id,
    "Đi học ở UPT một thời gian rồi mới thấy thời sinh viên trôi nhanh thật. Mong mọi người đều có thật nhiều kỷ niệm đẹp.",
    2,
    20,
  );

  await ensureConfession(
    giaHan.id,
    "Cảm ơn một người bạn trong lớp đã giúp mình rất nhiều trong thời gian làm bài và chuẩn bị đồ án ❤️",
    1,
    21,
  );

  const comment1 = await ensureComment(
    post1.id,
    quocBao.id,
    "Mình cũng đang học Expo Router, có gì lập nhóm trao đổi nhé.",
    1,
    9,
  );

  await ensureComment(post1.id, thuyLinh.id, "Cho mình tham gia với nha, mình đang làm phần giao diện mobile.", 1, 10);
  await ensureComment(post2.id, minhKhang.id, "Mình có file tổng hợp SQL, lát mình gửi bạn.", 2, 11);
  await ensureComment(post3.id, giaHan.id, "Chiều mình cũng ở thư viện, ngồi khu tự học nhé.", 3, 15);
  await ensureComment(post4.id, minhAnh.id, "Hay đó, mình muốn tìm hiểu phần AI ứng dụng cho mobile.", 4, 19);
  await ensureComment(post5.id, quocBao.id, "CLB là chỗ kết nối bạn bè nhanh nhất luôn 😄", 5, 10);
  await ensureComment(post6.id, minhKhang.id, "Chúc mừng nha! React Native làm đồ án rất hợp.", 0, 9);
  await ensureComment(post7.id, giaHan.id, "Mình đăng ký một suất nhé!", 0, 12);

  const likePairs: Array<[number, number, number]> = [
    [post1.id, thuyLinh.id, 1],
    [post1.id, quocBao.id, 1],
    [post1.id, minhKhang.id, 1],
    [post2.id, minhAnh.id, 2],
    [post2.id, giaHan.id, 2],
    [post3.id, thuyLinh.id, 3],
    [post3.id, minhKhang.id, 3],
    [post4.id, minhAnh.id, 4],
    [post4.id, quocBao.id, 4],
    [post5.id, thuyLinh.id, 5],
    [post5.id, minhKhang.id, 5],
    [post6.id, thuyLinh.id, 0],
    [post6.id, quocBao.id, 0],
    [post6.id, giaHan.id, 0],
    [post7.id, minhAnh.id, 0],
    [post7.id, minhKhang.id, 0],
  ];

  for (const [postId, userId, daysAgo] of likePairs) {
    await ensureLike(postId, userId, daysAgo);
  }

  await ensureConnection(owner.id, minhAnh.id, ConnectionStatus.ACCEPTED, 6);
  await ensureConnection(owner.id, thuyLinh.id, ConnectionStatus.ACCEPTED, 5);
  await ensureConnection(owner.id, quocBao.id, ConnectionStatus.ACCEPTED, 4);
  await ensureConnection(minhAnh.id, minhKhang.id, ConnectionStatus.ACCEPTED, 3);
  await ensureConnection(giaHan.id, owner.id, ConnectionStatus.PENDING, 1);

  const directMinhAnh = await ensureConversation(
    "DIRECT_PHUC_MINHANH",
    [owner.id, minhAnh.id],
    false,
  );

  const directThuyLinh = await ensureConversation(
    "DIRECT_PHUC_THUYLINH",
    [owner.id, thuyLinh.id],
    false,
  );

  const studyGroup = await ensureConversation(
    "GROUP_REACT_NATIVE",
    [owner.id, minhAnh.id, thuyLinh.id, quocBao.id],
    true,
    "Nhóm học React Native",
  );

  await ensureMessage(directMinhAnh.id, minhAnh.id, "Chào Phúc, bạn đang làm React Native đúng không?", 2, 19, 10);
  await ensureMessage(directMinhAnh.id, owner.id, "Đúng rồi, mình đang làm UPT Life bằng React Native.", 2, 19, 12);
  await ensureMessage(directMinhAnh.id, minhAnh.id, "Hay quá, khi nào rảnh trao đổi Expo Router với mình nha.", 2, 19, 14);
  await ensureMessage(directMinhAnh.id, owner.id, "Ok luôn, mai lên trường mình trao đổi nhé 👍", 2, 19, 16);

  await ensureMessage(directThuyLinh.id, thuyLinh.id, "Bạn có tài liệu về thiết kế giao diện mobile không?", 1, 20, 5);
  await ensureMessage(directThuyLinh.id, owner.id, "Có, mình gửi bạn bộ note về responsive Android/iOS nhé.", 1, 20, 8);
  await ensureMessage(directThuyLinh.id, thuyLinh.id, "Cảm ơn bạn nhiều nha!", 1, 20, 10);

  await ensureMessage(studyGroup.id, owner.id, "Mình tạo nhóm để mọi người cùng trao đổi React Native nhé.", 1, 18, 0);
  await ensureMessage(studyGroup.id, minhAnh.id, "Ok, mình đang tìm hiểu navigation và Expo Router.", 1, 18, 2);
  await ensureMessage(studyGroup.id, thuyLinh.id, "Mình sẽ chia sẻ thêm phần UI và responsive.", 1, 18, 5);
  await ensureMessage(studyGroup.id, quocBao.id, "Còn mình phụ phần API và database 😄", 1, 18, 8);

  await ensureNotification({
    type: NotificationType.CONNECTION,
    title: "Lời mời kết nối mới",
    message: "Nguyễn Gia Hân đã gửi cho bạn một lời mời kết nối.",
    receiverId: owner.id,
    creatorId: giaHan.id,
    targetId: giaHan.id,
    isRead: false,
  });

  await ensureNotification({
    type: NotificationType.MESSAGE,
    title: "Tin nhắn mới",
    message: "Trần Minh Anh đã gửi cho bạn một tin nhắn.",
    receiverId: owner.id,
    creatorId: minhAnh.id,
    targetId: directMinhAnh.id,
    isRead: false,
  });

  await ensureNotification({
    type: NotificationType.COMMENT,
    title: "Hoạt động mới trên UPT Life",
    message: "Bạn có hoạt động mới từ sinh viên trong cộng đồng UPT Life.",
    receiverId: owner.id,
    creatorId: quocBao.id,
    targetId: comment1.postId,
    isRead: false,
  });

  await ensureClubMemberships(demoUsers.map((user) => user.id));

  await ensurePendingReport(giaHan.id, {
    id: post8.id,
    content: post8.content,
    authorId: post8.authorId,
  });

  await ensureSchoolNews();

  const [
    studentCount,
    postCount,
    commentCount,
    messageCount,
    connectionCount,
    notificationCount,
    schoolNewsCount,
  ] = await Promise.all([
    prisma.user.count({ where: { role: UserRole.STUDENT } }),
    prisma.post.count({ where: { isDeleted: false } }),
    prisma.comment.count({ where: { isDeleted: false } }),
    prisma.message.count(),
    prisma.connection.count({ where: { status: ConnectionStatus.ACCEPTED } }),
    prisma.notification.count({ where: { receiverId: owner.id } }),
    prisma.schoolNews.count({ where: { isPublished: true } }),
  ]);

  console.log("\n==============================================");
  console.log("            DEMO SEED HOÀN THÀNH");
  console.log("==============================================");
  console.log(`Sinh viên:           ${studentCount}`);
  console.log(`Bài viết:            ${postCount}`);
  console.log(`Bình luận:           ${commentCount}`);
  console.log(`Tin nhắn:            ${messageCount}`);
  console.log(`Kết nối ACCEPTED:    ${connectionCount}`);
  console.log(`Thông báo của Phúc:  ${notificationCount}`);
  console.log(`Bản tin trường:       ${schoolNewsCount}`);
  console.log("\nTài khoản demo có cùng mật khẩu:");
  console.log(`Password: ${DEMO_PASSWORD}`);

  for (const user of demoUsers) {
    console.log(`- ${user.studentId} | ${user.email}`);
  }

  console.log("\nTài khoản chính được giữ:");
  console.log(`${OWNER_STUDENT_ID} | ${OWNER_EMAIL} | lớp K15THO2`);
  console.log("==============================================");
}

main()
  .catch((error) => {
    console.error("❌ DEMO SEED ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
