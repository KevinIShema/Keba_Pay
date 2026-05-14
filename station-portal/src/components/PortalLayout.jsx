import { useNavigate } from "react-router-dom";

function PortalLayout({ title, subtitle, children, actions }) {
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("station_user") || "{}");

  const logout = () => {
    localStorage.removeItem("station_token");
    localStorage.removeItem("station_user");
    navigate("/");
  };

  return (
    <div style={styles.page}>
      <div style={styles.topBar}>
        <div>
          <strong>Keba Station Portal</strong>
          {user?.full_name && (
            <span style={styles.userText}>Logged in as {user.full_name}</span>
          )}
        </div>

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

        {actions && <div style={styles.actions}>{actions}</div>}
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
  },
  userText: {
    marginLeft: 14,
    fontSize: 13,
    color: "#d1d5db",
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