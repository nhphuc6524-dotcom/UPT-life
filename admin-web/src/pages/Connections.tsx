import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Ban,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock3,
  Eye,
  MoreHorizontal,
  RefreshCw,
  Search,
  Trash2,
  UserRound,
  UsersRound,
  X,
  XCircle,
} from "lucide-react";

import { api } from "../services/api";

import "./Connections.css";

type ConnectionStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "BLOCKED";

type ConnectionUser = {
  id: number;
  fullName: string;
  studentId: string;
  email: string;

  avatarUrl:
    | string
    | null;

  major:
    | string
    | null;

  className:
    | string
    | null;

  isLocked: boolean;
};

type Connection = {
  id: number;

  senderId: number;
  receiverId: number;

  status:
    ConnectionStatus;

  createdAt: string;
  updatedAt: string;

  sender:
    ConnectionUser;

  receiver:
    ConnectionUser;
};

type ConnectionsResponse = {
  success: boolean;

  data: Connection[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  summary: {
    pending: number;
    accepted: number;
    rejected: number;
    blocked: number;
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

function statusLabel(
  status:
    ConnectionStatus,
) {
  switch (status) {
    case "ACCEPTED":
      return "Đã kết bạn";

    case "PENDING":
      return "Đang chờ";

    case "REJECTED":
      return "Đã từ chối";

    case "BLOCKED":
      return "Đã chặn";

    default:
      return status;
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
  user: ConnectionUser;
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
    <div className="connections-avatar">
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

export default function Connections() {
  const [
    connections,
    setConnections,
  ] =
    useState<
      Connection[]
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
    status,
    setStatus,
  ] =
    useState<
      ConnectionStatus | ""
    >("");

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
      pending: 0,
      accepted: 0,
      rejected: 0,
      blocked: 0,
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
    selectedConnection,
    setSelectedConnection,
  ] =
    useState<
      Connection | null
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
            await api.get<ConnectionsResponse>(
              "/admin/connections",
              {
                params: {
                  q:
                    debouncedQ ||
                    undefined,

                  status:
                    status ||
                    undefined,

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

          setConnections(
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
              pending: 0,
              accepted: 0,
              rejected: 0,
              blocked: 0,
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
            "Connections API error:",
            requestError,
          );

          setConnections([]);

          setError(
            requestError
              ?.response?.data
              ?.message ||
              "Không thể tải danh sách kết nối.",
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
        status,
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

  function changeStatus(
    value:
      ConnectionStatus | "",
  ) {
    setStatus(value);
    setPage(1);
  }

  async function remove(
    connection:
      Connection,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const label =
      connection.status ===
      "ACCEPTED"
        ? "hủy quan hệ bạn bè"
        : connection.status ===
            "PENDING"
          ? "xóa lời mời kết nối"
          : connection.status ===
              "BLOCKED"
            ? "xóa quan hệ chặn"
            : "xóa kết nối";

    const confirmed =
      window.confirm(
        `Bạn có chắc muốn ${label} giữa ${connection.sender.fullName} và ${connection.receiver.fullName}?\n\nConversation và tin nhắn cũ sẽ không bị xóa.`,
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        connection.id,
      );

      const response =
        await api.delete(
          `/admin/connections/${connection.id}`,
        );

      window.alert(
        response.data
          ?.message ||
          "Đã xóa kết nối.",
      );

      setSelectedConnection(
        null,
      );

      if (
        connections.length ===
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
        "Delete connection error:",
        requestError,
      );

      window.alert(
        requestError
          ?.response?.data
          ?.message ||
          "Không thể xóa kết nối.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  return (
    <div className="connections-page">
      <div className="connections-heading">
        <div>
          <span className="connections-eyebrow">
            UPT LIFE • ADMIN
          </span>

          <h2>
            Quản lý kết nối
          </h2>

          <p>
            Theo dõi và quản lý quan hệ kết nối giữa sinh viên UPT Life.
          </p>
        </div>

        <button
          type="button"
          className="connections-refresh"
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
                ? "connections-spin"
                : ""
            }
          />

          {refreshing
            ? "Đang làm mới"
            : "Làm mới"}
        </button>
      </div>

      <div className="connections-stats">
        <div className="connections-stat pending">
          <Clock3 size={20} />

          <div>
            <span>
              Đang chờ
            </span>

            <strong>
              {summary.pending}
            </strong>
          </div>
        </div>

        <div className="connections-stat accepted">
          <CheckCircle2 size={20} />

          <div>
            <span>
              Đã kết bạn
            </span>

            <strong>
              {summary.accepted}
            </strong>
          </div>
        </div>

        <div className="connections-stat rejected">
          <XCircle size={20} />

          <div>
            <span>
              Đã từ chối
            </span>

            <strong>
              {summary.rejected}
            </strong>
          </div>
        </div>

        <div className="connections-stat blocked">
          <Ban size={20} />

          <div>
            <span>
              Đã chặn
            </span>

            <strong>
              {summary.blocked}
            </strong>
          </div>
        </div>
      </div>

      {error && (
        <div className="connections-error">
          {error}
        </div>
      )}

      <section className="connections-panel">
        <div className="connections-toolbar">
          <div className="connections-search">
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
              placeholder="Tìm tên, MSSV hoặc email của sinh viên..."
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

          <div className="connections-filters">
            <select
              value={
                status
              }
              onChange={(
                event,
              ) =>
                changeStatus(
                  event.target
                    .value as
                    ConnectionStatus
                    | "",
                )
              }
            >
              <option value="">
                Tất cả trạng thái
              </option>

              <option value="PENDING">
                Đang chờ
              </option>

              <option value="ACCEPTED">
                Đã kết bạn
              </option>

              <option value="REJECTED">
                Đã từ chối
              </option>

              <option value="BLOCKED">
                Đã chặn
              </option>
            </select>

            <span className="connections-result-count">
              {pagination.total} kết quả
            </span>
          </div>
        </div>

        <div className="connections-table-wrap">
          <table className="connections-table">
            <thead>
              <tr>
                <th>
                  Người gửi
                </th>

                <th />

                <th>
                  Người nhận
                </th>

                <th>
                  Trạng thái
                </th>

                <th>
                  Tạo lúc
                </th>

                <th>
                  Cập nhật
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
                    className="connections-empty"
                  >
                    <RefreshCw
                      size={20}
                      className="connections-spin"
                    />

                    <span>
                      Đang tải danh sách kết nối...
                    </span>
                  </td>
                </tr>
              ) : connections.length ===
                0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="connections-empty"
                  >
                    <UsersRound size={23} />

                    <strong>
                      Không có kết nối phù hợp
                    </strong>

                    <span>
                      Thử thay đổi từ khóa hoặc trạng thái.
                    </span>
                  </td>
                </tr>
              ) : (
                connections.map(
                  (
                    connection,
                  ) => {
                    const processing =
                      processingId ===
                      connection.id;

                    return (
                      <tr
                        key={
                          connection.id
                        }
                      >
                        <td>
                          <div className="connections-person">
                            <UserAvatar
                              user={
                                connection.sender
                              }
                            />

                            <div>
                              <strong>
                                {
                                  connection.sender.fullName
                                }
                              </strong>

                              <span>
                                {
                                  connection.sender.studentId
                                }
                              </span>

                              <small>
                                {
                                  connection.sender.email
                                }
                              </small>
                            </div>
                          </div>
                        </td>

                        <td className="connections-arrow">
                          →
                        </td>

                        <td>
                          <div className="connections-person">
                            <UserAvatar
                              user={
                                connection.receiver
                              }
                            />

                            <div>
                              <strong>
                                {
                                  connection.receiver.fullName
                                }
                              </strong>

                              <span>
                                {
                                  connection.receiver.studentId
                                }
                              </span>

                              <small>
                                {
                                  connection.receiver.email
                                }
                              </small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`connections-status ${connection.status.toLowerCase()}`}
                          >
                            {statusLabel(
                              connection.status,
                            )}
                          </span>
                        </td>

                        <td>
                          {formatDateTime(
                            connection.createdAt,
                          )}
                        </td>

                        <td>
                          {formatDateTime(
                            connection.updatedAt,
                          )}
                        </td>

                        <td>
                          <details className="connections-action-menu">
                            <summary
                              title="Thao tác"
                              aria-label="Thao tác kết nối"
                            >
                              <MoreHorizontal size={20} />
                            </summary>

                            <div className="connections-action-dropdown">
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

                                  setSelectedConnection(
                                    connection,
                                  );
                                }}
                              >
                                <Eye size={16} />
                                Xem chi tiết
                              </button>

                              <button
                                type="button"
                                className="connections-action-delete"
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
                                    connection,
                                  );
                                }}
                              >
                                <Trash2 size={16} />

                                {processing
                                  ? "Đang xử lý..."
                                  : "Xóa kết nối"}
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

        <div className="connections-pagination">
          <div>
            <strong>
              Trang {pagination.page}
            </strong>

            <span>
              / {pagination.totalPages}
            </span>
          </div>

          <div className="connections-pagination-actions">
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

      {selectedConnection && (
        <div
          className="connections-modal-overlay"
          role="dialog"
          aria-modal="true"
          onMouseDown={(
            event,
          ) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setSelectedConnection(
                null,
              );
            }
          }}
        >
          <div className="connections-modal">
            <div className="connections-modal-header">
              <div>
                <span className="connections-eyebrow">
                  CHI TIẾT KẾT NỐI
                </span>

                <h3>
                  Kết nối #{selectedConnection.id}
                </h3>

                <p>
                  {formatDateTime(
                    selectedConnection.createdAt,
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedConnection(
                    null,
                  )
                }
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="connections-modal-content">
              <div className="connections-route">
                <div className="connections-user-card">
                  <UserAvatar
                    user={
                      selectedConnection.sender
                    }
                  />

                  <div>
                    <span>
                      Người gửi
                    </span>

                    <strong>
                      {
                        selectedConnection.sender.fullName
                      }
                    </strong>

                    <small>
                      {
                        selectedConnection.sender.studentId
                      }
                    </small>

                    <small>
                      {
                        selectedConnection.sender.email
                      }
                    </small>
                  </div>
                </div>

                <div className="connections-route-arrow">
                  →
                </div>

                <div className="connections-user-card">
                  <UserAvatar
                    user={
                      selectedConnection.receiver
                    }
                  />

                  <div>
                    <span>
                      Người nhận
                    </span>

                    <strong>
                      {
                        selectedConnection.receiver.fullName
                      }
                    </strong>

                    <small>
                      {
                        selectedConnection.receiver.studentId
                      }
                    </small>

                    <small>
                      {
                        selectedConnection.receiver.email
                      }
                    </small>
                  </div>
                </div>
              </div>

              <div className="connections-detail-grid">
                <div>
                  <span>
                    Trạng thái
                  </span>

                  <strong>
                    {statusLabel(
                      selectedConnection.status,
                    )}
                  </strong>
                </div>

                <div>
                  <span>
                    Tạo lúc
                  </span>

                  <strong>
                    {formatDateTime(
                      selectedConnection.createdAt,
                    )}
                  </strong>
                </div>

                <div>
                  <span>
                    Cập nhật
                  </span>

                  <strong>
                    {formatDateTime(
                      selectedConnection.updatedAt,
                    )}
                  </strong>
                </div>
              </div>

              <div className="connections-note">
                Xóa kết nối chỉ xóa quan hệ kết bạn/lời mời. Conversation và tin nhắn cũ không bị xóa.
              </div>
            </div>

            <div className="connections-modal-footer">
              <button
                type="button"
                className="connections-modal-close"
                onClick={() =>
                  setSelectedConnection(
                    null,
                  )
                }
              >
                Đóng
              </button>

              <button
                type="button"
                className="connections-modal-delete"
                disabled={
                  processingId ===
                  selectedConnection.id
                }
                onClick={() =>
                  void remove(
                    selectedConnection,
                  )
                }
              >
                <Trash2 size={16} />
                Xóa kết nối
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
