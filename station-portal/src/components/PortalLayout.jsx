import { useNavigate } from "react-router-dom";
import appConfig from "../config/appConfig";
import { clearAuthSession, getAuthUser } from "../utils/auth";
import StatusBadge from "./StatusBadge";

function PortalLayout({ title, subtitle, children, actions }) {
  const navigate = useNavigate();

  const user = getAuthUser();

  const stationAccessRole =
    localStorage.getItem("station_access_role") || null;

  const displayRole = stationAccessRole || user?.role || "user";

  const profileInitial =
    user?.full_name?.charAt(0)?.toUpperCase() ||
    user?.email?.charAt(0)?.toUpperCase() ||
    "U";

  const logout = () => {
    clearAuthSession();
    localStorage.removeItem("station_access_role");
    navigate("/");
  };

  return (
    <div className="portal-page">
      <div className="portal-topbar">
        <div className="portal-brand">
          <strong>{appConfig.appName}</strong>
        </div>

        {user && (
          <div className="portal-profile">
            <div className="portal-avatar">{profileInitial}</div>

            <div className="portal-profile-text">
              <div className="portal-profile-name">
                {user.full_name || "Station User"}
              </div>

              <div className="portal-profile-email">
                {user.email || "No email"}
              </div>
            </div>

            <StatusBadge status={displayRole} />
          </div>
        )}

        <div className="portal-nav-actions">
          <button
            className="portal-nav-button"
            onClick={() => navigate("/stations")}
          >
            My Stations
          </button>

          <button className="portal-logout-button" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <header className="portal-header">
        <div className="portal-title-area">
          <h1 className="portal-title">{title}</h1>
          {subtitle && <p className="portal-subtitle">{subtitle}</p>}
        </div>

        {actions && <div className="portal-actions">{actions}</div>}
      </header>

      <main className="portal-content">{children}</main>
    </div>
  );
}

export default PortalLayout;