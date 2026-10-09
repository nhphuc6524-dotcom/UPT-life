import {
  useEffect,
  useState,
} from "react";

import {
  MessageSquare,
  Trash2,
} from "lucide-react";

import { api } from "../services/api";

type Comment = {
  id: number;

  content: string;

  postId: number;

  isAnonymous?: boolean;

  createdAt?: string;

  author?: {
    id: number;

    fullName: string;

    studentId?: string;

    email?: string;
  };

  post?: {
    id: number;

    content: string;

    isAnonymous?: boolean;

    confessionNumber?: number | null;
  };
};

export default function Comments() {
  const [comments, setComments] =
    useState<Comment[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const response =
        await api.get(
          "/admin/comments"
        );

      const list =
        Array.isArray(
          response.data?.data
        )
          ? response.data.data
          : [];

      setComments(list);
    } catch (error: any) {
      console.error(
        "Comments API error:",
        error
      );

      setComments([]);

      setError(
        error?.response?.data
          ?.message ||
          "Không thể tải danh sách bình luận."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(
    id: number
  ) {
    const confirmed =
      window.confirm(
        "Bạn có chắc muốn xóa bình luận này?"
      );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(
        `/admin/comments/${id}`
      );

      setComments((current) =>
        current.filter(
          (comment) =>
            comment.id !== id
        )
      );
    } catch (error: any) {
      console.error(
        "Delete comment error:",
        error
      );

      alert(
        error?.response?.data
          ?.message ||
          "Không thể xóa bình luận."
      );
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>
            Quản lý bình luận
          </h2>

          <p>
            Kiểm duyệt bình luận được
            đăng trên UPT Life.
          </p>
        </div>

        <button
          className="primary-btn small"
          onClick={load}
          type="button"
        >
          Làm mới
        </button>
      </div>

      {error && (
        <div className="error-box">
          {error}
        </div>
      )}

      <div className="panel">
        <div className="toolbar">
          <span>
            {comments.length} bình luận
          </span>

          <button
            className="icon-btn"
            onClick={load}
            type="button"
            title="Làm mới"
          >
            <MessageSquare
              size={18}
            />
          </button>
        </div>

        <div className="post-list">
          {loading ? (
            <div className="empty">
              Đang tải...
            </div>
          ) : comments.length ===
            0 ? (
            <div className="empty">
              Không có dữ liệu.
            </div>
          ) : (
            comments.map(
              (comment) => (
                <article
                  className="post-row"
                  key={comment.id}
                >
                  <div className="post-main">
                    <div className="person">
                      <div className="avatar sm">
                        {comment.isAnonymous
                          ? "?"
                          : comment.author
                              ?.fullName
                              ?.slice(
                                0,
                                1
                              ) ||
                            "U"}
                      </div>

                      <div>
                        <b>
                          {comment.isAnonymous
                            ? "Ẩn danh"
                            : comment.author
                                ?.fullName ||
                              "Sinh viên"}
                        </b>

                        <small>
                          {comment.createdAt
                            ? new Date(
                                comment.createdAt
                              ).toLocaleString(
                                "vi-VN"
                              )
                            : ""}
                        </small>
                      </div>
                    </div>

                    <p>
                      {comment.content}
                    </p>

                    <div className="post-meta">
                      Bài viết #
                      {comment.postId}

                      {"  "}

                      {comment.post
                        ?.isAnonymous
                        ? comment.post
                            .confessionNumber
                          ? `#cfs${comment.post.confessionNumber}`
                          : "Confession"
                        : "Bài viết thường"}
                    </div>

                    {comment.post
                      ?.content && (
                      <p>
                        <b>
                          Nội dung bài:
                        </b>{" "}
                        {comment.post
                          .content
                          .length > 120
                          ? `${comment.post.content.slice(
                              0,
                              120
                            )}...`
                          : comment.post
                              .content}
                      </p>
                    )}
                  </div>

                  <button
                    className="danger-btn"
                    onClick={() =>
                      remove(
                        comment.id
                      )
                    }
                    type="button"
                    title="Xóa bình luận"
                  >
                    <Trash2
                      size={17}
                    />
                  </button>
                </article>
              )
            )
          )}
        </div>
      </div>
    </div>
  );
}