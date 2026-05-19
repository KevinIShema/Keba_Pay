import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import { getStationDashboard } from "../services/stationService";
import SummaryCard from "../components/SummaryCard";
import { canViewStationManagement } from "../utils/roles";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";

function StationDashboardPage() {
  const { branchCode } = useParams();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const data = await getStationDashboard(branchCode);
      setDashboard(data);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load station dashboard."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [branchCode]);

  if (isLoading) {
    return <EmptyState title="Loading dashboard..." />;
  }

  if (message) {
    return (
      <div className="portal-page">
        <button className="btn btn-secondary" onClick={() => navigate("/stations")}>
          Back
        </button>
        <ErrorBox message={message} />
      </div>
    );
  }

  const branch = dashboard?.branch;
  const sales = dashboard?.today_sales || {};
  const requests = dashboard?.today_requests || {};
  const latestPayments = dashboard?.latest_payments || [];

  return (
    <PortalLayout
      title={branch?.branch_name || "Station Dashboard"}
      subtitle={`${branch?.company_name || ""} • ${
        branch?.location || "N/A"
      }, ${branch?.district || "N/A"} • ${branchCode}`}
      actions={
        <>
          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/sales`)}
          >
            Sales Report
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/requests`)}
          >
            QR Requests
          </button>

          

          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/staff`)}
          >
            Staff
          </button>
        </>
      }
    >
      <div className="grid">
        <SummaryCard
          title="Today Sales"
          value={`${sales.today_total_sales || 0} RWF`}
        />
        <SummaryCard
          title="Transactions"
          value={sales.today_transaction_count || 0}
        />
        <SummaryCard
          title="QR Total"
          value={`${sales.today_qr_total || 0} RWF`}
        />
        <SummaryCard
          title="Manual Total"
          value={`${sales.today_manual_total || 0} RWF`}
        />
        <SummaryCard
          title="Petrol Total"
          value={`${sales.today_petrol_total || 0} RWF`}
        />
        <SummaryCard
          title="Diesel Total"
          value={`${sales.today_diesel_total || 0} RWF`}
        />
      </div>

      <div className="page-section">
        <h2>Today QR Requests</h2>

        <div className="grid">
          <SummaryCard title="Pending" value={requests.pending_requests || 0} />
          <SummaryCard title="Paid" value={requests.paid_requests || 0} />
          <SummaryCard title="Expired" value={requests.expired_requests || 0} />
          <SummaryCard
            title="Cancelled"
            value={requests.cancelled_requests || 0}
          />
        </div>
      </div>

      <div className="page-section">
        <h2>Latest Payments</h2>

        {latestPayments.length === 0 ? (
          <EmptyState
            title="No payments yet"
            message="Latest station payments will appear here."
          />
        ) : (
          <div className="table-card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Amount</th>
                  <th>Fuel</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {latestPayments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{payment.amount} RWF</td>
                    <td>
                      {payment.fuel_type
                        ? payment.fuel_type.toUpperCase()
                        : "N/A"}
                    </td>
                    <td>{payment.payment_method?.toUpperCase()}</td>
                    <td>{payment.status}</td>
                    <td>{new Date(payment.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

export default StationDashboardPage;