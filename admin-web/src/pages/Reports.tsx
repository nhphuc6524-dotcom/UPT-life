import axios from "axios";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CircleCheckBig,
  Eye,
  FileText,
  Flag,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  getAdminReport,
  getAdminReports,
  reviewAdminReport,
} from "../services/api";

import type {
  AdminReport,
  AdminReportStatus,
  AdminReportTargetType,
} from "../services/api";

import "./Reports.css";

// ============================================================
// HELPERS
// ============================================================

function getErrorMessage(
  error: unknown,
) {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.message ||
      error.message ||
      "Không thể thực hiện yêu cầu."
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Đã xảy ra lỗi.";
}


function handleUnauthorized(
  error: unknown,
) {
  if (!axios.isAxiosError(error)) {
    return false;
  }

  const status =
    error.response?.status;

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

function formatDate(
  value?: string | null,
) {
  if (!value) {
    return "—";
  }

  return new Date(
    value,
  ).toLocaleString(
    "vi-VN",
  );
}

function statusLabel(
  status: AdminReportStatus,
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

function targetLabel(
  target:
    AdminReportTargetType,
) {
  switch (target) {
    case "POST":
      return "Bài viết";

    case "COMMENT":
      return "Bình luận";

    case "USER":
      return "Sinh viên";

    default:
      return target;
  }
}

function reasonLabel(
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
      return "Giả mạo";

    case "PRIVACY_VIOLATION":
      return "Vi phạm quyền riêng tư";

    case "OTHER":
      return "Khác";

    default:
      return reason;
  }
}

function getTargetContent(
  report: AdminReport,
) {
  if (
    report.targetType ===
    "POST"
  ) {
    if (!report.post) {
      return "Bài viết không còn tồn tại.";
    }

    return (
      report.post.content ||
      "(Bài viết không có nội dung chữ)"
    );
  }

  if (
    report.targetType ===
    "COMMENT"
  ) {
    if (!report.comment) {
      return "Bình luận không còn tồn tại.";
    }

    return report.comment.content;
  }

  if (
    report.targetType ===
    "USER"
  ) {
    if (!report.reportedUser) {
      return "Tài khoản không còn tồn tại.";
    }

    return `${report.reportedUser.fullName} • ${
      report.reportedUser.studentId ??
      report.reportedUser.email
    }`;
  }

  return "—";
}

function renderSnapshot(
  snapshot: unknown,
) {
  if (
    snapshot === null ||
    snapshot === undefined
  ) {
    return "Không có snapshot.";
  }

  if (
    typeof snapshot ===
    "string"
  ) {
    return snapshot;
  }

  try {
    return JSON.stringify(
      snapshot,
      null,
      2,
    );
  } catch {
    return String(snapshot);
  }
}

// ============================================================
// SCREEN
// ============================================================

export default function Reports() {
  const [
    reports,
    setReports,
  ] = useState<
    AdminReport[]
  >([]);

  const [
    selectedReport,
    setSelectedReport,
  ] = useState<
    AdminReport | null
  >(null);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    detailLoading,
    setDetailLoading,
  ] = useState(false);

  const [
    actionLoading,
    setActionLoading,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    status,
    setStatus,
  ] = useState<
    AdminReportStatus | ""
  >("");

  const [
    targetType,
    setTargetType,
  ] = useState<
    AdminReportTargetType | ""
  >("");

  const [
    adminNote,
    setAdminNote,
  ] = useState("");

  const [
    page,
    setPage,
  ] = useState(1);

  const [
    pagination,
    setPagination,
  ] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [
    summary,
    setSummary,
  ] = useState({
    pending: 0,
    reviewing: 0,
    resolved: 0,
    dismissed: 0,
  });

  // ==========================================================
  // LOAD
  // ==========================================================

  const loadReports =
    useCallback(
      async (
        showLoading = true,
      ) => {
        try {
          if (showLoading) {
            setLoading(true);
          } else {
            setRefreshing(true);
          }

          setError("");

          const result =
            await getAdminReports({
              status,
              targetType,
              page,
              limit: 20,
            });

          setReports(
            result.data,
          );

          setPagination(
            result.pagination,
          );

          setSummary({
            pending:
              result.summary?.pending ??
              0,

            reviewing:
              result.summary?.reviewing ??
              0,

            resolved:
              (
                result.summary as {
                  resolved?: number;
                }
              )?.resolved ??
              0,

            dismissed:
              (
                result.summary as {
                  dismissed?: number;
                }
              )?.dismissed ??
              0,
          });
        } catch (error) {
          if (
            handleUnauthorized(
              error,
            )
          ) {
            return;
          }

          console.error(
            "LOAD ADMIN REPORTS ERROR:",
            error,
          );

          setError(
            getErrorMessage(
              error,
            ),
          );
        } finally {
          if (showLoading) {
            setLoading(false);
          } else {
            setRefreshing(false);
          }
        }
      },
      [
        status,
        targetType,
        page,
      ],
    );

  useEffect(() => {
    void loadReports();

    const interval =
      window.setInterval(
        () => {
          if (
            document.visibilityState ===
            "visible"
          ) {
            void loadReports(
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
  }, [loadReports]);

  // ==========================================================
  // OPEN DETAIL
  // ==========================================================

  const openReport =
    async (
      reportId: number,
    ) => {
      try {
        setDetailLoading(
          true,
        );

        setAdminNote("");

        const report =
          await getAdminReport(
            reportId,
          );

        setSelectedReport(
          report,
        );

        setAdminNote(
          report.adminNote ??
            "",
        );
      } catch (error) {
        if (
          handleUnauthorized(
            error,
          )
        ) {
          return;
        }

        window.alert(
          getErrorMessage(
            error,
          ),
        );
      } finally {
        setDetailLoading(
          false,
        );
      }
    };

  // ==========================================================
  // REFRESH SELECTED REPORT
  // ==========================================================

  const refreshSelected =
    async (
      reportId: number,
    ) => {
      const report =
        await getAdminReport(
          reportId,
        );

      setSelectedReport(
        report,
      );

      setAdminNote(
        report.adminNote ??
          "",
      );
    };

  // ==========================================================
  // REVIEW ACTION
  // ==========================================================

  const handleReview =
    async (
      nextStatus:
        | "REVIEWING"
        | "RESOLVED"
        | "DISMISSED",
    ) => {
      if (!selectedReport) {
        return;
      }

      if (
        (
          nextStatus ===
            "RESOLVED" ||
          nextStatus ===
            "DISMISSED"
        ) &&
        !adminNote.trim()
      ) {
        window.alert(
          nextStatus ===
            "RESOLVED"
            ? "Vui lòng nhập ghi chú xử lý."
            : "Vui lòng nhập lý do bỏ qua report.",
        );

        return;
      }

      if (
        nextStatus ===
        "DISMISSED"
      ) {
        const confirmed =
          window.confirm(
            "Bạn chắc chắn muốn bỏ qua report này?",
          );

        if (!confirmed) {
          return;
        }
      }

      try {
        setActionLoading(
          true,
        );

        await reviewAdminReport(
          selectedReport.id,
          nextStatus,
          adminNote,
        );

        await Promise.all([
          loadReports(
            false,
          ),

          refreshSelected(
            selectedReport.id,
          ),
        ]);
      } catch (error) {
        if (
          handleUnauthorized(
            error,
          )
        ) {
          return;
        }

        console.error(
          "REVIEW REPORT ERROR:",
          error,
        );

        window.alert(
          getErrorMessage(
            error,
          ),
        );

        await loadReports(
          false,
        );

        try {
          await refreshSelected(
            selectedReport.id,
          );
        } catch {
          // Không cần xử lý thêm
        }
      } finally {
        setActionLoading(
          false,
        );
      }
    };

  // ==========================================================
  // FILTER
  // ==========================================================

  const changeStatus = (
    value:
      AdminReportStatus | "",
  ) => {
    setStatus(value);
    setPage(1);
  };

  const changeTarget = (
    value:
      AdminReportTargetType | "",
  ) => {
    setTargetType(
      value,
    );

    setPage(1);
  };

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div className="reports-page">
      {/* HEADER */}

      <div className="reports-heading">
        <div>
          <div className="reports-heading-title">
            <ShieldCheck
              size={27}
            />

            <h1>
              Báo cáo & Kiểm duyệt
            </h1>
          </div>

          <p>
            Tiếp nhận và xử lý
            các báo cáo từ sinh
            viên UPT Life.
          </p>
        </div>

        <button
          type="button"
          className="reports-refresh"
          onClick={() =>
            void loadReports(
              false,
            )
          }
          disabled={
            loading ||
            refreshing
          }
        >
          <RefreshCw
            size={17}
            className={
              loading ||
              refreshing
                ? "reports-spin"
                : ""
            }
          />

          {refreshing
            ? "Đang làm mới"
            : "Làm mới"}
        </button>
      </div>

      {/* SUMMARY */}

      <div className="reports-stats">
        <div className="reports-stat">
          <div className="reports-stat-icon pending">
            <Clock3 size={21} />
          </div>

          <div>
            <span>
              Chờ xử lý
            </span>

            <strong>
              {summary.pending}
            </strong>
          </div>
        </div>

        <div className="reports-stat">
          <div className="reports-stat-icon reviewing">
            <Eye size={21} />
          </div>

          <div>
            <span>
              Đang xử lý
            </span>

            <strong>
              {summary.reviewing}
            </strong>
          </div>
        </div>

        <div className="reports-stat">
          <div className="reports-stat-icon resolved">
            <CircleCheckBig size={21} />
          </div>

          <div>
            <span>
              Đã xử lý
            </span>

            <strong>
              {summary.resolved}
            </strong>
          </div>
        </div>

        <div className="reports-stat">
          <div className="reports-stat-icon dismissed">
            <XCircle size={21} />
          </div>

          <div>
            <span>
              Đã bỏ qua
            </span>

            <strong>
              {summary.dismissed}
            </strong>
          </div>
        </div>
      </div>

      {/* FILTER */}

      <div className="reports-panel">
        <div className="reports-toolbar">
          <div className="reports-filters">
            <select
              value={status}
              onChange={(
                event,
              ) =>
                changeStatus(
                  event.target
                    .value as
                    | AdminReportStatus
                    | "",
                )
              }
            >
              <option value="">
                Tất cả trạng thái
              </option>

              <option value="PENDING">
                Chờ xử lý
              </option>

              <option value="REVIEWING">
                Đang xử lý
              </option>

              <option value="RESOLVED">
                Đã xử lý
              </option>

              <option value="DISMISSED">
                Đã bỏ qua
              </option>
            </select>

            <select
              value={
                targetType
              }
              onChange={(
                event,
              ) =>
                changeTarget(
                  event.target
                    .value as
                    | AdminReportTargetType
                    | "",
                )
              }
            >
              <option value="">
                Tất cả đối tượng
              </option>

              <option value="POST">
                Bài viết
              </option>

              <option value="COMMENT">
                Bình luận
              </option>

              <option value="USER">
                Sinh viên
              </option>
            </select>
          </div>

          <span className="reports-result-count">
            {
              pagination.total
            }{" "}
            báo cáo
          </span>
        </div>

        {/* ERROR */}

        {error && (
          <div className="reports-error">
            <AlertTriangle
              size={19}
            />

            <span>
              {error}
            </span>

            <button
              type="button"
              onClick={() =>
                loadReports()
              }
            >
              Thử lại
            </button>
          </div>
        )}

        {/* TABLE */}

        <div className="reports-table-wrap">
          <table className="reports-table">
            <thead>
              <tr>
                <th>Report</th>
                <th>
                  Đối tượng
                </th>
                <th>Lý do</th>
                <th>
                  Người báo cáo
                </th>
                <th>
                  Trạng thái
                </th>
                <th>Thời gian</th>
                <th />
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={
                      7
                    }
                    className="reports-empty"
                  >
                    Đang tải
                    báo cáo...
                  </td>
                </tr>
              ) : reports.length ===
                0 ? (
                <tr>
                  <td
                    colSpan={
                      7
                    }
                    className="reports-empty"
                  >
                    Không có
                    báo cáo phù
                    hợp.
                  </td>
                </tr>
              ) : (
                reports.map(
                  (
                    report,
                  ) => (
                    <tr
                      key={
                        report.id
                      }
                    >
                      <td>
                        <strong>
                          #
                          {
                            report.id
                          }
                        </strong>
                      </td>

                      <td>
                        <span className="reports-target">
                          {report.targetType ===
                          "POST" ? (
                            <FileText
                              size={
                                15
                              }
                            />
                          ) : report.targetType ===
                            "COMMENT" ? (
                            <MessageSquare
                              size={
                                15
                              }
                            />
                          ) : (
                            <UserRound
                              size={
                                15
                              }
                            />
                          )}

                          {targetLabel(
                            report.targetType,
                          )}
                        </span>
                      </td>

                      <td>
                        {reasonLabel(
                          report.reason,
                        )}
                      </td>

                      <td>
                        <div className="reports-reporter">
                          <strong>
                            {report.reporter
                              ?.fullName ||
                              "Tài khoản đã xóa"}
                          </strong>

                          <small>
                            {report.reporter
                              ?.studentId ||
                              report.reporter
                                ?.email ||
                              "Không còn thông tin"}
                          </small>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`reports-status ${report.status.toLowerCase()}`}
                        >
                          {statusLabel(
                            report.status,
                          )}
                        </span>
                      </td>

                      <td>
                        {formatDate(
                          report.createdAt,
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="reports-view-button"
                          onClick={() =>
                            openReport(
                              report.id,
                            )
                          }
                        >
                          <Eye
                            size={
                              16
                            }
                          />

                          Xem
                        </button>
                      </td>
                    </tr>
                  ),
                )
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div className="reports-pagination">
          <span>
            Trang{" "}
            {
              pagination.page
            }{" "}
            /{" "}
            {Math.max(
              pagination.totalPages,
              1,
            )}
          </span>

          <div>
            <button
              type="button"
              disabled={
                page <= 1
              }
              onClick={() =>
                setPage(
                  (
                    current,
                  ) =>
                    Math.max(
                      1,
                      current -
                        1,
                    ),
                )
              }
            >
              <ChevronLeft
                size={17}
              />
            </button>

            <button
              type="button"
              disabled={
                pagination.totalPages ===
                  0 ||
                page >=
                  pagination.totalPages
              }
              onClick={() =>
                setPage(
                  (
                    current,
                  ) =>
                    current +
                    1,
                )
              }
            >
              <ChevronRight
                size={17}
              />
            </button>
          </div>
        </div>
      </div>

      {/* LOADING DETAIL */}

      {detailLoading && (
        <div className="reports-modal-overlay">
          <div className="reports-modal-loading">
            Đang tải chi
            tiết...
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}

      {selectedReport &&
        !detailLoading && (
          <div
            className="reports-modal-overlay"
            onMouseDown={(
              event,
            ) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                setSelectedReport(
                  null,
                );
              }
            }}
          >
            <div className="reports-modal">
              <div className="reports-modal-header">
                <div>
                  <span>
                    Báo cáo #
                    {
                      selectedReport.id
                    }
                  </span>

                  <h2>
                    {targetLabel(
                      selectedReport.targetType,
                    )}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedReport(
                      null,
                    )
                  }
                >
                  <X
                    size={
                      22
                    }
                  />
                </button>
              </div>

              <div className="reports-modal-content">
                <div className="reports-detail-grid">
                  <div>
                    <label>
                      Trạng thái
                    </label>

                    <span
                      className={`reports-status ${selectedReport.status.toLowerCase()}`}
                    >
                      {statusLabel(
                        selectedReport.status,
                      )}
                    </span>
                  </div>

                  <div>
                    <label>
                      Lý do
                    </label>

                    <strong>
                      {reasonLabel(
                        selectedReport.reason,
                      )}
                    </strong>
                  </div>

                  <div>
                    <label>
                      Ngày báo cáo
                    </label>

                    <strong>
                      {formatDate(
                        selectedReport.createdAt,
                      )}
                    </strong>
                  </div>

                  <div>
                    <label>
                      Admin xử lý
                    </label>

                    <strong>
                      {selectedReport
                        .reviewedBy
                        ?.fullName ||
                        "Chưa có"}
                    </strong>

                    {selectedReport.status ===
                      "REVIEWING" &&
                      selectedReport.reviewedBy && (
                        <small className="reports-review-owner">
                          Đã được nhận xử lý
                        </small>
                      )}
                  </div>
                </div>

                <section className="reports-detail-section">
                  <h3>
                    Người báo cáo
                  </h3>

                  <div className="reports-user-box">
                    <UserRound
                      size={
                        20
                      }
                    />

                    <div>
                      <strong>
                        {selectedReport
                          .reporter
                          ?.fullName ||
                          "Tài khoản đã xóa"}
                      </strong>

                      <span>
                        {selectedReport
                          .reporter
                          ?.studentId ||
                          selectedReport
                            .reporter
                            ?.email ||
                          "Không còn thông tin"}
                      </span>

                      <small>
                        {selectedReport
                          .reporter
                          ?.email ||
                          "Người báo cáo không còn tồn tại trong hệ thống."}
                      </small>
                    </div>
                  </div>
                </section>

                <section className="reports-detail-section">
                  <h3>
                    Nội dung bị
                    báo cáo
                  </h3>

                  <div className="reports-target-content">
                    {getTargetContent(
                      selectedReport,
                    )}
                  </div>
                </section>

                {selectedReport.description && (
                  <section className="reports-detail-section">
                    <h3>
                      Mô tả báo
                      cáo
                    </h3>

                    <p>
                      {
                        selectedReport.description
                      }
                    </p>
                  </section>
                )}

                <section className="reports-detail-section">
                  <h3>
                    Snapshot tại
                    thời điểm báo
                    cáo
                  </h3>

                  <pre className="reports-snapshot">
                    {renderSnapshot(
                      selectedReport.targetSnapshot,
                    )}
                  </pre>
                </section>

                {selectedReport.status !==
                  "RESOLVED" &&
                  selectedReport.status !==
                    "DISMISSED" && (
                    <section className="reports-detail-section">
                      <h3>
                        Ghi chú quản
                        trị
                      </h3>

                      <textarea
                        value={
                          adminNote
                        }
                        onChange={(
                          event,
                        ) =>
                          setAdminNote(
                            event
                              .target
                              .value,
                          )
                        }
                        maxLength={
                          1000
                        }
                        placeholder="Nhập ghi chú xử lý..."
                        disabled={
                          actionLoading
                        }
                      />

                      <small className="reports-note-count">
                        {
                          adminNote.length
                        }
                        /1000
                      </small>
                    </section>
                  )}

                {selectedReport.adminNote &&
                  (selectedReport.status ===
                    "RESOLVED" ||
                    selectedReport.status ===
                      "DISMISSED") && (
                    <section className="reports-detail-section">
                      <h3>
                        Ghi chú xử
                        lý
                      </h3>

                      <div className="reports-admin-note">
                        {
                          selectedReport.adminNote
                        }
                      </div>
                    </section>
                  )}
              </div>

              {/* ACTION */}

              <div className="reports-modal-footer">
                {selectedReport.status ===
                  "PENDING" && (
                  <button
                    type="button"
                    className="reports-review-button"
                    disabled={
                      actionLoading
                    }
                    onClick={() =>
                      handleReview(
                        "REVIEWING",
                      )
                    }
                  >
                    <Eye
                      size={
                        17
                      }
                    />

                    Nhận xử lý
                  </button>
                )}

                {selectedReport.status ===
                  "REVIEWING" && (
                  <>
                    <button
                      type="button"
                      className="reports-dismiss-button"
                      disabled={
                        actionLoading
                      }
                      onClick={() =>
                        handleReview(
                          "DISMISSED",
                        )
                      }
                    >
                      <XCircle
                        size={
                          17
                        }
                      />

                      Bỏ qua
                    </button>

                    <button
                      type="button"
                      className="reports-resolve-button"
                      disabled={
                        actionLoading
                      }
                      onClick={() =>
                        handleReview(
                          "RESOLVED",
                        )
                      }
                    >
                      <CheckCircle2
                        size={
                          17
                        }
                      />

                      Đã xử lý
                    </button>
                  </>
                )}

                {(selectedReport.status ===
                  "RESOLVED" ||
                  selectedReport.status ===
                    "DISMISSED") && (
                  <div className="reports-finished">
                    <CheckCircle2
                      size={
                        18
                      }
                    />

                    Hoàn tất lúc{" "}
                    {formatDate(
                      selectedReport.reviewedAt,
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
}