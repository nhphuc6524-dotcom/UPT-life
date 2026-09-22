
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "./api";

const AUTH_STORAGE_KEY = "upt_life_auth";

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
  data: {
    token: string;
    user: AuthUser;
  };
};

type MeResponse = {
  success: boolean;
  message?: string;
  data: AuthUser;
};

export async function login(
  email: string,
  password: string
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

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Đăng nhập thất bại.");
  }

  const session: AuthSession = {
    token: result.data.token,
    user: result.data.user,
  };

  await AsyncStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify(session)
  );

  return session;
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const value = await AsyncStorage.getItem(AUTH_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as AuthSession;
  } catch {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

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

  const result: MeResponse = await response.json();

  if (response.status === 401) {
    await logout();
    throw new Error("Phiên đăng nhập đã hết hạn.");
  }

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Không thể lấy thông tin tài khoản."
    );
  }

  const updatedSession: AuthSession = {
    token: session.token,
    user: result.data,
  };

  await AsyncStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify(updatedSession)
  );

  return result.data;
}

export async function getAuthToken(): Promise<string | null> {
  const session = await getAuthSession();
  return session?.token ?? null;
}

export async function getCurrentUserId(): Promise<number | null> {
  const session = await getAuthSession();
  return session?.user.id ?? null;
}

export async function logout(): Promise<void> {
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
}

