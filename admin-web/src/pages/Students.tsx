import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  Save,
  Trash2,
  LockKeyhole,
  LockKeyholeOpen,
  MoreHorizontal,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import {
  api,
  setStudentLock,
} from "../services/api";

import type {
  Student,
} from "../types";

import "./Students.css";

type AdminStudent =
  Student & {
    phone?: string | null;
    bio?: string | null;
    avatarUrl?: string | null;

    address?: string | null;
    birthDate?: string | null;
    cohort?: string | null;
    educationType?: string | null;
    placeOfBirth?: string | null;

    lastActiveAt?: string | null;

    isLocked: boolean;
    lockReason?: string | null;
    lockedAt?: string | null;
    lockedById?: number | null;

    lockedBy?: {
      id: number;
      fullName: string;
    } | null;

    createdAt?: string;
    updatedAt?: string;
  };

type StudentsResponse = {
  success: boolean;
  count: number;
  data: AdminStudent[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};


type StudentFormData = {
  fullName: string;
  studentId: string;
  email: string;
  password: string;

  major: string;
  className: string;
  phone: string;

  cohort: string;
  educationType: string;

  birthDate: string;
  placeOfBirth: string;
  address: string;

  bio: string;
};

const EMPTY_STUDENT_FORM: StudentFormData = {
  fullName: "",
  studentId: "",
  email: "",
  password: "",

  major: "",
  className: "",
  phone: "",

  cohort: "",
  educationType: "",

  birthDate: "",
  placeOfBirth: "",
  address: "",

  bio: "",
};

const PAGE_SIZE = 20;

const API_ORIGIN = String(
  api.defaults.baseURL ||
    "http://localhost:3000/api",
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

function getAssetUrl(
  value?: string | null,
) {
  if (!value) {
    return null;
  }

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:")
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
  value?: string | null,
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

function formatDate(
  value?: string | null,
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

  return date.toLocaleDateString(
    "vi-VN",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    },
  );
}


function toDateInputValue(
  value?: string | null,
) {
  if (!value) {
    return "";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return "";
  }

  const year =
    date.getFullYear();

  const month =
    String(
      date.getMonth() + 1,
    ).padStart(
      2,
      "0",
    );

  const day =
    String(
      date.getDate(),
    ).padStart(
      2,
      "0",
    );

  return `${year}-${month}-${day}`;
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

function StudentAvatar({
  student,
  large = false,
}: {
  student: AdminStudent;
  large?: boolean;
}) {
  const [
    failed,
    setFailed,
  ] = useState(false);

  const avatar =
    getAssetUrl(
      student.avatarUrl,
    );

  return (
    <div
      className={
        large
          ? "students-avatar students-avatar--large"
          : "students-avatar"
      }
    >
      {avatar && !failed ? (
        <img
          src={avatar}
          alt={student.fullName}
          onError={() =>
            setFailed(true)
          }
        />
      ) : (
        <span>
          {student.fullName
            ?.trim()
            .slice(0, 1)
            .toUpperCase() ||
            "S"}
        </span>
      )}
    </div>
  );
}

export default function Students() {
  const [
    students,
    setStudents,
  ] =
    useState<
      AdminStudent[]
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
    deletingId,
    setDeletingId,
  ] =
    useState<
      number | null
    >(null);

  const [
    selectedStudent,
    setSelectedStudent,
  ] =
    useState<
      AdminStudent | null
    >(null);


  const [
    formMode,
    setFormMode,
  ] =
    useState<
      "create" | "edit" | null
    >(null);

  const [
    editingStudent,
    setEditingStudent,
  ] =
    useState<
      AdminStudent | null
    >(null);

  const [
    form,
    setForm,
  ] =
    useState<StudentFormData>({
      ...EMPTY_STUDENT_FORM,
    });

  const [
    savingStudent,
    setSavingStudent,
  ] =
    useState(false);

  const requestIdRef =
    useRef(0);

  // ============================================================
  // SEARCH DEBOUNCE
  // ============================================================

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

  // ============================================================
  // LOAD
  // ============================================================

  const load =
    useCallback(
      async (
        showLoading = true,
      ) => {
        const requestId =
          ++requestIdRef.current;

        if (showLoading) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setError("");

        try {
          const response =
            await api.get<StudentsResponse>(
              "/admin/students",
              {
                params: {
                  q:
                    debouncedQ ||
                    undefined,

                  page,

                  limit:
                    PAGE_SIZE,
                },
              },
            );

          if (
            requestId !==
            requestIdRef.current
          ) {
            return;
          }

          const list =
            Array.isArray(
              response.data?.data,
            )
              ? response.data.data
              : [];

          const nextPagination =
            response.data
              ?.pagination || {
              page,
              limit:
                PAGE_SIZE,
              total:
                list.length,
              totalPages:
                1,
            };

          setStudents(
            list,
          );

          setPagination(
            nextPagination,
          );

          if (
            page >
              nextPagination.totalPages &&
            nextPagination.totalPages >
              0
          ) {
            setPage(
              nextPagination.totalPages,
            );
          }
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
            "Students API error:",
            requestError,
          );

          setError(
            requestError
              ?.response?.data
              ?.message ||
              "Không thể tải danh sách sinh viên.",
          );
        } finally {
          if (
            requestId ===
            requestIdRef.current
          ) {
            setLoading(
              false,
            );

            setRefreshing(
              false,
            );
          }
        }
      },
      [
        debouncedQ,
        page,
      ],
    );

  // ============================================================
  // INITIAL LOAD + AUTO REFRESH
  // ============================================================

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
        15000,
      );

    return () => {
      window.clearInterval(
        interval,
      );
    };
  }, [
    load,
  ]);

  // ============================================================
  // LOCK
  // ============================================================

  async function handleLock(
    student: AdminStudent,
  ) {
    if (
      processingId !==
      null
    ) {
      return;
    }

    const reason =
      window.prompt(
        `Nhập lý do khóa tài khoản ${student.fullName}:`,
        "",
      );

    if (
      reason ===
      null
    ) {
      return;
    }

    const normalizedReason =
      reason.trim();

    if (
      !normalizedReason
    ) {
      window.alert(
        "Vui lòng nhập lý do khóa tài khoản.",
      );

      return;
    }

    if (
      normalizedReason.length >
      500
    ) {
      window.alert(
        "Lý do khóa không được vượt quá 500 ký tự.",
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Bạn có chắc muốn khóa tài khoản ${student.fullName}?\n\nSinh viên sẽ bị đăng xuất khỏi phiên hiện tại.`,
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

      console.error(
        "LOCK STUDENT ERROR:",
        requestError,
      );

      window.alert(
        requestError
          ?.response?.data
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
    student: AdminStudent,
  ) {
    if (
      processingId !==
      null
    ) {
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

      console.error(
        "UNLOCK STUDENT ERROR:",
        requestError,
      );

      window.alert(
        requestError
          ?.response?.data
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
  // DELETE
  // ============================================================

  async function handleDelete(
    student: AdminStudent,
  ) {
    if (
      deletingId !==
        null ||
      processingId !==
        null
    ) {
      return;
    }

    const firstConfirm =
      window.confirm(
        `Bạn có chắc muốn XÓA VĨNH VIỄN tài khoản ${student.fullName} (${student.studentId})?\n\nCác dữ liệu liên quan như bài viết, bình luận, tin nhắn... có thể bị xóa theo quan hệ database.\n\nHành động này không thể hoàn tác.`,
      );

    if (
      !firstConfirm
    ) {
      return;
    }

    const typedStudentId =
      window.prompt(
        `Để xác nhận lần cuối, hãy nhập chính xác MSSV:\n${student.studentId}`,
        "",
      );

    if (
      typedStudentId ===
      null
    ) {
      return;
    }

    const normalized =
      typedStudentId
        .trim()
        .toUpperCase();

    if (
      normalized !==
      student.studentId
        .trim()
        .toUpperCase()
    ) {
      window.alert(
        "MSSV xác nhận không chính xác. Đã hủy xóa.",
      );

      return;
    }

    try {
      setDeletingId(
        student.id,
      );

      const response =
        await api.delete(
          `/admin/students/${student.id}`,
          {
            data: {
              confirmStudentId:
                normalized,
            },
          },
        );

      window.alert(
        response.data
          ?.message ||
          "Đã xóa tài khoản sinh viên.",
      );

      if (
        selectedStudent
          ?.id ===
        student.id
      ) {
        setSelectedStudent(
          null,
        );
      }

      if (
        students.length ===
          1 &&
        page > 1
      ) {
        setPage(
          (current) =>
            Math.max(
              1,
              current - 1,
            ),
        );
      } else {
        await load(
          false,
        );
      }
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
        "DELETE STUDENT ERROR:",
        requestError,
      );

      window.alert(
        requestError
          ?.response?.data
          ?.message ||
          "Không thể xóa tài khoản sinh viên.",
      );
    } finally {
      setDeletingId(
        null,
      );
    }
  }

  // ============================================================
  // CREATE / EDIT
  // ============================================================

  function openCreate() {
    setEditingStudent(
      null,
    );

    setForm({
      ...EMPTY_STUDENT_FORM,
    });

    setFormMode(
      "create",
    );
  }

  function openEdit(
    student: AdminStudent,
  ) {
    setEditingStudent(
      student,
    );

    setForm({
      fullName:
        student.fullName ||
        "",

      studentId:
        student.studentId ||
        "",

      email:
        student.email ||
        "",

      password: "",

      major:
        student.major ||
        "",

      className:
        student.className ||
        "",

      phone:
        student.phone ||
        "",

      cohort:
        student.cohort ||
        "",

      educationType:
        student.educationType ||
        "",

      birthDate:
        toDateInputValue(
          student.birthDate,
        ),

      placeOfBirth:
        student.placeOfBirth ||
        "",

      address:
        student.address ||
        "",

      bio:
        student.bio ||
        "",
    });

    setFormMode(
      "edit",
    );
  }

  function closeForm(
    force = false,
  ) {
    if (
      savingStudent &&
      !force
    ) {
      return;
    }

    setFormMode(
      null,
    );

    setEditingStudent(
      null,
    );

    setForm({
      ...EMPTY_STUDENT_FORM,
    });
  }

  function updateForm(
    field:
      keyof StudentFormData,
    value: string,
  ) {
    setForm(
      (current) => ({
        ...current,
        [field]:
          value,
      }),
    );
  }

  async function submitStudent(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (
      savingStudent
    ) {
      return;
    }

    const fullName =
      form.fullName.trim();

    const studentId =
      form.studentId
        .trim()
        .toUpperCase();

    const email =
      form.email
        .trim()
        .toLowerCase();

    if (
      !fullName ||
      !studentId ||
      !email
    ) {
      window.alert(
        "Vui lòng nhập họ tên, MSSV và email.",
      );

      return;
    }

    if (
      formMode ===
        "create" &&
      form.password.length <
        6
    ) {
      window.alert(
        "Mật khẩu phải có ít nhất 6 ký tự.",
      );

      return;
    }

    if (
      formMode ===
        "edit" &&
      form.password &&
      form.password.length <
        6
    ) {
      window.alert(
        "Mật khẩu mới phải có ít nhất 6 ký tự.",
      );

      return;
    }

    const payload = {
      fullName,
      studentId,
      email,

      password:
        form.password,

      major:
        form.major.trim(),

      className:
        form.className.trim(),

      phone:
        form.phone.trim(),

      cohort:
        form.cohort.trim(),

      educationType:
        form.educationType.trim(),

      birthDate:
        form.birthDate,

      placeOfBirth:
        form.placeOfBirth.trim(),

      address:
        form.address.trim(),

      bio:
        form.bio.trim(),
    };

    try {
      setSavingStudent(
        true,
      );

      if (
        formMode ===
        "create"
      ) {
        const response =
          await api.post(
            "/admin/students",
            payload,
          );

        window.alert(
          response.data?.message ||
            "Đã tạo sinh viên.",
        );

        setPage(1);
      } else {
        if (
          !editingStudent
        ) {
          return;
        }

        const response =
          await api.patch(
            `/admin/students/${editingStudent.id}`,
            payload,
          );

        window.alert(
          response.data?.message ||
            "Đã cập nhật sinh viên.",
        );
      }

      closeForm(
        true,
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

      console.error(
        "SAVE STUDENT ERROR:",
        requestError,
      );

      window.alert(
        requestError
          ?.response?.data
          ?.message ||
          "Không thể lưu sinh viên.",
      );
    } finally {
      setSavingStudent(
        false,
      );
    }
  }

  // ============================================================
  // UI
  // ============================================================

  return (
    <div className="students-page">
      <div className="students-page-header">
        <div className="students-page-heading">
          <div className="students-eyebrow">
            UPT LIFE • ADMIN
          </div>

          <h2>
            Quản lý sinh viên
          </h2>

          <p>
            Quản lý tài khoản, hồ sơ và trạng thái truy cập của sinh viên.
          </p>
        </div>

        <div className="students-header-actions">
          <button
            className="students-button students-button--primary"
            onClick={
              openCreate
            }
            type="button"
          >
            <Plus size={17} />
            <span>
              Thêm sinh viên
            </span>
          </button>

          <button
            className="students-button students-button--secondary"
            onClick={() =>
              void load(false)
            }
            disabled={
              refreshing
            }
            type="button"
          >
            <RefreshCw
              size={17}
              className={
                refreshing
                  ? "students-spin"
                  : ""
              }
            />

            <span>
              {refreshing
                ? "Đang làm mới"
                : "Làm mới"}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="students-error">
          {error}
        </div>
      )}

      <section className="students-panel">
        <div className="students-toolbar">
          <div className="students-search">
            <Search size={18} />

            <input
              value={q}
              onChange={(
                event,
              ) => {
                setQ(
                  event.target.value,
                );
              }}
              placeholder="Tìm theo tên, MSSV, email, lớp hoặc ngành..."
            />

            {q && (
              <button
                type="button"
                className="students-search-clear"
                onClick={() =>
                  setQ("")
                }
                aria-label="Xóa tìm kiếm"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="students-toolbar-meta">
            <span className="students-result-label">
              Tổng tài khoản
            </span>

            <strong className="students-result-count">
              {pagination.total}
            </strong>
          </div>
        </div>

        <div className="students-table-wrap">
          <table className="students-table">
            <thead>
              <tr>
                <th className="students-col-person">
                  Sinh viên
                </th>

                <th>
                  MSSV
                </th>

                <th className="students-col-email">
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

                <th className="students-col-actions">
                  Thao tác
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="students-empty"
                  >
                    <div className="students-loading">
                      <RefreshCw
                        size={20}
                        className="students-spin"
                      />
                      <span>
                        Đang tải danh sách sinh viên...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : students.length ===
                0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="students-empty"
                  >
                    <div className="students-empty-state">
                      <div className="students-empty-icon">
                        <Search size={23} />
                      </div>

                      <strong>
                        Không tìm thấy sinh viên
                      </strong>

                      <span>
                        Thử thay đổi từ khóa tìm kiếm hoặc thêm tài khoản mới.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                students.map(
                  (
                    student,
                  ) => {
                    const online =
                      !student.isLocked &&
                      Boolean(
                        student.isOnline,
                      );

                    const processing =
                      processingId ===
                      student.id;

                    const deleting =
                      deletingId ===
                      student.id;

                    return (
                      <tr
                        key={
                          student.id
                        }
                      >
                        <td>
                          <div className="students-person">
                            <StudentAvatar
                              student={
                                student
                              }
                            />

                            <div className="students-person-copy">
                              <strong title={student.fullName}>
                                {
                                  student.fullName
                                }
                              </strong>

                              {student.isLocked &&
                              student.lockReason ? (
                                <span
                                  className="students-lock-note"
                                  title={
                                    student.lockReason
                                  }
                                >
                                  {student.lockReason}
                                </span>
                              ) : (
                                <span className="students-person-subtitle">
                                  Hồ sơ sinh viên
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="students-code">
                            {
                              student.studentId
                            }
                          </span>
                        </td>

                        <td>
                          <span
                            className="students-email"
                            title={
                              student.email
                            }
                          >
                            {
                              student.email
                            }
                          </span>
                        </td>

                        <td>
                          <span className="students-value">
                            {student.className ||
                              "—"}
                          </span>
                        </td>

                        <td>
                          <span
                            className="students-major"
                            title={
                              student.major ||
                              ""
                            }
                          >
                            {student.major ||
                              "—"}
                          </span>
                        </td>

                        <td>
                          <span
                            className={
                              online
                                ? "students-status students-status--online"
                                : "students-status students-status--offline"
                            }
                          >
                            {online
                              ? "Online"
                              : "Offline"}
                          </span>
                        </td>

                        <td>
                          <span
                            className={
                              student.isLocked
                                ? "students-status students-status--locked"
                                : "students-status students-status--active"
                            }
                          >
                            {student.isLocked
                              ? "Đã khóa"
                              : "Hoạt động"}
                          </span>
                        </td>

                        <td>
                          <details className="students-action-menu">
                            <summary
                              className="students-action-trigger"
                              title="Mở menu thao tác"
                              aria-label="Mở menu thao tác"
                            >
                              <MoreHorizontal size={20} />
                            </summary>

                            <div className="students-action-dropdown">
                              <button
                                type="button"
                                className="students-action-item"
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");

                                  setSelectedStudent(
                                    student,
                                  );
                                }}
                              >
                                <Eye size={16} />
                                <span>Xem chi tiết</span>
                              </button>

                              <button
                                type="button"
                                className="students-action-item"
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");

                                  openEdit(
                                    student,
                                  );
                                }}
                              >
                                <Pencil size={16} />
                                <span>Chỉnh sửa</span>
                              </button>

                              {student.isLocked ? (
                                <button
                                  type="button"
                                  className="students-action-item students-action-item--unlock"
                                  disabled={
                                    processing ||
                                    deleting
                                  }
                                  onClick={(event) => {
                                    event.currentTarget
                                      .closest("details")
                                      ?.removeAttribute("open");

                                    void handleUnlock(
                                      student,
                                    );
                                  }}
                                >
                                  <LockKeyholeOpen size={16} />
                                  <span>
                                    {processing
                                      ? "Đang xử lý..."
                                      : "Mở khóa tài khoản"}
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="students-action-item students-action-item--lock"
                                  disabled={
                                    processing ||
                                    deleting
                                  }
                                  onClick={(event) => {
                                    event.currentTarget
                                      .closest("details")
                                      ?.removeAttribute("open");

                                    void handleLock(
                                      student,
                                    );
                                  }}
                                >
                                  <LockKeyhole size={16} />
                                  <span>
                                    {processing
                                      ? "Đang xử lý..."
                                      : "Khóa tài khoản"}
                                  </span>
                                </button>
                              )}

                              <div className="students-action-divider" />

                              <button
                                type="button"
                                className="students-action-item students-action-item--delete"
                                disabled={
                                  deleting ||
                                  processing
                                }
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");

                                  void handleDelete(
                                    student,
                                  );
                                }}
                              >
                                <Trash2 size={16} />
                                <span>
                                  {deleting
                                    ? "Đang xóa..."
                                    : "Xóa tài khoản"}
                                </span>
                              </button>
                            </div>
                          </details>
                        </td>
                      </tr>
                    );
                  },
                )
              )}
            </tbody>
          </table>
        </div>

        <div className="students-pagination">
          <div className="students-pagination-copy">
            <strong>
              Trang {pagination.page}
            </strong>

            <span>
              / {pagination.totalPages} • {pagination.total} sinh viên
            </span>
          </div>

          <div className="students-pagination-actions">
            <button
              type="button"
              className="students-page-button"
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
              className="students-page-button students-page-button--next"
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

      {formMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="students-modal-backdrop"
          onClick={() =>
            closeForm()
          }
        >
          <form
            onSubmit={
              submitStudent
            }
            onClick={(
              event,
            ) =>
              event.stopPropagation()
            }
            className="students-modal students-form-modal"
          >
            <div className="students-modal-header">
              <div>
                <span className="students-modal-eyebrow">
                  {formMode ===
                  "create"
                    ? "TẠO TÀI KHOẢN"
                    : "CẬP NHẬT HỒ SƠ"}
                </span>

                <h3>
                  {formMode ===
                  "create"
                    ? "Thêm sinh viên"
                    : "Chỉnh sửa sinh viên"}
                </h3>

                <p>
                  {formMode ===
                  "create"
                    ? "Tạo tài khoản sinh viên mới trên hệ thống UPT Life."
                    : "Cập nhật thông tin hồ sơ và tài khoản sinh viên."}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  closeForm()
                }
                disabled={
                  savingStudent
                }
                className="students-modal-close"
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="students-form-grid">
              {[
                {
                  label:
                    "Họ và tên *",
                  field:
                    "fullName" as const,
                  type:
                    "text",
                  placeholder:
                    "Nguyễn Văn A",
                },
                {
                  label:
                    "MSSV *",
                  field:
                    "studentId" as const,
                  type:
                    "text",
                  placeholder:
                    "K14THO0001",
                },
                {
                  label:
                    "Email trường *",
                  field:
                    "email" as const,
                  type:
                    "email",
                  placeholder:
                    "mssv@stu.upt.edu.vn",
                },
                {
                  label:
                    formMode ===
                    "create"
                      ? "Mật khẩu *"
                      : "Mật khẩu mới",
                  field:
                    "password" as const,
                  type:
                    "password",
                  placeholder:
                    formMode ===
                    "create"
                      ? "Tối thiểu 6 ký tự"
                      : "Để trống nếu không đổi",
                },
                {
                  label:
                    "Ngành",
                  field:
                    "major" as const,
                  type:
                    "text",
                  placeholder:
                    "Công nghệ thông tin",
                },
                {
                  label:
                    "Lớp",
                  field:
                    "className" as const,
                  type:
                    "text",
                  placeholder:
                    "K14THO1",
                },
                {
                  label:
                    "Điện thoại",
                  field:
                    "phone" as const,
                  type:
                    "text",
                  placeholder:
                    "09xxxxxxxx",
                },
                {
                  label:
                    "Khóa học",
                  field:
                    "cohort" as const,
                  type:
                    "text",
                  placeholder:
                    "2022 - 2026",
                },
                {
                  label:
                    "Hệ đào tạo",
                  field:
                    "educationType" as const,
                  type:
                    "text",
                  placeholder:
                    "Chính quy",
                },
                {
                  label:
                    "Ngày sinh",
                  field:
                    "birthDate" as const,
                  type:
                    "date",
                  placeholder:
                    "",
                },
                {
                  label:
                    "Nơi sinh",
                  field:
                    "placeOfBirth" as const,
                  type:
                    "text",
                  placeholder:
                    "Bình Thuận",
                },
                {
                  label:
                    "Địa chỉ",
                  field:
                    "address" as const,
                  type:
                    "text",
                  placeholder:
                    "Địa chỉ hiện tại",
                },
              ].map(
                (item) => (
                  <label
                    key={
                      item.field
                    }
                    className="students-field"
                  >
                    <span>
                      {
                        item.label
                      }
                    </span>

                    <input
                      type={
                        item.type
                      }
                      value={
                        form[
                          item.field
                        ]
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          item.field,
                          event.target.value,
                        )
                      }
                      placeholder={
                        item.placeholder
                      }
                    />
                  </label>
                ),
              )}
            </div>

            <label className="students-field students-field--full">
              <span>
                Giới thiệu
              </span>

              <textarea
                value={
                  form.bio
                }
                onChange={(
                  event,
                ) =>
                  updateForm(
                    "bio",
                    event.target.value,
                  )
                }
                rows={4}
                maxLength={500}
                placeholder="Thông tin giới thiệu về sinh viên..."
              />

              <small>
                {form.bio.length}/500 ký tự
              </small>
            </label>

            <div className="students-modal-footer">
              <button
                type="button"
                className="students-button students-button--ghost"
                onClick={() =>
                  closeForm()
                }
                disabled={
                  savingStudent
                }
              >
                Hủy
              </button>

              <button
                type="submit"
                className="students-button students-button--primary"
                disabled={
                  savingStudent
                }
              >
                <Save size={16} />

                {savingStudent
                  ? "Đang lưu..."
                  : formMode ===
                      "create"
                    ? "Tạo sinh viên"
                    : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedStudent && (
        <div
          role="dialog"
          aria-modal="true"
          className="students-modal-backdrop"
          onClick={() =>
            setSelectedStudent(
              null,
            )
          }
        >
          <div
            className="students-modal students-detail-modal"
            onClick={(
              event,
            ) =>
              event.stopPropagation()
            }
          >
            <div className="students-detail-hero">
              <div className="students-detail-person">
                <StudentAvatar
                  student={
                    selectedStudent
                  }
                  large
                />

                <div>
                  <span className="students-modal-eyebrow">
                    HỒ SƠ SINH VIÊN
                  </span>

                  <h3>
                    {
                      selectedStudent.fullName
                    }
                  </h3>

                  <div className="students-detail-meta">
                    <span>
                      {
                        selectedStudent.studentId
                      }
                    </span>

                    <span>•</span>

                    <span
                      className={
                        selectedStudent.isLocked
                          ? "students-status students-status--locked"
                          : selectedStudent.isOnline
                            ? "students-status students-status--online"
                            : "students-status students-status--offline"
                      }
                    >
                      {selectedStudent.isLocked
                        ? "Đã khóa"
                        : selectedStudent.isOnline
                          ? "Online"
                          : "Offline"}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedStudent(
                    null,
                  )
                }
                className="students-modal-close"
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="students-detail-grid">
              {[
                [
                  "Email",
                  selectedStudent.email,
                ],
                [
                  "Điện thoại",
                  selectedStudent.phone ||
                    "—",
                ],
                [
                  "Lớp",
                  selectedStudent.className ||
                    "—",
                ],
                [
                  "Ngành",
                  selectedStudent.major ||
                    "—",
                ],
                [
                  "Khóa học",
                  selectedStudent.cohort ||
                    "—",
                ],
                [
                  "Hệ đào tạo",
                  selectedStudent.educationType ||
                    "—",
                ],
                [
                  "Ngày sinh",
                  formatDate(
                    selectedStudent.birthDate,
                  ),
                ],
                [
                  "Nơi sinh",
                  selectedStudent.placeOfBirth ||
                    "—",
                ],
                [
                  "Địa chỉ",
                  selectedStudent.address ||
                    "—",
                ],
                [
                  "Tham gia",
                  formatDateTime(
                    selectedStudent.createdAt,
                  ),
                ],
                [
                  "Hoạt động cuối",
                  formatDateTime(
                    selectedStudent.lastActiveAt,
                  ),
                ],
                [
                  "Tài khoản",
                  selectedStudent.isLocked
                    ? "Đã khóa"
                    : "Đang hoạt động",
                ],
              ].map(
                ([
                  label,
                  value,
                ]) => (
                  <div
                    key={
                      label
                    }
                    className="students-detail-item"
                  >
                    <span>
                      {
                        label
                      }
                    </span>

                    <strong>
                      {
                        value
                      }
                    </strong>
                  </div>
                ),
              )}
            </div>

            {selectedStudent.bio && (
              <div className="students-detail-section">
                <span className="students-detail-section-title">
                  Giới thiệu
                </span>

                <p>
                  {
                    selectedStudent.bio
                  }
                </p>
              </div>
            )}

            {selectedStudent.isLocked && (
              <div className="students-lock-panel">
                <strong>
                  Thông tin khóa tài khoản
                </strong>

                <div>
                  <span>
                    Lý do:
                  </span>{" "}
                  {
                    selectedStudent.lockReason ||
                    "Không có"
                  }
                </div>

                <div>
                  <span>
                    Thời gian:
                  </span>{" "}
                  {formatDateTime(
                    selectedStudent.lockedAt,
                  )}
                </div>

                <div>
                  <span>
                    Thực hiện bởi:
                  </span>{" "}
                  {selectedStudent.lockedBy
                    ?.fullName ||
                    "—"}
                </div>
              </div>
            )}

            <div className="students-modal-footer">
              <button
                type="button"
                className="students-button students-button--ghost"
                onClick={() =>
                  setSelectedStudent(
                    null,
                  )
                }
              >
                Đóng
              </button>

              <button
                type="button"
                className="students-button students-button--primary"
                onClick={() => {
                  const student =
                    selectedStudent;

                  setSelectedStudent(
                    null,
                  );

                  openEdit(
                    student,
                  );
                }}
              >
                <Pencil size={16} />
                Chỉnh sửa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
