import {
  Activity,
  Building2,
  FileText,
  Flag,
  LockKeyhole,
  MessageCircle,
  MessagesSquare,
  Network,
  Newspaper,
  RefreshCw,
  Send,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  api,
} from "../services/api";

import "./Dashboard.css";

// ============================================================
// TYPES
// ============================================================

type DashboardOverview = {
  students: number;
  onlineStudents: number;
  lockedStudents: number;

  posts: number;
  comments: number;

  messages: number;
  conversations: number;

  clubs: number;
  schoolNews: number;

  acceptedConnections: number;

  reports: {
    pending: number;
    reviewing: number;
    open: number;
  };
};

type DashboardToday = {
  newStudents: number;
  posts: number;
  messages: number;
  reports: number;
  schoolNews: number;
};

type DashboardTrendItem = {
  date: string;
  label: string;

  students: number;
  posts: number;
  messages: number;
};

type DashboardStudent = {
  id: number;
  fullName: string;
  studentId: string;
  email: string;
  avatarUrl: string | null;

  isOnline: boolean;
  isLocked: boolean;

  createdAt: string;
};

type DashboardReport = {
  id: number;
  targetType: "POST" | "COMMENT" | "USER" | string;
  reason: string;
  status:
    | "PENDING"
    | "REVIEWING"
    | "RESOLVED"
    | "DISMISSED"
    | string;
  createdAt: string;

  reporter: {
    id: number;
    fullName: string;
    studentId: string;
  } | null;
};

type DashboardData = {
  overview: DashboardOverview;
  today: DashboardToday;

  trend: DashboardTrendItem[];

  recentStudents: DashboardStudent[];
  recentReports: DashboardReport[];
};

type DashboardResponse = {
  success: boolean;
  generatedAt: string;
  data: DashboardData;
};

// ============================================================
// HELPERS
// ============================================================

function formatNumber(
  value: number,
) {
  return new Intl.NumberFormat(
    "vi-VN",
  ).format(value);
}

function formatDateTime(
  value: string,
) {
  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return "-";
  }

  return date.toLocaleString(
    "vi-VN",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  );
}

function formatShortDate(
  value: string,
) {
  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return "-";
  }

  return date.toLocaleDateString(
    "vi-VN",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    },
  );
}

function getInitials(
  name: string,
) {
  const words =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  if (
    words.length === 0
  ) {
    return "SV";
  }

  if (
    words.length === 1
  ) {
    return words[0]
      .slice(
        0,
        2,
      )
      .toUpperCase();
  }

  return (
    words[0][0] +
    words[
      words.length - 1
    ][0]
  ).toUpperCase();
}
const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:3000/api"
).replace(/\/api\/?$/, "");

function getAvatarUrl(
  avatarUrl: string | null,
) {
  if (!avatarUrl) {
    return null;
  }

  if (
    avatarUrl.startsWith("http://") ||
    avatarUrl.startsWith("https://")
  ) {
    return avatarUrl;
  }

  return `${API_ORIGIN}${
    avatarUrl.startsWith("/")
      ? avatarUrl
      : `/${avatarUrl}`
  }`;
}
function getReportTargetLabel(
  targetType: string,
) {
  switch (
    targetType
  ) {
    case "POST":
      return "Bài viết";

    case "COMMENT":
      return "Bình luận";

    case "USER":
      return "Tài khoản";

    default:
      return targetType;
  }
}

function getReportReasonLabel(
  reason: string,
) {
  switch (reason) {
    case "SPAM":
      return "Spam";

    case "HARASSMENT":
      return "Quấy rối";

    case "OFFENSIVE_CONTENT":
      return "Nội dung phản cảm";

    case "IMPERSONATION":
      return "Mạo danh";

    case "PRIVACY_VIOLATION":
      return "Vi phạm riêng tư";

    case "OTHER":
      return "Khác";

    default:
      return reason;
  }
}

function getReportStatusLabel(
  status: string,
) {
  switch (status) {
    case "PENDING":
      return "Chờ xử lý";

    case "REVIEWING":
      return "Đang xử lý";

    case "RESOLVED":
      return "Đã xử lý";

    case "DISMISSED":
      return "Đã bỏ qua";

    default:
      return status;
  }
}

// ============================================================
// SMALL COMPONENTS
// ============================================================

