import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
const API_HOST = "192.168.1.22";
const API_PORT = 3000;

export const API_URL = `http://${API_HOST}:${API_PORT}`;

// ============================================================
// STUDENTS
// ============================================================

export type Student = {
  id: number;
  fullName: string;

  studentId: string;
  email: string;
  major: string | null;
  className: string | null;
  phone: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  createdAt: string;
};

type StudentsResponse = {
  success: boolean;
  count: number;
  data: Student[];
};

export async function getStudents(search = "", major = ""): Promise<Student[]> {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.append("search", search.trim());
  }

  if (major.trim()) {
    params.append("major", major.trim());
  }

  const query = params.toString();

  const url = query
    ? `${API_URL}/api/students?${query}`
    : `${API_URL}/api/students`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  const result: StudentsResponse = await response.json();

  if (!result.success) {
    throw new Error("Không thể lấy danh sách sinh viên.");
  }

  return result.data;
}

// ============================================================
// STUDENT DETAIL
// ============================================================

export type StudentDetail = {
  id: number;
  fullName: string;
  studentId: string;
  email: string;

  // Thông tin học tập
  major: string | null;
  className: string | null;
  cohort: string | null;
  educationType: string | null;

  // Liên hệ
  phone: string | null;

  // Hồ sơ
  bio: string | null;
  avatarUrl: string | null;
  isOnline: boolean;

  // Thông tin cá nhân
  address: string | null;
  birthDate: string | null;
  placeOfBirth: string | null;

  createdAt: string;
};

export async function getStudentById(
  studentId: number,
): Promise<StudentDetail> {
  const response = await fetch(`${API_URL}/api/students/${studentId}`);

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        `Không thể lấy thông tin sinh viên. API Error: ${response.status}`,
    );
  }

  return result.data;
}

// ============================================================
// POSTS
// ============================================================

export type PostAuthor = {
  id: number;
  fullName: string;
  studentId: string;
  major: string | null;
  className: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
};

export type PostImage = {
  id: number;
  imageUrl: string;
  createdAt: string;
};

export type Post = {
  id: number;

  content: string;

  privacy: "PUBLIC" | "FRIENDS";

  // false = bài thường
  // true = Confession
  isAnonymous: boolean;

  // null = bài thường
  // 1, 2, 3... = #cfs1, #cfs2, #cfs3...
  confessionNumber: number | null;

  author: PostAuthor;

  images: PostImage[];

  likes: number;
  comments: number;

  liked: boolean;

  createdAt: string;
  updatedAt: string;
};

type PostsResponse = {
  success: boolean;
  message?: string;
  count: number;
  data: Post[];
};

// ============================================================
// GET NORMAL POSTS
// Trang chủ chỉ lấy bài viết thường
// ============================================================

export async function getPosts(userId: number): Promise<Post[]> {
  const response = await fetch(`${API_URL}/api/posts?userId=${userId}`);

  const result: PostsResponse = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        `Không thể lấy danh sách bài viết. API Error: ${response.status}`,
    );
  }

  return result.data;
}

// ============================================================
// GET CONFESSIONS
// Chỉ dùng cho confession.tsx
// ============================================================

export async function getConfessions(userId: number): Promise<Post[]> {
  const response = await fetch(
    `${API_URL}/api/posts/confessions?userId=${userId}`,
  );

  const result: PostsResponse = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        `Không thể lấy danh sách Confession. API Error: ${response.status}`,
    );
  }

  return result.data;
}

// ============================================================
// POST DETAIL
// ============================================================

export type PostDetail = {
  id: number;
  content: string;
  privacy: "PUBLIC" | "FRIENDS";
  isAnonymous: boolean;
  confessionNumber: number | null;

  author: PostAuthor;
  images: PostImage[];

  likes: number;
  liked: boolean;

  comments: number;
  commentList: PostComment[];

  canDelete: boolean;

  createdAt: string;
  updatedAt: string;
};

// ============================================================
// GET POST DETAIL
// Dùng cho cả bài thường và Confession
// ============================================================

export async function getPost(
  postId: number,
  userId: number,
): Promise<PostDetail> {
  const response = await fetch(
    `${API_URL}/api/posts/${postId}?userId=${userId}`,
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy bài viết.");
  }

  return result.data;
}

// ============================================================
// DELETE POST
// ============================================================

