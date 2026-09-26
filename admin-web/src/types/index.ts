export type Student = {
  id: number;
  fullName: string;
  studentId: string;
  email: string;
  major?: string;
  className?: string;
  phone?: string;
  bio?: string;
  avatarUrl?: string;
  isOnline?: boolean;
  address?: string;
  birthDate?: string;
  cohort?: string;
  educationType?: string;
  placeOfBirth?: string;
  createdAt?: string;
  updatedAt?: string;
};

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