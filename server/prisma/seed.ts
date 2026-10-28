
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import {
  PrismaClient,
  Privacy,
  NotificationType,
  ConnectionStatus,
} from "@prisma/client";

const adapter = new PrismaMariaDb({
  host: "localhost",
  port: 3306,
  user: "root",
  password: process.env.DB_PASSWORD,
  database: "upt_life",
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });



async function main() {
  console.log("🌱 Bắt đầu seed dữ liệu UPT Life...");

  // =========================
  // USERS
  // Không xóa dữ liệu cũ.
  // Dùng upsert để chạy seed nhiều lần không bị trùng.
  // =========================

  const phuc = await prisma.user.upsert({
    where: {
      studentId: "SV20220001",
    },
    update: {},
    create: {
      fullName: "Nguyễn Hoàng Phúc",
      studentId: "SV20220001",
      email: "phuc.nguyen@upt.edu.vn",
      password: "123456",
      major: "Công nghệ thông tin",
      className: "D22CNTT01",
      phone: "0901234567",
      bio: "Sinh viên CNTT • Thích lập trình và công nghệ 🚀",
      isOnline: true,
    },
  });

  const nam = await prisma.user.upsert({
    where: {
      studentId: "SV20220002",
    },
    update: {},
    create: {
      fullName: "Nguyễn Hoàng Nam",
      studentId: "SV20220002",
      email: "nam.nguyen@upt.edu.vn",
      password: "123456",
      major: "Công nghệ thông tin",
      className: "D22CNTT01",
      bio: "Thích lập trình mobile và bóng đá ⚽",
      isOnline: true,
    },
  });

  const anh = await prisma.user.upsert({
    where: {
      studentId: "SV20220003",
    },
    update: {},
    create: {
      fullName: "Trần Minh Anh",
      studentId: "SV20220003",
      email: "anh.tran@upt.edu.vn",
      password: "123456",
      major: "Kinh doanh quốc tế",
      className: "D22KDQT02",
      bio: "Yêu thích kinh doanh và marketing 💼",
      isOnline: true,
    },
  });

  const bao = await prisma.user.upsert({
    where: {
      studentId: "SV20220004",
    },
    update: {},
    create: {
      fullName: "Lê Quốc Bảo",
      studentId: "SV20220004",
      email: "bao.le@upt.edu.vn",
      password: "123456",
      major: "Công nghệ thông tin",
      className: "D22CNTT02",
      bio: "Developer tương lai 💻",
      isOnline: false,
    },
  });

  const linh = await prisma.user.upsert({
    where: {
      studentId: "SV20220005",
    },
    update: {},
    create: {
      fullName: "Phạm Thùy Linh",
      studentId: "SV20220005",
      email: "linh.pham@upt.edu.vn",
      password: "123456",
      major: "Thiết kế đồ họa",
      className: "D22TKDH01",
      bio: "Designer • Photography 🎨",
      isOnline: true,
    },
  });

  const khang = await prisma.user.upsert({
    where: {
      studentId: "SV20220006",
    },
    update: {},
    create: {
      fullName: "Đặng Minh Khang",
      studentId: "SV20220006",
      email: "khang.dang@upt.edu.vn",
      password: "123456",
      major: "Kỹ thuật phần mềm",
      className: "D22PM01",
      bio: "Software Engineering student",
      isOnline: false,
    },
  });

  // =========================
  // POSTS
  // Chỉ tạo nếu chưa tồn tại
  // =========================

  let post1 = await prisma.post.findFirst({
    where: {
      authorId: nam.id,
      content:
        "Có bạn nào đang học môn Lập trình Mobile không? Mình muốn tìm nhóm để cùng học và làm bài tập. 📚",
    },
  });

  if (!post1) {
    post1 = await prisma.post.create({
      data: {
        content:
          "Có bạn nào đang học môn Lập trình Mobile không? Mình muốn tìm nhóm để cùng học và làm bài tập. 📚",
        privacy: Privacy.PUBLIC,
        authorId: nam.id,
        updatedAt: new Date(),
      },
    });
  }

  let post2 = await prisma.post.findFirst({
    where: {
      authorId: anh.id,
      content:
        "📢 Cuối tuần này trường có hoạt động giao lưu giữa các câu lạc bộ. Bạn nào muốn tham gia cùng không?",
    },
  });

  if (!post2) {
    post2 = await prisma.post.create({
      data: {
        content:
          "📢 Cuối tuần này trường có hoạt động giao lưu giữa các câu lạc bộ. Bạn nào muốn tham gia cùng không?",
        privacy: Privacy.PUBLIC,
        authorId: anh.id,
        updatedAt: new Date(),
      },
    });
  }

  let post3 = await prisma.post.findFirst({
    where: {
      authorId: phuc.id,
      content:
        "Mình vừa hoàn thành giao diện đầu tiên cho project React Native. Có bạn nào muốn cùng trao đổi về Expo không? 🚀",
    },
  });

  if (!post3) {
    post3 = await prisma.post.create({
      data: {
        content:
          "Mình vừa hoàn thành giao diện đầu tiên cho project React Native. Có bạn nào muốn cùng trao đổi về Expo không? 🚀",
        privacy: Privacy.PUBLIC,
        authorId: phuc.id,
        updatedAt: new Date(),
      },
    });
  }

  // =========================
  // COMMENTS
  // =========================

  const comments = [
    {
      content: "Mình cũng đang học môn này, cho mình tham gia với nhé!",
      postId: post1.id,
      authorId: bao.id,
    },
    {
      content: "Mình có tài liệu môn này, để mình gửi cho bạn.",
      postId: post1.id,
      authorId: phuc.id,
    },
    {
      content: "Có lịch cụ thể của sự kiện chưa bạn?",
      postId: post2.id,
      authorId: linh.id,
    },
    {
      content: "Mình cũng đang dùng Expo, khá tiện luôn.",
      postId: post3.id,
      authorId: nam.id,
    },
  ];

  for (const comment of comments) {
    const exists = await prisma.comment.findFirst({
      where: {
        postId: comment.postId,
        authorId: comment.authorId,
        content: comment.content,
      },
    });

    if (!exists) {
      await prisma.comment.create({
        data: {
          ...comment,
          updatedAt: new Date(),
        },
      });
    }
  }

  // =========================
  // LIKES
  // =========================

  const likes = [
    {
      postId: post1.id,
      userId: phuc.id,
    },
    {
      postId: post1.id,
      userId: anh.id,
    },
    {
      postId: post1.id,
      userId: bao.id,
    },
    {
      postId: post2.id,
      userId: phuc.id,
    },
    {
      postId: post2.id,
      userId: nam.id,
    },
    {
      postId: post3.id,
      userId: nam.id,
    },
    {
      postId: post3.id,
      userId: linh.id,
    },
  ];

  for (const like of likes) {
    const exists = await prisma.like.findFirst({
      where: {
        postId: like.postId,
        userId: like.userId,
      },
    });

    if (!exists) {
      await prisma.like.create({
        data: like,
      });
    }
  }

  // =========================
  // CONNECTIONS
  // =========================

  const connections = [
    {
      senderId: phuc.id,
      receiverId: nam.id,
      status: ConnectionStatus.ACCEPTED,
    },
    {
      senderId: phuc.id,
      receiverId: anh.id,
      status: ConnectionStatus.ACCEPTED,
    },
    {
      senderId: phuc.id,
      receiverId: linh.id,
      status: ConnectionStatus.PENDING,
    },
  ];

  for (const connection of connections) {
    const exists = await prisma.connection.findFirst({
      where: {
        OR: [
          {
            senderId: connection.senderId,
            receiverId: connection.receiverId,
          },
          {
            senderId: connection.receiverId,
            receiverId: connection.senderId,
          },
        ],
      },
    });

    if (!exists) {
      await prisma.connection.create({
        data: {
          ...connection,
          updatedAt: new Date(),
        },
      });
    }
  }

  // =========================
  // CONVERSATION 1 - PRIVATE
  // =========================

  let conversation1 = await prisma.conversation.findFirst({
    where: {
      isGroup: false,
      members: {
        some: {
          userId: phuc.id,
        },
      },
    },
  });

  if (!conversation1) {
    conversation1 = await prisma.conversation.create({
      data: {
        name: null,
        isGroup: false,
        updatedAt: new Date(),
      },
    });

    await prisma.conversationMember.createMany({
      data: [
        {
          conversationId: conversation1.id,
          userId: phuc.id,
        },
        {
          conversationId: conversation1.id,
          userId: nam.id,
        },
      ],
    });

    await prisma.message.createMany({
      data: [
        {
          conversationId: conversation1.id,
          senderId: nam.id,
          content: "Tối nay bạn có rảnh không?",
          isRead: false,
        },
        {
          conversationId: conversation1.id,
          senderId: phuc.id,
          content: "Có, có chuyện gì không?",
          isRead: true,
        },
        {
          conversationId: conversation1.id,
          senderId: nam.id,
          content: "Mình muốn trao đổi về bài tập Mobile.",
          isRead: false,
        },
      ],
    });
  }

  // =========================
  // CONVERSATION 2 - GROUP
  // =========================

  let conversation2 = await prisma.conversation.findFirst({
    where: {
      name: "Nhóm Lập trình Mobile",
      isGroup: true,
    },
  });

  if (!conversation2) {
    conversation2 = await prisma.conversation.create({
      data: {
        name: "Nhóm Lập trình Mobile",
        isGroup: true,
        updatedAt: new Date(),
      },
    });

    await prisma.conversationMember.createMany({
      data: [
        {
          conversationId: conversation2.id,
          userId: phuc.id,
        },
        {
          conversationId: conversation2.id,
          userId: nam.id,
        },
        {
          conversationId: conversation2.id,
          userId: bao.id,
        },
        {
          conversationId: conversation2.id,
          userId: khang.id,
        },
      ],
    });

    await prisma.message.createMany({
      data: [
        {
          conversationId: conversation2.id,
          senderId: bao.id,
          content: "Mình đã push code lên GitHub.",
          isRead: false,
        },
        {
          conversationId: conversation2.id,
          senderId: khang.id,
          content: "Ok, mình sẽ kiểm tra.",
          isRead: false,
        },
        {
          conversationId: conversation2.id,
          senderId: phuc.id,
          content: "Chiều nay chúng ta họp online nhé.",
          isRead: true,
        },
      ],
    });
  }

  // =========================
  // NOTIFICATIONS
  // =========================

  const notifications = [
    {
      type: NotificationType.LIKE,
      title: "Bài viết được thích",
      message: "Nguyễn Hoàng Nam đã thích bài viết của bạn.",
      receiverId: phuc.id,
      creatorId: nam.id,
      isRead: false,
    },
    {
      type: NotificationType.COMMENT,
      title: "Có bình luận mới",
      message: "Lê Quốc Bảo đã bình luận về bài viết của bạn.",
      receiverId: phuc.id,
      creatorId: bao.id,
      isRead: false,
    },
    {
      type: NotificationType.CONNECTION,
      title: "Lời mời kết nối",
      message: "Phạm Thùy Linh muốn kết nối với bạn.",
      receiverId: phuc.id,
      creatorId: linh.id,
      isRead: false,
    },
    {
      type: NotificationType.EVENT,
      title: "Sự kiện mới",
      message:
        "Trường có hoạt động giao lưu các câu lạc bộ vào cuối tuần.",
      receiverId: phuc.id,
      creatorId: null,
      isRead: true,
    },
    {
      type: NotificationType.SCHOOL,
      title: "Thông báo từ nhà trường",
      message: "Hệ thống UPT Life đã cập nhật phiên bản mới.",
      receiverId: phuc.id,
      creatorId: null,
      isRead: true,
    },
  ];

  for (const notification of notifications) {
    const exists = await prisma.notification.findFirst({
      where: {
        receiverId: notification.receiverId,
        type: notification.type,
        message: notification.message,
      },
    });

    if (!exists) {
      await prisma.notification.create({
        data: notification,
      });
    }
  }


  console.log("");
  console.log("✅ Seed dữ liệu thành công!");
  console.log("");
  console.log("👤 Users: 6");
  console.log("📝 Posts: 3");
  console.log("💬 Comments: 4");
  console.log("❤️ Likes: 7");
  console.log("🤝 Connections: 3");
  console.log("💭 Conversations: 2");
  console.log("📨 Messages: 6");
  console.log("🔔 Notifications: 5");
  console.log("📰 School News: 5");
  console.log("");
  console.log("🛡️ Dữ liệu cũ không bị xóa.");
}

main()
  .catch((error) => {
    console.error("❌ Seed thất bại:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
