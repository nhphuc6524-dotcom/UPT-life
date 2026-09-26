import { useState } from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  ShieldCheck,
} from "lucide-react";

import { api } from "../services/api";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [error, setError] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  async function submit(
    e: React.FormEvent
  ) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response =
        await api.post("/auth/login", {
          email: email.trim(),
          password,
        });

      const auth =
        response.data?.data;

      if (
        !auth?.token ||
        !auth?.user
      ) {
        throw new Error(
          "Dữ liệu đăng nhập không hợp lệ."
        );
      }

      if (
        auth.user.role !== "ADMIN"
      ) {
        throw new Error(
          "Tài khoản này không có quyền quản trị."
        );
      }

      localStorage.setItem(
        "admin_token",
        auth.token
      );

      localStorage.setItem(
        "admin_user",
        JSON.stringify(auth.user)
      );

      navigate("/", {
        replace: true,
      });
    } catch (err: any) {
      const message =
        err?.response?.data
          ?.message ||
        err?.message ||
        "Đăng nhập thất bại.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <form
        className="login-card"
        onSubmit={submit}
      >
        <div className="brand-mark">
          <ShieldCheck size={28} />
        </div>

        <h1>
          UPT Life Admin
        </h1>

        <p>
          Hệ thống quản trị ứng dụng
          sinh viên
        </p>

        <label>Email</label>

        <input
          type="email"
          value={email}
          onChange={(e) =>
            setEmail(e.target.value)
          }
          placeholder="admin@upt.edu.vn"
          autoComplete="username"
          required
        />

        <label>Mật khẩu</label>

        <input
          type="password"
          value={password}
          onChange={(e) =>
            setPassword(
              e.target.value
            )
          }
          placeholder="••••••••"
          autoComplete="current-password"
          required
        />

        {error && (
          <div className="error-box">
            {error}
          </div>
        )}

        <button
          className="primary-btn"
          disabled={loading}
          type="submit"
        >
          {loading
            ? "Đang đăng nhập..."
            : "Đăng nhập"}
        </button>

        <small>
          API:{" "}
          {import.meta.env.VITE_API_URL}
        </small>
      </form>
    </div>
  );
}