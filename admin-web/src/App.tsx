import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Placeholder from "./components/Placeholder";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Posts from "./pages/Posts";

import {
  Bell,
  GraduationCap,
  MessageSquare,
} from "lucide-react";

export default function App() {
  return (
    <Routes>
      {/* LOGIN */}
      <Route
        path="/login"
        element={<Login />}
      />

      {/* ADMIN */}
      <Route element={<ProtectedRoute />}>
        <Route
          path="/"
          element={
            <Layout>
              <Dashboard />
            </Layout>
          }
        />

        <Route
          path="/students"
          element={
            <Layout>
              <Students />
            </Layout>
          }
        />

        <Route
          path="/posts"
          element={
            <Layout>
              <Posts />
            </Layout>
          }
        />

        <Route
          path="/comments"
          element={
            <Layout>
              <Placeholder
                title="Quản lý bình luận"
                icon={MessageSquare}
              />
            </Layout>
          }
        />

        <Route
          path="/connections"
          element={
            <Layout>
              <Placeholder
                title="Quản lý kết nối"
                icon={GraduationCap}
              />
            </Layout>
          }
        />

        <Route
          path="/notifications"
          element={
            <Layout>
              <Placeholder
                title="Quản lý thông báo"
                icon={Bell}
              />
            </Layout>
          }
        />
      </Route>

      {/* ROUTE KHÔNG TỒN TẠI */}
      <Route
        path="*"
        element={
          <Navigate
            to="/"
            replace
          />
        }
      />
    </Routes>
  );
}