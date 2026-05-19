import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
        error.response?.data?.message || "Failed to load assigned stations."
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
    return <div className="center-state">Loading stations...</div>;
  }

  return (
    <div className="portal-page">
      <div className="page-header">
        <h1>My Stations</h1>
        <button onClick={logout} className="btn btn-danger">
          Logout
        </button>
      </div>

      {message && <p className="message-error">{message}</p>}

      {stations.length === 0 ? (
        <div className="empty-box">You are not assigned to any station yet.</div>
      ) : (
        <div className="grid">
          {stations.map((station) => (
            <div key={station.branch_id} className="card station-card">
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
                  className="btn btn-primary btn-full station-card-button"
                  onClick={() =>
                    navigate(`/stations/${station.branch_code}/create-request`)
                  }
                >
                  Create Fuel Request
                </button>
              ) : (
                <>
                  <button
                    className="btn btn-primary btn-full station-card-button"
                    onClick={() =>
                      navigate(`/stations/${station.branch_code}/dashboard`)
                    }
                  >
                    Open Station Dashboard
                  </button>

                  {station.access_role === "gas_company_owner" && (
                    <button
                      className="btn btn-secondary btn-full station-card-button"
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

export default MyStationsPage;