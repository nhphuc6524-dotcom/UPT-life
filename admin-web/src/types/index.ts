export interface Student {
  id: number;

  fullName: string;
  studentId: string;
  email: string;

  major: string | null;
  className: string | null;

  phone?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;

  address?: string | null;
  birthDate?: string | null;
  cohort?: string | null;
  educationType?: string | null;
  placeOfBirth?: string | null;

  isOnline: boolean;
  lastActiveAt?: string | null;

  isLocked: boolean;
  lockReason?: string | null;
  lockedAt?: string | null;
  lockedById?: number | null;

  createdAt: string;
  updatedAt: string;
}

export type Post = {
  id: number;
  content: string;
  privacy?: string;
  createdAt?: string;

  author?: {
    id: number;
    fullName: string;
    studentId?: string;
    email?: string;
  };

  _count?: {
    likes: number;
    comments: number;
  };
};

export type DashboardData = {
  students: number;
  posts: number;
  connections: number;
  notifications: number;
  onlineStudents: number;
};

export type AdminUser = {
  id: number;
  fullName: string;
  studentId?: string;
  email: string;
  role: "STUDENT" | "ADMIN";
};