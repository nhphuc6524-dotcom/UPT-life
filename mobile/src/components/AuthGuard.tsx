import { Redirect, router } from "expo-router";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { ActivityIndicator, AppState, StyleSheet, View } from "react-native";

import { getAuthSession, getCurrentUser, logout } from "../services/auth";

type Props = {
  children: ReactNode;
};

export default function AuthGuard({ children }: Props) {
  const [checking, setChecking] = useState(true);

  const [authenticated, setAuthenticated] = useState(true);

  const checkingRef = useRef(false);

  const redirectingRef = useRef(false);

  // ============================================================
  // FORCE LOGOUT
  // ============================================================

  const forceLogout = useCallback(async () => {
    if (redirectingRef.current) {
      return;
    }

    redirectingRef.current = true;

    try {
      console.log("[AUTH GUARD] FORCE LOGOUT");

      await logout();
    } catch (error) {
      console.warn("[AUTH GUARD] LOGOUT ERROR:", error);
    }

    setAuthenticated(false);

    setChecking(false);

    // ÉP chuyển về login ngay
    router.replace("/login");
  }, []);

  // ============================================================
  // CHECK AUTH
  // ============================================================

  const checkAuth = useCallback(async () => {
    if (checkingRef.current || redirectingRef.current) {
      return;
    }

    checkingRef.current = true;

    try {
      // ======================================================
      // SESSION LOCAL
      // ======================================================

      const session = await getAuthSession();

      if (!session?.token) {
        console.log("[AUTH GUARD] Không có token.");

        await forceLogout();

        return;
      }

      // ======================================================
      // SERVER CHECK
      // ======================================================

      console.log("[AUTH GUARD] Đang kiểm tra /auth/me...");

      await getCurrentUser();

      console.log("[AUTH GUARD] Session hợp lệ.");

      setAuthenticated(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Phiên đăng nhập không hợp lệ.";

      console.log("[AUTH GUARD] AUTH ERROR:", message);

      await forceLogout();
    } finally {
      checkingRef.current = false;

      setChecking(false);
    }
  }, [forceLogout]);

  // ============================================================
  // CHECK LẦN ĐẦU
  // ============================================================

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // ============================================================
  // CHECK MỖI 2 GIÂY
  // ============================================================

  useEffect(() => {
    const interval = setInterval(() => {
      checkAuth();
    }, 2000);

    return () => {
      clearInterval(interval);
    };
  }, [checkAuth]);

  // ============================================================
  // APP QUAY LẠI FOREGROUND
  // ============================================================

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkAuth();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [checkAuth]);

  // ============================================================
  // LOADING
  // ============================================================

  if (checking) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  // ============================================================
  // FALLBACK REDIRECT
  // ============================================================

  if (!authenticated) {
    return <Redirect href="/login" />;
  }

  return children;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#FFFFFF",
  },
});
