import { Navigate, Outlet, useLocation } from "react-router-dom";


const ProtectedRoute = ({ role }) => {
  const location = useLocation();
  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("role");
  const mustChangePassword = localStorage.getItem("mustChangePassword") === "1";

  if (!token) return <Navigate to="/login" replace />;

  // A temporary password has to be changed before anything else
  if (mustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  if (role && userRole !== role) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
};

export default ProtectedRoute;