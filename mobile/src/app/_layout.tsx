import * as Notifications from "expo-notifications";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  getAuthSession,
  getCurrentUser,
} from "../services/auth";

import {
  handleNotificationResponse,
  setupNotifications,
} from "../services/notifications";

import {
  startNotificationWatcher,
  stopNotificationWatcher,
} from "../services/notificationWatcher";

export default function RootLayout() {
  const [checkingAuth, setCheckingAuth] =
    useState(true);

  // =====================================================
  // Chống xử lý notification khởi động nhiều lần
  // =====================================================
  const initialNotificationHandled =
    useRef(false);

  // =====================================================
  // AUTH + NOTIFICATION SETUP
  // =====================================================
  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        // -------------------------------------------------
        // Khởi tạo notification
        // -------------------------------------------------
        await setupNotifications();

        // -------------------------------------------------
        // Lấy session
        // -------------------------------------------------
        const session =
          await getAuthSession();

        // -------------------------------------------------
        // Chưa đăng nhập
        // -------------------------------------------------
        if (!session?.token) {
          if (mounted) {
            setCheckingAuth(false);
          }

          router.replace("/login");
          return;
        }

        // -------------------------------------------------
        // Có token → kiểm tra backend
        // -------------------------------------------------
        try {
          const currentUser =
            await getCurrentUser();

          if (!mounted) {
            return;
          }

          // ------------------------------------------------
          // Bắt đầu theo dõi notification
          // ------------------------------------------------
          startNotificationWatcher({
            userId: currentUser.id,
            interval: 5000,
          });

          if (mounted) {
            setCheckingAuth(false);
          }

          // ------------------------------------------------
          // Vào trang chính
          // ------------------------------------------------
          setTimeout(() => {
            if (mounted) {
              router.replace("/(tabs)");
            }
          }, 100);
        } catch (error) {
          console.log(
            "AUTH CHECK FAILED:",
            error
          );

          stopNotificationWatcher();

          if (mounted) {
            setCheckingAuth(false);
          }

          router.replace("/login");
        }
      } catch (error) {
        console.log(
          "CHECK AUTH ERROR:",
          error
        );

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

  // =====================================================
  // NOTIFICATION CLICK LISTENER
  // =====================================================
  useEffect(() => {
    if (checkingAuth) {
      return;
    }

    console.log(
      "NOTIFICATION LISTENER READY"
    );

    // -----------------------------------------------------
    // Người dùng bấm notification khi app đang chạy
    // hoặc app đang ở background
    // -----------------------------------------------------
    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        (response) => {
          console.log(
            "NOTIFICATION CLICKED:",
            response.notification.request.content.data
          );

          setTimeout(() => {
            handleNotificationResponse(
              response
            );
          }, 300);
        }
      );

    // -----------------------------------------------------
    // App được mở từ notification
    // -----------------------------------------------------
    const checkInitialNotification =
      async () => {
        // Chỉ xử lý notification khởi động 1 lần
        if (
          initialNotificationHandled.current
        ) {
          return;
        }

        initialNotificationHandled.current =
          true;

        try {
          const response =
            await Notifications.getLastNotificationResponseAsync();

          if (!response) {
            console.log(
              "NO INITIAL NOTIFICATION"
            );

            return;
          }

          console.log(
            "INITIAL NOTIFICATION:",
            response.notification.request.content
              .data
          );

          // ------------------------------------------------
          // Xóa notification response đã xử lý
          // tránh xử lý lặp lại khi app render lại
          // ------------------------------------------------
          await Notifications.clearLastNotificationResponseAsync();

          // ------------------------------------------------
          // Đợi Router ổn định rồi mới điều hướng
          // ------------------------------------------------
          setTimeout(() => {
            handleNotificationResponse(
              response
            );
          }, 500);
        } catch (error) {
          console.log(
            "INITIAL NOTIFICATION ERROR:",
            error
          );
        }
      };

    checkInitialNotification();

    return () => {
      subscription.remove();
    };
  }, [checkingAuth]);

  // =====================================================
  // LOADING
  // =====================================================
  if (checkingAuth) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color="#2563EB"
          />

          <StatusBar style="auto" />
        </View>
      </SafeAreaProvider>
    );
  }

  // =====================================================
  // ROUTER
  // =====================================================
  return (
    <SafeAreaProvider>
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="create-post" />
        <Stack.Screen name="post/[id]" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="(tabs)" />
      </Stack>

      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}

// =======================================================
// STYLES
// =======================================================

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#F5F7FB",
    alignItems: "center",
    justifyContent: "center",
  },
});