export async function deletePost(postId: number, userId: number) {
  const response = await fetch(`${API_URL}/api/posts/${postId}`, {
    method: "DELETE",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      userId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa bài viết.");
  }

  return result;
}
// D:\StudentConnect\mobile\src\services\api.ts
//
// THAY TOÀN BỘ type CreatePostData + hàm createPost hiện tại bằng block này.
//
// QUAN TRỌNG:
// Không dùng:
//   privacy: data.privacy || "PUBLIC"
//
// Vì cách đó luôn ép bài viết thành PUBLIC khi màn tạo bài không truyền privacy,
// làm User.defaultPostPrivacy ở backend không bao giờ được sử dụng.

export type CreatePostData = {
  content: string;
  privacy?: "PUBLIC" | "FRIENDS";
};

export async function createPost(
  data: CreatePostData,
  authorId: number,
): Promise<Post> {
  const response = await fetch(`${API_URL}/api/posts`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      content: data.content,

      // Khi data.privacy === undefined,
      // JSON.stringify tự bỏ field privacy.
      // Backend sẽ dùng User.defaultPostPrivacy.
      privacy: data.privacy,

      authorId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tạo bài viết.");
  }

  return result.data;
}

// ============================================================
// UPLOAD POST IMAGES
// ============================================================

export type UploadPostImage = {
  uri: string;
  name?: string;
  type?: string;
};

export async function uploadPostImages(
  postId: number,
  images: UploadPostImage[],
): Promise<PostImage[]> {
  if (!Number.isInteger(postId) || postId <= 0) {
    throw new Error("ID bài viết không hợp lệ.");
  }

  if (images.length === 0) {
    return [];
  }

  if (images.length > 10) {
    throw new Error("Một bài viết chỉ được tải tối đa 10 ảnh.");
  }

  try {
    const formData = new FormData();

    // ========================================================
    // ADD FILES
    // ========================================================

    for (let index = 0; index < images.length; index++) {
      const image = images[index];

      // Expo File nhận trực tiếp URI từ ImagePicker
      const file = new File(image.uri);

      if (!file.exists) {
        throw new Error(`Không tìm thấy ảnh số ${index + 1} trên thiết bị.`);
      }

      console.log(`POST IMAGE ${index + 1}:`, {
        uri: file.uri,

        name: file.name,

        type: file.type,

        size: file.size,
      });

      /**
       * QUAN TRỌNG
       *
       * File của expo-file-system implements Blob,
       * nên expo/fetch hiểu được trực tiếp.
       *
       * Backend Multer:
       * upload.array("images", 10)
       *
       * => field bắt buộc là "images"
       */
      formData.append("images", file);
    }

    // ========================================================
    // SEND REQUEST
    // ========================================================

    const response = await expoFetch(`${API_URL}/api/posts/${postId}/images`, {
      method: "POST",

      /**
       * KHÔNG thêm Content-Type.
       *
       * expoFetch tự tạo:
       * multipart/form-data; boundary=...
       */
      body: formData,
    });

    // ========================================================
    // RESPONSE
    // ========================================================

    const responseText = await response.text();

    console.log("UPLOAD POST IMAGES STATUS:", response.status);

    console.log("UPLOAD POST IMAGES RESPONSE:", responseText);

    let result: any;

    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(
        `Server không trả JSON. Status: ${
          response.status
        }. Response: ${responseText.slice(0, 300)}`,
      );
    }

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Không thể tải ảnh bài viết.");
    }

    return Array.isArray(result.data) ? result.data : [];
  } catch (error) {
    console.error("UPLOAD POST IMAGES ERROR:", error);

    throw error;
  }
}

// ============================================================
// CREATE CONFESSION
// Chỉ dùng cho confession.tsx
// Backend sẽ tự:
// isAnonymous = true
// privacy = PUBLIC
// confessionNumber = tự tăng
// ============================================================

export async function createConfession(
  content: string,
  authorId: number,
): Promise<Post> {
  const response = await fetch(`${API_URL}/api/posts/confessions`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      content,
      authorId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đăng Confession.");
  }

  return result.data;
}

// ============================================================
// LIKE
// Dùng cho cả bài thường và Confession
// ============================================================

export type LikeResponse = {
  success: boolean;
  message?: string;
  liked: boolean;
  likes: number;
};

