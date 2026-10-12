import { Stack, router, usePathname } from "expo-router";

import { StatusBar } from "expo-status-bar";

import { useEffect, useRef, useState } from "react";

import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";

import { getAuthSession, getCurrentUser } from "../services/auth";

import { updateActivityStatus } from "../services/api";

import { setupNotifications } from "../services/notifications";

import {
  startNotificationWatcher,
  stopNotificationWatcher,
} from "../services/notificationWatcher";

export default function RootLayout() {
  const pathname = usePathname();

  const [checkingAuth, setCheckingAuth] = useState(true);

  // Ngăn nhiều request /auth/me chạy cùng lúc
  const authCheckingRef = useRef(false);

  // Theo dõi notification watcher hiện tại
  const watcherUserIdRef = useRef<number | null>(null);

  // ============================================================
  // HELPER: START NOTIFICATION WATCHER
  // ============================================================

  const startWatcher = (userId: number) => {
    if (watcherUserIdRef.current === userId) {
      return;
    }

    stopNotificationWatcher();

    startNotificationWatcher({
      userId,
      interval: 5000,
    });

    watcherUserIdRef.current = userId;
  };

  // ============================================================
  // HELPER: STOP WATCHER
  // ============================================================

  const stopWatcher = () => {
    stopNotificationWatcher();

    watcherUserIdRef.current = null;
  };

  // ============================================================
  // CHECK AUTH LÚC APP KHỞI ĐỘNG
  // ============================================================

  useEffect(() => {
    let mounted = true;

    const checkInitialAuth = async () => {
      try {
        await setupNotifications();

        const session = await getAuthSession();

        // ==================================================
        // CHƯA LOGIN
        // ==================================================

        if (!session?.token) {
          stopWatcher();

          if (mounted) {
            setCheckingAuth(false);

            router.replace("/login");
          }

          return;
        }

        // ==================================================
        // XÁC MINH TOKEN VỚI SERVER
        // ==================================================

        try {
          const currentUser = await getCurrentUser();

          if (!mounted) {
            return;
          }

          startWatcher(currentUser.id);

          setCheckingAuth(false);

          // Đưa vào app
          setTimeout(() => {
            if (mounted) {
              router.replace("/(tabs)");
            }
          }, 100);
        } catch (error) {
          console.log(
            "[ROOT AUTH] INITIAL FAILED:",
            error instanceof Error ? error.message : error,
          );

          stopWatcher();

          if (mounted) {
            setCheckingAuth(false);

            router.replace("/login");
          }
        }
      } catch (error) {
        console.log("[ROOT AUTH] INITIAL ERROR:", error);

        stopWatcher();

        if (mounted) {
          setCheckingAuth(false);

          router.replace("/login");
        }
      }
    };

    void checkInitialAuth();

    return () => {
      mounted = false;
    };
  }, []);

  // ============================================================
  // GLOBAL AUTH WATCHER
  //
  // Đây là phần quan trọng nhất.
  //
  // Admin khóa tài khoản
  // -> middleware trả ACCOUNT_LOCKED
  // -> getCurrentUser() logout()
  // -> xóa AsyncStorage
  // -> disconnect Socket
  // -> Root chuyển /login
  // ============================================================

  useEffect(() => {
    if (checkingAuth) {
      return;
    }

    let mounted = true;

    const validateAuth = async () => {
      if (authCheckingRef.current) {
        return;
      }

      authCheckingRef.current = true;

      try {
        // ================================================
        // SESSION LOCAL
        // ================================================

        const session = await getAuthSession();

        if (!mounted) {
          return;
        }

        // Các route được phép không đăng nhập
        const isPublicRoute =
          pathname === "/login" || pathname === "/register" || pathname === "/";

        // ================================================
        // KHÔNG CÒN SESSION
        // ================================================

        if (!session?.token) {
          stopWatcher();

          if (!isPublicRoute) {
            console.log("[ROOT AUTH] Không còn session -> Login");

            router.replace("/login");
          }

          return;
        }

        // ================================================
        // GỌI /api/auth/me
        // ================================================

        try {
          console.log("[ROOT AUTH] Checking /auth/me...");

          const currentUser = await getCurrentUser();

          if (!mounted) {
            return;
          }

          console.log("[ROOT AUTH] Valid:", currentUser.id);

          startWatcher(currentUser.id);
        } catch (error) {
          if (!mounted) {
            return;
          }

          const message =
            error instanceof Error
              ? error.message
              : "Phiên đăng nhập không hợp lệ.";

          const normalized = message.toLowerCase();

          console.log("[ROOT AUTH] FAILED:", message);

          // ==============================================
          // CHỈ FORCE LOGOUT VỚI LỖI AUTH
          //
          // Không logout chỉ vì mất mạng.
          // ==============================================

          const mustLogout =
            normalized.includes("tài khoản đã bị khóa") ||
            normalized.includes("phiên đăng nhập") ||
            normalized.includes("chưa đăng nhập") ||
            normalized.includes("token không hợp lệ") ||
            normalized.includes("token đã hết hạn");

          if (mustLogout) {
            stopWatcher();

            console.log("[ROOT AUTH] FORCE LOGIN");

            router.replace("/login");
          }
        }
      } catch (error) {
        // Lỗi mạng / lỗi ngoài auth
        // không tự logout.
        console.log("[ROOT AUTH] WATCH ERROR:", error);
      } finally {
        authCheckingRef.current = false;
      }
    };

    // Kiểm tra ngay khi đổi route
    void validateAuth();

    // Kiểm tra mỗi 2 giây
    const interval = setInterval(() => {
      void validateAuth();
    }, 2000);

    // Khi app quay lại foreground
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void validateAuth();
      }
    });

    return () => {
      mounted = false;

      clearInterval(interval);

      subscription.remove();
    };
  }, [checkingAuth, pathname]);

  // ============================================================
  // ONLINE / OFFLINE STATUS
  // ============================================================

  useEffect(() => {
    let mounted = true;

    const updateStatus = async (isOnline: boolean) => {
      try {
        const session = await getAuthSession();

        if (!mounted || !session?.token) {
          return;
        }

        await updateActivityStatus(isOnline, session.token);

        console.log("ACTIVITY STATUS:", isOnline ? "ONLINE" : "OFFLINE");
      } catch (error) {
        // Nếu account đã bị khóa,
        // Global Auth Watcher phía trên
        // sẽ xử lý logout.

        console.log(
          "UPDATE APP ACTIVITY ERROR:",
          error instanceof Error ? error.message : error,
        );
      }
    };

    if (AppState.currentState === "active") {
      void updateStatus(true);
    }

    const subscription = AppState.addEventListener("change", (nextState) => {
      console.log("APP STATE:", nextState);

      if (nextState === "active") {
        void updateStatus(true);

        return;
      }

      if (nextState === "background" || nextState === "inactive") {
        void updateStatus(false);
      }
    });

    const heartbeat = setInterval(() => {
      if (AppState.currentState === "active") {
        void updateStatus(true);
      }
    }, 30000);

    return () => {
      mounted = false;

      subscription.remove();

      clearInterval(heartbeat);
    };
  }, []);

  // ============================================================
  // CLEANUP NOTIFICATION WATCHER
  // ============================================================

  useEffect(() => {
    return () => {
      stopNotificationWatcher();
    };
  }, []);

  // ============================================================
  // LOADING
  // ============================================================

  if (checkingAuth) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#2563EB" />

            <Text style={styles.loadingText}>Đang khởi động UPT Life...</Text>
          </View>

          <StatusBar style="dark" />
        </View>
      </SafeAreaProvider>
    );
  }

  // ============================================================
  // ROUTER
  // ============================================================

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />

      <Stack
        screenOptions={{
          headerShown: false,

          contentStyle: {
            backgroundColor: "#F8FAFC",
          },

          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" />

        <Stack.Screen name="login" />

        <Stack.Screen name="register" />

        <Stack.Screen name="create-post" />

        <Stack.Screen name="post/[id]" />

        <Stack.Screen name="chat/[id]" />

        <Stack.Screen name="students/[id]" />

        <Stack.Screen name="edit-profile" />

        <Stack.Screen name="notifications" />

        <Stack.Screen name="(tabs)" />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,

    backgroundColor: "#F8FAFC",

    alignItems: "center",

    justifyContent: "center",
  },

  loadingCard: {
    padding: 24,

    borderRadius: 20,

    alignItems: "center",

    gap: 12,
  },

  loadingText: {
    fontSize: 13,

    color: "#64748B",

    fontWeight: "600",
  },
});
