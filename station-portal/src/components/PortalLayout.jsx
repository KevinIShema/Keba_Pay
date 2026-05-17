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
  

  ///
  const canViewStationManagement = () => {
    return (
      displayRole === "branch_manager" ||
      displayRole === "gas_company_owner" ||
      displayRole === "admin"
    );
  };


  //
  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <div style={styles.brandBlock}>
          <strong>{appConfig.appName}</strong>
        </div>

        {user && (
          <div style={styles.profileBlock}>
            <div style={styles.avatar}>{profileInitial}</div>

            <div>
              <div style={styles.profileName}>
                {user.full_name || "Station User"}
              </div>

              <div style={styles.profileEmail}>
                {user.email || "No email"}
              </div>
            </div>

            <StatusBadge status={displayRole} />
          </div>
        )}

        <div style={styles.navActions}>
          <button style={styles.navButton} onClick={() => navigate("/stations")}>
            My Stations
          </button>

          <button style={styles.logoutButton} onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>{title}</h1>
          {subtitle && <p style={styles.subtitle}>{subtitle}</p>}
        </div>

        {actions && (
          <div style={styles.actions}>
            {actions}

            {/* {canViewStationManagement() && (
              <button
                style={styles.navButton}
                onClick={() => navigate(`/stations/${branchCode}/staff`)}
              >
                Staff
              </button>
            )}

            {canViewStationManagement() && (
              <button
                style={styles.secondaryButton}
                onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
              >
                Dashboard
              </button>
            )} */}

            
          </div>
        )}

      </div>

      {children}
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: 24,
    background: "#f3f4f6",
    fontFamily: "Arial, sans-serif",
  },
  topBar: {
    background: "#111827",
    color: "#fff",
    padding: "14px 18px",
    borderRadius: 14,
    marginBottom: 24,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    flexWrap: "wrap",
  },
  brandBlock: {
    display: "flex",
    alignItems: "center",
  },
  profileBlock: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    background: "#1f2937",
    padding: "8px 10px",
    borderRadius: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: "50%",
    background: "#fbbf24",
    color: "#111827",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
  },
  profileName: {
    fontWeight: 700,
    fontSize: 14,
  },
  profileEmail: {
    color: "#d1d5db",
    fontSize: 12,
  },
  navActions: {
    display: "flex",
    gap: 10,
  },
  navButton: {
    padding: "9px 12px",
    border: "none",
    borderRadius: 8,
    background: "#374151",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  logoutButton: {
    padding: "9px 12px",
    border: "none",
    borderRadius: 8,
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "flex-start",
    marginBottom: 24,
  },
  title: {
    margin: 0,
  },
  subtitle: {
    color: "#666",
    marginTop: 6,
  },
  actions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },
};

export default PortalLayout;