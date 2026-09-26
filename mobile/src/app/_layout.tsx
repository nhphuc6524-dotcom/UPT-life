import { Stack, router } from "expo-router";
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
  const [checkingAuth, setCheckingAuth] = useState(true);

  const initialNotificationHandled = useRef(false);

  // ============================================================
  // CHECK AUTH + NOTIFICATIONS
  // ============================================================

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        await setupNotifications();

        const session = await getAuthSession();

        if (!session?.token) {
          if (mounted) {
            setCheckingAuth(false);
          }

          router.replace("/login");

          return;
        }

        try {
          const currentUser = await getCurrentUser();

          if (!mounted) {
            return;
          }

          startNotificationWatcher({
            userId: currentUser.id,
            interval: 5000,
          });

          setCheckingAuth(false);

          setTimeout(() => {
            if (mounted) {
              router.replace("/(tabs)");
            }
          }, 100);
        } catch (error) {
          console.log("AUTH CHECK FAILED:", error);

          stopNotificationWatcher();

          if (mounted) {
            setCheckingAuth(false);
          }

          router.replace("/login");
        }
      } catch (error) {
        console.log("CHECK AUTH ERROR:", error);

        stopNotificationWatcher();

        if (mounted) {
          setCheckingAuth(false);
        }

        router.replace("/login");
      }
    };

    checkAuth();

    return () => {
      mounted = false;

      stopNotificationWatcher();
    };
  }, []);

  // ============================================================
  // ONLINE / OFFLINE STATUS
  // ============================================================

  useEffect(() => {
    const updateStatus = async (isOnline: boolean) => {
      try {
        // Lấy session hiện tại
        const session = await getAuthSession();

        // Chưa login thì không gọi API activity
        if (!session?.token) {
          return;
        }

        await updateActivityStatus(isOnline, session.token);

        console.log("ACTIVITY STATUS:", isOnline ? "ONLINE" : "OFFLINE");
      } catch (error) {
        console.error("UPDATE APP ACTIVITY ERROR:", error);
      }
    };

    // ==========================================================
    // APP ĐANG MỞ
    // ==========================================================

    if (AppState.currentState === "active") {
      updateStatus(true);
    }

    // ==========================================================
    // THEO DÕI APP STATE
    // ==========================================================

    const subscription = AppState.addEventListener("change", (nextState) => {
      console.log("APP STATE:", nextState);

      if (nextState === "active") {
        updateStatus(true);

        return;
      }

      if (nextState === "background" || nextState === "inactive") {
        updateStatus(false);
      }
    });

    // ==========================================================
    // HEARTBEAT
    //
    // Giúp trường hợp user vừa login sau khi RootLayout đã mount.
    // Đồng thời giữ trạng thái online được cập nhật.
    // ==========================================================

    const heartbeat = setInterval(() => {
      if (AppState.currentState === "active") {
        updateStatus(true);
      }
    }, 30000);

    return () => {
      subscription.remove();

      clearInterval(heartbeat);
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
