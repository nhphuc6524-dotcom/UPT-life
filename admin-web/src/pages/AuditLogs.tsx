import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileJson,
  FilterX,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";

import { api } from "../services/api";

import "./AuditLogs.css";

type AdminAuditAction =
  | "REPORT_CLAIM"
  | "REPORT_RESOLVE"
  | "REPORT_DISMISS"
  | "POST_SOFT_DELETE"
  | "COMMENT_SOFT_DELETE"
  | "POST_RESTORE"
  | "COMMENT_RESTORE"
  | "USER_LOCK"
  | "USER_UNLOCK";

type AdminAuditEntityType =
  | "REPORT"
  | "POST"
  | "COMMENT"
  | "USER"
  | "SYSTEM";

type AuditActor = {
  id: number;
  fullName: string;
  email: string;
  role: string;
};

type AuditLog = {
  id: number;
  action: AdminAuditAction;
  entityType: AdminAuditEntityType;
  entityId: number | null;
  description: string | null;
  actorAdminId: number | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  actorAdmin: AuditActor | null;
  metadata?: unknown;
};

type AuditListResponse = {
  success: boolean;
  data: AuditLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

type AuditDetailResponse = {
  success: boolean;
  data: AuditLog;
};

const PAGE_SIZE = 20;

const ACTION_OPTIONS: Array<{
  value: AdminAuditAction;
  label: string;
}> = [
  { value: "REPORT_CLAIM", label: "Nhận xử lý báo cáo" },
  { value: "REPORT_RESOLVE", label: "Xử lý báo cáo" },
  { value: "REPORT_DISMISS", label: "Bỏ qua báo cáo" },
  { value: "POST_SOFT_DELETE", label: "Ẩn bài viết" },
  { value: "POST_RESTORE", label: "Khôi phục bài viết" },
  { value: "COMMENT_SOFT_DELETE", label: "Ẩn bình luận" },
  { value: "COMMENT_RESTORE", label: "Khôi phục bình luận" },
  { value: "USER_LOCK", label: "Khóa tài khoản" },
  { value: "USER_UNLOCK", label: "Mở khóa tài khoản" },
];

const ENTITY_OPTIONS: Array<{
  value: AdminAuditEntityType;
  label: string;
}> = [
  { value: "REPORT", label: "Báo cáo" },
  { value: "POST", label: "Bài viết" },
  { value: "COMMENT", label: "Bình luận" },
  { value: "USER", label: "Sinh viên" },
  { value: "SYSTEM", label: "Hệ thống" },
];

function actionLabel(action: AdminAuditAction) {
  return (
    ACTION_OPTIONS.find(
      (item) => item.value === action,
    )?.label ?? action
  );
}

function entityLabel(entity: AdminAuditEntityType) {
  return (
    ENTITY_OPTIONS.find(
      (item) => item.value === entity,
    )?.label ?? entity
  );
}

function actionClass(action: AdminAuditAction) {
  if (
    action.includes("RESTORE") ||
    action === "USER_UNLOCK" ||
    action === "REPORT_RESOLVE"
  ) {
    return "positive";
  }

  if (
    action.includes("DELETE") ||
    action === "USER_LOCK"
  ) {
    return "danger";
  }

  if (action === "REPORT_DISMISS") {
    return "muted";
  }

  return "info";
}

function formatDateTime(
  value: string | null | undefined,
) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatMetadata(metadata: unknown) {
  if (
    metadata === null ||
    metadata === undefined
  ) {
    return "Không có metadata.";
  }

  if (typeof metadata === "string") {
    return metadata;
  }

  try {
    return JSON.stringify(metadata, null, 2);
  } catch {
    return String(metadata);
  }
}

function handleUnauthorized(error: any) {
  const status = error?.response?.status;

  if (status !== 401 && status !== 403) {
    return false;
  }

  localStorage.removeItem("admin_token");
  localStorage.removeItem("admin_user");
  window.location.replace("/login");

  return true;
}

function getErrorMessage(error: any) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Đã xảy ra lỗi."
  );
}

