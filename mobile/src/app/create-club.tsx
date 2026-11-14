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

import { type ClubCategory, createClub } from "../services/api";

// Màu sắc đồng bộ UPT Life – Campus Hub.
const UPT = {
  navy: "#103B63",
  navySoft: "#1E567E",
  jade: "#188978",
  mint: "#CDECE3",
  gold: "#F7C554",
  paper: "#F4F6F4",
  white: "#FFFFFF",
  ink: "#152638",
  muted: "#718296",
  border: "#E5EBED",
  mist: "#EEF3F4",
  red: "#C94C55",
};

type Category = {
  id: ClubCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const CATEGORIES: Category[] = [
  { id: "ACADEMIC", label: "Học thuật", icon: "school-outline" },
  { id: "SPORT", label: "Thể thao", icon: "football-outline" },
  { id: "ART", label: "Nghệ thuật", icon: "color-palette-outline" },
  { id: "VOLUNTEER", label: "Tình nguyện", icon: "heart-outline" },
  { id: "OTHER", label: "Khác", icon: "people-outline" },
];

type FieldProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  required?: boolean;
  multiline?: boolean;
  minHeight?: number;
  maxLength?: number;
  editable?: boolean;
  last?: boolean;
};

function FormField({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  required = false,
  multiline = false,
  minHeight = 96,
  maxLength,
  editable = true,
  last = false,
}: FieldProps) {
  return (
    <View style={[styles.field, !last && styles.fieldDivider]}>
      <View style={styles.fieldTop}>
        <View style={styles.fieldNameRow}>
          <Ionicons name={icon} size={16} color={UPT.jade} />
          <Text style={styles.fieldLabel}>{label}</Text>
          {required && <Text style={styles.required}>*</Text>}
        </View>
        {typeof maxLength === "number" && (
          <Text style={styles.fieldCount}>
            {value.length}/{maxLength}
          </Text>
        )}
      </View>
      <TextInput
        style={[
          styles.fieldInput,
          multiline && styles.fieldInputMultiline,
          multiline && { minHeight },
          !editable && styles.fieldInputDisabled,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#91A1AE"
        editable={editable}
        multiline={multiline}
        maxLength={maxLength}
        textAlignVertical={multiline ? "top" : "center"}
        autoCorrect={false}
        selectionColor={UPT.jade}
      />
    </View>
  );
}

function SectionHeading({
  number,
  title,
  caption,
}: {
  number: string;
  title: string;
  caption: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionNumber}>
        <Text style={styles.sectionNumberText}>{number}</Text>
      </View>
      <View style={styles.sectionHeadingBody}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionCaption}>{caption}</Text>
      </View>
    </View>
  );
}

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
    if (!canSubmit) return;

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
        name: name.trim(),
        shortName: shortName.trim(),
        description: description.trim(),
        about: about.trim(),
        category,
        meetingSchedule: meetingSchedule.trim(),
        contact: contact.trim(),
      });
      Alert.alert(
        "Tạo CLB thành công 🎉",
        "Bạn đã trở thành chủ nhiệm CLB và nhóm chat CLB đã được tạo.",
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
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <TouchableOpacity
              style={styles.backButton}
              disabled={creating}
              activeOpacity={0.75}
              onPress={() => router.back()}
              accessibilityLabel="Quay lại"
            >
              <Ionicons name="arrow-back" size={21} color={UPT.navy} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <View style={styles.brandRow}>
                <View style={styles.brandDot} />
                <Text style={styles.brandText}>UPT LIFE / CAMPUS HUB</Text>
              </View>
              <Text style={styles.headerTitle}>Tạo câu lạc bộ</Text>
            </View>
            <View style={styles.headerEndIcon}>
              <Ionicons name="people-outline" size={22} color={UPT.navy} />
            </View>
          </View>
          <Text style={styles.headerSubtitle}>
            Xây dựng cộng đồng học tập và trải nghiệm của riêng bạn
          </Text>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="sparkles-outline" size={25} color={UPT.navy} />
              </View>
              <View style={styles.heroBody}>
                <Text style={styles.heroEyebrow}>BẮT ĐẦU CÙNG UPT LIFE</Text>
                <Text style={styles.heroTitle}>Tạo cộng đồng của bạn</Text>
                <Text style={styles.heroDescription}>
                  Chia sẻ đam mê, gặp gỡ bạn mới và cùng nhau tổ chức hoạt động.
                </Text>
              </View>
            </View>

            <SectionHeading
              number="01"
              title="Thông tin cơ bản"
              caption="Đặt tên để sinh viên dễ nhận ra câu lạc bộ"
            />
            <View style={styles.formCard}>
              <FormField
                icon="people-circle-outline"
                label="Tên câu lạc bộ"
                required
                value={name}
                onChangeText={setName}
                placeholder="VD: CLB Lập trình UPT"
                maxLength={100}
                editable={!creating}
              />
              <FormField
                icon="pricetag-outline"
                label="Tên viết tắt"
                required
                value={shortName}
                onChangeText={setShortName}
                placeholder="VD: UPT Coding"
                maxLength={50}
                editable={!creating}
                last
              />
            </View>

            <SectionHeading
              number="02"
              title="Lĩnh vực hoạt động"
              caption="Chọn một danh mục phù hợp nhất với CLB"
            />
            <View style={styles.formCard}>
              <View style={styles.categoryHeading}>
                <Ionicons name="grid-outline" size={16} color={UPT.jade} />
                <Text style={styles.fieldLabel}>Danh mục</Text>
                <Text style={styles.required}>*</Text>
              </View>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((item) => {
                  const active = category === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.categoryChip,
                        active && styles.categoryChipActive,
                      ]}
                      activeOpacity={0.75}
                      disabled={creating}
                      onPress={() => setCategory(item.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                    >
                      <Ionicons
                        name={item.icon}
                        size={17}
                        color={active ? UPT.white : UPT.navy}
                      />
                      <Text
                        style={[
                          styles.categoryText,
                          active && styles.categoryTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {active && (
                        <Ionicons
                          name="checkmark-circle"
                          size={15}
                          color={UPT.mint}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <SectionHeading
              number="03"
              title="Giới thiệu câu lạc bộ"
              caption="Cho mọi người biết CLB sẽ cùng nhau làm gì"
            />
            <View style={styles.formCard}>
              <FormField
                icon="document-text-outline"
                label="Mô tả ngắn"
                required
                value={description}
                onChangeText={setDescription}
                placeholder="CLB dành cho ai? Hoạt động chính là gì?"
                multiline
                minHeight={102}
                maxLength={500}
                editable={!creating}
              />
              <FormField
                icon="reader-outline"
                label="Giới thiệu chi tiết"
                value={about}
                onChangeText={setAbout}
                placeholder="Mục tiêu, định hướng, nội dung sinh hoạt..."
                multiline
                minHeight={116}
                editable={!creating}
                last
              />
            </View>

            <SectionHeading
              number="04"
              title="Sinh hoạt & liên hệ"
              caption="Thông tin bổ sung để thành viên dễ tham gia"
            />
            <View style={styles.formCard}>
              <FormField
                icon="calendar-outline"
                label="Lịch sinh hoạt"
                value={meetingSchedule}
                onChangeText={setMeetingSchedule}
                placeholder="VD: Thứ 5 hằng tuần, 17:30"
                maxLength={150}
                editable={!creating}
              />
              <FormField
                icon="mail-outline"
                label="Thông tin liên hệ"
                value={contact}
                onChangeText={setContact}
                placeholder="Email, số điện thoại hoặc cách liên hệ"
                maxLength={150}
                editable={!creating}
                last
              />
            </View>

            <View style={styles.notice}>
              <View style={styles.noticeIcon}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={UPT.jade}
                />
              </View>
              <View style={styles.noticeBody}>
                <Text style={styles.noticeTitle}>Bạn sẽ là chủ nhiệm CLB</Text>
                <Text style={styles.noticeText}>
                  Sau khi tạo thành công, bạn có thể quản lý bài đăng, thành
                  viên và nhóm chat riêng của câu lạc bộ.
                </Text>
              </View>
            </View>

            <Text style={styles.requiredHint}>
              <Text style={styles.required}>*</Text> Thông tin bắt buộc
            </Text>
            <TouchableOpacity
              style={[
                styles.submitButton,
                !canSubmit && styles.submitButtonDisabled,
              ]}
              disabled={!canSubmit}
              onPress={() => void handleCreate()}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              {creating ? (
                <ActivityIndicator size="small" color={UPT.white} />
              ) : (
                <Ionicons
                  name="add-circle-outline"
                  size={21}
                  color={UPT.white}
                />
              )}
              <Text style={styles.submitText}>
                {creating ? "Đang tạo câu lạc bộ..." : "Tạo câu lạc bộ"}
              </Text>
              {!creating && (
                <Ionicons name="arrow-forward" size={18} color={UPT.white} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              disabled={creating}
              onPress={() => router.back()}
              activeOpacity={0.75}
            >
              <Text style={styles.cancelText}>Hủy và quay lại</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: UPT.paper },
  keyboard: { flex: 1 },
  header: {
    backgroundColor: UPT.navy,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 17,
    borderBottomWidth: 3,
    borderBottomColor: UPT.gold,
  },
  headerTop: { flexDirection: "row", alignItems: "center" },
  backButton: {
    height: 40,
    width: 40,
    borderRadius: 13,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, paddingHorizontal: 11 },
  brandRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
    backgroundColor: UPT.gold,
  },
  brandText: {
    color: UPT.mint,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  headerTitle: { color: UPT.white, fontSize: 19, fontWeight: "900" },
  headerEndIcon: {
    height: 40,
    width: 40,
    borderRadius: 13,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSubtitle: {
    marginTop: 10,
    color: "#D8E6E8",
    fontSize: 11,
    lineHeight: 16,
  },
  scrollContent: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 38 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UPT.navySoft,
    borderRadius: 18,
    padding: 14,
  },
  heroIcon: {
    width: 49,
    height: 49,
    borderRadius: 15,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  heroBody: { flex: 1, minWidth: 0 },
  heroEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    color: UPT.mint,
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: UPT.white,
    marginTop: 3,
  },
  heroDescription: {
    fontSize: 11,
    color: "#E2EDEF",
    marginTop: 5,
    lineHeight: 16,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 23,
    marginBottom: 10,
  },
  sectionNumber: {
    height: 34,
    width: 34,
    backgroundColor: "#E1F2EC",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  sectionNumberText: { color: UPT.jade, fontSize: 12, fontWeight: "900" },
  sectionHeadingBody: { flex: 1 },
  sectionTitle: { color: UPT.ink, fontWeight: "900", fontSize: 15 },
  sectionCaption: {
    color: UPT.muted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  formCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 3,
  },
  field: { paddingVertical: 13 },
  fieldDivider: { borderBottomWidth: 1, borderBottomColor: "#EDF1F2" },
  fieldTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fieldNameRow: { flexDirection: "row", alignItems: "center", gap: 7, flex: 1 },
  fieldLabel: { color: UPT.ink, fontSize: 12, fontWeight: "800" },
  required: { fontSize: 13, color: UPT.red, fontWeight: "900" },
  fieldCount: { color: UPT.muted, fontSize: 10, marginLeft: 7 },
  fieldInput: {
    marginTop: 9,
    backgroundColor: "#F8FAFA",
    borderWidth: 1,
    borderColor: "#E3EBEC",
    borderRadius: 12,
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    color: UPT.ink,
  },
  fieldInputMultiline: { paddingTop: 11, lineHeight: 19 },
  fieldInputDisabled: { opacity: 0.6 },
  categoryHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingTop: 13,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 12,
    paddingBottom: 15,
  },
  categoryChip: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: UPT.paper,
    borderWidth: 1,
    borderColor: UPT.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 42,
  },
  categoryChipActive: { backgroundColor: UPT.navy, borderColor: UPT.navy },
  categoryText: { fontSize: 11, fontWeight: "800", color: UPT.navy },
  categoryTextActive: { color: UPT.white },
  notice: {
    flexDirection: "row",
    padding: 13,
    backgroundColor: "#E8F5EE",
    borderWidth: 1,
    borderColor: UPT.mint,
    borderRadius: 15,
    marginTop: 20,
    alignItems: "flex-start",
  },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: UPT.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  noticeBody: { flex: 1 },
  noticeTitle: { fontSize: 12, fontWeight: "900", color: UPT.navy },
  noticeText: {
    fontSize: 11,
    lineHeight: 17,
    color: UPT.navySoft,
    marginTop: 4,
  },
  requiredHint: { marginTop: 18, color: UPT.muted, fontSize: 11 },
  submitButton: {
    marginTop: 10,
    backgroundColor: UPT.jade,
    height: 52,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitButtonDisabled: { opacity: 0.45 },
  submitText: { fontSize: 14, fontWeight: "900", color: UPT.white },
  cancelButton: {
    marginTop: 6,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { color: UPT.muted, fontWeight: "700", fontSize: 12 },
});
