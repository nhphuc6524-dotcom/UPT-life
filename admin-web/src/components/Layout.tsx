import { useState } from "react";

import {
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  Bell,
  ChevronDown,
  FileText,
  Flag,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";

import type { AdminUser } from "../types";

function pageTitle(path: string) {
  if (path === "/") {
    return "Dashboard";
  }

  if (path.startsWith("/students")) {
    return "Sinh viên";
  }

  if (path.startsWith("/posts")) {
    return "Bài viết";
  }

  if (path.startsWith("/reports")) {
    return "Báo cáo";
  }

  if (path.startsWith("/comments")) {
    return "Bình luận";
  }

  if (path.startsWith("/connections")) {
    return "Kết nối";
  }

  if (path.startsWith("/notifications")) {
    return "Thông báo";
  }

  if (path.startsWith("/audit-logs")) {
    return "Nhật ký quản trị";
  }

  return "UPT Life";
}

type LayoutProps = {
  children: React.ReactNode;
};

export default function Layout({
  children,
}: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const storedUser =
    localStorage.getItem("admin_user");

  let user: AdminUser = {
    id: 0,
    fullName: "Administrator",
    email: "",
    role: "ADMIN",
  };

  try {
    if (storedUser) {
      user = JSON.parse(storedUser);
    }
  } catch {
    // Giữ user mặc định
  }

  const items = [
    [
      "/",
      "Dashboard",
      LayoutDashboard,
    ],
    [
      "/students",
      "Sinh viên",
      Users,
    ],
    [
      "/posts",
      "Bài viết",
      FileText,
    ],
    [
      "/reports",
      "Báo cáo",
      Flag,
    ],
    [
      "/comments",
      "Bình luận",
      MessageSquare,
    ],
    [
      "/connections",
      "Kết nối",
      GraduationCap,
    ],
    [
      "/notifications",
      "Thông báo",
      Bell,
    ],
    [
      "/audit-logs",
      "Nhật ký quản trị",
      ShieldCheck,
    ],
  ] as const;

  function logout() {
    localStorage.removeItem(
      "admin_token"
    );

    localStorage.removeItem(
      "admin_user"
    );

    navigate("/login", {
      replace: true,
    });
  }

  return (
    <div className="app-shell">
      <aside
        className={
          "sidebar " +
          (mobileOpen ? "open" : "")
        }
      >
        <div className="sidebar-brand">
          <div className="brand-icon">
            U
          </div>

          <div>
            <b>UPT Life</b>

            <span>
              ADMIN PANEL
            </span>
          </div>
        </div>

        <div className="menu-title">
          QUẢN LÝ
        </div>

        <nav>
          {items.map(
            ([to, label, Icon]) => (
              <NavLink
                key={to}
                to={to}
                onClick={() =>
                  setMobileOpen(false)
                }
                className={({
                  isActive,
                }) =>
                  "nav-item " +
                  (isActive
                    ? "active"
                    : "")
                }
              >
                <Icon size={19} />

                <span>{label}</span>
              </NavLink>
            )
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="nav-item">
            <Settings size={19} />

            <span>Cài đặt</span>
          </div>

          <button
            className="nav-item logout"
            onClick={logout}
            type="button"
          >
            <LogOut size={19} />

            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="mobile-overlay"
          onClick={() =>
            setMobileOpen(false)
          }
        />
      )}

      <main className="main">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            onClick={() =>
              setMobileOpen(true)
            }
            type="button"
          >
            <Menu />
          </button>

          <div>
            <strong>
              {pageTitle(
                location.pathname
              )}
            </strong>

            <span>
              Quản trị hệ thống UPT Life
            </span>
          </div>

          <div className="top-user">
            <div className="avatar">
              {(
                user.fullName ||
                "A"
              ).slice(0, 1)}
            </div>

            <div>
              <b>
                {user.fullName ||
                  "Administrator"}
              </b>

              <small>
                Quản trị viên
              </small>
            </div>

            <ChevronDown size={16} />
          </div>
        </header>

        <section className="content">
          {children}
        </section>
      </main>
    </div>
  );
}
