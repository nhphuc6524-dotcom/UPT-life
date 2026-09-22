
  const API_HOST = "192.168.14.115";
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

  export async function getStudents(
    search = "",
    major = ""
  ): Promise<Student[]> {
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
      throw new Error(
        "Không thể lấy danh sách sinh viên."
      );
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
    studentId: number
  ): Promise<StudentDetail> {
    const response = await fetch(
      `${API_URL}/api/students/${studentId}`
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          `Không thể lấy thông tin sinh viên. API Error: ${response.status}`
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

  export type Post = {
    id: number;
    content: string;
    privacy: "PUBLIC" | "FRIENDS";
    author: PostAuthor;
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

  export async function getPosts(
    userId: number
  ): Promise<Post[]> {
    const response = await fetch(
      `${API_URL}/api/posts?userId=${userId}`
    );

    const result: PostsResponse = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          `API Error: ${response.status}`
      );
    }

    return result.data;
  }

  export async function getPost(
    postId: number
  ): Promise<{
    id: number;
    content: string;
    privacy: "PUBLIC" | "FRIENDS";
    author: PostAuthor;
    likes: number;
    comments: number;
    commentList: PostComment[];
    createdAt: string;
    updatedAt: string;
  }> {
    const response = await fetch(
      `${API_URL}/api/posts/${postId}`
    );

    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(
        result.message ||
          "Không thể lấy chi tiết bài viết."
      );
    }

    return result.data;
  }

  // ============================================================
  // CREATE POST
  // ============================================================

  export type CreatePostData = {
    content: string;
    privacy?: "PUBLIC" | "FRIENDS";
  };

  export async function createPost(
    data: CreatePostData,
    authorId: number
  ): Promise<Post> {
    const response = await fetch(
      `${API_URL}/api/posts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: data.content,
          privacy: data.privacy || "PUBLIC",
          authorId,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(
        result.message ||
          "Không thể tạo bài viết."
      );
    }

    return result.data;
  }

  // ============================================================
  // LIKE
  // ============================================================

  export type LikeResponse = {
    success: boolean;
    message?: string;
    liked: boolean;
    likes: number;
  };

  export async function toggleLike(
    postId: number,
    userId: number
  ): Promise<{
    liked: boolean;
    likes: number;
  }> {
    const response = await fetch(
      `${API_URL}/api/posts/${postId}/like`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
        }),
      }
    );

    const result: LikeResponse =
      await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          `API Error: ${response.status}`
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
    postId: number;
    author: CommentAuthor;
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

  export async function createComment(
    postId: number,
    content: string,
    userId: number
  ): Promise<PostComment & { comments: number }> {
    const response = await fetch(
      `${API_URL}/api/posts/${postId}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          content,
        }),
      }
    );

    const result: CreateCommentResponse =
      await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          `API Error: ${response.status}`
      );
    }

    return result.data;
  }

  // ============================================================
  // CONNECTIONS
  // ============================================================

  export type ConnectionStatus =
    | "PENDING"
    | "ACCEPTED"
    | "REJECTED"
    | "BLOCKED";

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

  export async function getConnections(
    userId: number
  ): Promise<Connection[]> {
    const response = await fetch(
      `${API_URL}/api/connections?userId=${userId}`
    );

    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const result: ConnectionsResponse =
      await response.json();

    if (!result.success) {
      throw new Error(
        "Không thể lấy danh sách kết nối."
      );
    }

    return result.data;
  }

  export async function sendConnection(
    receiverId: number,
    senderId: number
  ) {
    const response = await fetch(
      `${API_URL}/api/connections`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          senderId,
          receiverId,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Không thể gửi lời mời kết nối."
      );
    }

    return result.data;
  }

  export async function updateConnection(
    connectionId: number,
    status: "ACCEPTED" | "REJECTED",
    userId: number
  ) {
    const response = await fetch(
      `${API_URL}/api/connections/${connectionId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          status,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Không thể cập nhật lời mời."
      );
    }

    return result.data;
  }

  export async function deleteConnection(
    connectionId: number,
    userId: number
  ) {
    const response = await fetch(
      `${API_URL}/api/connections/${connectionId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Không thể xóa kết nối."
      );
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

  export type ChatMessage = {
    id: number;
    content: string;
    conversationId: number;
    senderId: number;
    sender: MessageSender;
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
  };

  export type Conversation = {
    id: number;
    name: string;
    isGroup: boolean;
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
    userId: number
  ): Promise<Conversation[]> {
    const response = await fetch(
      `${API_URL}/api/conversations?userId=${userId}`
    );

    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const result: ConversationsResponse =
      await response.json();

    if (!result.success) {
      throw new Error(
        "Không thể lấy danh sách cuộc trò chuyện."
      );
    }

    return result.data;
  }

  export async function getConversation(
    conversationId: number,
    userId: number
  ) {
    const response = await fetch(
      `${API_URL}/api/conversations/${conversationId}?userId=${userId}`
    );

    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(
        result.message ||
          "Không thể lấy cuộc trò chuyện."
      );
    }

    return result.data;
  }

  export async function getMessages(
    conversationId: number,
    userId: number
  ): Promise<ChatMessage[]> {
    const response = await fetch(
      `${API_URL}/api/conversations/${conversationId}/messages?userId=${userId}`
    );

    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const result: MessagesResponse =
      await response.json();

    if (!result.success) {
      throw new Error(
        result.message ||
          "Không thể lấy danh sách tin nhắn."
      );
    }

    return result.data;
  }

  // ============================================================
  // SEND MESSAGE
  // ============================================================

  export async function sendMessage(
    conversationId: number,
    content: string,
    senderId: number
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
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Không thể gửi tin nhắn."
      );
    }

    return result.data;
  }

  // ============================================================
  // MARK CONVERSATION AS READ
  // ============================================================

  export async function markConversationAsRead(
    conversationId: number,
    userId: number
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
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Không thể đánh dấu tin nhắn đã đọc."
      );
    }

    return result;
  }

  // ============================================================
  // CREATE CONVERSATION
  // ============================================================

  export async function createConversation(
    receiverId: number,
    userId: number
  ) {
    const response = await fetch(
      `${API_URL}/api/conversations`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          receiverId,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Không thể tạo cuộc trò chuyện."
      );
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
  userId: number
): Promise<NotificationsResponse> {
  const response = await fetch(
    `${API_URL}/api/notifications?userId=${userId}`
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        "Không thể lấy danh sách thông báo."
    );
  }

  return {
    notifications: result.data || [],
    unreadCount: result.unreadCount || 0,
  };
}

