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
      alert(error.response?.data?.message || "Failed to cancel fuel request.");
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
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
          >
            Dashboard
          </button> */}

          {/* <button
            className="btn btn-primary"
            onClick={() => navigate(`/stations/${branchCode}/create-request`)}
          >
            Create QR Request
          </button> */}
        </>
      }
    >
      <div className="card filter-card">
        <label className="form-label">Filter by status</label>

        <select
          className="form-input compact-input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
        </select>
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
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Amount</th>
                <th>Fuel</th>
                <th>Pump</th>
                <th>Status</th>
                <th>Created</th>
                <th>Expires</th>
                <th>Attendant</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {requests.map((request) => (
                <tr key={request.id}>
                  <td>{request.amount} RWF</td>
                  <td>{request.fuel_type?.toUpperCase()}</td>
                  <td>{request.pump_number || "N/A"}</td>
                  <td>
                    <StatusBadge status={request.status} />
                  </td>
                  <td>{new Date(request.created_at).toLocaleString()}</td>
                  <td>
                    {request.expires_at
                      ? new Date(request.expires_at).toLocaleString()
                      : "N/A"}
                  </td>
                  <td>{request.attendant_name || "N/A"}</td>
                  <td>
                    {request.status === "pending" ? (
                      <button
                        className="btn btn-danger btn-sm"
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

export default StationRequestsPage;