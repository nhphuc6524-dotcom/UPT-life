import { Ionicons } from "@expo/vector-icons";

import { Stack, router } from "expo-router";

import { useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

import {
  getTimetable,
  type TimetableItem,
  type TimetableResponse,
  type TimetableSession,
} from "../services/api";

import { getCurrentUser } from "../services/auth";

// ============================================================

// TYPES

// ============================================================

type WeekDay = {
  dayNumber: string;

  label: string;

  date: Date;
};

type ScheduleItem = {
  subject: TimetableItem;

  session: TimetableSession;
};

// ============================================================

// EMPTY DATA

// ============================================================

const EMPTY_TIMETABLE: TimetableResponse = {
  source: "",

  semester: "",

  fetchedAt: "",

  count: 0,

  classes: [],

  data: [],
};

// ============================================================

// DATE HELPERS

// ============================================================

function startOfDay(date: Date) {
  const result = new Date(date);

  result.setHours(0, 0, 0, 0);

  return result;
}

function getMonday(date: Date) {
  const result = startOfDay(date);

  const currentDay = result.getDay();

  const difference = currentDay === 0 ? -6 : 1 - currentDay;

  result.setDate(result.getDate() + difference);

  return result;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);

  result.setDate(result.getDate() + days);

  return result;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",

    month: "2-digit",
  });
}

function formatFullDate(date: Date) {
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",

    month: "2-digit",

    year: "numeric",
  });
}

