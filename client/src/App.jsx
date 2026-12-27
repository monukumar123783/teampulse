import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import Attendance from "./pages/Attendance";
import Leave from "./pages/Leave";
import Settings from "./pages/Settings";
import Payslips from "./pages/Payslips";
import PrintPayslip from "./pages/PrintPayslip";
import LoginLanding from "./pages/LoginLanding";
import Layout from "./pages/Layout";
import LoginForm from "./components/LoginForm";
import ProtectedRoute from "./components/ProtectedRoute";
import Tasks from "./pages/Task";
import Performance from "./pages/Performance";
import ChangePassword from "./pages/ChangePassword"

const App = () => {
  return (
    <>
      <Toaster />
      <Routes>
        {/* Public pages */}
        <Route path="/login" element={<LoginLanding />} />
        <Route
          path="/login/admin"
          element={<LoginForm role="admin" title="Admin Portal" subtitle="Manage your team and resources" />}
        />
        <Route
          path="/login/employee"
          element={
            <LoginForm
              role="employee"
              title="Employee Portal"
              subtitle="Access your personal information and leave requests"
            />
          }
        />

        {/* Pages that need a login */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/leave" element={<Leave />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/payslips" element={<Payslips />} />
            <Route path="/performance" element={<Performance />} />
          

            {/* Admin only */}
            <Route element={<ProtectedRoute role="admin" />}>
              <Route path="/employees" element={<Employees />} />
            </Route>
          </Route>

          {/* Needs a login, but no sidebar */}
          <Route path="/print/payslip/:id" element={<PrintPayslip />} />
          <Route path="/change-password" element={<ChangePassword />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  );
};

export default App;
       