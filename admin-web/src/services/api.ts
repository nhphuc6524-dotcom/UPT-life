import axios from "axios";

export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:3000/api",

  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem(
        "admin_token"
      );

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  }
);

api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (
      error.response?.status === 401
    ) {
      localStorage.removeItem(
        "admin_token"
      );

      localStorage.removeItem(
        "admin_user"
      );

      if (
        window.location.pathname !==
        "/login"
      ) {
        window.location.href =
          "/login";
      }
    }

    return Promise.reject(error);
  }
);

// ============================================================
// ADMIN REPORTS / MODERATION
// ============================================================

export type AdminReportStatus =
  | "PENDING"
  | "REVIEWING"
  | "RESOLVED"
  | "DISMISSED";

export type AdminReportTargetType =
  | "POST"
  | "COMMENT"
  | "USER";

export type AdminReportReason =
  | "SPAM"
  | "HARASSMENT"
  | "OFFENSIVE_CONTENT"
  | "IMPERSONATION"
  | "PRIVACY_VIOLATION"
  | "OTHER";

export type AdminReportUser = {
  id: number;
  fullName: string;
  studentId?: string | null;
  email: string;
  major?: string | null;
  className?: string | null;
  avatarUrl?: string | null;
  role?: string;
};

export type AdminReport = {
  id: number;

  targetType: AdminReportTargetType;
  reason: AdminReportReason;
  description: string | null;

  status: AdminReportStatus;

  reporterId: number;

  postId: number | null;
  commentId: number | null;
  reportedUserId: number | null;

  reviewedById: number | null;
  reviewedAt: string | null;

  adminNote?: string | null;

  targetSnapshot?: unknown;

  createdAt: string;
  updatedAt: string;

  reporter: AdminReportUser;

  reviewedBy: AdminReportUser | null;

  post: {
    id: number;
    content: string;
    isAnonymous: boolean;
    confessionNumber: number | null;
    authorId: number;
    clubId?: number | null;
    createdAt?: string;
    updatedAt?: string;

    author?: AdminReportUser | null;
  } | null;

  comment: {
    id: number;
    content: string;
    isAnonymous: boolean;
    authorId: number;
    postId: number;
    createdAt?: string;
    updatedAt?: string;

    author?: AdminReportUser | null;

    post?: {
      id: number;
      content: string;
    } | null;
  } | null;

  reportedUser: AdminReportUser | null;
};

export type AdminReportsResponse = {
  success: boolean;

  data: AdminReport[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  summary: {
    pending: number;
    reviewing: number;
  };
};

export async function getAdminReports(params?: {
  status?: AdminReportStatus | "";
  targetType?: AdminReportTargetType | "";
  page?: number;
  limit?: number;
}): Promise<AdminReportsResponse> {
  const response = await api.get(
    "/admin/reports",
    {
      params: {
        ...(params?.status
          ? {
              status:
                params.status,
            }
          : {}),

        ...(params?.targetType
          ? {
              targetType:
                params.targetType,
            }
          : {}),

        page:
          params?.page ?? 1,

        limit:
          params?.limit ?? 20,
      },
    },
  );

  return response.data;
}

export async function getAdminReport(
  reportId: number,
): Promise<AdminReport> {
  const response = await api.get(
    `/admin/reports/${reportId}`,
  );

  return response.data.data;
}

export async function reviewAdminReport(
  reportId: number,
  status:
    | "REVIEWING"
    | "RESOLVED"
    | "DISMISSED",
  adminNote = "",
): Promise<AdminReport> {
  const response = await api.patch(
    `/admin/reports/${reportId}/review`,
    {
      status,
      adminNote:
        adminNote.trim(),
    },
  );

  return response.data.data;
}

// ============================================================
// ADMIN STUDENT LOCK / UNLOCK
// ============================================================

export async function setStudentLock(
  studentId: number,
  isLocked: boolean,
  reason = "",
) {
  const response =
    await api.patch(
      `/admin/students/${studentId}/lock`,
      {
        isLocked,

        ...(isLocked
          ? {
              reason:
                reason.trim(),
            }
          : {}),
      },
    );

  return response.data;
}