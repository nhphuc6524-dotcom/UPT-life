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
  Heart,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { api } from "../services/api";

import "./Posts.css";

type AdminPost = {
  id: number;
  content: string;

  privacy:
    | "PUBLIC"
    | "FRIENDS"
    | string;

  isAnonymous: boolean;
  confessionNumber:
    | number
    | null;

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

  club:
    | {
        id: number;
        name: string;
        shortName: string;
      }
    | null;

  images: Array<{
    id: number;
    imageUrl: string;
  }>;

  _count: {
    likes: number;
    comments: number;
    reports: number;
  };
};

type PostsResponse = {
  success: boolean;

  data: AdminPost[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  summary: {
    active: number;
    deleted: number;
    confessions: number;
  };
};

const PAGE_SIZE = 12;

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
  post,
}: {
  post: AdminPost;
}) {
  const [
    failed,
    setFailed,
  ] = useState(false);

  const avatar =
    getAssetUrl(
      post.author.avatarUrl,
    );

  return (
    <div className="posts-avatar">
      {avatar && !failed ? (
        <img
          src={avatar}
          alt={
            post.author.fullName
          }
          onError={() =>
            setFailed(true)
          }
        />
      ) : (
        <span>
          {post.author.fullName
            ?.trim()
            .slice(0, 1)
            .toUpperCase() ||
            "U"}
        </span>
      )}
    </div>
  );
}