export default function AuditLogs() {
  const [logs, setLogs] =
    useState<AuditLog[]>([]);

  const [action, setAction] =
    useState<AdminAuditAction | "">("");

  const [entityType, setEntityType] =
    useState<AdminAuditEntityType | "">("");

  const [adminIdInput, setAdminIdInput] =
    useState("");

  const [adminId, setAdminId] =
    useState<number | null>(null);

  const [from, setFrom] =
    useState("");

  const [to, setTo] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [pagination, setPagination] =
    useState({
      page: 1,
      limit: PAGE_SIZE,
      total: 0,
      totalPages: 0,
    });

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [detailLoading, setDetailLoading] =
    useState(false);

  const [selectedLog, setSelectedLog] =
    useState<AuditLog | null>(null);

  const activeFilterCount =
    useMemo(
      () =>
        [
          action,
          entityType,
          adminId,
          from,
          to,
        ].filter(Boolean).length,
      [
        action,
        entityType,
        adminId,
        from,
        to,
      ],
    );

  const load =
    useCallback(
      async (showLoading = true) => {
        if (showLoading) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setError("");

        try {
          const response =
            await api.get<AuditListResponse>(
              "/admin/audit-logs",
              {
                params: {
                  page,
                  limit: PAGE_SIZE,
                  action: action || undefined,
                  entityType:
                    entityType || undefined,
                  adminId:
                    adminId ?? undefined,
                  from: from || undefined,
                  to: to || undefined,
                },
              },
            );

          const list =
            Array.isArray(
              response.data?.data,
            )
              ? response.data.data
              : [];

          setLogs(list);

          setPagination(
            response.data?.pagination || {
              page,
              limit: PAGE_SIZE,
              total: list.length,
              totalPages:
                list.length > 0 ? 1 : 0,
            },
          );
        } catch (requestError: any) {
          if (
            handleUnauthorized(
              requestError,
            )
          ) {
            return;
          }

          console.error(
            "Audit Logs API error:",
            requestError,
          );

          setLogs([]);

          setError(
            getErrorMessage(
              requestError,
            ),
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [
        page,
        action,
        entityType,
        adminId,
        from,
        to,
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
            void load(false);
          }
        },
        30000,
      );

    return () =>
      window.clearInterval(
        interval,
      );
  }, [load]);

  function applyAdminId() {
    const value =
      adminIdInput.trim();

    if (!value) {
      setAdminId(null);
      setPage(1);
      return;
    }

    const parsed =
      Number(value);

    if (
      !Number.isInteger(parsed) ||
      parsed <= 0
    ) {
      window.alert(
        "Admin ID phải là số nguyên dương.",
      );
      return;
    }

    setAdminId(parsed);
    setPage(1);
  }

  function resetFilters() {
    setAction("");
    setEntityType("");
    setAdminIdInput("");
    setAdminId(null);
    setFrom("");
    setTo("");
    setPage(1);
  }

  async function openDetail(
    auditLogId: number,
  ) {
    try {
      setDetailLoading(true);

      const response =
        await api.get<AuditDetailResponse>(
          `/admin/audit-logs/${auditLogId}`,
        );

      setSelectedLog(
        response.data.data,
      );
    } catch (requestError: any) {
      if (
        handleUnauthorized(
          requestError,
        )
      ) {
        return;
      }

      window.alert(
        getErrorMessage(
          requestError,
        ),
      );
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="audit-page">
      <div className="audit-heading">
        <div>
          <span className="audit-eyebrow">
            UPT LIFE • ADMIN
          </span>

          <div className="audit-heading-title">
            <ShieldCheck size={28} />
            <h2>
              Nhật ký quản trị
            </h2>
          </div>

          <p>
            Theo dõi toàn bộ hành động kiểm duyệt và quản trị quan trọng trên UPT Life.
          </p>
        </div>

        <button
          type="button"
          className="audit-refresh"
          disabled={refreshing}
          onClick={() =>
            void load(false)
          }
        >
          <RefreshCw
            size={17}
            className={
              refreshing
                ? "audit-spin"
                : ""
            }
          />

          {refreshing
            ? "Đang làm mới"
            : "Làm mới"}
        </button>
      </div>

      <div className="audit-summary">
        <div className="audit-summary-card">
          <Activity size={20} />
          <div>
            <span>
              Kết quả lọc
            </span>
            <strong>
              {pagination.total}
            </strong>
          </div>
        </div>

        <div className="audit-summary-card">
          <FileJson size={20} />
          <div>
            <span>
              Trên trang này
            </span>
            <strong>
              {logs.length}
            </strong>
          </div>
        </div>

        <div className="audit-summary-card">
          <Search size={20} />
          <div>
            <span>
              Bộ lọc đang dùng
            </span>
            <strong>
              {activeFilterCount}
            </strong>
          </div>
        </div>
      </div>

      {error && (
        <div className="audit-error">
          {error}
        </div>
      )}

      <section className="audit-panel">
        <div className="audit-filter-panel">
          <div className="audit-filter-grid">
            <label>
              <span>
                Hành động
              </span>

              <select
                value={action}
                onChange={(event) => {
                  setAction(
                    event.target
                      .value as
                      AdminAuditAction | "",
                  );
                  setPage(1);
                }}
              >
                <option value="">
                  Tất cả hành động
                </option>

                {ACTION_OPTIONS.map(
                  (item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              <span>
                Đối tượng
              </span>

              <select
                value={entityType}
                onChange={(event) => {
                  setEntityType(
                    event.target
                      .value as
                      AdminAuditEntityType | "",
                  );
                  setPage(1);
                }}
              >
                <option value="">
                  Tất cả đối tượng
                </option>

                {ENTITY_OPTIONS.map(
                  (item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              <span>
                Admin ID
              </span>

              <div className="audit-admin-id">
                <input
                  value={adminIdInput}
                  inputMode="numeric"
                  placeholder="VD: 13"
                  onChange={(event) =>
                    setAdminIdInput(
                      event.target.value,
                    )
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key ===
                      "Enter"
                    ) {
                      applyAdminId();
                    }
                  }}
                />

                <button
                  type="button"
                  onClick={applyAdminId}
                  title="Áp dụng Admin ID"
                >
                  <Search size={15} />
                </button>
              </div>
            </label>

            <label>
              <span>
                Từ ngày
              </span>

              <div className="audit-date-input">
                <CalendarDays size={15} />

                <input
                  type="date"
                  value={from}
                  onChange={(event) => {
                    setFrom(
                      event.target.value,
                    );
                    setPage(1);
                  }}
                />
              </div>
            </label>

            <label>
              <span>
                Đến ngày
              </span>

              <div className="audit-date-input">
                <CalendarDays size={15} />

                <input
                  type="date"
                  value={to}
                  onChange={(event) => {
                    setTo(
                      event.target.value,
                    );
                    setPage(1);
                  }}
                />
              </div>
            </label>

            <div className="audit-reset-wrap">
              <span>
                &nbsp;
              </span>

              <button
                type="button"
                className="audit-reset"
                disabled={
                  activeFilterCount === 0
                }
                onClick={resetFilters}
              >
                <FilterX size={16} />
                Xóa bộ lọc
              </button>
            </div>
          </div>
        </div>

        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Admin</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Mô tả</th>
                <th>IP</th>
                <th>Thời gian</th>
                <th>Chi tiết</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="audit-empty"
                  >
                    <RefreshCw
                      size={20}
                      className="audit-spin"
                    />
                    <span>
                      Đang tải nhật ký...
                    </span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="audit-empty"
                  >
                    <ShieldCheck size={24} />
                    <strong>
                      Không có Audit Log phù hợp
                    </strong>
                    <span>
                      Thử thay đổi bộ lọc hoặc khoảng thời gian.
                    </span>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <strong className="audit-id">
                        #{log.id}
                      </strong>
                    </td>

                    <td>
                      <div className="audit-admin">
                        <div className="audit-admin-icon">
                          <UserRound size={15} />
                        </div>

                        <div>
                          <strong>
                            {log.actorAdmin
                              ?.fullName ||
                              "Admin đã xóa"}
                          </strong>

                          <span>
                            {log.actorAdmin
                              ?.email ||
                              (log.actorAdminId
                                ? `Admin #${log.actorAdminId}`
                                : "Không còn thông tin")}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`audit-action ${actionClass(
                          log.action,
                        )}`}
                      >
                        {actionLabel(
                          log.action,
                        )}
                      </span>
                    </td>

                    <td>
                      <div className="audit-entity">
                        <strong>
                          {entityLabel(
                            log.entityType,
                          )}
                        </strong>

                        <span>
                          {log.entityId !== null
                            ? `#${log.entityId}`
                            : "Không có ID"}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div
                        className="audit-description"
                        title={
                          log.description ||
                          ""
                        }
                      >
                        {log.description ||
                          "Không có mô tả."}
                      </div>
                    </td>

                    <td>
                      <span className="audit-ip">
                        {log.ipAddress ||
                          "—"}
                      </span>
                    </td>

                    <td>
                      <span className="audit-time">
                        {formatDateTime(
                          log.createdAt,
                        )}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="audit-view"
                        onClick={() =>
                          void openDetail(
                            log.id,
                          )
                        }
                        title="Xem chi tiết"
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="audit-pagination">
          <div>
            <strong>
              Trang {pagination.page}
            </strong>

            <span>
              /{" "}
              {Math.max(
                pagination.totalPages,
                1,
              )}
            </span>

            <small>
              • {pagination.total} bản ghi
            </small>
          </div>

          <div className="audit-pagination-actions">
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
                pagination.totalPages === 0 ||
                page >=
                  pagination.totalPages
              }
              onClick={() =>
                setPage(
                  (current) =>
                    current + 1,
                )
              }
            >
              Sau
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {detailLoading && (
        <div className="audit-modal-overlay">
          <div className="audit-modal-loading">
            <RefreshCw
              size={20}
              className="audit-spin"
            />
            Đang tải chi tiết...
          </div>
        </div>
      )}

      {selectedLog &&
        !detailLoading && (
          <div
            className="audit-modal-overlay"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                setSelectedLog(null);
              }
            }}
          >
            <div className="audit-modal">
              <div className="audit-modal-header">
                <div>
                  <span className="audit-eyebrow">
                    AUDIT LOG #{selectedLog.id}
                  </span>

                  <h3>
                    {actionLabel(
                      selectedLog.action,
                    )}
                  </h3>

                  <p>
                    {formatDateTime(
                      selectedLog.createdAt,
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Đóng"
                  onClick={() =>
                    setSelectedLog(null)
                  }
                >
                  <X size={18} />
                </button>
              </div>

              <div className="audit-modal-content">
                <div className="audit-detail-grid">
                  <div>
                    <span>
                      Hành động
                    </span>
                    <strong>
                      {actionLabel(
                        selectedLog.action,
                      )}
                    </strong>
                    <small>
                      {selectedLog.action}
                    </small>
                  </div>

                  <div>
                    <span>
                      Đối tượng
                    </span>
                    <strong>
                      {entityLabel(
                        selectedLog.entityType,
                      )}
                    </strong>
                    <small>
                      {selectedLog.entityId !== null
                        ? `ID #${selectedLog.entityId}`
                        : "Không có Entity ID"}
                    </small>
                  </div>

                  <div>
                    <span>
                      Admin ID
                    </span>
                    <strong>
                      {selectedLog.actorAdminId ??
                        "—"}
                    </strong>
                  </div>

                  <div>
                    <span>
                      IP Address
                    </span>
                    <strong>
                      {selectedLog.ipAddress ||
                        "—"}
                    </strong>
                  </div>
                </div>

                <section className="audit-detail-section">
                  <h4>
                    Quản trị viên thực hiện
                  </h4>

                  <div className="audit-user-card">
                    <div className="audit-admin-icon large">
                      <UserRound size={18} />
                    </div>

                    <div>
                      <strong>
                        {selectedLog.actorAdmin
                          ?.fullName ||
                          "Tài khoản Admin không còn tồn tại"}
                      </strong>

                      <span>
                        {selectedLog.actorAdmin
                          ?.email ||
                          "Không còn email"}
                      </span>

                      <small>
                        Role:{" "}
                        {selectedLog.actorAdmin
                          ?.role ||
                          "—"}
                      </small>
                    </div>
                  </div>
                </section>

                <section className="audit-detail-section">
                  <h4>Mô tả</h4>
                  <div className="audit-description-box">
                    {selectedLog.description ||
                      "Không có mô tả."}
                  </div>
                </section>

                <section className="audit-detail-section">
                  <h4>Metadata</h4>
                  <pre className="audit-metadata">
                    {formatMetadata(
                      selectedLog.metadata,
                    )}
                  </pre>
                </section>

                <section className="audit-detail-section">
                  <h4>Request</h4>

                  <div className="audit-request-box">
                    <div>
                      <Monitor size={16} />
                      <span>IP</span>
                      <strong>
                        {selectedLog.ipAddress ||
                          "Không có"}
                      </strong>
                    </div>

                    <div>
                      <Monitor size={16} />
                      <span>User-Agent</span>
                      <strong>
                        {selectedLog.userAgent ||
                          "Không có"}
                      </strong>
                    </div>
                  </div>
                </section>
              </div>

              <div className="audit-modal-footer">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedLog(null)
                  }
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