function parseStartDate(value: string) {
  if (!value) {
    return null;
  }

  const parts = value.split("-");

  if (parts.length !== 3) {
    return null;
  }

  const day = Number(parts[0]);

  const month = Number(parts[1]);

  const year = Number(parts[2]);

  if (!day || !month || !year) {
    return null;
  }

  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

function isSameDate(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// ============================================================

// SEARCH

// ============================================================

function normalizeSearchText(value: string) {
  return String(value || "")
    .normalize("NFD")

    .replace(/[\u0300-\u036f]/g, "")

    .replace(/đ/g, "d")

    .replace(/Đ/g, "D")

    .toLowerCase()

    .trim();
}

// ============================================================

// PERIOD SORT

// ============================================================

function getFirstPeriod(periods: string) {
  const match = String(periods).match(/\d+/);

  if (!match) {
    return 999;
  }

  return Number(match[0]);
}

// ============================================================

// SCREEN

// ============================================================

export default function TimetableScreen() {
  const [timetableData, setTimetableData] =
    useState<TimetableResponse>(EMPTY_TIMETABLE);

  const [selectedClass, setSelectedClass] = useState("");

  const [weekStart, setWeekStart] = useState(getMonday(new Date()));

  const [classSearch, setClassSearch] = useState("");

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // ==========================================================

  // LOAD

  // ==========================================================

  const loadClassData = async (
    className: string,

    forceRefresh = false,
  ) => {
    if (!className) {
      return;
    }

    try {
      setError(null);

      const timetable = await getTimetable(
        className,

        forceRefresh,
      );

      setTimetableData(timetable);

      setSelectedClass(className);
    } catch (loadError) {
      console.error(
        "LOAD CLASS TIMETABLE ERROR:",

        loadError,
      );

      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải thời khóa biểu.",
      );
    }
  };

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        setLoading(true);

        setError(null);

        const user = await getCurrentUser();

        if (!mounted) {
          return;
        }

        const userClass = user?.className?.trim();

        // Dùng class hiện tại để backend

        // chỉ trả dữ liệu của một lớp.

        //

        // Nếu user chưa có className,

        // gửi một mã không tồn tại để vẫn

        // nhận danh sách classes nhưng data=[]

        const firstResponse = await getTimetable(
          userClass || "__GET_CLASSES__",
        );

        if (!mounted) {
          return;
        }

        let classToUse = "";

        if (userClass && firstResponse.classes.includes(userClass)) {
          classToUse = userClass;

          setTimetableData(firstResponse);
        } else {
          classToUse = firstResponse.classes[0] || "";

          if (classToUse) {
            const classResponse = await getTimetable(classToUse);

            if (!mounted) {
              return;
            }

            setTimetableData(classResponse);
          }
        }

        setSelectedClass(classToUse);
      } catch (loadError) {
        console.error(
          "INITIALIZE TIMETABLE ERROR:",

          loadError,
        );

        if (mounted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Không thể tải thời khóa biểu.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      mounted = false;
    };
  }, []);

  // ==========================================================

  // REFRESH

  // ==========================================================

  const handleRefresh = async () => {
    if (refreshing || !selectedClass) {
      return;
    }

    try {
      setRefreshing(true);

      await loadClassData(selectedClass, true);
    } finally {
      setRefreshing(false);
    }
  };

  // ==========================================================

  // WEEK

  // ==========================================================

  const weekDays = useMemo<WeekDay[]>(
    () => [
      {
        dayNumber: "2",

        label: "Thứ 2",

        date: addDays(weekStart, 0),
      },

      {
        dayNumber: "3",

        label: "Thứ 3",

        date: addDays(weekStart, 1),
      },

      {
        dayNumber: "4",

        label: "Thứ 4",

        date: addDays(weekStart, 2),
      },

      {
        dayNumber: "5",

        label: "Thứ 5",

        date: addDays(weekStart, 3),
      },

      {
        dayNumber: "6",

        label: "Thứ 6",

        date: addDays(weekStart, 4),
      },

      {
        dayNumber: "7",

        label: "Thứ 7",

        date: addDays(weekStart, 5),
      },
    ],

    [weekStart],
  );

  const weekEnd = weekDays[5]?.date ?? addDays(weekStart, 5);

  // ==========================================================

  // CLASS SEARCH

  // ==========================================================

  const visibleClasses = useMemo(() => {
    const keyword = normalizeSearchText(classSearch);

    if (!keyword) {
      return timetableData.classes;
    }

    return timetableData.classes.filter((className) =>
      normalizeSearchText(className).includes(keyword),
    );
  }, [classSearch, timetableData.classes]);

  // ==========================================================
  // SELECTED CLASS SUBJECTS
  // Backend đã lọc theo className, nên mobile không filter lại.
  // ==========================================================

  const classSubjects = timetableData.data;

  // ==========================================================
  // WEEK SCHEDULE
  // Chỉ tính lịch tuần một lần cho mỗi lần data/tuần thay đổi.
  // ==========================================================

  const weekSchedule = useMemo(() => {
    const result: Record<string, ScheduleItem[]> = {
      "2": [],
      "3": [],
      "4": [],
      "5": [],
      "6": [],
      "7": [],
    };

    const dayMap = new Map(weekDays.map((day) => [day.dayNumber, day]));

    classSubjects.forEach((subject) => {
      const subjectStartDate = parseStartDate(subject.startDate);

      subject.sessions.forEach((session) => {
        const target = result[session.day];

        const day = dayMap.get(session.day);

        if (!target || !day) {
          return;
        }

        // Không hiện môn trước ngày bắt đầu.
        if (
          subjectStartDate &&
          subjectStartDate.getTime() > startOfDay(day.date).getTime()
        ) {
          return;
        }

        target.push({
          subject,
          session,
        });
      });
    });

    Object.values(result).forEach((items) => {
      items.sort(
        (a, b) =>
          getFirstPeriod(a.session.periods) - getFirstPeriod(b.session.periods),
      );
    });

    return result;
  }, [classSubjects, weekDays]);

  const weekSessionCount = useMemo(() => {
    return Object.values(weekSchedule).reduce(
      (total, items) => total + items.length,
      0,
    );
  }, [weekSchedule]);

  // ==========================================================

  // WEEK NAVIGATION

  // ==========================================================

  const previousWeek = () => {
    setWeekStart((current) => addDays(current, -7));
  };

  const nextWeek = () => {
    setWeekStart((current) => addDays(current, 7));
  };

  const goCurrentWeek = () => {
    setWeekStart(getMonday(new Date()));
  };

  // ==========================================================

  // LOADING

  // ==========================================================

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />

          <Text style={styles.loadingText}>Đang tải thời khóa biểu...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================================

  // UI

  // ==========================================================

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <SafeAreaView style={styles.container} edges={["top"]}>
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Lịch tuần</Text>

            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {timetableData.semester || "Thời khóa biểu UPT"}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerButton}
            disabled={refreshing}
            onPress={handleRefresh}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={22}
                color={COLORS.primary}
              />
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
          contentContainerStyle={styles.content}
        >
          {/* ERROR */}

          {!!error && (
            <View style={styles.errorBox}>
              <Ionicons name="warning-outline" size={18} color="#B45309" />

              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* CLASS */}

          <Text style={styles.sectionTitle}>Lớp</Text>

          <View style={styles.selectedClassCard}>
            <View style={styles.selectedClassIcon}>
              <Ionicons
                name="school-outline"
                size={23}
                color={COLORS.primary}
              />
            </View>

            <View
              style={{
                flex: 1,
              }}
            >
              <Text style={styles.selectedClassLabel}>Đang xem</Text>

              <Text style={styles.selectedClassName}>
                {selectedClass || "Chưa chọn lớp"}
              </Text>
            </View>

            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{weekSessionCount} buổi</Text>
            </View>
          </View>

          {/* SEARCH CLASS */}

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={19} color="#94A3B8" />

            <TextInput
              value={classSearch}
              onChangeText={setClassSearch}
              style={styles.searchInput}
              placeholder="Tìm lớp, VD: K15THO1"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
              autoCorrect={false}
            />

            {!!classSearch && (
              <TouchableOpacity onPress={() => setClassSearch("")}>
                <Ionicons name="close-circle" size={19} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          {!!classSearch && (
            <View style={styles.classResults}>
              {visibleClasses.slice(0, 8).map((className) => (
                <TouchableOpacity
                  key={className}
                  style={styles.classResultItem}
                  onPress={async () => {
                    if (className === selectedClass) {
                      setClassSearch("");

                      return;
                    }

                    try {
                      setLoading(true);

                      await loadClassData(className);

                      setClassSearch("");
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  <Ionicons
                    name="people-outline"
                    size={17}
                    color={COLORS.primary}
                  />

                  <Text style={styles.classResultText}>{className}</Text>

                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </TouchableOpacity>
              ))}

              {visibleClasses.length === 0 && (
                <Text style={styles.noClassText}>Không tìm thấy lớp.</Text>
              )}
            </View>
          )}

          {/* WEEK */}

          <View style={styles.weekHeader}>
            <TouchableOpacity style={styles.weekArrow} onPress={previousWeek}>
              <Ionicons name="chevron-back" size={20} color={COLORS.primary} />
            </TouchableOpacity>

            <View style={styles.weekCenter}>
              <Text style={styles.weekLabel}>Tuần</Text>

              <Text style={styles.weekRange}>
                {formatDate(weekStart)} → {formatFullDate(weekEnd)}
              </Text>
            </View>

            <TouchableOpacity style={styles.weekArrow} onPress={nextWeek}>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={COLORS.primary}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.todayButton} onPress={goCurrentWeek}>
            <Ionicons
              name="calendar-outline"
              size={16}
              color={COLORS.primary}
            />

            <Text style={styles.todayButtonText}>Về tuần hiện tại</Text>
          </TouchableOpacity>

          {/* DAYS */}

          {weekDays.map((day) => {
            const schedules = weekSchedule[day.dayNumber] || [];

            const today = isSameDate(day.date, new Date());

            return (
              <View key={day.dayNumber} style={styles.daySection}>
                {/* DAY HEADER */}

                <View
                  style={[styles.dayHeader, today && styles.dayHeaderToday]}
                >
                  <View>
                    <Text
                      style={[styles.dayTitle, today && styles.dayTitleToday]}
                    >
                      {day.label}
                    </Text>

                    <Text style={styles.dayDate}>
                      {formatFullDate(day.date)}
                    </Text>
                  </View>

                  <View
                    style={[styles.dayCount, today && styles.dayCountToday]}
                  >
                    <Text
                      style={[
                        styles.dayCountText,

                        today && styles.dayCountTextToday,
                      ]}
                    >
                      {schedules.length}
                    </Text>
                  </View>
                </View>

                {/* EMPTY */}

                {schedules.length === 0 ? (
                  <View style={styles.emptyDay}>
                    <Ionicons name="cafe-outline" size={18} color="#94A3B8" />

                    <Text style={styles.emptyDayText}>Không có lịch học</Text>
                  </View>
                ) : (
                  schedules.map((item, index) => (
                    <View
                      key={`${item.subject.subjectName}-${item.session.periods}-${index}`}
                      style={styles.scheduleCard}
                    >
                      {/* TIME */}

                      <View style={styles.periodBox}>
                        <Text style={styles.periodLabel}>TIẾT</Text>

                        <Text style={styles.periodValue}>
                          {item.session.periods}
                        </Text>
                      </View>

                      {/* INFO */}

                      <View style={styles.scheduleInfo}>
                        <Text style={styles.subjectName}>
                          {item.subject.subjectName}
                        </Text>

                        {!!item.subject.lecturer && (
                          <View style={styles.infoRow}>
                            <Ionicons
                              name="person-outline"
                              size={14}
                              color="#64748B"
                            />

                            <Text style={styles.infoText}>
                              {item.subject.lecturer}
                            </Text>
                          </View>
                        )}

                        <View style={styles.infoRow}>
                          <Ionicons
                            name="location-outline"
                            size={14}
                            color={COLORS.primary}
                          />

                          <Text style={styles.roomText}>
                            {item.session.room
                              ? `Phòng ${item.session.room}`
                              : "Chưa có phòng"}
                          </Text>
                        </View>

                        {!!item.subject.note && (
                          <View style={styles.noteBox}>
                            <Ionicons
                              name="information-circle-outline"
                              size={14}
                              color="#D97706"
                            />

                            <Text style={styles.noteText}>
                              {item.subject.note}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            );
          })}

          {/* FOOTER */}

          <View style={styles.sourceBox}>
            <Ionicons
              name="cloud-done-outline"
              size={17}
              color={COLORS.primary}
            />

            <Text style={styles.sourceText}>Dữ liệu từ Phòng Đào tạo UPT</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

// ============================================================

// STYLES

// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,

    backgroundColor: COLORS.background,
  },

  center: {
    flex: 1,

    alignItems: "center",

    justifyContent: "center",
  },

  loadingText: {
    marginTop: 10,

    fontSize: 12,

    color: COLORS.textSecondary,
  },

  header: {
    height: 60,

    paddingHorizontal: 14,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: "#FFFFFF",

    borderBottomWidth: StyleSheet.hairlineWidth,

    borderBottomColor: COLORS.border,
  },

  headerButton: {
    width: 42,

    height: 42,

    alignItems: "center",

    justifyContent: "center",
  },

  headerCenter: {
    flex: 1,

    alignItems: "center",
  },

  headerTitle: {
    fontSize: 17,

    fontWeight: "800",

    color: COLORS.text,
  },

  headerSubtitle: {
    maxWidth: 230,

    marginTop: 2,

    fontSize: 9,

    color: COLORS.textSecondary,
  },

  content: {
    padding: 15,

    paddingBottom: 50,
  },

  errorBox: {
    marginBottom: 12,

    padding: 11,

    borderRadius: 12,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: "#FFFBEB",
  },

  errorText: {
    flex: 1,

    marginLeft: 7,

    fontSize: 11,

    color: "#92400E",
  },

  sectionTitle: {
    marginBottom: 8,

    fontSize: 12,

    fontWeight: "800",

    color: COLORS.textSecondary,
  },

  selectedClassCard: {
    padding: 13,

    borderRadius: 16,

    borderWidth: 1,

    borderColor: COLORS.border,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: "#FFFFFF",
  },

  selectedClassIcon: {
    width: 46,

    height: 46,

    marginRight: 11,

    borderRadius: 14,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: COLORS.primaryLight,
  },

  selectedClassLabel: {
    fontSize: 10,

    color: COLORS.textSecondary,
  },

  selectedClassName: {
    marginTop: 2,

    fontSize: 17,

    fontWeight: "900",

    color: COLORS.text,
  },

  countBadge: {
    paddingHorizontal: 9,

    paddingVertical: 5,

    borderRadius: 20,

    backgroundColor: COLORS.primaryLight,
  },

  countBadgeText: {
    fontSize: 9,

    fontWeight: "800",

    color: COLORS.primary,
  },

  searchBox: {
    height: 47,

    marginTop: 10,

    paddingHorizontal: 12,

    borderRadius: 14,

    borderWidth: 1,

    borderColor: COLORS.border,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: "#FFFFFF",
  },

  searchInput: {
    flex: 1,

    marginHorizontal: 8,

    fontSize: 12,

    color: COLORS.text,
  },

  classResults: {
    marginTop: 5,

    borderRadius: 14,

    borderWidth: 1,

    borderColor: COLORS.border,

    overflow: "hidden",

    backgroundColor: "#FFFFFF",
  },

  classResultItem: {
    minHeight: 44,

    paddingHorizontal: 13,

    flexDirection: "row",

    alignItems: "center",

    borderBottomWidth: StyleSheet.hairlineWidth,

    borderBottomColor: COLORS.border,
  },

  classResultText: {
    flex: 1,

    marginLeft: 8,

    fontSize: 12,

    fontWeight: "700",

    color: COLORS.text,
  },

  noClassText: {
    padding: 14,

    textAlign: "center",

    fontSize: 11,

    color: COLORS.textSecondary,
  },

  weekHeader: {
    marginTop: 20,

    padding: 10,

    borderRadius: 16,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: "#FFFFFF",

    borderWidth: 1,

    borderColor: COLORS.border,
  },

  weekArrow: {
    width: 40,

    height: 40,

    borderRadius: 12,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: COLORS.primaryLight,
  },

  weekCenter: {
    flex: 1,

    alignItems: "center",
  },

  weekLabel: {
    fontSize: 9,

    color: COLORS.textSecondary,
  },

  weekRange: {
    marginTop: 2,

    fontSize: 13,

    fontWeight: "800",

    color: COLORS.text,
  },

  todayButton: {
    alignSelf: "center",

    marginTop: 8,

    paddingHorizontal: 12,

    paddingVertical: 7,

    borderRadius: 20,

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: COLORS.primaryLight,
  },

  todayButtonText: {
    marginLeft: 5,

    fontSize: 10,

    fontWeight: "700",

    color: COLORS.primary,
  },

  daySection: {
    marginTop: 17,
  },

  dayHeader: {
    paddingHorizontal: 2,

    paddingBottom: 8,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",
  },

  dayHeaderToday: {},

  dayTitle: {
    fontSize: 15,

    fontWeight: "900",

    color: COLORS.text,
  },

  dayTitleToday: {
    color: COLORS.primary,
  },

  dayDate: {
    marginTop: 2,

    fontSize: 10,

    color: COLORS.textSecondary,
  },

  dayCount: {
    minWidth: 28,

    height: 28,

    paddingHorizontal: 8,

    borderRadius: 14,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#F1F5F9",
  },

  dayCountToday: {
    backgroundColor: COLORS.primaryLight,
  },

  dayCountText: {
    fontSize: 10,

    fontWeight: "800",

    color: COLORS.textSecondary,
  },

  dayCountTextToday: {
    color: COLORS.primary,
  },

  emptyDay: {
    minHeight: 56,

    borderRadius: 14,

    borderWidth: 1,

    borderColor: COLORS.border,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "#FFFFFF",
  },

  emptyDayText: {
    marginLeft: 7,

    fontSize: 11,

    color: COLORS.textSecondary,
  },

  scheduleCard: {
    marginBottom: 9,

    padding: 13,

    borderRadius: 16,

    borderWidth: 1,

    borderColor: COLORS.border,

    flexDirection: "row",

    alignItems: "flex-start",

    backgroundColor: "#FFFFFF",
  },

  periodBox: {
    width: 56,

    minHeight: 56,

    paddingVertical: 8,

    borderRadius: 13,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: COLORS.primaryLight,
  },

  periodLabel: {
    fontSize: 8,

    fontWeight: "700",

    color: COLORS.textSecondary,
  },

  periodValue: {
    marginTop: 2,

    fontSize: 14,

    fontWeight: "900",

    color: COLORS.primary,
  },

  scheduleInfo: {
    flex: 1,

    marginLeft: 12,
  },

  subjectName: {
    fontSize: 13,

    lineHeight: 18,

    fontWeight: "800",

    color: COLORS.text,
  },

  infoRow: {
    marginTop: 6,

    flexDirection: "row",

    alignItems: "center",
  },

  infoText: {
    flex: 1,

    marginLeft: 6,

    fontSize: 10,

    color: COLORS.textSecondary,
  },

  roomText: {
    marginLeft: 6,

    fontSize: 10,

    fontWeight: "700",

    color: COLORS.primary,
  },

  noteBox: {
    marginTop: 8,

    padding: 7,

    borderRadius: 9,

    flexDirection: "row",

    alignItems: "flex-start",

    backgroundColor: "#FFFBEB",
  },

  noteText: {
    flex: 1,

    marginLeft: 5,

    fontSize: 9,

    lineHeight: 13,

    color: "#92400E",
  },

  sourceBox: {
    marginTop: 20,

    padding: 11,

    borderRadius: 12,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: COLORS.primaryLight,
  },

  sourceText: {
    marginLeft: 6,

    fontSize: 10,

    fontWeight: "700",

    color: COLORS.primary,
  },
});
