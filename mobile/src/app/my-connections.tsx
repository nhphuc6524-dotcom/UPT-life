import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL, getConnections, type Connection } from "../services/api";

import { getCurrentUserId } from "../services/auth";

import { COLORS } from "@/constants/colors";

export default function MyConnectionsScreen() {
  const [connections, setConnections] = useState<Connection[]>([]);

  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();

      if (!userId) {
        router.replace("/login");
        return;
      }

      const data = await getConnections(userId);

      setConnections(data.filter((item) => item.status === "ACCEPTED"));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>

        <Text style={styles.title}>Kết nối của tôi</Text>

        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {connections.length === 0 ? (
            <Text style={styles.empty}>Bạn chưa có kết nối nào.</Text>
          ) : (
            connections.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.person}
                onPress={() =>
                  router.push({
                    pathname: "/students/[id]",
                    params: {
                      id: String(item.user.id),
                    },
                  })
                }
              >
                {item.user.avatarUrl ? (
                  <Image
                    source={{
                      uri: `${API_URL}${item.user.avatarUrl}`,
                    }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={[styles.avatar, styles.fallback]}>
                    <Ionicons name="person" size={22} color={COLORS.primary} />
                  </View>
                )}

                <View style={styles.info}>
                  <Text style={styles.name}>{item.user.fullName}</Text>

                  <Text style={styles.meta}>{item.user.studentId}</Text>
                </View>

                <Ionicons name="chevron-forward" size={19} color="#9CA3AF" />
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    height: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  title: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    padding: 16,
  },

  person: {
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },

  fallback: {
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  info: {
    flex: 1,
    marginLeft: 12,
  },

  name: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },

  meta: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.textSecondary,
  },

  empty: {
    marginTop: 100,
    textAlign: "center",
    color: COLORS.textSecondary,
  },
});