export async function toggleLike(
  postId: number,
  userId: number,
): Promise<{
  liked: boolean;
  likes: number;
}> {
  const response = await fetch(`${API_URL}/api/posts/${postId}/like`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      userId,
    }),
  });

  const result: LikeResponse = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        `Không thể thích bài viết. API Error: ${response.status}`,
    );
  }

  return {
    liked: result.liked,
    likes: result.likes,
  };
}

// ============================================================
// COMMENTS
// ============================================================

export type CommentAuthor = {
  id: number;
  fullName: string;
  studentId: string;
  avatarUrl: string | null;
  isOnline: boolean;
};

export type PostComment = {
  id: number;

  content: string;

  isAnonymous: boolean;

  author: CommentAuthor;

  postId: number;

  // User hiện tại có quyền xóa comment không
  canDelete: boolean;

  createdAt: string;

  updatedAt: string;
};

type CreateCommentResponse = {
  success: boolean;
  message: string;

  data: PostComment & {
    comments: number;
  };
};

// ============================================================
// CREATE COMMENT
//
// Bài thường:
// isAnonymous dù gửi true thì backend cũng ép false.
//
// Confession:
// có thể chọn bình luận thường hoặc ẩn danh.
// ============================================================

export async function createComment(
  postId: number,
  content: string,
  userId: number,
  isAnonymous: boolean = false,
): Promise<
  PostComment & {
    comments: number;
  }
> {
  const response = await fetch(`${API_URL}/api/posts/${postId}/comments`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      content,
      userId,
      isAnonymous,
    }),
  });

  const result: CreateCommentResponse = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể gửi bình luận.");
  }

  return result.data;
}

// ============================================================
// DELETE COMMENT
// ============================================================

export async function deleteComment(
  postId: number,
  commentId: number,
  userId: number,
): Promise<{
  id: number;
  comments: number;
}> {
  const response = await fetch(
    `${API_URL}/api/posts/${postId}/comments/${commentId}`,
    {
      method: "DELETE",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa bình luận.");
  }

  return result.data;
}

// ============================================================
// CONNECTIONS
// ============================================================

export type ConnectionStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "BLOCKED";

export type ConnectionUser = {
  id: number;
  fullName: string;
  studentId: string;
  major: string | null;
  className: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
};

export type Connection = {
  id: number;

  // Người gửi lời mời
  senderId: number;

  // Người nhận lời mời
  receiverId: number;

  status: ConnectionStatus;

  createdAt: string;

  // Người còn lại trong mối quan hệ
  user: ConnectionUser;
};

type ConnectionsResponse = {
  success: boolean;
  count: number;
  data: Connection[];
};

export async function getConnections(userId: number): Promise<Connection[]> {
  const response = await fetch(`${API_URL}/api/connections?userId=${userId}`);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  const result: ConnectionsResponse = await response.json();

  if (!result.success) {
    throw new Error("Không thể lấy danh sách kết nối.");
  }

  return result.data;
}

export async function sendConnection(receiverId: number, senderId: number) {
  const response = await fetch(`${API_URL}/api/connections`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      senderId,
      receiverId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể gửi lời mời kết nối.");
  }

  return result.data;
}

export async function updateConnection(
  connectionId: number,
  status: "ACCEPTED" | "REJECTED",
  userId: number,
) {
  const response = await fetch(`${API_URL}/api/connections/${connectionId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      status,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể cập nhật lời mời.");
  }

  return result.data;
}

export async function deleteConnection(connectionId: number, userId: number) {
  const response = await fetch(`${API_URL}/api/connections/${connectionId}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa kết nối.");
  }

  return result;
}

// ============================================================
// MESSAGES
// ============================================================

export type MessageSender = {
  id: number;
  fullName: string;
  studentId: string;
  avatarUrl: string | null;
  isOnline: boolean;
};

export type MessageImage = {
  id: number;
  imageUrl: string;
  messageId: number;
  createdAt: string;
};

export type ChatMessage = {
  id: number;

  content: string;

  conversationId: number;

  senderId: number;

  sender: {
    id: number;
    fullName: string;
    studentId: string;
    avatarUrl: string | null;
    isOnline: boolean;
  };

  images: MessageImage[];

  isRead: boolean;

  createdAt: string;
};

export type ConversationMember = {
  id: number;
  fullName: string;
  studentId: string;
  major: string | null;
  className: string | null;
  avatarUrl: string | null;
  isOnline: boolean;

  // Quyền trong nhóm
  isOwner?: boolean;
  isAdmin?: boolean;
  isMuted?: boolean;
};

export type Conversation = {
  id: number;
  name: string;
  isGroup: boolean;

  // Avatar của nhóm
  avatarUrl?: string | null;

  // Trạng thái tắt thông báo của user hiện tại
  isMuted?: boolean;

  members: ConversationMember[];

  lastMessage: {
    id: number;
    content: string;
    senderId: number;
    senderName: string;
    isRead: boolean;
    createdAt: string;
  } | null;

  unread: number;

  createdAt: string;
  updatedAt: string;
};

type ConversationsResponse = {
  success: boolean;
  count: number;
  data: Conversation[];
};

type MessagesResponse = {
  success: boolean;
  message?: string;
  count: number;
  data: ChatMessage[];
};

// ============================================================
// CONVERSATIONS
// ============================================================

export async function getConversations(
  userId: number,
): Promise<Conversation[]> {
  const response = await fetch(`${API_URL}/api/conversations?userId=${userId}`);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  const result: ConversationsResponse = await response.json();

  if (!result.success) {
    throw new Error("Không thể lấy danh sách cuộc trò chuyện.");
  }

  return result.data;
}

export async function getConversation(conversationId: number, userId: number) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}?userId=${userId}`,
  );

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Không thể lấy cuộc trò chuyện.");
  }

  return result.data;
}

export async function getMessages(
  conversationId: number,
  userId: number,
): Promise<ChatMessage[]> {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/messages?userId=${userId}`,
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || `Không thể lấy tin nhắn. API Error: ${response.status}`,
    );
  }

  return Array.isArray(result.data) ? result.data : [];
}

