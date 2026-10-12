import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  LockKeyhole,
  LockKeyholeOpen,
  Search,
} from "lucide-react";

import {
  api,
  setStudentLock,
} from "../services/api";

import type {
  Student,
} from "../types";

export default function Students() {
  const [
    students,
    setStudents,
  ] = useState<Student[]>([]);

  const [
    q,
    setQ,
  ] = useState("");

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    processingId,
    setProcessingId,
  ] = useState<number | null>(
    null,
  );

  // ============================================================
  // LOAD
  // ============================================================

  async function load(
    showLoading = true,
  ) {
    if (showLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");

    try {
      const response =
        await api.get(
          "/admin/students",
        );

      const list =
        Array.isArray(
          response.data?.data,
        )
          ? response.data.data
          : [];

      setStudents(list);
    } catch (error: any) {
      console.error(
        "Students API error:",
        error,
      );

      setError(
        error?.response?.data
          ?.message ||
          "Không thể tải danh sách sinh viên.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // ============================================================
  // INITIAL LOAD + AUTO REFRESH
  // ============================================================

  useEffect(() => {
    load();

    const interval =
      window.setInterval(
        () => {
          load(false);
        },
        15000,
      );

    return () => {
      window.clearInterval(
        interval,
      );
    };
  }, []);

  // ============================================================
  // LOCK
  // ============================================================

  async function handleLock(
    student: Student,
  ) {
    if (processingId !== null) {
      return;
    }

    const reason =
      window.prompt(
        `Nhập lý do khóa tài khoản ${student.fullName}:`,
        "",
      );

    // Bấm Cancel
    if (reason === null) {
      return;
    }

    const normalizedReason =
      reason.trim();

    if (!normalizedReason) {
      window.alert(
        "Vui lòng nhập lý do khóa tài khoản.",
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Bạn có chắc muốn khóa tài khoản ${student.fullName}?\n\nSinh viên sẽ bị mất phiên đăng nhập hiện tại.`,
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        student.id,
      );

      const result =
        await setStudentLock(
          student.id,
          true,
          normalizedReason,
        );

      window.alert(
        result?.message ||
          "Đã khóa tài khoản.",
      );

      await load(false);
    } catch (error: any) {
      console.error(
        "LOCK STUDENT ERROR:",
        error,
      );

      window.alert(
        error?.response?.data
          ?.message ||
          "Không thể khóa tài khoản.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  // ============================================================
  // UNLOCK
  // ============================================================

  async function handleUnlock(
    student: Student,
  ) {
    if (processingId !== null) {
      return;
    }

    const confirmed =
      window.confirm(
        `Bạn có chắc muốn mở khóa tài khoản ${student.fullName}?`,
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        student.id,
      );

      const result =
        await setStudentLock(
          student.id,
          false,
        );

      window.alert(
        result?.message ||
          "Đã mở khóa tài khoản.",
      );

      await load(false);
    } catch (error: any) {
      console.error(
        "UNLOCK STUDENT ERROR:",
        error,
      );

      window.alert(
        error?.response?.data
          ?.message ||
          "Không thể mở khóa tài khoản.",
      );
    } finally {
      setProcessingId(
        null,
      );
    }
  }

  // ============================================================
  // FILTER
  // ============================================================

  const filtered =
    useMemo(() => {
      const keyword =
        q
          .trim()
          .toLowerCase();

      if (!keyword) {
        return students;
      }

      return students.filter(
        (student) =>
          `${
            student.fullName
          } ${
            student.studentId
          } ${
            student.email
          } ${
            student.className ||
            ""
          } ${
            student.major || ""
          }`
            .toLowerCase()
            .includes(
              keyword,
            ),
      );
    }, [
      students,
      q,
    ]);

  // ============================================================
  // UI
  // ============================================================

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>
            Quản lý sinh viên
          </h2>

          <p>
            Danh sách tài khoản
            sinh viên trên UPT
            Life.
          </p>
        </div>

        <button
          className="primary-btn small"
          onClick={() =>
            load(false)
          }
          disabled={refreshing}
          type="button"
        >
          {refreshing
            ? "Đang làm mới..."
            : "Làm mới"}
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
              placeholder="Tìm tên, MSSV, email, lớp hoặc ngành..."
            />
          </div>

          <span>
            {
              filtered.length
            }{" "}
            sinh viên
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
                  Hoạt động
                </th>

                <th>
                  Tài khoản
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
                    colSpan={8}
                    className="empty"
                  >
                    Đang tải...
                  </td>
                </tr>
              ) : filtered.length ===
                0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="empty"
                  >
                    Không có dữ
                    liệu.
                  </td>
                </tr>
              ) : (
                filtered.map(
                  (
                    student,
                  ) => {
                    const online =
                      !student.isLocked &&
                      student.isOnline;

                    const processing =
                      processingId ===
                      student.id;

                    return (
                      <tr
                        key={
                          student.id
                        }
                      >
                        <td>
                          <div className="person">
                            <div className="avatar sm">
                              {student.fullName
                                ?.trim()
                                .slice(
                                  0,
                                  1,
                                )
                                .toUpperCase()}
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
                          {
                            student.email
                          }
                        </td>

                        <td>
                          {student.className ||
                            "—"}
                        </td>

                        <td>
                          {student.major ||
                            "—"}
                        </td>

                        {/* ONLINE */}

                        <td>
                          <span
                            className={
                              online
                                ? "badge online"
                                : "badge"
                            }
                          >
                            {online
                              ? "Online"
                              : "Offline"}
                          </span>
                        </td>

                        {/* ACCOUNT */}

                        <td>
                          <span
                            className={
                              student.isLocked
                                ? "badge locked"
                                : "badge active"
                            }
                          >
                            {student.isLocked
                              ? "Đã khóa"
                              : "Hoạt động"}
                          </span>
                        </td>

                        {/* ACTION */}

                        <td>
                          {student.isLocked ? (
                            <button
                              type="button"
                              className="student-action-btn unlock"
                              disabled={
                                processing
                              }
                              onClick={() =>
                                handleUnlock(
                                  student,
                                )
                              }
                            >
                              <LockKeyholeOpen
                                size={
                                  15
                                }
                              />

                              {processing
                                ? "Đang xử lý..."
                                : "Mở khóa"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="student-action-btn lock"
                              disabled={
                                processing
                              }
                              onClick={() =>
                                handleLock(
                                  student,
                                )
                              }
                            >
                              <LockKeyhole
                                size={
                                  15
                                }
                              />

                              {processing
                                ? "Đang xử lý..."
                                : "Khóa"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  },
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}