type KpiCardProps = {
  title: string;
  value: number;

  subtitle: string;

  icon:
    React.ReactNode;

  tone:
    | "blue"
    | "green"
    | "amber"
    | "red"
    | "violet"
    | "cyan";
};

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  tone,
}: KpiCardProps) {
  return (
    <article
      className={`analytics-kpi-card analytics-kpi-${tone}`}
    >
      <div
        className="analytics-kpi-top"
      >
        <div>
          <p
            className="analytics-kpi-title"
          >
            {title}
          </p>

          <p
            className="analytics-kpi-value"
          >
            {formatNumber(
              value,
            )}
          </p>
        </div>

        <div
          className="analytics-kpi-icon"
        >
          {icon}
        </div>
      </div>

      <p
        className="analytics-kpi-subtitle"
      >
        {subtitle}
      </p>
    </article>
  );
}

type TodayCardProps = {
  label: string;
  value: number;
  icon:
    React.ReactNode;
};

function TodayCard({
  label,
  value,
  icon,
}: TodayCardProps) {
  return (
    <div
      className="analytics-today-card"
    >
      <div
        className="analytics-today-icon"
      >
        {icon}
      </div>

      <div>
        <span>
          {label}
        </span>

        <strong>
          {formatNumber(
            value,
          )}
        </strong>
      </div>
    </div>
  );
}

// ============================================================
// PAGE
// ============================================================

