import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Posts from "./pages/Posts";
import Comments from "./pages/Comments";
import Connections from "./pages/Connections";
import Reports from "./pages/Reports";
import Notifications from "./pages/Notifications";
import AuditLogs from "./pages/AuditLogs";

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
          path="/reports"
          element={
            <Layout>
              <Reports />
            </Layout>
          }
        />

        <Route
          path="/comments"
          element={
            <Layout>
              <Comments />
            </Layout>
          }
        />

        <Route
          path="/connections"
          element={
            <Layout>
              <Connections />
            </Layout>
          }
        />

        <Route
          path="/notifications"
          element={
            <Layout>
              <Notifications />
            </Layout>
          }
        />

        <Route
          path="/audit-logs"
          element={
            <Layout>
              <AuditLogs />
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
