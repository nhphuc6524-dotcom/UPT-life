import "dotenv/config";

import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma.js";

const OWNER_STUDENT_ID = "K14THO0023";

const DEMO_STUDENT_IDS = [
  "K15THO9001",
  "K15THO9002",
  "K15THO9003",
  "K15THO9004",
  "K15THO9005",
];

async function main() {
  console.log("\n==============================================");
  console.log("        UPT LIFE - CLEANUP DEMO DATA");
  console.log("==============================================");

  const owner = await prisma.user.findUnique({
    where: { studentId: OWNER_STUDENT_ID },
    select: { id: true, studentId: true, email: true },
  });

  const demoUsers = await prisma.user.findMany({
    where: { studentId: { in: DEMO_STUDENT_IDS } },
    select: { id: true, studentId: true, email: true },
  });

  if (demoUsers.length === 0) {
    console.log("ℹ️ Không tìm thấy tài khoản demo. Không có gì để xóa.");
    return;
  }

  const demoUserIds = demoUsers.map((user) => user.id);
  const demoEmails = demoUsers.map((user) => user.email);

  const demoPosts = await prisma.post.findMany({
    where: { authorId: { in: demoUserIds } },
    select: { id: true },
  });
  const demoPostIds = demoPosts.map((post) => post.id);

  const commentOr: Prisma.CommentWhereInput[] = [
    { authorId: { in: demoUserIds } },
  ];
  if (demoPostIds.length > 0) {
    commentOr.push({ postId: { in: demoPostIds } });
  }

  const demoComments = await prisma.comment.findMany({
    where: { OR: commentOr },
    select: { id: true },
  });
  const demoCommentIds = demoComments.map((comment) => comment.id);

  const reportOr: Prisma.ReportWhereInput[] = [
    { reporterId: { in: demoUserIds } },
    { reportedUserId: { in: demoUserIds } },
  ];
  if (demoPostIds.length > 0) {
    reportOr.push({ postId: { in: demoPostIds } });
  }
  if (demoCommentIds.length > 0) {
    reportOr.push({ commentId: { in: demoCommentIds } });
  }

  const deletedReports = await prisma.report.deleteMany({
    where: { OR: reportOr },
  });

  const notificationOr: Prisma.NotificationWhereInput[] = [
    { receiverId: { in: demoUserIds } },
    { creatorId: { in: demoUserIds } },
  ];

  const deletedNotifications = await prisma.notification.deleteMany({
    where: { OR: notificationOr },
  });

  // Xóa mọi direct/group chat không thuộc CLB có chứa demo user.
  // Chat CLB nền được giữ lại; ClubMember/Message của demo user sẽ cascade.
  const demoConversations = await prisma.conversation.findMany({
    where: {
      clubId: null,
      members: {
        some: { userId: { in: demoUserIds } },
      },
    },
    select: { id: true },
  });

  const demoConversationIds = demoConversations.map((conversation) => conversation.id);
  let deletedConversations = { count: 0 };

  if (demoConversationIds.length > 0) {
    deletedConversations = await prisma.conversation.deleteMany({
      where: { id: { in: demoConversationIds } },
    });
  }

  // EmailOtp không có khóa ngoại tới User nên phải xóa riêng.
  const deletedOtps = await prisma.emailOtp.deleteMany({
    where: { email: { in: demoEmails } },
  });

  // Cascade từ User sẽ dọn Post, Comment, Like, Connection,
  // ConversationMember, Message, MessageRead, SavedPost, ClubMember...
  const deletedUsers = await prisma.user.deleteMany({
    where: {
      id: { in: demoUserIds },
      studentId: { in: DEMO_STUDENT_IDS },
    },
  });

  if (owner) {
    const ownerStillExists = await prisma.user.findUnique({
      where: { id: owner.id },
      select: { id: true },
    });

    if (!ownerStillExists) {
      throw new Error(
        "SAFETY CHECK FAILED: tài khoản Nguyễn Hoàng Phúc không còn tồn tại.",
      );
    }
  }

  console.log("\n==============================================");
  console.log("           DEMO CLEANUP HOÀN THÀNH");
  console.log("==============================================");
  console.log(`Demo users:        ${deletedUsers.count}`);
  console.log(`Conversations:     ${deletedConversations.count}`);
  console.log(`Reports:           ${deletedReports.count}`);
  console.log(`Notifications:     ${deletedNotifications.count}`);
  console.log(`Email OTP:         ${deletedOtps.count}`);

  if (owner) {
    console.log("\n✅ Tài khoản chính vẫn còn:");
    console.log(`${owner.studentId} | ${owner.email}`);
  } else {
    console.log("\n⚠️ Trước cleanup không tìm thấy K14THO0023.");
  }

  console.log("\n✅ Không reset database.");
  console.log("✅ Không xóa CLB nền.");
  console.log("✅ Không xóa Admin.");
  console.log("==============================================");
}

main()
  .catch((error) => {
    console.error("❌ DEMO CLEANUP ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