// ============================================================
// SEND MESSAGE
// ============================================================

export async function sendMessage(
  conversationId: number,
  content: string,
  senderId: number,
): Promise<ChatMessage> {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        senderId,
        content,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể gửi tin nhắn.");
  }

  return result.data;
}

// ============================================================
// MARK CONVERSATION AS READ
// ============================================================

export async function markConversationAsRead(
  conversationId: number,
  userId: number,
) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/read`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đánh dấu tin nhắn đã đọc.");
  }

  return result;
}

// ============================================================
// CREATE CONVERSATION
// ============================================================

export async function createConversation(receiverId: number, userId: number) {
  const response = await fetch(`${API_URL}/api/conversations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      receiverId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tạo cuộc trò chuyện.");
  }

  return result.data;
}

// ======================================================
// NOTIFICATIONS
// ======================================================

export type NotificationType =
  | "LIKE"
  | "COMMENT"
  | "CONNECTION"
  | "MESSAGE"
  | "EVENT"
  | "SCHOOL";

export type NotificationCreator = {
  id: number;
  fullName: string;
  avatarUrl: string | null;
};

export type Notification = {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  receiverId: number;
  creatorId: number | null;
  targetId: number | null;
  isRead: boolean;
  createdAt: string;
  creator: NotificationCreator | null;
};

export type NotificationsResponse = {
  notifications: Notification[];
  unreadCount: number;
};

export async function getNotifications(
  userId: number,
): Promise<NotificationsResponse> {
  const response = await fetch(`${API_URL}/api/notifications?userId=${userId}`);

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy danh sách thông báo.");
  }

  return {
    notifications: result.data || [],
    unreadCount: result.unreadCount || 0,
  };
}

export async function markNotificationAsRead(
  notificationId: number,
  userId: number,
) {
  const response = await fetch(
    `${API_URL}/api/notifications/${notificationId}/read`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đánh dấu thông báo.");
  }

  return result.data;
}

export async function markAllNotificationsAsRead(userId: number) {
  const response = await fetch(`${API_URL}/api/notifications/read-all`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đánh dấu tất cả thông báo.");
  }

  return result;
}

export async function deleteNotification(
  notificationId: number,
  userId: number,
) {
  const response = await fetch(
    `${API_URL}/api/notifications/${notificationId}`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa thông báo.");
  }

  return result;
}

// ============================================================
// UPDATE PROFILE
// ============================================================

export type UpdateProfileData = {
  fullName: string;
  major?: string;
  className?: string;
  phone?: string;
  bio?: string;
  address?: string;
  placeOfBirth?: string;
  educationType?: string;
  cohort?: string;
};