export async function markNotificationAsRead(
  notificationId: number,
  userId: number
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
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        "Không thể đánh dấu thông báo."
    );
  }

  return result.data;
}

export async function markAllNotificationsAsRead(
  userId: number
) {
  const response = await fetch(
    `${API_URL}/api/notifications/read-all`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        "Không thể đánh dấu tất cả thông báo."
    );
  }

  return result;
}

export async function deleteNotification(
  notificationId: number,
  userId: number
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
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        "Không thể xóa thông báo."
    );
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

export async function updateProfile(
  data: UpdateProfileData,
  token: string
) {
  const response = await fetch(
    `${API_URL}/api/auth/me`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        "Không thể cập nhật hồ sơ."
    );
  }

  return result.data;
}

export async function uploadAvatar(
  imageUri: string,
  token: string
) {
  const formData = new FormData();

  const filename =
    imageUri.split("/").pop() ||
    `avatar-${Date.now()}.jpg`;

  const extension =
    filename.split(".").pop()?.toLowerCase();

  let mimeType = "image/jpeg";

  if (extension === "png") {
    mimeType = "image/png";
  } else if (extension === "webp") {
    mimeType = "image/webp";
  }

  formData.append(
    "avatar",
    {
      uri: imageUri,
      name: filename,
      type: mimeType,
    } as any
  );

  const response = await fetch(
    `${API_URL}/api/avatar`,
    {
      method: "POST",

      headers: {
        Authorization: `Bearer ${token}`,
      },

      body: formData,
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        "Không thể tải ảnh đại diện."
    );
  }

  return result.data;
}