import AsyncStorage from "@react-native-async-storage/async-storage";

import { API_URL } from "./api";
import { disconnectSocket } from "./socket";

const AUTH_STORAGE_KEY = "upt_life_auth";

// ============================================================
// TYPES
// ============================================================

export type AuthUser = {
  id: number;
  fullName: string;
  studentId: string;
  email: string;

  birthDate: string | null;
  placeOfBirth: string | null;
  address: string | null;

  major: string | null;
  className: string | null;
  educationType: string | null;
  cohort: string | null;

  phone: string | null;
  bio: string | null;
  avatarUrl: string | null;

  isOnline: boolean;
  createdAt?: string;

  stats: {
    posts: number;
    connections: number;
    following: number;
  };
};

export type AuthSession = {
  token: string;
  user: AuthUser;
};

type LoginResponse = {
  success: boolean;
  message?: string;

  data?: {
    token: string;
    user: AuthUser;
  };
};

type MeResponse = {
  success: boolean;
  message?: string;
  data?: AuthUser;
};

// ============================================================
// LOGIN
// ============================================================

export async function login(
  email: string,
  password: string,
): Promise<AuthSession> {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      email: email.trim().toLowerCase(),

      password,
    }),
  });

  const result: LoginResponse = await response.json();

  // ==========================================================
  // LOGIN FAIL
  //
  // Bao gồm:
  // - sai email/password
  // - tài khoản bị khóa
  // - lỗi xác thực khác
  //
  // Không lưu session nếu login thất bại.
  // ==========================================================

  if (
    !response.ok ||
    !result.success ||
    !result.data?.token ||
    !result.data?.user
  ) {
    throw new Error(result.message || "Đăng nhập thất bại.");
  }

  // ==========================================================
  // SAVE SESSION
  // ==========================================================

  const session: AuthSession = {
    token: result.data.token,
    user: result.data.user,
  };

  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));

  return session;
}

// ============================================================
// GET AUTH SESSION
// ============================================================

export async function getAuthSession(): Promise<AuthSession | null> {
  const value = await AsyncStorage.getItem(AUTH_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    const session = JSON.parse(value) as AuthSession;

    // Session lỗi / thiếu dữ liệu
    if (!session?.token || !session?.user?.id) {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);

      return null;
    }

    return session;
  } catch {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);

    return null;
  }
}

// ============================================================
// GET CURRENT USER
//
// Gọi /api/auth/me để xác minh:
// - token còn hợp lệ
// - sessionVersion còn hợp lệ
// - tài khoản chưa bị khóa
// ============================================================

export async function getCurrentUser(): Promise<AuthUser> {
  const session = await getAuthSession();

  if (!session?.token) {
    throw new Error("Chưa đăng nhập.");
  }

  const response = await fetch(`${API_URL}/api/auth/me`, {
    method: "GET",

    headers: {
      Authorization: `Bearer ${session.token}`,
    },
  });

  let result: MeResponse;

  try {
    result = await response.json();
  } catch {
    throw new Error("Phản hồi từ máy chủ không hợp lệ.");
  }

  const message = result?.message || "Không thể lấy thông tin tài khoản.";

  const normalizedMessage = message.toLowerCase();

  // ==========================================================
  // ACCOUNT LOCKED
  // ==========================================================

  const accountLocked = normalizedMessage.includes("tài khoản đã bị khóa");

  // ==========================================================
  // INVALID SESSION
  // ==========================================================

  const invalidSession =
    normalizedMessage.includes("phiên đăng nhập") ||
    normalizedMessage.includes("session") ||
    normalizedMessage.includes("token không hợp lệ") ||
    normalizedMessage.includes("token đã hết hạn");

  // ==========================================================
  // FORCE LOGOUT
  //
  // Khi:
  // - tài khoản bị khóa
  // - JWT hết hạn
  // - sessionVersion bị thay đổi
  // - token không còn hợp lệ
  // ==========================================================

  if (response.status === 401 || accountLocked || invalidSession) {
    await logout();

    throw new Error(
      accountLocked ? "Tài khoản đã bị khóa." : "Phiên đăng nhập đã hết hạn.",
    );
  }

  // Trường hợp backend dùng 403 cho tài khoản khóa
  if (response.status === 403) {
    await logout();

    throw new Error(accountLocked ? "Tài khoản đã bị khóa." : message);
  }

  // ==========================================================
  // OTHER API ERROR
  // ==========================================================

  if (!response.ok || !result.success) {
    throw new Error(message);
  }

  if (!result.data) {
    throw new Error("Máy chủ không trả về thông tin tài khoản.");
  }

  // ==========================================================
  // UPDATE LOCAL USER
  //
  // Giữ token hiện tại,
  // cập nhật profile mới nhất từ server.
  // ==========================================================

  const updatedSession: AuthSession = {
    token: session.token,
    user: result.data,
  };

  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedSession));

  return result.data;
}

// ============================================================
// GET TOKEN
// ============================================================

export async function getAuthToken(): Promise<string | null> {
  const session = await getAuthSession();

  return session?.token ?? null;
}

// ============================================================
// GET CURRENT USER ID
// ============================================================

export async function getCurrentUserId(): Promise<number | null> {
  const session = await getAuthSession();

  return session?.user?.id ?? null;
}

// ============================================================
// LOGOUT
//
// Một nơi duy nhất để logout:
// 1. Ngắt Socket.IO
// 2. Xóa JWT/user khỏi AsyncStorage
// ============================================================

export async function logout(): Promise<void> {
  try {
    disconnectSocket();
  } catch (error) {
    console.warn("DISCONNECT SOCKET ERROR:", error);
  }

  await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
}
