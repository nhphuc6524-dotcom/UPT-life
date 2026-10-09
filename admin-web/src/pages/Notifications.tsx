import {
  useEffect,
  useState,
} from "react";

import {
  Bell,
  Trash2,
} from "lucide-react";

import { api } from "../services/api";

type NotificationUser = {
  id: number;
  fullName: string;
  studentId?: string;
  email?: string;
  avatarUrl?: string | null;
};

type Notification = {
  id: number;

  type: string;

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

  createdAt?: string;

  receiver?: NotificationUser | null;

  creator?: NotificationUser | null;
};

export default function Notifications() {
  const [
    notifications,
    setNotifications,
  ] = useState<Notification[]>([]);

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
          "/admin/notifications"
        );

      const list =
        Array.isArray(
          response.data?.data
        )
          ? response.data.data
          : [];

      setNotifications(list);
    } catch (error: any) {
      console.error(
        "Notifications API error:",
        error
      );

      setNotifications([]);

      setError(
        error?.response?.data
          ?.message ||
          "Không thể tải danh sách thông báo."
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
        "Bạn có chắc muốn xóa thông báo này?"
      );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(
        `/admin/notifications/${id}`
      );

      setNotifications(
        (current) =>
          current.filter(
            (notification) =>
              notification.id !== id
          )
      );
    } catch (error: any) {
      console.error(
        "Delete notification error:",
        error
      );

      alert(
        error?.response?.data
          ?.message ||
          "Không thể xóa thông báo."
      );
    }
  }

  function getTypeLabel(
    type: string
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

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>
            Quản lý thông báo
          </h2>

          <p>
            Theo dõi và quản lý
            thông báo trên UPT Life.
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
            {notifications.length} thông báo
          </span>

          <button
            className="icon-btn"
            onClick={load}
            type="button"
            title="Làm mới"
          >
            <Bell size={18} />
          </button>
        </div>

        <div className="post-list">
          {loading ? (
            <div className="empty">
              Đang tải...
            </div>
          ) : notifications.length ===
            0 ? (
            <div className="empty">
              Không có dữ liệu.
            </div>
          ) : (
            notifications.map(
              (notification) => (
                <article
                  className="post-row"
                  key={
                    notification.id
                  }
                >
                  <div className="post-main">
                    <div className="person">
                      <div className="avatar sm">
                        <Bell
                          size={16}
                        />
                      </div>

                      <div>
                        <b>
                          {
                            notification.title
                          }
                        </b>

                        <small>
                          {notification.createdAt
                            ? new Date(
                                notification.createdAt
                              ).toLocaleString(
                                "vi-VN"
                              )
                            : ""}
                        </small>
                      </div>
                    </div>

                    <p>
                      {
                        notification.message
                      }
                    </p>

                    <div className="post-meta">
                      Loại:{" "}
                      {getTypeLabel(
                        notification.type
                      )}

                      {"  "}

                      {notification.isRead
                        ? "Đã đọc"
                        : "Chưa đọc"}
                    </div>

                    <p>
                      <b>
                        Người nhận:
                      </b>{" "}
                      {notification.receiver
                        ?.fullName ||
                        `User #${notification.receiverId}`}
                    </p>

                    {notification.receiver
                      ?.studentId && (
                      <div className="post-meta">
                        MSSV:{" "}
                        {
                          notification
                            .receiver
                            .studentId
                        }
                      </div>
                    )}

                    {notification.creator && (
                      <p>
                        <b>
                          Người tạo:
                        </b>{" "}
                        {
                          notification
                            .creator
                            .fullName
                        }
                      </p>
                    )}

                    {notification.targetId !==
                      null && (
                      <div className="post-meta">
                        Target ID:{" "}
                        {
                          notification.targetId
                        }
                      </div>
                    )}
                  </div>

                  <button
                    className="danger-btn"
                    onClick={() =>
                      remove(
                        notification.id
                      )
                    }
                    type="button"
                    title="Xóa thông báo"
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