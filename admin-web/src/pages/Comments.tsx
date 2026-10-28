import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Flag,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

import { api } from "../services/api";

import "./Comments.css";

type AdminComment = {
  id: number;
  content: string;
  postId: number;

  isAnonymous: boolean;

  isDeleted: boolean;

  deletedAt:
    | string
    | null;

  deletedById:
    | number
    | null;

  deletionReason:
    | string
    | null;

  createdAt: string;
  updatedAt: string;

  author: {
    id: number;
    fullName: string;
    studentId: string;
    email: string;
    avatarUrl:
      | string
      | null;
  };

  post: {
    id: number;
    content: string;

    isAnonymous: boolean;

    confessionNumber:
      | number
      | null;

    isDeleted: boolean;

    author: {
      id: number;
      fullName: string;
      studentId: string;
    };
  };

  _count: {
    reports: number;
  };
};

type CommentsResponse = {
  success: boolean;

  data: AdminComment[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  summary: {
    active: number;
    deleted: number;
    anonymous: number;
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

function AuthorAvatar({
  comment,
}: {
  comment: AdminComment;
}) {
  const [
    failed,
    setFailed,
  ] =
    useState(false);

  const avatar =
    getAssetUrl(
      comment.author.avatarUrl,
    );

  return (
    <div className="comments-avatar">
      {avatar &&
      !failed &&
      !comment.isAnonymous ? (
        <img
          src={avatar}
          alt={
            comment.author.fullName
          }
          onError={() =>
            setFailed(true)
          }
        />
      ) : (
        <span>
          {comment.isAnonymous
            ? "?"
            : comment.author.fullName
                ?.trim()
                .slice(0, 1)
                .toUpperCase() ||
              "U"}
        </span>
      )}
    </div>
  );
}

export default function Comments() {
  const [
    comments,
    setComments,
  ] =
    useState<
      AdminComment[]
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
      "active" | "deleted" | "all"
    >("active");

  const [
    anonymous,
    setAnonymous,
  ] =
    useState<
      "all" | "yes" | "no"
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
      active: 0,
      deleted: 0,
      anonymous: 0,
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
    selectedComment,
    setSelectedComment,
  ] =
    useState<
      AdminComment | null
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
            await api.get<CommentsResponse>(
              "/admin/comments",
              {
                params: {
                  q:
                    debouncedQ ||
                    undefined,

                  status,

                  anonymous,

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

          setComments(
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
              active: 0,
              deleted: 0,
              anonymous: 0,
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
            "Comments API error:",
            requestError,
          );

          setComments([]);

          setError(
            requestError
              ?.response?.data
              ?.message ||
              "Không thể tải danh sách bình luận.",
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
        anonymous,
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
      | "active"
      | "deleted"
      | "all",
  ) {
    setPage(1);
    setStatus(value);
  }

  function changeAnonymous(
    value:
      | "all"
      | "yes"
      | "no",
  ) {
    setPage(1);
    setAnonymous(value);
  }

  async function softDelete(
    comment: AdminComment,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const reason =
      window.prompt(
        "Nhập lý do ẩn bình luận:",
        "",
      );

    if (
      reason ===
      null
    ) {
      return;
    }

    const normalized =
      reason.trim();

    if (!normalized) {
      window.alert(
        "Vui lòng nhập lý do.",
      );

      return;
    }

    if (
      normalized.length >
      500
    ) {
      window.alert(
        "Lý do không được vượt quá 500 ký tự.",
      );

      return;
    }

    const confirmed =
      window.confirm(
        "Bình luận sẽ bị ẩn khỏi UPT Life nhưng vẫn có thể khôi phục. Tiếp tục?",
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        comment.id,
      );

      const response =
        await api.delete(
          `/admin/comments/${comment.id}`,
          {
            data: {
              reason:
                normalized,
            },
          },
        );

      window.alert(
        response.data
          ?.message ||
          "Đã ẩn bình luận.",
      );

      setSelectedComment(
        null,
      );

      await load(
        false,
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

      window.alert(
        requestError
          ?.response?.data
          ?.message ||
          "Không thể ẩn bình luận.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  async function restore(
    comment: AdminComment,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        "Khôi phục và hiển thị lại bình luận này?",
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        comment.id,
      );

      const response =
        await api.patch(
          `/admin/comments/${comment.id}/restore`,
        );

      window.alert(
        response.data
          ?.message ||
          "Đã khôi phục bình luận.",
      );

      setSelectedComment(
        null,
      );

      await load(
        false,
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

      window.alert(
        requestError
          ?.response?.data
          ?.message ||
          "Không thể khôi phục bình luận.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  return (
    <div className="comments-page">
      <div className="comments-heading">
        <div>
          <span className="comments-eyebrow">
            UPT LIFE • ADMIN
          </span>

          <h2>
            Quản lý bình luận
          </h2>

          <p>
            Kiểm duyệt bình luận được đăng trên bài viết và Confession.
          </p>
        </div>

        <button
          type="button"
          className="comments-refresh"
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
                ? "comments-spin"
                : ""
            }
          />

          {refreshing
            ? "Đang làm mới"
            : "Làm mới"}
        </button>
      </div>

      <div className="comments-stats">
        <div className="comments-stat">
          <MessageSquare size={20} />

          <div>
            <span>
              Đang hiển thị
            </span>

            <strong>
              {summary.active}
            </strong>
          </div>
        </div>

        <div className="comments-stat comments-stat--deleted">
          <Trash2 size={20} />

          <div>
            <span>
              Đã ẩn
            </span>

            <strong>
              {summary.deleted}
            </strong>
          </div>
        </div>

        <div className="comments-stat comments-stat--anonymous">
          <UserRound size={20} />

          <div>
            <span>
              Ẩn danh
            </span>

            <strong>
              {summary.anonymous}
            </strong>
          </div>
        </div>
      </div>

      {error && (
        <div className="comments-error">
          {error}
        </div>
      )}

      <section className="comments-panel">
        <div className="comments-toolbar">
          <div className="comments-search">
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
              placeholder="Tìm bình luận, tên, MSSV, email hoặc nội dung bài viết..."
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

          <div className="comments-filters">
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
                    | "active"
                    | "deleted"
                    | "all",
                )
              }
            >
              <option value="active">
                Đang hiển thị
              </option>

              <option value="deleted">
                Đã ẩn
              </option>

              <option value="all">
                Tất cả trạng thái
              </option>
            </select>

            <select
              value={
                anonymous
              }
              onChange={(
                event,
              ) =>
                changeAnonymous(
                  event.target
                    .value as
                    | "all"
                    | "yes"
                    | "no",
                )
              }
            >
              <option value="all">
                Tất cả bình luận
              </option>

              <option value="yes">
                Chỉ ẩn danh
              </option>

              <option value="no">
                Không ẩn danh
              </option>
            </select>

            <span className="comments-result-count">
              {pagination.total} kết quả
            </span>
          </div>
        </div>

        <div className="comments-list">
          {loading ? (
            <div className="comments-empty">
              <RefreshCw
                size={22}
                className="comments-spin"
              />

              <span>
                Đang tải bình luận...
              </span>
            </div>
          ) : comments.length ===
            0 ? (
            <div className="comments-empty">
              <Search size={24} />

              <strong>
                Không có bình luận phù hợp
              </strong>

              <span>
                Thử thay đổi từ khóa hoặc bộ lọc.
              </span>
            </div>
          ) : (
            comments.map(
              (
                comment,
              ) => {
                const processing =
                  processingId ===
                  comment.id;

                return (
                  <article
                    key={
                      comment.id
                    }
                    className={
                      comment.isDeleted
                        ? "comments-row comments-row--deleted"
                        : "comments-row"
                    }
                  >
                    <div className="comments-author">
                      <AuthorAvatar
                        comment={
                          comment
                        }
                      />

                      <div className="comments-author-copy">
                        <div className="comments-author-name">
                          <strong>
                            {comment.isAnonymous
                              ? "Ẩn danh"
                              : comment.author.fullName}
                          </strong>

                          {comment.isAnonymous && (
                            <span className="comments-badge comments-badge--anonymous">
                              Ẩn danh
                            </span>
                          )}

                          {comment.isDeleted && (
                            <span className="comments-badge comments-badge--deleted">
                              Đã ẩn
                            </span>
                          )}
                        </div>

                        <span>
                          {comment.isAnonymous
                            ? `Tác giả nội bộ: ${comment.author.fullName} • ${comment.author.studentId}`
                            : `${comment.author.studentId} • ${comment.author.email}`}
                        </span>

                        <small>
                          {formatDateTime(
                            comment.createdAt,
                          )}
                        </small>
                      </div>
                    </div>

                    <div className="comments-body">
                      <p>
                        {
                          comment.content
                        }
                      </p>

                      <div className="comments-meta">
                        <span>
                          Bài viết #{comment.postId}
                        </span>

                        <span>
                          {comment.post
                            .isAnonymous
                            ? comment.post
                                .confessionNumber
                              ? `#cfs${comment.post.confessionNumber}`
                              : "Confession"
                            : "Bài viết thường"}
                        </span>

                        <span
                          className={
                            comment._count.reports >
                            0
                              ? "comments-report-count comments-report-count--active"
                              : "comments-report-count"
                          }
                        >
                          <Flag size={14} />
                          {comment._count.reports}
                        </span>
                      </div>

                      <div className="comments-post-preview">
                        <strong>
                          Nội dung bài:
                        </strong>{" "}
                        {comment.post
                          .content
                          .length > 180
                          ? `${comment.post.content.slice(
                              0,
                              180,
                            )}...`
                          : comment.post
                              .content}
                      </div>

                      {comment.isDeleted &&
                        comment.deletionReason && (
                          <div className="comments-deletion-note">
                            <strong>
                              Lý do ẩn:
                            </strong>{" "}
                            {
                              comment.deletionReason
                            }
                          </div>
                        )}
                    </div>

                    <details className="comments-action-menu">
                      <summary
                        title="Thao tác"
                        aria-label="Thao tác bình luận"
                      >
                        <MoreHorizontal size={20} />
                      </summary>

                      <div className="comments-action-dropdown">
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

                            setSelectedComment(
                              comment,
                            );
                          }}
                        >
                          <Eye size={16} />
                          Xem chi tiết
                        </button>

                        {comment.isDeleted ? (
                          <button
                            type="button"
                            className="comments-action-restore"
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

                              void restore(
                                comment,
                              );
                            }}
                          >
                            <RotateCcw size={16} />

                            {processing
                              ? "Đang xử lý..."
                              : "Khôi phục"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="comments-action-delete"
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

                              void softDelete(
                                comment,
                              );
                            }}
                          >
                            <Trash2 size={16} />

                            {processing
                              ? "Đang xử lý..."
                              : "Ẩn bình luận"}
                          </button>
                        )}
                      </div>
                    </details>
                  </article>
                );
              },
            )
          )}
        </div>

        <div className="comments-pagination">
          <div>
            <strong>
              Trang {pagination.page}
            </strong>

            <span>
              / {pagination.totalPages}
            </span>
          </div>

          <div className="comments-pagination-actions">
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

      {selectedComment && (
        <div
          className="comments-modal-overlay"
          role="dialog"
          aria-modal="true"
          onMouseDown={(
            event,
          ) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setSelectedComment(
                null,
              );
            }
          }}
        >
          <div className="comments-modal">
            <div className="comments-modal-header">
              <div>
                <span className="comments-eyebrow">
                  CHI TIẾT BÌNH LUẬN
                </span>

                <h3>
                  Bình luận #{selectedComment.id}
                </h3>

                <p>
                  {formatDateTime(
                    selectedComment.createdAt,
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedComment(
                    null,
                  )
                }
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="comments-modal-content">
              <div className="comments-modal-author">
                <AuthorAvatar
                  comment={
                    selectedComment
                  }
                />

                <div>
                  <strong>
                    {
                      selectedComment.author.fullName
                    }
                  </strong>

                  <span>
                    {selectedComment.author.studentId} • {selectedComment.author.email}
                  </span>

                  {selectedComment.isAnonymous && (
                    <small>
                      Bình luận này được đăng dưới chế độ ẩn danh.
                    </small>
                  )}
                </div>
              </div>

              <section className="comments-detail-section">
                <h4>
                  Nội dung bình luận
                </h4>

                <div className="comments-detail-content">
                  {
                    selectedComment.content
                  }
                </div>
              </section>

              <section className="comments-detail-section">
                <h4>
                  Bài viết gốc
                </h4>

                <div className="comments-detail-post">
                  <div>
                    <strong>
                      {selectedComment.post.isAnonymous
                        ? selectedComment.post.confessionNumber
                          ? `Confession #${selectedComment.post.confessionNumber}`
                          : "Confession"
                        : `Bài viết #${selectedComment.post.id}`}
                    </strong>

                    <span>
                      Tác giả: {selectedComment.post.author.fullName} ({selectedComment.post.author.studentId})
                    </span>
                  </div>

                  <p>
                    {
                      selectedComment.post.content
                    }
                  </p>
                </div>
              </section>

              <div className="comments-detail-grid">
                <div>
                  <span>
                    Báo cáo
                  </span>

                  <strong>
                    {selectedComment._count.reports}
                  </strong>
                </div>

                <div>
                  <span>
                    Trạng thái
                  </span>

                  <strong>
                    {selectedComment.isDeleted
                      ? "Đã ẩn"
                      : "Đang hiển thị"}
                  </strong>
                </div>

                <div>
                  <span>
                    Cập nhật
                  </span>

                  <strong>
                    {formatDateTime(
                      selectedComment.updatedAt,
                    )}
                  </strong>
                </div>
              </div>

              {selectedComment.isDeleted &&
                selectedComment.deletionReason && (
                  <div className="comments-modal-deleted">
                    <strong>
                      Bình luận đang bị ẩn
                    </strong>

                    <span>
                      Lý do: {selectedComment.deletionReason}
                    </span>

                    <span>
                      Thời gian: {formatDateTime(selectedComment.deletedAt)}
                    </span>
                  </div>
                )}
            </div>

            <div className="comments-modal-footer">
              <button
                type="button"
                className="comments-modal-close"
                onClick={() =>
                  setSelectedComment(
                    null,
                  )
                }
              >
                Đóng
              </button>

              {selectedComment.isDeleted ? (
                <button
                  type="button"
                  className="comments-modal-restore"
                  disabled={
                    processingId ===
                    selectedComment.id
                  }
                  onClick={() =>
                    void restore(
                      selectedComment,
                    )
                  }
                >
                  <RotateCcw size={16} />
                  Khôi phục
                </button>
              ) : (
                <button
                  type="button"
                  className="comments-modal-delete"
                  disabled={
                    processingId ===
                    selectedComment.id
                  }
                  onClick={() =>
                    void softDelete(
                      selectedComment,
                    )
                  }
                >
                  <Trash2 size={16} />
                  Ẩn bình luận
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