export async function updateProfile(data: UpdateProfileData, token: string) {
  const response = await fetch(`${API_URL}/api/auth/me`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể cập nhật hồ sơ.");
  }

  return result.data;
}

export async function uploadAvatar(imageUri: string, token: string) {
  try {
    const filename = imageUri.split("/").pop() || `avatar-${Date.now()}.jpg`;

    const extension = filename.split(".").pop()?.toLowerCase();

    let mimeType = "image/jpeg";

    if (extension === "png") {
      mimeType = "image/png";
    } else if (extension === "webp") {
      mimeType = "image/webp";
    }

    const imageResponse = await fetch(imageUri);

    if (!imageResponse.ok) {
      throw new Error("Không thể đọc file ảnh từ thiết bị.");
    }

    const imageBlob = await imageResponse.blob();

    const formData = new FormData();

    formData.append("avatar", imageBlob, filename);

    const response = await fetch(`${API_URL}/api/avatar`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    // Đọc response dưới dạng text trước
    // để biết chính xác server trả về gì.
    const responseText = await response.text();

    console.log("AVATAR RESPONSE STATUS:", response.status);

    console.log("AVATAR RESPONSE:", responseText);

    let result: any;

    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(
        `Server không trả JSON. Status: ${response.status}. Response: ${responseText.slice(
          0,
          300,
        )}`,
      );
    }

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Không thể tải ảnh đại diện.");
    }

    return result.data;
  } catch (error) {
    console.error("UPLOAD AVATAR ERROR:", error);

    throw error;
  }
}

// ============================================================
// GET POSTS BY STUDENT
// ============================================================

export async function getUserPosts(
  studentId: number,
  userId: number,
): Promise<Post[]> {
  const response = await fetch(
    `${API_URL}/api/posts/user/${studentId}?userId=${userId}`,
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy bài viết của sinh viên.");
  }

  return Array.isArray(result.data) ? result.data : [];
}

// ============================================================
// UPDATE ACTIVITY STATUS
// ============================================================

export async function updateActivityStatus(isOnline: boolean, token: string) {
  const response = await fetch(`${API_URL}/api/auth/activity`, {
    method: "PATCH",

    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },

    body: JSON.stringify({
      isOnline,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Không thể cập nhật trạng thái hoạt động.",
    );
  }

  return result.data;
}

export async function createGroupConversation(
  name: string,
  memberIds: number[],
  userId: number,
): Promise<Conversation> {
  const response = await fetch(`${API_URL}/api/conversations/group`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      userId,
      name,
      memberIds,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tạo nhóm trò chuyện.");
  }

  return result.data;
}

export type ConversationMediaItem = {
  id: number;

  imageUrl: string;

  createdAt: string;

  sender: {
    id: number;
    fullName: string;
  };
};

export async function renameGroup(
  conversationId: number,
  userId: number,
  name: string,
) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/name`,
    {
      method: "PATCH",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
        name,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đổi tên nhóm.");
  }

  return result.data;
}

export async function removeGroupMember(
  conversationId: number,
  userId: number,
  memberId: number,
) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/members/${memberId}`,
    {
      method: "DELETE",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa thành viên.");
  }

  return result.data;
}

export async function leaveGroup(conversationId: number, userId: number) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/leave`,
    {
      method: "DELETE",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể rời nhóm.");
  }

  return result.data;
}

export async function getConversationMedia(
  conversationId: number,
  userId: number,
): Promise<ConversationMediaItem[]> {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/media?userId=${userId}`,
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tải ảnh đã gửi.");
  }

  return result.data;
}