export default function Posts() {
  const [
    posts,
    setPosts,
  ] =
    useState<
      AdminPost[]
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
    type,
    setType,
  ] =
    useState<
      "all" | "post" | "confession"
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
      confessions: 0,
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
    selectedPost,
    setSelectedPost,
  ] =
    useState<
      AdminPost | null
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
            await api.get<PostsResponse>(
              "/admin/posts",
              {
                params: {
                  q:
                    debouncedQ ||
                    undefined,

                  status,
                  type,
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

          setPosts(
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
              confessions:
                0,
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
            "Posts API error:",
            requestError,
          );

          setPosts([]);

          setError(
            requestError
              ?.response?.data
              ?.message ||
              "Không thể tải danh sách bài viết.",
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
        type,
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

  function changeType(
    value:
      | "all"
      | "post"
      | "confession",
  ) {
    setPage(1);
    setType(value);
  }

  async function softDelete(
    post: AdminPost,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const reason =
      window.prompt(
        post.isAnonymous
          ? `Nhập lý do ẩn Confession #${post.confessionNumber ?? post.id}:`
          : `Nhập lý do ẩn bài viết của ${post.author.fullName}:`,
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
        "Bài viết sẽ bị ẩn khỏi UPT Life nhưng vẫn có thể khôi phục. Tiếp tục?",
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        post.id,
      );

      const response =
        await api.delete(
          `/admin/posts/${post.id}`,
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
          "Đã ẩn bài viết.",
      );

      setSelectedPost(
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
          "Không thể ẩn bài viết.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  async function restore(
    post: AdminPost,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        "Khôi phục và hiển thị lại bài viết này trên UPT Life?",
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        post.id,
      );

      const response =
        await api.patch(
          `/admin/posts/${post.id}/restore`,
        );

      window.alert(
        response.data
          ?.message ||
          "Đã khôi phục bài viết.",
      );

      setSelectedPost(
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
          "Không thể khôi phục bài viết.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  return (
    <div className="posts-page">
      <div className="posts-page-header">
        <div>
          <span className="posts-eyebrow">
            UPT LIFE • ADMIN
          </span>

          <h2>
            Quản lý bài viết
          </h2>

          <p>
            Kiểm duyệt bài viết và Confession được đăng trên UPT Life.
          </p>
        </div>

        <button
          type="button"
          className="posts-refresh"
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
                ? "posts-spin"
                : ""
            }
          />

          {refreshing
            ? "Đang làm mới"
            : "Làm mới"}
        </button>
      </div>

      <div className="posts-summary-grid">
        <div className="posts-summary-card">
          <span>
            Đang hiển thị
          </span>

          <strong>
            {summary.active}
          </strong>
        </div>

        <div className="posts-summary-card">
          <span>
            Đã ẩn
          </span>

          <strong>
            {summary.deleted}
          </strong>
        </div>

        <div className="posts-summary-card">
          <span>
            Confession
          </span>

          <strong>
            {summary.confessions}
          </strong>
        </div>
      </div>

      {error && (
        <div className="posts-error">
          {error}
        </div>
      )}

      <section className="posts-panel">
        <div className="posts-toolbar">
          <div className="posts-search">
            <Search
              size={18}
            />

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
              placeholder="Tìm nội dung, tên sinh viên, MSSV hoặc email..."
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

          <div className="posts-filters">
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
                type
              }
              onChange={(
                event,
              ) =>
                changeType(
                  event.target
                    .value as
                    | "all"
                    | "post"
                    | "confession",
                )
              }
            >
              <option value="all">
                Tất cả loại
              </option>

              <option value="post">
                Bài viết
              </option>

              <option value="confession">
                Confession
              </option>
            </select>

            <span className="posts-total">
              {pagination.total} kết quả
            </span>
          </div>
        </div>

        <div className="posts-list">
          {loading ? (
            <div className="posts-empty">
              <RefreshCw
                size={22}
                className="posts-spin"
              />

              <span>
                Đang tải bài viết...
              </span>
            </div>
          ) : posts.length ===
            0 ? (
            <div className="posts-empty">
              <Search size={24} />

              <strong>
                Không có bài viết phù hợp
              </strong>

              <span>
                Thử thay đổi từ khóa hoặc bộ lọc.
              </span>
            </div>
          ) : (
            posts.map(
              (post) => {
                const firstImage =
                  post.images[0]
                    ? getAssetUrl(
                        post
                          .images[0]
                          .imageUrl,
                      )
                    : null;

                const processing =
                  processingId ===
                  post.id;

                return (
                  <article
                    className={
                      post.isDeleted
                        ? "posts-row posts-row--deleted"
                        : "posts-row"
                    }
                    key={
                      post.id
                    }
                  >
                    <div className="posts-author">
                      <AuthorAvatar
                        post={
                          post
                        }
                      />

                      <div className="posts-author-copy">
                        <div className="posts-author-line">
                          <strong>
                            {post.isAnonymous
                              ? `Confession #${post.confessionNumber ?? post.id}`
                              : post.author.fullName}
                          </strong>

                          {post.isAnonymous && (
                            <span className="posts-type-badge posts-type-badge--confession">
                              Ẩn danh
                            </span>
                          )}

                          {post.isDeleted && (
                            <span className="posts-type-badge posts-type-badge--deleted">
                              Đã ẩn
                            </span>
                          )}
                        </div>

                        <span>
                          {post.isAnonymous
                            ? `Tác giả nội bộ: ${post.author.fullName} • ${post.author.studentId}`
                            : `${post.author.studentId} • ${post.author.email}`}
                        </span>

                        <small>
                          {formatDateTime(
                            post.createdAt,
                          )}

                          {post.club
                            ? ` • ${post.club.shortName || post.club.name}`
                            : ""}
                        </small>
                      </div>
                    </div>

                    <div className="posts-content-layout">
                      <div className="posts-content">
                        <p>
                          {
                            post.content
                          }
                        </p>

                        <div className="posts-meta">
                          <span>
                            <Heart size={15} />
                            {post._count.likes}
                          </span>

                          <span>
                            <MessageCircle size={15} />
                            {post._count.comments}
                          </span>

                          <span
                            className={
                              post._count.reports > 0
                                ? "posts-meta-report posts-meta-report--active"
                                : "posts-meta-report"
                            }
                          >
                            <Flag size={15} />
                            {post._count.reports}
                          </span>

                          {post.images.length > 0 && (
                            <span>
                              <ImageIcon size={15} />
                              {post.images.length}
                            </span>
                          )}

                          <span className="posts-privacy">
                            {post.privacy === "FRIENDS"
                              ? "Bạn bè"
                              : "Công khai"}
                          </span>
                        </div>

                        {post.isDeleted &&
                          post.deletionReason && (
                            <div className="posts-deletion-note">
                              <strong>
                                Lý do ẩn:
                              </strong>{" "}
                              {
                                post.deletionReason
                              }
                            </div>
                          )}
                      </div>

                      {firstImage && (
                        <button
                          type="button"
                          className="posts-thumbnail"
                          onClick={() =>
                            setSelectedPost(
                              post,
                            )
                          }
                          title="Xem bài viết"
                        >
                          <img
                            src={
                              firstImage
                            }
                            alt=""
                          />

                          {post.images.length > 1 && (
                            <span>
                              +{post.images.length - 1}
                            </span>
                          )}
                        </button>
                      )}
                    </div>

                    <details className="posts-action-menu">
                      <summary
                        title="Thao tác"
                        aria-label="Thao tác bài viết"
                      >
                        <MoreHorizontal size={20} />
                      </summary>

                      <div className="posts-action-dropdown">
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

                            setSelectedPost(
                              post,
                            );
                          }}
                        >
                          <Eye size={16} />
                          Xem chi tiết
                        </button>

                        {post.isDeleted ? (
                          <button
                            type="button"
                            className="posts-action-restore"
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
                                post,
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
                            className="posts-action-delete"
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
                                post,
                              );
                            }}
                          >
                            <Trash2 size={16} />

                            {processing
                              ? "Đang xử lý..."
                              : "Ẩn bài viết"}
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

        <div className="posts-pagination">
          <div>
            <strong>
              Trang {pagination.page}
            </strong>

            <span>
              / {pagination.totalPages}
            </span>
          </div>

          <div className="posts-pagination-actions">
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

      {selectedPost && (
        <div
          className="posts-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() =>
            setSelectedPost(
              null,
            )
          }
        >
          <div
            className="posts-modal"
            onClick={(
              event,
            ) =>
              event.stopPropagation()
            }
          >
            <div className="posts-modal-header">
              <div>
                <span className="posts-eyebrow">
                  CHI TIẾT BÀI VIẾT
                </span>

                <h3>
                  {selectedPost.isAnonymous
                    ? `Confession #${selectedPost.confessionNumber ?? selectedPost.id}`
                    : selectedPost.author.fullName}
                </h3>

                <p>
                  {formatDateTime(
                    selectedPost.createdAt,
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedPost(
                    null,
                  )
                }
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="posts-modal-author">
              <AuthorAvatar
                post={
                  selectedPost
                }
              />

              <div>
                <strong>
                  {
                    selectedPost.author.fullName
                  }
                </strong>

                <span>
                  {selectedPost.author.studentId} • {selectedPost.author.email}
                </span>
              </div>
            </div>

            <div className="posts-modal-content">
              {
                selectedPost.content
              }
            </div>

            {selectedPost.images.length > 0 && (
              <div
                className={
                  selectedPost.images.length === 1
                    ? "posts-gallery posts-gallery--single"
                    : "posts-gallery"
                }
              >
                {selectedPost.images.map(
                  (image) => {
                    const src =
                      getAssetUrl(
                        image.imageUrl,
                      );

                    return src ? (
                      <img
                        key={
                          image.id
                        }
                        src={
                          src
                        }
                        alt=""
                      />
                    ) : null;
                  },
                )}
              </div>
            )}

            <div className="posts-modal-stats">
              <span>
                <Heart size={16} />
                {selectedPost._count.likes} lượt thích
              </span>

              <span>
                <MessageCircle size={16} />
                {selectedPost._count.comments} bình luận
              </span>

              <span>
                <Flag size={16} />
                {selectedPost._count.reports} báo cáo
              </span>
            </div>

            {selectedPost.isDeleted &&
              selectedPost.deletionReason && (
                <div className="posts-modal-deleted">
                  <strong>
                    Bài viết đang bị ẩn
                  </strong>

                  <span>
                    Lý do: {selectedPost.deletionReason}
                  </span>

                  <span>
                    Thời gian: {formatDateTime(selectedPost.deletedAt)}
                  </span>
                </div>
              )}

            <div className="posts-modal-footer">
              <button
                type="button"
                className="posts-modal-cancel"
                onClick={() =>
                  setSelectedPost(
                    null,
                  )
                }
              >
                Đóng
              </button>

              {selectedPost.isDeleted ? (
                <button
                  type="button"
                  className="posts-modal-restore"
                  disabled={
                    processingId ===
                    selectedPost.id
                  }
                  onClick={() =>
                    void restore(
                      selectedPost,
                    )
                  }
                >
                  <RotateCcw size={16} />
                  Khôi phục
                </button>
              ) : (
                <button
                  type="button"
                  className="posts-modal-delete"
                  disabled={
                    processingId ===
                    selectedPost.id
                  }
                  onClick={() =>
                    void softDelete(
                      selectedPost,
                    )
                  }
                >
                  <Trash2 size={16} />
                  Ẩn bài viết
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