export default function Dashboard() {
  const [
    data,
    setData,
  ] =
    useState<
      DashboardData | null
    >(null);

  const [
    generatedAt,
    setGeneratedAt,
  ] =
    useState<string | null>(
      null,
    );

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    refreshing,
    setRefreshing,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState<string | null>(
      null,
    );

  // Ngăn refresh tay và auto-refresh chạy chồng request.
  const requestInFlightRef =
    useRef(false);

  const loadDashboard =
    useCallback(
      async (
        silent = false,
      ) => {
        if (
          requestInFlightRef.current
        ) {
          return;
        }

        requestInFlightRef.current =
          true;

        try {
          if (silent) {
            setRefreshing(
              true,
            );
          } else {
            setLoading(
              true,
            );
          }

          setError(null);

          const response =
            await api.get<DashboardResponse>(
              "/admin/dashboard",
            );

          if (
            !response.data
              .success
          ) {
            throw new Error(
              "Không thể tải Analytics Dashboard.",
            );
          }

          setData(
            response.data
              .data,
          );

          setGeneratedAt(
            response.data
              .generatedAt,
          );
        } catch (
          requestError
        ) {
          console.error(
            "LOAD ADMIN DASHBOARD ERROR:",
            requestError,
          );

          const status =
            (
              requestError as {
                response?: {
                  status?: number;
                };
              }
            ).response?.status;

          // Phiên admin hết hạn / token không còn quyền ADMIN.
          if (
            status === 401 ||
            status === 403
          ) {
            localStorage.removeItem(
              "admin_token",
            );

            localStorage.removeItem(
              "admin_user",
            );

            window.location.replace(
              "/login",
            );

            return;
          }

          setError(
            "Không thể tải dữ liệu Dashboard. Dữ liệu cũ vẫn được giữ lại nếu đã tải trước đó.",
          );
        } finally {
          requestInFlightRef.current =
            false;

          setLoading(
            false,
          );

          setRefreshing(
            false,
          );
        }
      },
      [],
    );

  useEffect(() => {
    void loadDashboard();

    // Auto-refresh 30 giây khi tab đang được nhìn thấy.
    const interval =
      window.setInterval(
        () => {
          if (
            document.visibilityState ===
            "visible"
          ) {
            void loadDashboard(
              true,
            );
          }
        },
        30000,
      );

    // Khi quay lại tab, cập nhật ngay thay vì chờ đủ 30 giây.
    const handleVisibilityChange =
      () => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          void loadDashboard(
            true,
          );
        }
      };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    return () => {
      window.clearInterval(
        interval,
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [
    loadDashboard,
  ]);

  const chartMax = useMemo(() => {
  if (!data || data.trend.length === 0) {
    return {
      students: 1,
      posts: 1,
      messages: 1,
    };
  }

  return {
    students: Math.max(
      1,
      ...data.trend.map(
        (item) => item.students,
      ),
    ),

    posts: Math.max(
      1,
      ...data.trend.map(
        (item) => item.posts,
      ),
    ),

    messages: Math.max(
      1,
      ...data.trend.map(
        (item) => item.messages,
      ),
    ),
  };
}, [data]);

  // ==========================================================
  // LOADING
  // ==========================================================

  if (
    loading &&
    !data
  ) {
    return (
      <div
        className="analytics-state analytics-loading"
      >
        <div
          className="analytics-spinner"
        />

        <p>
          Đang tải dữ liệu
          Analytics...
        </p>
      </div>
    );
  }

  // ==========================================================
  // ERROR
  // ==========================================================

  if (
    error &&
    !data
  ) {
    return (
      <div
        className="analytics-state analytics-error-state"
      >
        <Flag
          size={34}
        />

        <h2>
          Không thể tải
          Dashboard
        </h2>

        <p>
          {error}
        </p>

        <button
          type="button"
          className="analytics-primary-button"
          onClick={() =>
            void loadDashboard()
          }
        >
          <RefreshCw
            size={17}
          />

          Thử lại
        </button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const {
    overview,
    today,
    trend,
    recentStudents,
    recentReports,
  } = data;

  return (
    <div
      className="analytics-page"
    >
      {/* =====================================================
          HEADER
      ====================================================== */}

      <header
        className="analytics-header"
      >
        <div>
          <p
            className="analytics-eyebrow"
          >
            UPT LIFE ADMIN
          </p>

          <h1>
            Analytics
            Dashboard
          </h1>

          <p
            className="analytics-header-description"
          >
            Tổng quan hoạt động
            của hệ thống sinh
            viên UPT Life.
          </p>
        </div>

        <div
          className="analytics-header-actions"
        >
          {generatedAt && (
            <span
              className="analytics-updated-at"
            >
              Cập nhật:{" "}
              {formatDateTime(
                generatedAt,
              )}
            </span>
          )}

          <button
            type="button"
            className="analytics-refresh-button"
            disabled={
              refreshing
            }
            onClick={() =>
              void loadDashboard(
                true,
              )
            }
          >
            <RefreshCw
              size={17}
              className={
                refreshing
                  ? "analytics-spin"
                  : ""
              }
            />

            {refreshing
              ? "Đang cập nhật"
              : "Làm mới"}
          </button>
        </div>
      </header>

      {error && (
        <div
          className="analytics-inline-error"
        >
          {error}
        </div>
      )}

      {/* =====================================================
          KPI
      ====================================================== */}

      <section
        className="analytics-kpi-grid"
      >
        <KpiCard
          title="Sinh viên"
          value={
            overview.students
          }
          subtitle={`${formatNumber(
            overview.onlineStudents,
          )} đang online`}
          icon={
            <Users
              size={23}
            />
          }
          tone="blue"
        />

        <KpiCard
          title="Bài viết"
          value={
            overview.posts
          }
          subtitle={`${formatNumber(
            overview.comments,
          )} bình luận`}
          icon={
            <FileText
              size={23}
            />
          }
          tone="violet"
        />

        <KpiCard
          title="Tin nhắn"
          value={
            overview.messages
          }
          subtitle={`${formatNumber(
            overview.conversations,
          )} cuộc trò chuyện`}
          icon={
            <MessageCircle
              size={23}
            />
          }
          tone="cyan"
        />

        <KpiCard
          title="Report mở"
          value={
            overview.reports
              .open
          }
          subtitle={`${formatNumber(
            overview.reports
              .pending,
          )} chờ • ${formatNumber(
            overview.reports
              .reviewing,
          )} đang xử lý`}
          icon={
            <Flag
              size={23}
            />
          }
          tone="amber"
        />

        <KpiCard
          title="CLB"
          value={
            overview.clubs
          }
          subtitle="Câu lạc bộ trên hệ thống"
          icon={
            <Building2
              size={23}
            />
          }
          tone="green"
        />

        <KpiCard
          title="Kết nối"
          value={
            overview.acceptedConnections
          }
          subtitle="Kết nối sinh viên đã chấp nhận"
          icon={
            <Network
              size={23}
            />
          }
          tone="blue"
        />

        <KpiCard
          title="Tài khoản khóa"
          value={
            overview.lockedStudents
          }
          subtitle="Sinh viên đang bị khóa"
          icon={
            <LockKeyhole
              size={23}
            />
          }
          tone="red"
        />

        <KpiCard
          title="Bản tin UPT"
          value={overview.schoolNews}
          subtitle="Tin đang hiển thị từ website UPT"
          icon={
            <Newspaper
              size={23}
            />
          }
          tone="cyan"
        />
      </section>

      {/* =====================================================
          TODAY
      ====================================================== */}

      <section
        className="analytics-section"
      >
        <div
          className="analytics-section-heading"
        >
          <div>
            <h2>
              Hoạt động hôm
              nay
            </h2>

            <p>
              Số liệu phát sinh
              trong ngày hiện
              tại.
            </p>
          </div>
        </div>

        <div
          className="analytics-today-grid"
        >
          <TodayCard
            label="Sinh viên mới"
            value={
              today.newStudents
            }
            icon={
              <UserPlus
                size={19}
              />
            }
          />

          <TodayCard
            label="Bài viết mới"
            value={
              today.posts
            }
            icon={
              <FileText
                size={19}
              />
            }
          />

          <TodayCard
            label="Tin nhắn"
            value={
              today.messages
            }
            icon={
              <Send
                size={19}
              />
            }
          />

          <TodayCard
            label="Report mới"
            value={
              today.reports
            }
            icon={
              <Flag
                size={19}
              />
            }
          />

          <TodayCard
            label="Bản tin UPT"
            value={today.schoolNews}
            icon={
              <Newspaper
                size={19}
              />
            }
          />
        </div>
      </section>

      {/* =====================================================
          TREND
      ====================================================== */}

      <section
        className="analytics-panel analytics-chart-panel"
      >
        <div
          className="analytics-panel-header"
        >
          <div>
            <h2>
              Xu hướng 7 ngày
            </h2>

            <p>
              Sinh viên mới, bài
              viết và tin nhắn
              theo ngày.
            </p>
          </div>

          <div
            className="analytics-chart-legend"
          >
            <span>
              <i
                className="analytics-legend-dot analytics-student-dot"
              />
              Sinh viên
            </span>

            <span>
              <i
                className="analytics-legend-dot analytics-post-dot"
              />
              Bài viết
            </span>

            <span>
              <i
                className="analytics-legend-dot analytics-message-dot"
              />
              Tin nhắn
            </span>
          </div>
        </div>

        <div
          className="analytics-chart"
        >
          {trend.map(
            (item) => (
              <div
                className="analytics-chart-column"
                key={
                  item.date
                }
              >
                <div
                  className="analytics-chart-bars"
                >
                  <div
                    className="analytics-bar-wrap"
                    title={`Sinh viên: ${item.students}`}
                  >
                    <span
                      className="analytics-bar-value"
                    >
                      {
                        item.students
                      }
                    </span>

                    <div
                      className="analytics-bar analytics-student-bar"
                      style={{
                        height: `${Math.max(
                          item.students >
                            0
                            ? 8
                            : 0,
                          (item.students / chartMax.students) * 130,
                        )}px`,
                      }}
                    />
                  </div>

                  <div
                    className="analytics-bar-wrap"
                    title={`Bài viết: ${item.posts}`}
                  >
                    <span
                      className="analytics-bar-value"
                    >
                      {
                        item.posts
                      }
                    </span>

                    <div
                      className="analytics-bar analytics-post-bar"
                      style={{
                        height: `${Math.max(
                          item.posts >
                            0
                            ? 8
                            : 0,
                          (item.posts / chartMax.posts) * 130,
                        )}px`,
                      }}
                    />
                  </div>

                  <div
                    className="analytics-bar-wrap"
                    title={`Tin nhắn: ${item.messages}`}
                  >
                    <span
                      className="analytics-bar-value"
                    >
                      {
                        item.messages
                      }
                    </span>

                    <div
                      className="analytics-bar analytics-message-bar"
                      style={{
                        height: `${Math.max(
                          item.messages >
                            0
                            ? 8
                            : 0,
                          (item.messages / chartMax.messages) * 130,
                        )}px`,
                      }}
                    />
                  </div>
                </div>

                <span
                  className="analytics-chart-label"
                >
                  {item.label}
                </span>
              </div>
            ),
          )}
        </div>
      </section>

      {/* =====================================================
          BOTTOM GRID
      ====================================================== */}

      <div
        className="analytics-bottom-grid"
      >
        {/* RECENT STUDENTS */}

        <section
          className="analytics-panel"
        >
          <div
            className="analytics-panel-header"
          >
            <div>
              <h2>
                Sinh viên mới
              </h2>

              <p>
                5 tài khoản sinh
                viên tạo gần
                nhất.
              </p>
            </div>

            <Users
              size={21}
            />
          </div>

          <div
            className="analytics-list"
          >
            {recentStudents.length ===
            0 ? (
              <div
                className="analytics-empty"
              >
                Chưa có sinh viên.
              </div>
            ) : (
              recentStudents.map(
                (
                  student,
                ) => (
                  <div
                    key={
                      student.id
                    }
                    className="analytics-student-row"
                  >
                    <div className="analytics-avatar">
                      {student.avatarUrl ? (
                        <img
                          src={getAvatarUrl(student.avatarUrl) ?? ""}
                          alt={student.fullName}
                          className="analytics-avatar-image"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <span>
                          {getInitials(student.fullName)}
                        </span>
                      )}

                      {student.isOnline &&
                        !student.isLocked && (
                          <span className="analytics-online-dot" />
                        )}
                    </div>

                    <div
                      className="analytics-list-main"
                    >
                      <div
                        className="analytics-list-title-row"
                      >
                        <strong>
                          {
                            student.fullName
                          }
                        </strong>

                        {student.isLocked ? (
                          <span
                            className="analytics-badge analytics-badge-locked"
                          >
                            Khóa
                          </span>
                        ) : student.isOnline ? (
                          <span
                            className="analytics-badge analytics-badge-online"
                          >
                            Online
                          </span>
                        ) : null}
                      </div>

                      <span>
                        {
                          student.studentId
                        }{" "}
                        •{" "}
                        {
                          student.email
                        }
                      </span>

                      <small>
                        Tham gia{" "}
                        {formatShortDate(
                          student.createdAt,
                        )}
                      </small>
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </section>

        {/* RECENT REPORTS */}

        <section
          className="analytics-panel"
        >
          <div
            className="analytics-panel-header"
          >
            <div>
              <h2>
                Report gần đây
              </h2>

              <p>
                5 báo cáo mới
                nhất trên hệ
                thống.
              </p>
            </div>

            <Flag
              size={21}
            />
          </div>

          <div
            className="analytics-list"
          >
            {recentReports.length ===
            0 ? (
              <div
                className="analytics-empty"
              >
                Chưa có report.
              </div>
            ) : (
              recentReports.map(
                (
                  report,
                ) => (
                  <div
                    className="analytics-report-row"
                    key={
                      report.id
                    }
                  >
                    <div
                      className={`analytics-report-icon analytics-report-${report.status.toLowerCase()}`}
                    >
                      <Flag
                        size={17}
                      />
                    </div>

                    <div
                      className="analytics-list-main"
                    >
                      <div
                        className="analytics-list-title-row"
                      >
                        <strong>
                          Report #
                          {
                            report.id
                          }{" "}
                          •{" "}
                          {getReportTargetLabel(
                            report.targetType,
                          )}
                        </strong>

                        <span
                          className={`analytics-status analytics-status-${report.status.toLowerCase()}`}
                        >
                          {getReportStatusLabel(
                            report.status,
                          )}
                        </span>
                      </div>

                      <span>
                        {getReportReasonLabel(
                          report.reason,
                        )}
                      </span>

                      <small>
                        Người báo cáo:{" "}
                        {report.reporter?.fullName ?? "Tài khoản đã xóa"} •{" "}
                        {formatDateTime(report.createdAt)}
                      </small>
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </section>
      </div>

      {/* =====================================================
          SYSTEM SUMMARY
      ====================================================== */}

      <section
        className="analytics-panel analytics-system-summary"
      >
        <div
          className="analytics-panel-header"
        >
          <div>
            <h2>
              Tóm tắt hệ thống
            </h2>

            <p>
              Một số chỉ số hỗ
              trợ theo dõi vận
              hành.
            </p>
          </div>

          <Activity
            size={21}
          />
        </div>

        <div
          className="analytics-summary-grid"
        >
          <div>
            <MessagesSquare
              size={19}
            />

            <span>
              Cuộc trò chuyện
            </span>

            <strong>
              {formatNumber(
                overview.conversations,
              )}
            </strong>
          </div>

          <div>
            <MessageCircle
              size={19}
            />

            <span>
              Bình luận
            </span>

            <strong>
              {formatNumber(
                overview.comments,
              )}
            </strong>
          </div>

          <div>
            <UserCheck
              size={19}
            />

            <span>
              Kết nối
            </span>

            <strong>
              {formatNumber(
                overview.acceptedConnections,
              )}
            </strong>
          </div>

          <div>
            <Building2
              size={19}
            />

            <span>
              Câu lạc bộ
            </span>

            <strong>
              {formatNumber(
                overview.clubs,
              )}
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
