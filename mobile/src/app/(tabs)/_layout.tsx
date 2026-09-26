import { Ionicons } from "@expo/vector-icons";
import { router, Tabs } from "expo-router";
import { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type QuickAction = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  route: string;
};

/**
 * Chỉ chứa những chức năng riêng,
 * không trùng với 4 tab chính.
 */
const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "portal",
    icon: "school-outline",
    color: "#0891B2",
    route: "/(tabs)/portal",
  },
  {
    id: "confession",
    icon: "eye-off-outline",
    color: "#9333EA",
    route: "/confession",
  },
  {
    id: "events",
    icon: "calendar-outline",
    color: "#EA580C",
    route: "/events",
  },
  {
    id: "team",
    icon: "people-circle-outline",
    color: "#16A34A",
    route: "/find-team",
  },
  {
    id: "qna",
    icon: "help-circle-outline",
    color: "#DC2626",
    route: "/qna",
  },
];

const RADIUS = 105;

type RadialActionProps = {
  item: QuickAction;
  index: number;
  totalItems: number;
  progress: SharedValue<number>;
  onPress: (route: string) => void;
};

function RadialAction({
  item,
  index,
  totalItems,
  progress,
  onPress,
}: RadialActionProps) {
  /**
   * 180° -> 0°
   * Các icon tạo thành nửa vòng tròn phía trên.
   */
  const angle =
    Math.PI -
    (index * Math.PI) / Math.max(totalItems - 1, 1);

  const animatedStyle = useAnimatedStyle(() => {
    const x =
      -Math.cos(angle) * RADIUS * progress.value;

    const y =
      -Math.sin(angle) * RADIUS * progress.value;

    return {
      opacity: progress.value,

      transform: [
        {
          translateX: x,
        },
        {
          translateY: y,
        },
        {
          scale: progress.value,
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.radialItem,
        animatedStyle,
      ]}
    >
      <TouchableOpacity
        style={styles.radialButton}
        activeOpacity={0.75}
        onPress={() => onPress(item.route)}
      >
        <Ionicons
          name={item.icon}
          size={25}
          color={item.color}
        />
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  const [menuVisible, setMenuVisible] =
    useState(false);

  const isOpen = useSharedValue(0);

  const openMenu = () => {
    setMenuVisible(true);

    isOpen.value = withSpring(1, {
      damping: 13,
      stiffness: 125,
    });
  };

  const closeMenu = () => {
    isOpen.value = withTiming(0, {
      duration: 170,
    });

    setTimeout(() => {
      setMenuVisible(false);
    }, 180);
  };

  const toggleMenu = () => {
    if (menuVisible) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  const navigateTo = (route: string) => {
    isOpen.value = withTiming(0, {
      duration: 150,
    });

    setTimeout(() => {
      setMenuVisible(false);

      router.push(route as any);
    }, 170);
  };

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,

          tabBarActiveTintColor: "#2563EB",
          tabBarInactiveTintColor: "#94A3B8",

          tabBarStyle: {
            height: 64 + insets.bottom,

            paddingTop: 6,
            paddingBottom: insets.bottom + 5,

            backgroundColor: "#FFFFFF",

            borderTopWidth: 1,
            borderTopColor: "#F1F5F9",

            elevation: 8,
          },

          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "600",
          },

          tabBarHideOnKeyboard: true,
        }}
      >
        {/* ==================== */}
        {/* TRANG CHỦ */}
        {/* ==================== */}

        <Tabs.Screen
          name="index"
          options={{
            title: "Trang chủ",

            tabBarIcon: ({
              color,
              focused,
            }) => (
              <Ionicons
                name={
                  focused
                    ? "home"
                    : "home-outline"
                }
                size={23}
                color={color}
              />
            ),
          }}
        />

        {/* ==================== */}
        {/* SINH VIÊN */}
        {/* ==================== */}

        <Tabs.Screen
          name="students"
          options={{
            title: "Sinh viên",

            tabBarIcon: ({
              color,
              focused,
            }) => (
              <Ionicons
                name={
                  focused
                    ? "people"
                    : "people-outline"
                }
                size={24}
                color={color}
              />
            ),
          }}
        />

        {/* ==================== */}
        {/* NÚT + GIỮA */}
        {/* ==================== */}

        <Tabs.Screen
          name="menu"
          options={{
            title: "",

            tabBarIcon: () => null,

            tabBarButton: () => (
              <View
                style={
                  styles.centerButtonWrapper
                }
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={styles.centerButton}
                  onPress={toggleMenu}
                >
                  <Ionicons
                    name="add"
                    size={32}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>
            ),
          }}
        />

        {/* ==================== */}
        {/* TIN NHẮN */}
        {/* ==================== */}

        <Tabs.Screen
          name="messages"
          options={{
            title: "Tin nhắn",

            tabBarIcon: ({
              color,
              focused,
            }) => (
              <Ionicons
                name={
                  focused
                    ? "chatbubbles"
                    : "chatbubbles-outline"
                }
                size={23}
                color={color}
              />
            ),
          }}
        />

        {/* ==================== */}
        {/* CÁ NHÂN */}
        {/* ==================== */}

        <Tabs.Screen
          name="profile"
          options={{
            title: "Cá nhân",

            tabBarIcon: ({
              color,
              focused,
            }) => (
              <Ionicons
                name={
                  focused
                    ? "person"
                    : "person-outline"
                }
                size={23}
                color={color}
              />
            ),
          }}
        />

        {/* ==================== */}
        {/* PORTAL */}
        {/* Có trang nhưng không hiện tab */}
        {/* ==================== */}

        <Tabs.Screen
          name="portal"
          options={{
            href: null,
          }}
        />
      </Tabs>

      {/* ================================================= */}
      {/* RADIAL QUICK MENU */}
      {/* ================================================= */}

      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeMenu}
      >
        <View style={styles.modalContainer}>
          <Pressable
            style={styles.overlay}
            onPress={closeMenu}
          />

          <View
            style={[
              styles.radialAnchor,
              {
                bottom:
                  36 + insets.bottom,
              },
            ]}
          >
            {QUICK_ACTIONS.map(
              (item, index) => (
                <RadialAction
                  key={item.id}
                  item={item}
                  index={index}
                  totalItems={
                    QUICK_ACTIONS.length
                  }
                  progress={isOpen}
                  onPress={navigateTo}
                />
              )
            )}

            {/* NÚT ĐÓNG */}
            <TouchableOpacity
              activeOpacity={0.9}
              style={[
                styles.centerButton,
                styles.modalCenterButton,
              ]}
              onPress={closeMenu}
            >
              <Ionicons
                name="close"
                size={30}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  /* ========================== */
  /* TAB CENTER BUTTON */
  /* ========================== */

  centerButtonWrapper: {
    flex: 1,

    alignItems: "center",
    justifyContent: "center",
  },

  centerButton: {
    width: 58,
    height: 58,

    borderRadius: 29,

    backgroundColor: "#2563EB",

    alignItems: "center",
    justifyContent: "center",

    marginTop: -23,

    borderWidth: 4,
    borderColor: "#FFFFFF",

    shadowColor: "#2563EB",

    shadowOffset: {
      width: 0,
      height: 5,
    },

    shadowOpacity: 0.32,
    shadowRadius: 9,

    elevation: 10,
  },

  /* ========================== */
  /* MODAL */
  /* ========================== */

  modalContainer: {
    flex: 1,

    justifyContent: "flex-end",
    alignItems: "center",
  },

  overlay: {
    position: "absolute",

    top: 0,
    bottom: 0,
    left: 0,
    right: 0,

    backgroundColor:
      "rgba(15, 23, 42, 0.40)",
  },

  /* ========================== */
  /* RADIAL MENU */
  /* ========================== */

  radialAnchor: {
    position: "absolute",

    width: 58,
    height: 58,

    alignItems: "center",
    justifyContent: "center",
  },

  radialItem: {
    position: "absolute",

    width: 52,
    height: 52,

    alignItems: "center",
    justifyContent: "center",
  },

  radialButton: {
    width: 52,
    height: 52,

    borderRadius: 26,

    backgroundColor: "#FFFFFF",

    alignItems: "center",
    justifyContent: "center",

    borderWidth: 1,
    borderColor: "#E2E8F0",

    shadowColor: "#0F172A",

    shadowOffset: {
      width: 0,
      height: 4,
    },

    shadowOpacity: 0.15,
    shadowRadius: 8,

    elevation: 7,
  },

  modalCenterButton: {
    marginTop: 0,

    backgroundColor: "#0F172A",

    shadowColor: "#0F172A",
  },
});