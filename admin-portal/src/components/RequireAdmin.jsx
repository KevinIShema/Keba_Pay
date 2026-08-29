import { Navigate } from "react-router-dom";
import { isAuthenticated, isAdminUser } from "../utils/auth";

function RequireAdmin({ children }) {
  if (!isAuthenticated() || !isAdminUser()) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default RequireAdmin;