export async function sendImageMessage(
  conversationId: number,
  imageUris: string[],
  userId: number,
): Promise<ChatMessage> {
  const formData = new FormData();

  formData.append("senderId", String(userId));

  for (const uri of imageUris) {
    formData.append("images", new File(uri));
  }

  const response = await expoFetch(
    `${API_URL}/api/conversations/${conversationId}/messages/images`,
    {
      method: "POST",
      body: formData,
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể gửi ảnh.");
  }

  return result.data;
}

export async function updateGroupAvatar(
  conversationId: number,
  userId: number,
  imageUri: string,
) {
  const formData = new FormData();

  formData.append("userId", String(userId));

  formData.append("image", new File(imageUri));

  const response = await expoFetch(
    `${API_URL}/api/conversations/${conversationId}/avatar`,
    {
      method: "PATCH",
      body: formData,
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đổi ảnh nhóm.");
  }

  return result.data;
}

export async function addGroupMembers(
  conversationId: number,
  userId: number,
  memberIds: number[],
) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/members`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
        memberIds,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể thêm thành viên.");
  }

  return result.data;
}

export async function setConversationMuted(
  conversationId: number,
  userId: number,
  isMuted: boolean,
) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/mute`,
    {
      method: "PATCH",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
        isMuted,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể cập nhật thông báo.");
  }

  return result.data;
}

// ============================================================
// SET / REMOVE GROUP DEPUTY
// Nhóm trưởng bổ nhiệm hoặc gỡ phó nhóm
// ============================================================

export async function setGroupDeputy(
  conversationId: number,
  userId: number,
  memberId: number,
  isAdmin: boolean,
) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/members/${memberId}/admin`,
    {
      method: "PATCH",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
        isAdmin,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể cập nhật quyền phó nhóm.");
  }

  return result.data;
}

// ============================================================
// DISSOLVE GROUP
// Chỉ nhóm trưởng được giải tán nhóm
// ============================================================

export async function dissolveGroup(conversationId: number, userId: number) {
  const response = await fetch(
    `${API_URL}/api/conversations/${conversationId}/dissolve`,
    {
      method: "DELETE",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể giải tán nhóm.");
  }

  return result;
}

export type DefaultPostPrivacy = "PUBLIC" | "FRIENDS";

export async function toggleSavePost(
  postId: number,
  userId: number,
): Promise<boolean> {
  const response = await fetch(`${API_URL}/api/posts/${postId}/save`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      userId,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lưu bài viết.");
  }

  return result.saved;
}

export async function getSavedPosts(userId: number): Promise<Post[]> {
  const response = await fetch(`${API_URL}/api/posts/saved/${userId}`);

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tải bài viết đã lưu.");
  }

  return result.data || [];
}

// ============================================================
// TIMETABLE
// ============================================================

export type TimetableSession = {
  day: string;
  periods: string;
  room: string;
};

export type TimetableItem = {
  className: string;
  subjectName: string;
  lecturer: string;

  sessions: TimetableSession[];

  startDate: string;
  note: string;
};

export type TimetableResponse = {
  source: string;
  semester: string;
  fetchedAt: string;

  count: number;

  classes: string[];

  data: TimetableItem[];

  stale?: boolean;
};

// ============================================================
// GET TIMETABLE
// ============================================================

export async function getTimetable(
  className?: string,
  refresh = false,
): Promise<TimetableResponse> {
  const params: string[] = [];

  // Chỉ lấy dữ liệu của lớp được chọn
  if (className?.trim()) {
    params.push(`className=${encodeURIComponent(className.trim())}`);
  }

  // Bỏ cache backend và lấy lại từ website UPT
  if (refresh) {
    params.push("refresh=1");
  }

  const query = params.length > 0 ? `?${params.join("&")}` : "";

  const response = await fetch(`${API_URL}/api/timetable${query}`);

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy thời khóa biểu.");
  }

  return {
    source: result.source || "",

    semester: result.semester || "",

    fetchedAt: result.fetchedAt || "",

    count: Number(result.count || 0),

    classes: Array.isArray(result.classes) ? result.classes : [],

    data: Array.isArray(result.data) ? result.data : [],

    stale: result.stale === true,
  };
}

// ============================================================
// CLUBS
// Dán toàn bộ block này vào CUỐI src/services/api.ts
// ============================================================

export type ClubMemberRole = "OWNER" | "ADMIN" | "MEMBER";

export type ClubCategory = "ACADEMIC" | "SPORT" | "ART" | "VOLUNTEER" | "OTHER";

export type ClubMember = {
  id: number;
  fullName: string;
  studentId: string;
  major: string | null;
  className: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  role: ClubMemberRole;
  joinedAt: string;
};

export type Club = {
  id: number;

  name: string;
  shortName: string;
  description: string;
  about: string | null;

  category: ClubCategory;

  icon: string | null;
  color: string | null;
  backgroundColor: string | null;

  foundedYear: number | null;
  meetingSchedule: string | null;
  contact: string | null;

  featured: boolean;

  members: number;
  posts: number;

  joined: boolean;
  memberRole: ClubMemberRole | null;

  conversationId: number | null;

  membersPreview?: ClubMember[];

  createdAt: string;
  updatedAt: string;
};

async function getClubAuthHeaders(): Promise<{
  Authorization: string;
}> {
  const { getAuthToken } = await import("./auth");

  const token = await getAuthToken();

  if (!token) {
    throw new Error("Chưa đăng nhập.");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

// ============================================================
// GET CLUBS
// ============================================================

export async function getClubs(search = "", category = ""): Promise<Club[]> {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set("search", search.trim());
  }

  if (category.trim() && category !== "ALL") {
    params.set("category", category.trim());
  }

  const query = params.toString();

  const response = await fetch(
    `${API_URL}/api/clubs${query ? `?${query}` : ""}`,
    {
      headers: await getClubAuthHeaders(),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy danh sách câu lạc bộ.");
  }

  return Array.isArray(result.data) ? result.data : [];
}

// ============================================================
// GET CLUB DETAIL
// ============================================================

export async function getClub(clubId: number): Promise<Club> {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}`, {
    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy thông tin câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// JOIN CLUB
// ============================================================

export async function joinClub(clubId: number): Promise<{
  joined: boolean;
  role: ClubMemberRole;
  conversationId: number | null;
}> {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}/join`, {
    method: "POST",

    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tham gia câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// LEAVE CLUB
// ============================================================

export async function leaveClub(clubId: number): Promise<{
  joined: boolean;
}> {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}/leave`, {
    method: "DELETE",

    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể rời câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// GET CLUB CHAT
// ============================================================

export async function getClubChat(clubId: number): Promise<{
  conversationId: number;
  name: string;
  avatarUrl: string | null;
}> {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}/chat`, {
    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể mở nhóm chat của câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// GET CLUB POSTS
// ============================================================

export async function getClubPosts(clubId: number): Promise<Post[]> {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}/posts`, {
    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể lấy bài viết câu lạc bộ.");
  }

  return Array.isArray(result.data) ? result.data : [];
}

// ============================================================
// CREATE CLUB POST
// OWNER / ADMIN ONLY
// ============================================================

export async function createClubPost(
  clubId: number,
  content: string,
): Promise<Post> {
  const authHeaders = await getClubAuthHeaders();

  const response = await fetch(`${API_URL}/api/clubs/${clubId}/posts`, {
    method: "POST",

    headers: {
      ...authHeaders,
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      content,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể đăng bài câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// UPDATE CLUB MEMBER ROLE
// OWNER ONLY
// ============================================================

export async function updateClubMemberRole(
  clubId: number,
  memberUserId: number,
  role: "ADMIN" | "MEMBER",
) {
  const authHeaders = await getClubAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/clubs/${clubId}/members/${memberUserId}/role`,
    {
      method: "PATCH",

      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        role,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Không thể cập nhật quyền thành viên CLB.",
    );
  }

  return result.data;
}

// ============================================================
// CREATE CLUB
// Dán block này vào cuối mobile/src/services/api.ts
// ============================================================

export type CreateClubData = {
  name: string;
  shortName: string;
  description: string;
  about?: string;
  category: ClubCategory;
  meetingSchedule?: string;
  contact?: string;
};

export async function createClub(data: CreateClubData): Promise<Club> {
  const authHeaders = await getClubAuthHeaders();

  const response = await fetch(`${API_URL}/api/clubs`, {
    method: "POST",

    headers: {
      ...authHeaders,
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      name: data.name.trim(),
      shortName: data.shortName.trim(),
      description: data.description.trim(),
      about: data.about?.trim() || "",
      category: data.category,
      meetingSchedule: data.meetingSchedule?.trim() || "",
      contact: data.contact?.trim() || "",
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tạo câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// CLUB MANAGEMENT
// Dán block này vào CUỐI mobile/src/services/api.ts
// Yêu cầu api.ts đã có Club, ClubMember, ClubCategory,
// CreateClubData và getClubAuthHeaders().
// ============================================================

export type UpdateClubData = {
  name?: string;
  shortName?: string;
  description?: string;
  about?: string;
  category?: ClubCategory;
  meetingSchedule?: string;
  contact?: string;
};

// ============================================================
// GET ALL CLUB MEMBERS
// ============================================================

export async function getClubMembers(clubId: number): Promise<ClubMember[]> {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}/members`, {
    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Không thể lấy danh sách thành viên CLB.",
    );
  }

  return Array.isArray(result.data) ? result.data : [];
}

// ============================================================
// UPDATE CLUB INFO
// OWNER / ADMIN
// ============================================================

export async function updateClub(
  clubId: number,
  data: UpdateClubData,
): Promise<Club> {
  const authHeaders = await getClubAuthHeaders();

  const response = await fetch(`${API_URL}/api/clubs/${clubId}`, {
    method: "PATCH",

    headers: {
      ...authHeaders,
      "Content-Type": "application/json",
    },

    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể cập nhật CLB.");
  }

  return result.data;
}

// ============================================================
// TRANSFER OWNER
// OWNER ONLY
// Chủ nhiệm cũ tự chuyển thành ADMIN.
// ============================================================

export async function transferClubOwner(
  clubId: number,
  newOwnerUserId: number,
) {
  const authHeaders = await getClubAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/clubs/${clubId}/transfer-owner`,
    {
      method: "PATCH",

      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        userId: newOwnerUserId,
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể chuyển quyền chủ nhiệm.");
  }

  return result.data;
}

// ============================================================
// REMOVE CLUB MEMBER
// OWNER ONLY
// ============================================================

export async function removeClubMember(clubId: number, memberUserId: number) {
  const response = await fetch(
    `${API_URL}/api/clubs/${clubId}/members/${memberUserId}`,
    {
      method: "DELETE",

      headers: await getClubAuthHeaders(),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa thành viên khỏi CLB.");
  }

  return result.data;
}

// ============================================================
// DELETE CLUB
// OWNER ONLY
// ============================================================

export async function deleteClub(clubId: number) {
  const response = await fetch(`${API_URL}/api/clubs/${clubId}`, {
    method: "DELETE",

    headers: await getClubAuthHeaders(),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể xóa câu lạc bộ.");
  }

  return result.data;
}

// ============================================================
// PRIVACY SETTINGS
// ============================================================

export type PrivacySettings = {
  showOnlineStatus: boolean;

  allowMessages: boolean;

  allowConnectionRequests: boolean;

  defaultPostPrivacy: DefaultPostPrivacy;
};

export async function getPrivacySettings(
  token: string,
): Promise<PrivacySettings> {
  const response = await fetch(`${API_URL}/api/privacy`, {
    method: "GET",

    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tải cài đặt quyền riêng tư.");
  }

  return {
    showOnlineStatus: result.data.showOnlineStatus,

    allowMessages: result.data.allowMessages,

    allowConnectionRequests: result.data.allowConnectionRequests,

    defaultPostPrivacy: result.data.defaultPostPrivacy,
  };
}

export async function updatePrivacySettings(
  data: Partial<PrivacySettings>,
  token: string,
): Promise<PrivacySettings> {
  const response = await fetch(`${API_URL}/api/privacy`, {
    method: "PATCH",

    headers: {
      "Content-Type": "application/json",

      Authorization: `Bearer ${token}`,
    },

    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Không thể cập nhật cài đặt quyền riêng tư.",
    );
  }

  return {
    showOnlineStatus: result.data.showOnlineStatus,

    allowMessages: result.data.allowMessages,

    allowConnectionRequests: result.data.allowConnectionRequests,

    defaultPostPrivacy: result.data.defaultPostPrivacy,
  };
}

export type SchoolNews = {
  id: string;
  title: string;
  summary?: string | null;
  content?: string;
  category: string;
  tagColor: string;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  publishedAt: string;
  isPublished?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

async function parseSchoolNewsResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data && typeof data.message === "string"
        ? data.message
        : "Có lỗi xảy ra khi kết nối máy chủ.";

    throw new Error(message);
  }

  return data as T;
}

export async function getSchoolNews(): Promise<SchoolNews[]> {
  const response = await fetch(`${API_URL}/api/school-news`);

  return parseSchoolNewsResponse<SchoolNews[]>(response);
}

export async function getSchoolNewsById(id: string): Promise<SchoolNews> {
  const response = await fetch(
    `${API_URL}/api/school-news/${encodeURIComponent(id)}`,
  );

  return parseSchoolNewsResponse<SchoolNews>(response);
}
