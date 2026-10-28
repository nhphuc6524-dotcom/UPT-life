import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Bell,
  BellDot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreHorizontal,
  RefreshCw,
  School,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { api } from "../services/api";

import "./Notifications.css";

type NotificationType =
  | "LIKE"
  | "COMMENT"
  | "CONNECTION"
  | "MESSAGE"
  | "EVENT"
  | "SCHOOL";

type NotificationUser = {
  id: number;
  fullName: string;
  studentId: string;
  email: string;

  avatarUrl:
    | string
    | null;

  major?:
    | string
    | null;

  className?:
    | string
    | null;
};

type Notification = {
  id: number;

  type:
    NotificationType;

  title: string;
  message: string;

  receiverId: number;

  creatorId:
    | number
    | null;

  targetId:
    | number
    | null;

  isRead: boolean;

  createdAt: string;

  receiver:
    NotificationUser;

  creator:
    | NotificationUser
    | null;
};

type NotificationsResponse = {
  success: boolean;

  data: Notification[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  summary: {
    total: number;
    unread: number;
    read: number;
    school: number;
  };
};

const PAGE_SIZE = 15;

const API_ORIGIN = String(
  api.defaults.baseURL ||
    "http://localhost:3000/api",
)
  .replace(
    /\/api\/?$/,
    "",
  )
  .replace(
    /\/$/,
    "",
  );

function getAssetUrl(
  value:
    | string
    | null
    | undefined,
) {
  if (!value) {
    return null;
  }

  if (
    value.startsWith(
      "http://",
    ) ||
    value.startsWith(
      "https://",
    ) ||
    value.startsWith(
      "data:",
    )
  ) {
    return value;
  }

  return `${API_ORIGIN}${
    value.startsWith("/")
      ? value
      : `/${value}`
  }`;
}

function formatDateTime(
  value:
    | string
    | null
    | undefined,
) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return "—";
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

function getTypeLabel(
  type:
    NotificationType,
) {
  switch (type) {
    case "LIKE":
      return "Lượt thích";

    case "COMMENT":
      return "Bình luận";

    case "CONNECTION":
      return "Kết nối";

    case "MESSAGE":
      return "Tin nhắn";

    case "EVENT":
      return "Sự kiện";

    case "SCHOOL":
      return "Nhà trường";

    default:
      return type;
  }
}

function handleUnauthorized(
  error: any,
) {
  const status =
    error?.response?.status;

  if (
    status !== 401 &&
    status !== 403
  ) {
    return false;
  }

  localStorage.removeItem(
    "admin_token",
  );

  localStorage.removeItem(
    "admin_user",
  );

  window.location.replace(
    "/login",
  );

  return true;
}

function UserAvatar({
  user,
}: {
  user:
    NotificationUser;
}) {
  const [
    failed,
    setFailed,
  ] =
    useState(false);

  const avatar =
    getAssetUrl(
      user.avatarUrl,
    );

  return (
    <div className="notifications-avatar">
      {avatar &&
      !failed ? (
        <img
          src={avatar}
          alt={
            user.fullName
          }
          onError={() =>
            setFailed(true)
          }
        />
      ) : (
        <span>
          {user.fullName
            ?.trim()
            .slice(0, 1)
            .toUpperCase() ||
            "U"}
        </span>
      )}
    </div>
  );
}

export default function Notifications() {
  const [
    notifications,
    setNotifications,
  ] =
    useState<
      Notification[]
    >([]);

  const [
    q,
    setQ,
  ] =
    useState("");

  const [
    debouncedQ,
    setDebouncedQ,
  ] =
    useState("");

  const [
    type,
    setType,
  ] =
    useState<
      NotificationType | ""
    >("");

  const [
    read,
    setRead,
  ] =
    useState<
      "all" | "read" | "unread"
    >("all");

  const [
    page,
    setPage,
  ] =
    useState(1);

  const [
    pagination,
    setPagination,
  ] =
    useState({
      page: 1,
      limit: PAGE_SIZE,
      total: 0,
      totalPages: 1,
    });

  const [
    summary,
    setSummary,
  ] =
    useState({
      total: 0,
      unread: 0,
      read: 0,
      school: 0,
    });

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
    useState("");

  const [
    processingId,
    setProcessingId,
  ] =
    useState<
      number | null
    >(null);

  const [
    selectedNotification,
    setSelectedNotification,
  ] =
    useState<
      Notification | null
    >(null);

  useEffect(() => {
    const timer =
      window.setTimeout(
        () => {
          setPage(1);

          setDebouncedQ(
            q.trim(),
          );
        },
        350,
      );

    return () =>
      window.clearTimeout(
        timer,
      );
  }, [
    q,
  ]);

  const load =
    useCallback(
      async (
        showLoading = true,
      ) => {
        if (showLoading) {
          setLoading(
            true,
          );
        } else {
          setRefreshing(
            true,
          );
        }

        setError("");

        try {
          const response =
            await api.get<NotificationsResponse>(
              "/admin/notifications",
              {
                params: {
                  q:
                    debouncedQ ||
                    undefined,

                  type:
                    type ||
                    undefined,

                  read,

                  page,

                  limit:
                    PAGE_SIZE,
                },
              },
            );

          const list =
            Array.isArray(
              response.data
                ?.data,
            )
              ? response.data
                  .data
              : [];

          setNotifications(
            list,
          );

          setPagination(
            response.data
              ?.pagination || {
              page,
              limit:
                PAGE_SIZE,
              total:
                list.length,
              totalPages:
                1,
            },
          );

          setSummary(
            response.data
              ?.summary || {
              total: 0,
              unread: 0,
              read: 0,
              school: 0,
            },
          );
        } catch (
          requestError: any
        ) {
          if (
            handleUnauthorized(
              requestError,
            )
          ) {
            return;
          }

          console.error(
            "Notifications API error:",
            requestError,
          );

          setNotifications([]);

          setError(
            requestError
              ?.response?.data
              ?.message ||
              "Không thể tải danh sách thông báo.",
          );
        } finally {
          setLoading(
            false,
          );

          setRefreshing(
            false,
          );
        }
      },
      [
        debouncedQ,
        type,
        read,
        page,
      ],
    );

  useEffect(() => {
    void load();

    const interval =
      window.setInterval(
        () => {
          if (
            document.visibilityState ===
            "visible"
          ) {
            void load(
              false,
            );
          }
        },
        30000,
      );

    return () =>
      window.clearInterval(
        interval,
      );
  }, [
    load,
  ]);

  function changeType(
    value:
      NotificationType | "",
  ) {
    setType(value);
    setPage(1);
  }

  function changeRead(
    value:
      "all"
      | "read"
      | "unread",
  ) {
    setRead(value);
    setPage(1);
  }

  async function remove(
    notification:
      Notification,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        `Xóa vĩnh viễn thông báo "${notification.title}" của ${notification.receiver.fullName}?\n\nThông báo sẽ biến mất khỏi tài khoản người nhận.`,
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        notification.id,
      );

      const response =
        await api.delete(
          `/admin/notifications/${notification.id}`,
        );

      window.alert(
        response.data
          ?.message ||
          "Đã xóa thông báo.",
      );

      setSelectedNotification(
        null,
      );

      if (
        notifications.length ===
          1 &&
        page > 1
      ) {
        setPage(
          (current) =>
            Math.max(
              1,
              current - 1,
            ),
        );
      } else {
        await load(
          false,
        );
      }
    } catch (
      requestError: any
    ) {
      if (
        handleUnauthorized(
          requestError,
        )
      ) {
        return;
      }

      console.error(
        "Delete notification error:",
        requestError,
      );

      window.alert(
        requestError
          ?.response?.data
          ?.message ||
          "Không thể xóa thông báo.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  return (
    <div className="notifications-page">
      <div className="notifications-heading">
        <div>
          <span className="notifications-eyebrow">
            UPT LIFE • ADMIN
          </span>

          <h2>
            Quản lý thông báo
          </h2>

          <p>
            Theo dõi thông báo được gửi đến sinh viên trên UPT Life.
          </p>
        </div>

        <button
          type="button"
          className="notifications-refresh"
          disabled={
            refreshing
          }
          onClick={() =>
            void load(false)
          }
        >
          <RefreshCw
            size={17}
            className={
              refreshing
                ? "notifications-spin"
                : ""
            }
          />

          {refreshing
            ? "Đang làm mới"
            : "Làm mới"}
        </button>
      </div>

      <div className="notifications-stats">
        <div className="notifications-stat total">
          <Bell size={20} />

          <div>
            <span>
              Tổng thông báo
            </span>

            <strong>
              {summary.total}
            </strong>
          </div>
        </div>

        <div className="notifications-stat unread">
          <BellDot size={20} />

          <div>
            <span>
              Chưa đọc
            </span>

            <strong>
              {summary.unread}
            </strong>
          </div>
        </div>

        <div className="notifications-stat read">
          <CheckCircle2 size={20} />

          <div>
            <span>
              Đã đọc
            </span>

            <strong>
              {summary.read}
            </strong>
          </div>
        </div>

        <div className="notifications-stat school">
          <School size={20} />

          <div>
            <span>
              Nhà trường
            </span>

            <strong>
              {summary.school}
            </strong>
          </div>
        </div>
      </div>

      {error && (
        <div className="notifications-error">
          {error}
        </div>
      )}

      <section className="notifications-panel">
        <div className="notifications-toolbar">
          <div className="notifications-search">
            <Search size={18} />

            <input
              value={q}
              onChange={(
                event,
              ) =>
                setQ(
                  event.target
                    .value,
                )
              }
              placeholder="Tìm tiêu đề, nội dung, tên, MSSV hoặc email..."
            />

            {q && (
              <button
                type="button"
                onClick={() =>
                  setQ("")
                }
                aria-label="Xóa tìm kiếm"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="notifications-filters">
            <select
              value={
                type
              }
              onChange={(
                event,
              ) =>
                changeType(
                  event.target
                    .value as
                    NotificationType
                    | "",
                )
              }
            >
              <option value="">
                Tất cả loại
              </option>

              <option value="LIKE">
                Lượt thích
              </option>

              <option value="COMMENT">
                Bình luận
              </option>

              <option value="CONNECTION">
                Kết nối
              </option>

              <option value="MESSAGE">
                Tin nhắn
              </option>

              <option value="EVENT">
                Sự kiện
              </option>

              <option value="SCHOOL">
                Nhà trường
              </option>
            </select>

            <select
              value={
                read
              }
              onChange={(
                event,
              ) =>
                changeRead(
                  event.target
                    .value as
                    | "all"
                    | "read"
                    | "unread",
                )
              }
            >
              <option value="all">
                Tất cả trạng thái
              </option>

              <option value="unread">
                Chưa đọc
              </option>

              <option value="read">
                Đã đọc
              </option>
            </select>

            <span className="notifications-result-count">
              {pagination.total} kết quả
            </span>
          </div>
        </div>

        <div className="notifications-table-wrap">
          <table className="notifications-table">
            <thead>
              <tr>
                <th>
                  Thông báo
                </th>

                <th>
                  Loại
                </th>

                <th>
                  Người nhận
                </th>

                <th>
                  Người tạo
                </th>

                <th>
                  Trạng thái
                </th>

                <th>
                  Thời gian
                </th>

                <th>
                  Thao tác
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="notifications-empty"
                  >
                    <RefreshCw
                      size={20}
                      className="notifications-spin"
                    />

                    <span>
                      Đang tải thông báo...
                    </span>
                  </td>
                </tr>
              ) : notifications.length ===
                0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="notifications-empty"
                  >
                    <Bell size={23} />

                    <strong>
                      Không có thông báo phù hợp
                    </strong>

                    <span>
                      Thử thay đổi từ khóa hoặc bộ lọc.
                    </span>
                  </td>
                </tr>
              ) : (
                notifications.map(
                  (
                    notification,
                  ) => {
                    const processing =
                      processingId ===
                      notification.id;

                    return (
                      <tr
                        key={
                          notification.id
                        }
                      >
                        <td>
                          <div className="notifications-title-cell">
                            <strong
                              title={
                                notification.title
                              }
                            >
                              {
                                notification.title
                              }
                            </strong>

                            <span
                              title={
                                notification.message
                              }
                            >
                              {
                                notification.message
                              }
                            </span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`notifications-type ${notification.type.toLowerCase()}`}
                          >
                            {getTypeLabel(
                              notification.type,
                            )}
                          </span>
                        </td>

                        <td>
                          <div className="notifications-person">
                            <UserAvatar
                              user={
                                notification.receiver
                              }
                            />

                            <div>
                              <strong>
                                {
                                  notification.receiver.fullName
                                }
                              </strong>

                              <span>
                                {
                                  notification.receiver.studentId
                                }
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          {notification.creator ? (
                            <div className="notifications-person">
                              <UserAvatar
                                user={
                                  notification.creator
                                }
                              />

                              <div>
                                <strong>
                                  {
                                    notification.creator.fullName
                                  }
                                </strong>

                                <span>
                                  {
                                    notification.creator.studentId
                                  }
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="notifications-system">
                              Hệ thống
                            </span>
                          )}
                        </td>

                        <td>
                          <span
                            className={
                              notification.isRead
                                ? "notifications-read-status read"
                                : "notifications-read-status unread"
                            }
                          >
                            {notification.isRead
                              ? "Đã đọc"
                              : "Chưa đọc"}
                          </span>
                        </td>

                        <td>
                          {formatDateTime(
                            notification.createdAt,
                          )}
                        </td>

                        <td>
                          <details className="notifications-action-menu">
                            <summary
                              title="Thao tác"
                              aria-label="Thao tác thông báo"
                            >
                              <MoreHorizontal size={20} />
                            </summary>

                            <div className="notifications-action-dropdown">
                              <button
                                type="button"
                                onClick={(
                                  event,
                                ) => {
                                  event.currentTarget
                                    .closest(
                                      "details",
                                    )
                                    ?.removeAttribute(
                                      "open",
                                    );

                                  setSelectedNotification(
                                    notification,
                                  );
                                }}
                              >
                                <Eye size={16} />
                                Xem chi tiết
                              </button>

                              <button
                                type="button"
                                className="notifications-action-delete"
                                disabled={
                                  processing
                                }
                                onClick={(
                                  event,
                                ) => {
                                  event.currentTarget
                                    .closest(
                                      "details",
                                    )
                                    ?.removeAttribute(
                                      "open",
                                    );

                                  void remove(
                                    notification,
                                  );
                                }}
                              >
                                <Trash2 size={16} />

                                {processing
                                  ? "Đang xóa..."
                                  : "Xóa thông báo"}
                              </button>
                            </div>
                          </details>
                        </td>
                      </tr>
                    );
                  },
                )
              )}
            </tbody>
          </table>
        </div>

        <div className="notifications-pagination">
          <div>
            <strong>
              Trang {pagination.page}
            </strong>

            <span>
              / {pagination.totalPages}
            </span>
          </div>

          <div className="notifications-pagination-actions">
            <button
              type="button"
              disabled={
                loading ||
                page <= 1
              }
              onClick={() =>
                setPage(
                  (current) =>
                    Math.max(
                      1,
                      current - 1,
                    ),
                )
              }
            >
              <ChevronLeft size={16} />
              Trước
            </button>

            <button
              type="button"
              disabled={
                loading ||
                page >=
                  pagination.totalPages
              }
              onClick={() =>
                setPage(
                  (current) =>
                    Math.min(
                      pagination.totalPages,
                      current + 1,
                    ),
                )
              }
            >
              Sau
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {selectedNotification && (
        <div
          className="notifications-modal-overlay"
          role="dialog"
          aria-modal="true"
          onMouseDown={(
            event,
          ) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setSelectedNotification(
                null,
              );
            }
          }}
        >
          <div className="notifications-modal">
            <div className="notifications-modal-header">
              <div>
                <span className="notifications-eyebrow">
                  CHI TIẾT THÔNG BÁO
                </span>

                <h3>
                  {
                    selectedNotification.title
                  }
                </h3>

                <p>
                  {formatDateTime(
                    selectedNotification.createdAt,
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedNotification(
                    null,
                  )
                }
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="notifications-modal-content">
              <div className="notifications-message-box">
                {
                  selectedNotification.message
                }
              </div>

              <div className="notifications-detail-grid">
                <div>
                  <span>
                    Loại
                  </span>

                  <strong>
                    {getTypeLabel(
                      selectedNotification.type,
                    )}
                  </strong>
                </div>

                <div>
                  <span>
                    Trạng thái
                  </span>

                  <strong>
                    {selectedNotification.isRead
                      ? "Đã đọc"
                      : "Chưa đọc"}
                  </strong>
                </div>

                <div>
                  <span>
                    Target ID
                  </span>

                  <strong>
                    {selectedNotification.targetId ??
                      "—"}
                  </strong>
                </div>
              </div>

              <section className="notifications-detail-section">
                <h4>
                  Người nhận
                </h4>

                <div className="notifications-user-card">
                  <UserAvatar
                    user={
                      selectedNotification.receiver
                    }
                  />

                  <div>
                    <strong>
                      {
                        selectedNotification.receiver.fullName
                      }
                    </strong>

                    <span>
                      {
                        selectedNotification.receiver.studentId
                      }
                    </span>

                    <small>
                      {
                        selectedNotification.receiver.email
                      }
                    </small>

                    {selectedNotification.receiver.className && (
                      <small>
                        Lớp: {selectedNotification.receiver.className}
                      </small>
                    )}
                  </div>
                </div>
              </section>

              <section className="notifications-detail-section">
                <h4>
                  Người tạo
                </h4>

                {selectedNotification.creator ? (
                  <div className="notifications-user-card">
                    <UserAvatar
                      user={
                        selectedNotification.creator
                      }
                    />

                    <div>
                      <strong>
                        {
                          selectedNotification.creator.fullName
                        }
                      </strong>

                      <span>
                        {
                          selectedNotification.creator.studentId
                        }
                      </span>

                      <small>
                        {
                          selectedNotification.creator.email
                        }
                      </small>
                    </div>
                  </div>
                ) : (
                  <div className="notifications-system-box">
                    <Bell size={18} />
                    Thông báo được tạo bởi hệ thống.
                  </div>
                )}
              </section>

              <div className="notifications-delete-warning">
                Xóa ở trang Admin sẽ xóa vĩnh viễn notification và nó sẽ biến mất khỏi tài khoản người nhận.
              </div>
            </div>

            <div className="notifications-modal-footer">
              <button
                type="button"
                className="notifications-modal-close"
                onClick={() =>
                  setSelectedNotification(
                    null,
                  )
                }
              >
                Đóng
              </button>

              <button
                type="button"
                className="notifications-modal-delete"
                disabled={
                  processingId ===
                  selectedNotification.id
                }
                onClick={() =>
                  void remove(
                    selectedNotification,
                  )
                }
              >
                <Trash2 size={16} />
                Xóa thông báo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
