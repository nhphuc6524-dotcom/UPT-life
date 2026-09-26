import {
  useEffect,
  useState,
} from "react";

import {
  BookOpen,
  Trash2,
} from "lucide-react";

import { api } from "../services/api";

import type {
  Post,
} from "../types";

export default function Posts() {
  const [posts, setPosts] =
    useState<Post[]>([]);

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
          "/admin/posts"
        );

      const list =
        Array.isArray(
          response.data?.data
        )
          ? response.data.data
          : [];

      setPosts(list);
    } catch (error: any) {
      console.error(
        "Posts API error:",
        error
      );

      setPosts([]);

      setError(
        error?.response?.data
          ?.message ||
          "Không thể tải danh sách bài viết."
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
        "Bạn có chắc muốn xóa bài viết này?"
      );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(
        `/admin/posts/${id}`
      );

      setPosts((current) =>
        current.filter(
          (post) =>
            post.id !== id
        )
      );
    } catch (error: any) {
      console.error(
        "Delete post error:",
        error
      );

      alert(
        error?.response?.data
          ?.message ||
          "Không thể xóa bài viết."
      );
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>
            Quản lý bài viết
          </h2>

          <p>
            Kiểm duyệt nội dung được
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
            {posts.length} bài viết
          </span>

          <button
            className="icon-btn"
            onClick={load}
            type="button"
            title="Làm mới"
          >
            <BookOpen size={18} />
          </button>
        </div>

        <div className="post-list">
          {loading ? (
            <div className="empty">
              Đang tải...
            </div>
          ) : posts.length === 0 ? (
            <div className="empty">
              Không có dữ liệu.
            </div>
          ) : (
            posts.map((post) => (
              <article
                className="post-row"
                key={post.id}
              >
                <div className="post-main">
                  <div className="person">
                    <div className="avatar sm">
                      {post.author?.fullName?.slice(
                        0,
                        1
                      ) || "U"}
                    </div>

                    <div>
                      <b>
                        {post.author
                          ?.fullName ||
                          "Sinh viên"}
                      </b>

                      <small>
                        {post.createdAt
                          ? new Date(
                              post.createdAt
                            ).toLocaleString(
                              "vi-VN"
                            )
                          : ""}
                      </small>
                    </div>
                  </div>

                  <p>
                    {post.content}
                  </p>

                  <div className="post-meta">
                    ❤️{" "}
                    {post._count
                      ?.likes ?? 0}

                    {"  "}

                    💬{" "}
                    {post._count
                      ?.comments ?? 0}

                    {"  "}

                    {post.privacy ||
                      "PUBLIC"}
                  </div>
                </div>

                <button
                  className="danger-btn"
                  onClick={() =>
                    remove(post.id)
                  }
                  type="button"
                  title="Xóa bài viết"
                >
                  <Trash2 size={17} />
                </button>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}