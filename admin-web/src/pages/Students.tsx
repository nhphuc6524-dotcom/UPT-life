import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Search,
} from "lucide-react";

import { api } from "../services/api";

import type {
  Student,
} from "../types";

export default function Students() {
  const [students, setStudents] =
    useState<Student[]>([]);

  const [q, setQ] =
    useState("");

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
          "/admin/students"
        );

      const list =
        Array.isArray(
          response.data?.data
        )
          ? response.data.data
          : [];

      setStudents(list);
    } catch (error: any) {
      console.error(
        "Students API error:",
        error
      );

      setStudents([]);

      setError(
        error?.response?.data
          ?.message ||
          "Không thể tải danh sách sinh viên."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered =
    useMemo(() => {
      const keyword =
        q.trim().toLowerCase();

      if (!keyword) {
        return students;
      }

      return students.filter(
        (student) =>
          `${student.fullName} ${student.studentId} ${student.email}`
            .toLowerCase()
            .includes(keyword)
      );
    }, [students, q]);

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>
            Quản lý sinh viên
          </h2>

          <p>
            Danh sách tài khoản sinh
            viên trên UPT Life.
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
          <div className="search">
            <Search size={18} />

            <input
              value={q}
              onChange={(e) =>
                setQ(e.target.value)
              }
              placeholder="Tìm tên, MSSV hoặc email..."
            />
          </div>

          <span>
            {filtered.length} sinh viên
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>
                  Sinh viên
                </th>

                <th>
                  MSSV
                </th>

                <th>
                  Email
                </th>

                <th>
                  Lớp
                </th>

                <th>
                  Ngành
                </th>

                <th>
                  Trạng thái
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="empty"
                  >
                    Đang tải...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="empty"
                  >
                    Không có dữ liệu.
                  </td>
                </tr>
              ) : (
                filtered.map(
                  (student) => (
                    <tr
                      key={student.id}
                    >
                      <td>
                        <div className="person">
                          <div className="avatar sm">
                            {student.fullName?.slice(
                              0,
                              1
                            )}
                          </div>

                          <b>
                            {
                              student.fullName
                            }
                          </b>
                        </div>
                      </td>

                      <td>
                        {
                          student.studentId
                        }
                      </td>

                      <td>
                        {student.email}
                      </td>

                      <td>
                        {student.className ||
                          "—"}
                      </td>

                      <td>
                        {student.major ||
                          "—"}
                      </td>

                      <td>
                        <span
                          className={
                            student.isOnline
                              ? "badge online"
                              : "badge"
                          }
                        >
                          {student.isOnline
                            ? "Online"
                            : "Offline"}
                        </span>
                      </td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}