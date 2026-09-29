import { Ionicons } from "@expo/vector-icons";
import { Stack, router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

import { ClubCategory, createClub } from "../services/api";

const CATEGORIES: {
  id: ClubCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: "ACADEMIC",
    label: "Học thuật",
    icon: "school-outline",
  },
  {
    id: "SPORT",
    label: "Thể thao",
    icon: "football-outline",
  },
  {
    id: "ART",
    label: "Nghệ thuật",
    icon: "color-palette-outline",
  },
  {
    id: "VOLUNTEER",
    label: "Tình nguyện",
    icon: "heart-outline",
  },
  {
    id: "OTHER",
    label: "Khác",
    icon: "people-outline",
  },
];

export default function CreateClubScreen() {
  const [name, setName] = useState("");

  const [shortName, setShortName] = useState("");

  const [description, setDescription] = useState("");

  const [about, setAbout] = useState("");

  const [category, setCategory] = useState<ClubCategory>("ACADEMIC");

  const [meetingSchedule, setMeetingSchedule] = useState("");

  const [contact, setContact] = useState("");

  const [creating, setCreating] = useState(false);

  const canSubmit =
    name.trim().length >= 3 &&
    shortName.trim().length > 0 &&
    description.trim().length > 0 &&
    !creating;

  const handleCreate = async () => {
    if (!canSubmit) {
      return;
    }

    if (name.trim().length > 100) {
      Alert.alert("Tên CLB quá dài", "Tên CLB không được vượt quá 100 ký tự.");
      return;
    }

    if (shortName.trim().length > 50) {
      Alert.alert(
        "Tên viết tắt quá dài",
        "Tên viết tắt không được vượt quá 50 ký tự.",
      );
      return;
    }

    if (description.trim().length > 500) {
      Alert.alert("Mô tả quá dài", "Mô tả CLB không được vượt quá 500 ký tự.");
      return;
    }

    try {
      setCreating(true);

      const club = await createClub({
        name,
        shortName,
        description,
        about,
        category,
        meetingSchedule,
        contact,
      });

      Alert.alert(
        "Tạo CLB thành công 🎉",
        "Bạn đã trở thành chủ nhiệm của CLB và nhóm chat CLB đã được tạo.",
        [
          {
            text: "Mở CLB",
            onPress: () => router.replace(`/clubs/${club.id}` as any),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Không thể tạo CLB",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            disabled={creating}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Tạo CLB mới</Text>

          <View style={styles.headerButton} />
        </View>

        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="add-circle-outline" size={34} color="#FFFFFF" />
              </View>

              <View style={styles.heroText}>
                <Text style={styles.heroTitle}>Tạo cộng đồng của bạn</Text>

                <Text style={styles.heroDescription}>
                  Sau khi tạo, bạn sẽ là chủ nhiệm CLB và được quyền quản lý bài
                  đăng, thành viên và nhóm chat.
                </Text>
              </View>
            </View>

            <Field
              label="Tên câu lạc bộ"
              required
              value={name}
              onChangeText={setName}
              placeholder="VD: CLB Lập trình UPT"
              maxLength={100}
            />

            <Field
              label="Tên viết tắt"
              required
              value={shortName}
              onChangeText={setShortName}
              placeholder="VD: UPT Coding"
              maxLength={50}
            />

            <Text style={styles.label}>
              Danh mục
              <Text style={styles.required}> *</Text>
            </Text>

            <View style={styles.categoryWrap}>
              {CATEGORIES.map((item) => {
                const active = category === item.id;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.categoryChip,
                      active && styles.categoryChipActive,
                    ]}
                    disabled={creating}
                    onPress={() => setCategory(item.id)}
                  >
                    <Ionicons
                      name={item.icon}
                      size={16}
                      color={active ? "#FFFFFF" : COLORS.textSecondary}
                    />

                    <Text
                      style={[
                        styles.categoryText,
                        active && styles.categoryTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Field
              label="Mô tả ngắn"
              required
              value={description}
              onChangeText={setDescription}
              placeholder="CLB dành cho ai? Hoạt động chính là gì?"
              multiline
              minHeight={100}
              maxLength={500}
            />

            <Field
              label="Giới thiệu chi tiết"
              value={about}
              onChangeText={setAbout}
              placeholder="Mục tiêu, nội dung sinh hoạt, định hướng của CLB..."
              multiline
              minHeight={130}
            />

            <Field
              label="Lịch sinh hoạt"
              value={meetingSchedule}
              onChangeText={setMeetingSchedule}
              placeholder="VD: Thứ 5 hàng tuần • 17:30"
              maxLength={150}
            />

            <Field
              label="Thông tin liên hệ"
              value={contact}
              onChangeText={setContact}
              placeholder="Email, số điện thoại hoặc thông tin liên hệ"
              maxLength={150}
            />

            <View style={styles.notice}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={COLORS.primary}
              />

              <Text style={styles.noticeText}>
                Bạn sẽ được gán quyền Chủ nhiệm ngay khi tạo CLB. Một nhóm chat
                riêng cũng được tạo tự động cho CLB.
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.submitButton,
                !canSubmit && styles.submitButtonDisabled,
              ]}
              activeOpacity={0.85}
              disabled={!canSubmit}
              onPress={handleCreate}
            >
              {creating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="add-circle" size={20} color="#FFFFFF" />

                  <Text style={styles.submitText}>Tạo câu lạc bộ</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

function Field({
  label,
  required = false,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  minHeight = 50,
  maxLength,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  minHeight?: number;
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>

      <TextInput
        style={[
          styles.input,
          multiline && {
            minHeight,
            paddingTop: 13,
            textAlignVertical: "top",
          },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        multiline={multiline}
        maxLength={maxLength}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  keyboard: {
    flex: 1,
  },

  header: {
    height: 60,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    backgroundColor: "#FFFFFF",
  },

  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.text,
  },

  content: {
    padding: 15,
    paddingBottom: 40,
  },

  hero: {
    padding: 15,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primary,
  },

  heroIcon: {
    width: 56,
    height: 56,
    marginRight: 12,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
  },

  heroText: {
    flex: 1,
  },

  heroTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: "#FFFFFF",
  },

  heroDescription: {
    marginTop: 5,
    fontSize: 10,
    lineHeight: 15,
    color: "rgba(255,255,255,0.86)",
  },

  field: {
    marginTop: 17,
  },

  label: {
    marginBottom: 7,
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.text,
  },

  required: {
    color: "#EF4444",
  },

  input: {
    minHeight: 50,
    paddingHorizontal: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 11,
    color: COLORS.text,
    backgroundColor: "#FFFFFF",
  },

  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  categoryChip: {
    minHeight: 39,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  categoryChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },

  categoryText: {
    marginLeft: 5,
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.textSecondary,
  },

  categoryTextActive: {
    color: "#FFFFFF",
  },

  notice: {
    marginTop: 20,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#EFF6FF",
  },

  noticeText: {
    flex: 1,
    marginLeft: 9,
    fontSize: 9,
    lineHeight: 14,
    color: "#475569",
  },

  submitButton: {
    height: 50,
    marginTop: 20,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },

  submitButtonDisabled: {
    opacity: 0.45,
  },

  submitText: {
    marginLeft: 7,
    fontSize: 11,
    fontWeight: "900",
    color: "#FFFFFF",
  },
});
