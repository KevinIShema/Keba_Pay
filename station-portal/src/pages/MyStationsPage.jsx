import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import { getMyStations } from "../services/stationService";


function MyStationsPage() {
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadStations = async () => {
    try {
      const response = await getMyStations();

      const data = response.stations || [];

      setStations(data);

      // saving after the first access role
      if (data.length > 0) {
        localStorage.setItem("station_access_role", data[0].access_role);
      } else {
        localStorage.removeItem("station_access_role");
      }

      if (data.length === 1 && data[0].access_role === "attendant") {
        navigate(`/stations/${data[0].branch_code}/create-request`);
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Failed to load assigned stations."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("station_token");
    localStorage.removeItem("station_user");
    navigate("/");
  };

  useEffect(() => {
    loadStations();
  }, []);

  if (isLoading) {
    return <div style={styles.center}>Loading stations...</div>;
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1>My Stations</h1>
        <button onClick={logout} style={styles.logout}>
          Logout
        </button>
      </div>

      {message && <p style={styles.error}>{message}</p>}

      {stations.length === 0 ? (
        <div style={styles.empty}>
          You are not assigned to any station yet.
        </div>
      ) : (
        <div style={styles.grid}>
          {stations.map((station) => (
            <div key={station.branch_id} style={styles.card}>
              <h2>{station.branch_name}</h2>
              <p>{station.company_name}</p>
              <p>
                {station.location}, {station.district}
              </p>
              <p>
                <strong>Code:</strong> {station.branch_code}
              </p>
              <p>
                <strong>Role:</strong> {station.access_role}
              </p>

              {station.access_role === "attendant" ? (
                <button
                    style={styles.button}
                    onClick={() =>
                    navigate(`/stations/${station.branch_code}/create-request`)
                    }
                >
                    Create Fuel Request
                </button>
                ) : (
                <>
                    <button
                    style={styles.button}
                    onClick={() =>
                        navigate(`/stations/${station.branch_code}/dashboard`)
                    }
                    >
                    Open Station Dashboard
                    </button>

                    {station.access_role === "gas_company_owner" && (
                    <button
                        style={styles.secondaryButton}
                        onClick={() =>
                        navigate(`/companies/${station.company_id}/dashboard`)
                        }
                    >
                        Open Company Dashboard
                    </button>
                    )}
                </>
                )}

                


            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    padding: 24,
    fontFamily: "Arial, sans-serif",
    background: "#f3f4f6",
    minHeight: "100vh",
  },
  center: {
    padding: 40,
    textAlign: "center",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  logout: {
    padding: "10px 14px",
    borderRadius: 8,
    border: "none",
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 16,
  },
  card: {
    background: "#fff",
    padding: 20,
    borderRadius: 12,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  button: {
    marginTop: 12,
    padding: 12,
    width: "100%",
    border: "none",
    borderRadius: 8,
    background: "#111827",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  empty: {
    padding: 24,
    background: "#fff",
    borderRadius: 12,
  },
  error: {
    color: "red",
  },
};

export default MyStationsPage;