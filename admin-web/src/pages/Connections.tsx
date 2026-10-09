import {
  useEffect,
  useState,
} from "react";

import {
  GraduationCap,
  Trash2,
} from "lucide-react";

import { api } from "../services/api";

type ConnectionUser = {
  id: number;
  fullName: string;
  studentId?: string;
  email?: string;
};

type Connection = {
  id: number;

  senderId: number;
  receiverId: number;

  status:
    | "PENDING"
    | "ACCEPTED"
    | "REJECTED"
    | string;

  createdAt?: string;
  updatedAt?: string;

  sender?: ConnectionUser;
  receiver?: ConnectionUser;
};

export default function Connections() {
  const [
    connections,
    setConnections,
  ] = useState<Connection[]>([]);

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
          "/admin/connections"
        );

      const list =
        Array.isArray(
          response.data?.data
        )
          ? response.data.data
          : [];

      setConnections(list);
    } catch (error: any) {
      console.error(
        "Connections API error:",
        error
      );

      setConnections([]);

      setError(
        error?.response?.data
          ?.message ||
          "Không thể tải danh sách kết nối."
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
        "Bạn có chắc muốn xóa kết nối này?"
      );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(
        `/admin/connections/${id}`
      );

      setConnections(
        (current) =>
          current.filter(
            (connection) =>
              connection.id !== id
          )
      );
    } catch (error: any) {
      console.error(
        "Delete connection error:",
        error
      );

      alert(
        error?.response?.data
          ?.message ||
          "Không thể xóa kết nối."
      );
    }
  }

  function getStatusLabel(
    status: string
  ) {
    switch (status) {
      case "ACCEPTED":
        return "Đã kết bạn";

      case "PENDING":
        return "Đang chờ";

      case "REJECTED":
        return "Đã từ chối";

      default:
        return status;
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>
            Quản lý kết nối
          </h2>

          <p>
            Quản lý quan hệ kết nối
            giữa sinh viên UPT Life.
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
            {connections.length} kết nối
          </span>

          <button
            className="icon-btn"
            onClick={load}
            type="button"
            title="Làm mới"
          >
            <GraduationCap
              size={18}
            />
          </button>
        </div>

        <div className="post-list">
          {loading ? (
            <div className="empty">
              Đang tải...
            </div>
          ) : connections.length ===
            0 ? (
            <div className="empty">
              Không có dữ liệu.
            </div>
          ) : (
            connections.map(
              (connection) => (
                <article
                  className="post-row"
                  key={connection.id}
                >
                  <div className="post-main">
                    <div className="person">
                      <div className="avatar sm">
                        {connection.sender
                          ?.fullName
                          ?.slice(
                            0,
                            1
                          ) || "U"}
                      </div>

                      <div>
                        <b>
                          {connection.sender
                            ?.fullName ||
                            "Sinh viên"}
                        </b>

                        <small>
                          {connection.sender
                            ?.studentId ||
                            ""}
                        </small>
                      </div>
                    </div>

                    <p>
                      Gửi kết nối đến
                    </p>

                    <div className="person">
                      <div className="avatar sm">
                        {connection.receiver
                          ?.fullName
                          ?.slice(
                            0,
                            1
                          ) || "U"}
                      </div>

                      <div>
                        <b>
                          {connection.receiver
                            ?.fullName ||
                            "Sinh viên"}
                        </b>

                        <small>
                          {connection.receiver
                            ?.studentId ||
                            ""}
                        </small>
                      </div>
                    </div>

                    <div className="post-meta">
                      Trạng thái:{" "}
                      {getStatusLabel(
                        connection.status
                      )}

                      {"  "}

                      {connection.createdAt
                        ? new Date(
                            connection.createdAt
                          ).toLocaleString(
                            "vi-VN"
                          )
                        : ""}
                    </div>
                  </div>

                  <button
                    className="danger-btn"
                    onClick={() =>
                      remove(
                        connection.id
                      )
                    }
                    type="button"
                    title="Xóa kết nối"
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