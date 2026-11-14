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

// UPT Life · Campus Hub — bộ màu thống nhất trên các màn hình.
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
};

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
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
          <View style={styles.loadingScreen}>
            <View style={styles.loadingIcon}>
              <Ionicons name="calendar-outline" size={27} color={UPT.navy} />
            </View>
            <ActivityIndicator size="large" color={UPT.jade} />
            <Text style={styles.loadingText}>Đang tải thời khóa biểu...</Text>
          </View>
        </SafeAreaView>
      </>
    );
  }

  const isCurrentWeek = isSameDate(weekStart, getMonday(new Date()));

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.screen}>
          {/* Thanh đầu trang Campus Hub, tránh dùng lớp phủ che nội dung trên Android. */}
          <View style={styles.header}>
            <View style={styles.headerMain}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => router.back()}
                activeOpacity={0.75}
                accessibilityLabel="Quay lại"
              >
                <Ionicons name="arrow-back" size={21} color={UPT.white} />
              </TouchableOpacity>

              <View style={styles.headerCopy}>
                <View style={styles.brandRow}>
                  <View style={styles.brandDot} />
                  <Text style={styles.brandLabel}>UPT LIFE / CAMPUS HUB</Text>
                </View>
                <Text style={styles.headerTitle}>Thời khóa biểu</Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {timetableData.semester || "Lịch học của sinh viên UPT"}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.refreshButton,
                  refreshing && styles.buttonDisabled,
                ]}
                onPress={() => void handleRefresh()}
                disabled={refreshing || !selectedClass}
                activeOpacity={0.75}
                accessibilityLabel="Làm mới thời khóa biểu"
              >
                {refreshing ? (
                  <ActivityIndicator color={UPT.navy} size="small" />
                ) : (
                  <Ionicons name="refresh-outline" size={21} color={UPT.navy} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void handleRefresh()}
                tintColor={UPT.jade}
                colors={[UPT.jade]}
              />
            }
          >
            {!!error && (
              <View style={styles.errorBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={20}
                  color="#996C22"
                />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Lớp học hiện tại. */}
            <View style={styles.classCard}>
              <View style={styles.classHeaderRow}>
                <View style={styles.classIcon}>
                  <Ionicons name="school-outline" size={23} color={UPT.jade} />
                </View>
                <View style={styles.classDetails}>
                  <Text style={styles.classEyebrow}>LỚP ĐANG XEM</Text>
                  <Text style={styles.className} numberOfLines={1}>
                    {selectedClass || "Chưa chọn lớp"}
                  </Text>
                </View>
                <View style={styles.classCount}>
                  <Text style={styles.classCountNumber}>
                    {weekSessionCount}
                  </Text>
                  <Text style={styles.classCountCaption}>BUỔI / TUẦN</Text>
                </View>
              </View>
              <View style={styles.classDivider} />
              <View style={styles.classFoot}>
                <Ionicons
                  name="calendar-clear-outline"
                  size={14}
                  color={UPT.jade}
                />
                <Text style={styles.classFootText} numberOfLines={1}>
                  {timetableData.semester || "Lịch học đang được cập nhật"}
                </Text>
              </View>
            </View>

            {/* Tìm và chuyển lớp: giữ nguyên getTimetable(className). */}
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Tìm lớp học</Text>
              <Text style={styles.sectionHint}>Tra cứu lớp khác</Text>
            </View>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={20} color={UPT.jade} />
              <TextInput
                style={styles.searchInput}
                value={classSearch}
                onChangeText={setClassSearch}
                placeholder="Tìm mã lớp, VD: K15THO1"
                placeholderTextColor={UPT.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="search"
              />
              {!!classSearch && (
                <TouchableOpacity
                  style={styles.clearSearch}
                  onPress={() => setClassSearch("")}
                  accessibilityLabel="Xóa tìm kiếm lớp"
                >
                  <Ionicons name="close-circle" size={20} color={UPT.muted} />
                </TouchableOpacity>
              )}
            </View>

            {!!classSearch && (
              <View style={styles.classResults}>
                {visibleClasses.slice(0, 8).map((className) => (
                  <TouchableOpacity
                    key={className}
                    style={styles.classResultRow}
                    activeOpacity={0.7}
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
                    <View style={styles.resultIcon}>
                      <Ionicons
                        name="people-outline"
                        size={17}
                        color={UPT.navy}
                      />
                    </View>
                    <Text style={styles.classResultText}>{className}</Text>
                    {className === selectedClass ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={19}
                        color={UPT.jade}
                      />
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={UPT.muted}
                      />
                    )}
                  </TouchableOpacity>
                ))}
                {visibleClasses.length === 0 && (
                  <View style={styles.noClassRow}>
                    <Ionicons
                      name="search-outline"
                      size={19}
                      color={UPT.muted}
                    />
                    <Text style={styles.noClassText}>
                      Không tìm thấy lớp phù hợp
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Điều hướng tuần. */}
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Lịch học trong tuần</Text>
              <View style={styles.smallCountPill}>
                <Text style={styles.smallCountText}>
                  {weekSessionCount} buổi
                </Text>
              </View>
            </View>
            <View style={styles.weekCard}>
              <View style={styles.weekNav}>
                <TouchableOpacity
                  style={styles.weekArrow}
                  onPress={previousWeek}
                  accessibilityLabel="Tuần trước"
                >
                  <Ionicons name="chevron-back" size={20} color={UPT.navy} />
                </TouchableOpacity>
                <View style={styles.weekTitleBox}>
                  <Text style={styles.weekEyebrow}>TUẦN HỌC</Text>
                  <Text style={styles.weekRange} numberOfLines={1}>
                    {formatDate(weekStart)} – {formatFullDate(weekEnd)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.weekArrow}
                  onPress={nextWeek}
                  accessibilityLabel="Tuần sau"
                >
                  <Ionicons name="chevron-forward" size={20} color={UPT.navy} />
                </TouchableOpacity>
              </View>

              <View style={styles.weekLine} />
              <View style={styles.weekOverview}>
                {weekDays.map((day) => {
                  const today = isSameDate(day.date, new Date());
                  const count = weekSchedule[day.dayNumber]?.length ?? 0;
                  return (
                    <View
                      key={day.dayNumber}
                      style={[styles.dayMini, today && styles.dayMiniToday]}
                    >
                      <Text
                        style={[
                          styles.dayMiniLabel,
                          today && styles.dayMiniLabelToday,
                        ]}
                      >
                        T{day.dayNumber}
                      </Text>
                      <Text
                        style={[
                          styles.dayMiniDate,
                          today && styles.dayMiniDateToday,
                        ]}
                      >
                        {day.date.getDate()}
                      </Text>
                      <View
                        style={[
                          styles.dayMiniDot,
                          count > 0 && styles.dayMiniDotActive,
                        ]}
                      />
                    </View>
                  );
                })}
              </View>
              {!isCurrentWeek && (
                <TouchableOpacity
                  style={styles.thisWeekButton}
                  onPress={goCurrentWeek}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={15}
                    color={UPT.jade}
                  />
                  <Text style={styles.thisWeekText}>Về tuần hiện tại</Text>
                </TouchableOpacity>
              )}
            </View>

            {!selectedClass ? (
              <View style={styles.emptyClassCard}>
                <View style={styles.emptyClassIcon}>
                  <Ionicons name="school-outline" size={27} color={UPT.navy} />
                </View>
                <Text style={styles.emptyClassTitle}>
                  Chưa có lớp để hiển thị
                </Text>
                <Text style={styles.emptyClassText}>
                  Hãy cập nhật thông tin lớp trong hồ sơ hoặc tìm mã lớp phía
                  trên.
                </Text>
              </View>
            ) : (
              weekDays.map((day) => {
                const schedules = weekSchedule[day.dayNumber] || [];
                const today = isSameDate(day.date, new Date());

                return (
                  <View key={day.dayNumber} style={styles.daySection}>
                    <View style={styles.dayHeading}>
                      <View
                        style={[
                          styles.dayNumberBox,
                          today && styles.dayNumberBoxToday,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayNumberText,
                            today && styles.dayNumberTextToday,
                          ]}
                        >
                          {day.date.getDate()}
                        </Text>
                        <Text
                          style={[
                            styles.dayMonthText,
                            today && styles.dayMonthTextToday,
                          ]}
                        >
                          TH {day.date.getMonth() + 1}
                        </Text>
                      </View>
                      <View style={styles.dayTextBlock}>
                        <View style={styles.dayTitleRow}>
                          <Text style={styles.dayTitle}>{day.label}</Text>
                          {today && (
                            <View style={styles.todayBadge}>
                              <Text style={styles.todayBadgeText}>HÔM NAY</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.daySubtitle}>
                          {formatFullDate(day.date)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.dayCount,
                          schedules.length > 0 && styles.dayCountActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayCountText,
                            schedules.length > 0 && styles.dayCountTextActive,
                          ]}
                        >
                          {schedules.length} buổi
                        </Text>
                      </View>
                    </View>

                    {schedules.length === 0 ? (
                      <View style={styles.emptyDay}>
                        <Ionicons
                          name="cafe-outline"
                          size={18}
                          color={UPT.muted}
                        />
                        <Text style={styles.emptyDayText}>
                          Không có lịch học
                        </Text>
                      </View>
                    ) : (
                      schedules.map((item, index) => (
                        <View
                          key={`${item.subject.subjectName}-${item.session.periods}-${index}`}
                          style={styles.scheduleCard}
                        >
                          <View style={styles.periodBox}>
                            <Text style={styles.periodLabel}>TIẾT HỌC</Text>
                            <Text
                              style={styles.periodValue}
                              numberOfLines={2}
                              adjustsFontSizeToFit
                              minimumFontScale={0.75}
                            >
                              {item.session.periods}
                            </Text>
                          </View>
                          <View style={styles.scheduleBody}>
                            <Text style={styles.subjectName}>
                              {item.subject.subjectName}
                            </Text>
                            {!!item.subject.lecturer && (
                              <View style={styles.detailRow}>
                                <Ionicons
                                  name="person-outline"
                                  size={15}
                                  color={UPT.muted}
                                />
                                <Text
                                  style={styles.detailText}
                                  numberOfLines={2}
                                >
                                  {item.subject.lecturer}
                                </Text>
                              </View>
                            )}
                            <View style={styles.roomRow}>
                              <Ionicons
                                name="location-outline"
                                size={15}
                                color={UPT.jade}
                              />
                              <Text style={styles.roomText} numberOfLines={2}>
                                {item.session.room
                                  ? `Phòng ${item.session.room}`
                                  : "Chưa có phòng"}
                              </Text>
                            </View>
                            {!!item.subject.note && (
                              <View style={styles.noteBox}>
                                <Ionicons
                                  name="information-circle-outline"
                                  size={15}
                                  color="#996C22"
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
              })
            )}

            <View style={styles.sourceFooter}>
              <Ionicons name="cloud-done-outline" size={17} color={UPT.jade} />
              <Text style={styles.sourceText}>
                Dữ liệu thời khóa biểu từ Phòng Đào tạo UPT
              </Text>
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: UPT.navy },
  screen: { flex: 1, backgroundColor: UPT.paper },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 15, paddingTop: 15, paddingBottom: 42 },

  header: {
    backgroundColor: UPT.navy,
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 17,
  },
  headerMain: { flexDirection: "row", alignItems: "center" },
  backButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: UPT.navySoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  brandRow: { flexDirection: "row", alignItems: "center", marginBottom: 5 },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: UPT.gold,
    marginRight: 6,
  },
  brandLabel: {
    fontSize: 9,
    color: UPT.mint,
    letterSpacing: 1,
    fontWeight: "800",
  },
  headerTitle: {
    fontSize: 21,
    lineHeight: 27,
    color: UPT.white,
    fontWeight: "900",
  },
  headerSubtitle: { fontSize: 11, color: "#D2E6E7", marginTop: 3 },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    marginLeft: 8,
    backgroundColor: UPT.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: { opacity: 0.6 },

  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.paper,
    padding: 24,
  },
  loadingIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  loadingText: { fontSize: 13, color: UPT.muted, marginTop: 12 },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFF5D9",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 13,
    marginBottom: 13,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: "#876022",
    marginLeft: 8,
  },

  classCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 19,
    padding: 14,
  },
  classHeaderRow: { flexDirection: "row", alignItems: "center" },
  classIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    marginRight: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E4F4EE",
  },
  classDetails: { flex: 1, minWidth: 0 },
  classEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: UPT.jade,
    letterSpacing: 0.5,
  },
  className: { fontSize: 20, fontWeight: "900", color: UPT.ink, marginTop: 3 },
  classCount: {
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: UPT.mint,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginLeft: 8,
  },
  classCountNumber: { color: UPT.navy, fontSize: 19, fontWeight: "900" },
  classCountCaption: {
    color: UPT.navy,
    fontSize: 8,
    fontWeight: "800",
    marginTop: 1,
  },
  classDivider: { height: 1, backgroundColor: UPT.border, marginVertical: 12 },
  classFoot: { flexDirection: "row", alignItems: "center" },
  classFootText: { flex: 1, color: UPT.muted, fontSize: 11, marginLeft: 7 },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 9,
  },
  sectionTitle: { color: UPT.ink, fontSize: 15, fontWeight: "900" },
  sectionHint: { color: UPT.muted, fontSize: 11 },
  searchBox: {
    height: 47,
    borderRadius: 14,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: UPT.ink,
    marginHorizontal: 10,
    paddingVertical: 5,
  },
  clearSearch: { padding: 4 },
  classResults: {
    marginTop: 6,
    borderRadius: 14,
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    overflow: "hidden",
  },
  classResultRow: {
    minHeight: 49,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: UPT.border,
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  classResultText: { flex: 1, fontSize: 13, fontWeight: "700", color: UPT.ink },
  noClassRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 17,
  },
  noClassText: { fontSize: 12, color: UPT.muted, marginLeft: 8 },

  smallCountPill: {
    backgroundColor: UPT.mint,
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  smallCountText: { color: UPT.jade, fontSize: 10, fontWeight: "800" },
  weekCard: {
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingTop: 13,
    paddingBottom: 12,
  },
  weekNav: { flexDirection: "row", alignItems: "center" },
  weekArrow: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: UPT.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  weekTitleBox: {
    flex: 1,
    alignItems: "center",
    minWidth: 0,
    paddingHorizontal: 4,
  },
  weekEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: UPT.jade,
  },
  weekRange: { fontSize: 12, fontWeight: "800", color: UPT.ink, marginTop: 4 },
  weekLine: {
    height: 1,
    backgroundColor: UPT.border,
    marginTop: 13,
    marginBottom: 12,
  },
  weekOverview: { flexDirection: "row", justifyContent: "space-between" },
  dayMini: {
    flex: 1,
    borderRadius: 11,
    alignItems: "center",
    paddingVertical: 7,
    marginHorizontal: 2,
  },
  dayMiniToday: { backgroundColor: UPT.navy },
  dayMiniLabel: { fontSize: 10, fontWeight: "700", color: UPT.muted },
  dayMiniLabelToday: { color: "#D2E6E7" },
  dayMiniDate: {
    fontSize: 15,
    fontWeight: "900",
    marginTop: 3,
    color: UPT.ink,
  },
  dayMiniDateToday: { color: UPT.white },
  dayMiniDot: {
    width: 5,
    height: 5,
    marginTop: 6,
    borderRadius: 3,
    backgroundColor: "#D3DADD",
  },
  dayMiniDotActive: { backgroundColor: UPT.gold },
  thisWeekButton: {
    marginTop: 12,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: "#E4F4EE",
    flexDirection: "row",
    alignItems: "center",
  },
  thisWeekText: {
    color: UPT.jade,
    fontSize: 11,
    fontWeight: "800",
    marginLeft: 6,
  },

  emptyClassCard: {
    backgroundColor: UPT.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UPT.border,
    alignItems: "center",
    marginTop: 16,
    paddingVertical: 31,
    paddingHorizontal: 25,
  },
  emptyClassIcon: {
    width: 57,
    height: 57,
    borderRadius: 18,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyClassTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: UPT.ink,
    marginTop: 12,
  },
  emptyClassText: {
    fontSize: 12,
    color: UPT.muted,
    marginTop: 6,
    textAlign: "center",
    lineHeight: 18,
  },

  daySection: { marginTop: 22 },
  dayHeading: { flexDirection: "row", alignItems: "center", marginBottom: 9 },
  dayNumberBox: {
    width: 43,
    height: 49,
    borderRadius: 13,
    backgroundColor: UPT.mint,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  dayNumberBoxToday: { backgroundColor: UPT.navy },
  dayNumberText: { fontSize: 17, fontWeight: "900", color: UPT.navy },
  dayNumberTextToday: { color: UPT.white },
  dayMonthText: { fontSize: 8, fontWeight: "800", color: UPT.jade },
  dayMonthTextToday: { color: UPT.gold },
  dayTextBlock: { flex: 1, minWidth: 0 },
  dayTitleRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  dayTitle: { fontSize: 15, fontWeight: "900", color: UPT.ink },
  todayBadge: {
    backgroundColor: "#FFF5D9",
    marginLeft: 8,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  todayBadgeText: { fontSize: 9, color: "#90681D", fontWeight: "800" },
  daySubtitle: { fontSize: 11, color: UPT.muted, marginTop: 3 },
  dayCount: {
    backgroundColor: UPT.mist,
    borderRadius: 13,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  dayCountActive: { backgroundColor: "#E4F4EE" },
  dayCountText: { fontSize: 10, color: UPT.muted, fontWeight: "800" },
  dayCountTextActive: { color: UPT.jade },
  emptyDay: {
    height: 52,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: UPT.white,
    borderWidth: 1,
    borderColor: UPT.border,
  },
  emptyDayText: { color: UPT.muted, fontSize: 11, marginLeft: 8 },
  scheduleCard: {
    backgroundColor: UPT.white,
    borderRadius: 15,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: UPT.border,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  periodBox: {
    width: 65,
    minHeight: 65,
    borderRadius: 12,
    backgroundColor: UPT.mint,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  periodLabel: { fontSize: 9, color: UPT.jade, fontWeight: "800" },
  periodValue: {
    color: UPT.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 4,
    textAlign: "center",
  },
  scheduleBody: { flex: 1, minWidth: 0, marginLeft: 12 },
  subjectName: {
    color: UPT.ink,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
  },
  detailRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 7 },
  detailText: {
    flex: 1,
    fontSize: 11,
    color: UPT.muted,
    lineHeight: 16,
    marginLeft: 7,
  },
  roomRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 8,
    backgroundColor: "#E4F4EE",
    borderRadius: 9,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  roomText: {
    color: UPT.jade,
    fontSize: 11,
    fontWeight: "800",
    marginLeft: 5,
    flexShrink: 1,
  },
  noteBox: {
    marginTop: 9,
    padding: 9,
    borderRadius: 10,
    backgroundColor: "#FFF5D9",
    flexDirection: "row",
    alignItems: "flex-start",
  },
  noteText: {
    flex: 1,
    marginLeft: 6,
    fontSize: 11,
    lineHeight: 16,
    color: "#876022",
  },
  sourceFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
    backgroundColor: "#E4F4EE",
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  sourceText: {
    flexShrink: 1,
    color: UPT.jade,
    fontSize: 10,
    fontWeight: "800",
    marginLeft: 7,
    textAlign: "center",
  },
});
