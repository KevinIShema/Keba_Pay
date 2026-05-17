import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import { getStationRequests } from "../services/stationService";
import { cancelFuelRequest } from "../services/fuelRequestService";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";




function StationRequestsPage() {
  const { branchCode } = useParams();
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [branch, setBranch] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadRequests = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const data = await getStationRequests({
        branchCode,
        status: statusFilter,
      });

      setBranch(data.branch);
      setRequests(data.requests || []);

    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load fuel requests."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const cancelRequest = async (requestId) => {
    const reason = window.prompt("Reason for cancellation:");

    if (reason === null) return;

    try {
      await cancelFuelRequest({
        requestId,
        reason,
      });

      await loadRequests();
    } catch (error) {
      alert(
        error.response?.data?.message || "Failed to cancel fuel request."
      );
    }
  };

  useEffect(() => {
    loadRequests();
  }, [branchCode, statusFilter]);

  return (
    <PortalLayout
        title="Fuel QR Requests"
        subtitle={`${branch?.company_name || ""} • ${
        branch?.branch_name || ""
        } • ${branchCode}`}
        actions={
        <>
            {/* <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
            >
            Dashboard
            </button> */}

            <button
            style={styles.button}
            onClick={() => navigate(`/stations/${branchCode}/create-request`)}
            >
            Create QR Request
            </button>
        </>
        }
    >
        <div style={styles.filterBar}>
        <label style={styles.label}>Filter by status</label>

        <select
            style={styles.select}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
        >
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
        </select>

        <button style={styles.secondaryButton} onClick={loadRequests}>
            Refresh
        </button>
        </div>

        {isLoading ? (
        <EmptyState title="Loading requests..." /> 
        ) : message ? (
        <ErrorBox message={message} />
        ) : requests.length === 0 ? (
        <EmptyState
          title="No fuel requests found"
          message="There are no QR requests for this station and filter."
        />
        ) : (
        <div style={styles.tableCard}>
            <table style={styles.table}>
            <thead>
                <tr>
                <th style={styles.th}>Amount</th>
                <th style={styles.th}>Fuel</th>
                <th style={styles.th}>Pump</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Created</th>
                <th style={styles.th}>Expires</th>
                <th style={styles.th}>Attendant</th>
                <th style={styles.th}>Action</th>
                </tr>
            </thead>

            <tbody>
                {requests.map((request) => (
                <tr key={request.id}>
                    <td style={styles.td}>{request.amount} RWF</td>
                    <td style={styles.td}>{request.fuel_type?.toUpperCase()}</td>
                    <td style={styles.td}>{request.pump_number || "N/A"}</td>
                    <td style={styles.td}>
                    <StatusBadge status={request.status} />
                    </td>
                    <td style={styles.td}>
                    {new Date(request.created_at).toLocaleString()}
                    </td>
                    <td style={styles.td}>
                    {request.expires_at
                        ? new Date(request.expires_at).toLocaleString()
                        : "N/A"}
                    </td>
                    <td style={styles.td}>
                    {request.attendant_name || "N/A"}
                    </td>
                    <td style={styles.td}>
                    {request.status === "pending" ? (
                        <button
                        style={styles.cancelButton}
                        onClick={() => cancelRequest(request.id)}
                        >
                        Cancel
                        </button>
                    ) : (
                        "-"
                    )}
                    </td>
                </tr>
                ))}
            </tbody>
            </table>
        </div>
        )}
    </PortalLayout>
    );
  
}


const styles = {
  page: {
    minHeight: "100vh",
    padding: 24,
    background: "#f3f4f6",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "flex-start",
    marginBottom: 24,
  },
  actions: {
    display: "flex",
    gap: 10,
  },
  subtle: {
    color: "#666",
    marginTop: 4,
  },
  filterBar: {
    background: "#fff",
    padding: 16,
    borderRadius: 12,
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  label: {
    fontWeight: 700,
  },
  select: {
    padding: 10,
    borderRadius: 8,
    border: "1px solid #ddd",
  },
  tableCard: {
    background: "#fff",
    borderRadius: 14,
    overflowX: "auto",
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
  },
  th: {
    textAlign: "left",
    padding: 14,
    borderBottom: "1px solid #e5e7eb",
    background: "#f9fafb",
  },
  td: {
    padding: 14,
    borderBottom: "1px solid #f1f1f1",
  },
  button: {
    padding: "11px 14px",
    border: "none",
    borderRadius: 8,
    background: "#111827",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    padding: "11px 14px",
    border: "none",
    borderRadius: 8,
    background: "#e5e7eb",
    color: "#111827",
    fontWeight: 700,
    cursor: "pointer",
  },
  cancelButton: {
    padding: "8px 10px",
    border: "none",
    borderRadius: 8,
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  empty: {
    padding: 20,
    background: "#fff",
    borderRadius: 12,
    color: "#666",
  },
  error: {
    padding: 20,
    background: "#fff",
    borderRadius: 12,
    color: "red",
  },
  badge: {
    color: "#fff",
    borderRadius: 999,
    padding: "5px 10px",
    fontSize: 12,
    fontWeight: 700,
    textTransform: "uppercase",
  },
};

export default StationRequestsPage;