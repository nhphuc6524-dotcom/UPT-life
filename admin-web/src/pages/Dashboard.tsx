import {
  Activity,
  Bell,
  FileText,
  Link2,
  RefreshCw,
  Users,
} from "lucide-react";

import { useEffect, useState } from "react";

import { api } from "../services/api";

import type {
  DashboardData,
} from "../types";

export default function Dashboard() {
  const [data, setData] =
    useState<DashboardData | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const response =
        await api.get(
          "/admin/dashboard"
        );

      setData(
        response.data?.data ?? null
      );
    } catch (err: any) {
      console.error(
        "DASHBOARD ERROR:",
        err
      );

      setError(
        err?.response?.data?.message ||
          "Không thể tải dữ liệu dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>Dashboard</h2>

          <p>
            Tổng quan hệ thống UPT Life
          </p>
        </div>

        <button
          className="secondary-btn"
          onClick={loadDashboard}
          disabled={loading}
          type="button"
        >
          <RefreshCw
            size={17}
            className={
              loading
                ? "spin"
                : ""
            }
          />

          Làm mới
        </button>
      </div>

      {error && (
        <div className="error-box">
          {error}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <Users size={21} />
          </div>

          <div>
            <span>Sinh viên</span>

            <strong>
              {loading
                ? "..."
                : data?.students ?? 0}
            </strong>

            <small>
              Tổng số sinh viên
            </small>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <FileText size={21} />
          </div>

          <div>
            <span>Bài viết</span>

            <strong>
              {loading
                ? "..."
                : data?.posts ?? 0}
            </strong>

            <small>
              Tổng số bài viết
            </small>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Link2 size={21} />
          </div>

          <div>
            <span>Kết nối</span>

            <strong>
              {loading
                ? "..."
                : data?.connections ?? 0}
            </strong>

            <small>
              Quan hệ kết nối
            </small>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Bell size={21} />
          </div>

          <div>
            <span>Thông báo</span>

            <strong>
              {loading
                ? "..."
                : data?.notifications ?? 0}
            </strong>

            <small>
              Tổng thông báo
            </small>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3>
                Trạng thái hệ thống
              </h3>

              <p>
                Kiểm tra kết nối API
              </p>
            </div>

            <Activity size={21} />
          </div>

          <div className="status-row">
            <span>
              Web Server API
            </span>

            <b className="status-online">
              Đang hoạt động
            </b>
          </div>

          <div className="status-row">
            <span>
              Sinh viên online
            </span>

            <b>
              {loading
                ? "..."
                : data?.onlineStudents ??
                  0}
            </b>
          </div>

          <div className="status-row">
            <span>
              API Endpoint
            </span>

            <code>
              /api/admin/dashboard
            </code>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3>
                Kiến trúc hệ thống
              </h3>

              <p>
                UPT Life Admin
              </p>
            </div>
          </div>

          <div className="architecture">
            <div>
              React Admin Web
            </div>

            <span>↓</span>

            <div>
              Express REST API
            </div>

            <span>↓</span>

            <div>
              Prisma ORM
            </div>

            <span>↓</span>

            <div>
              MySQL
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}