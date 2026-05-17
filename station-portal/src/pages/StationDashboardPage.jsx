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
      <div style={styles.page}>
        <button style={styles.secondaryButton} onClick={() => navigate("/stations")}>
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
        subtitle={`${branch?.company_name || ""} • ${branch?.location || "N/A"}, ${
        branch?.district || "N/A"
        } • ${branchCode}`}
        actions={
        <>
            {/* <button style={styles.buttonSmall} onClick={loadDashboard}>
            Refresh
            </button> */}

            <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/sales`)}
            >
            Sales Report
            </button>

            <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/requests`)}
            >
            QR Requests
            </button>

            {/* <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/create-request`)}
            >
            Create QR Request
            </button> */}
            <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/staff`)}
          >
            Staff
          </button>
        </>
        }
    >
        <div style={styles.grid}>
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

        <div style={styles.section}>
        <h2>Today QR Requests</h2>

        <div style={styles.gridSmall}>
            <SummaryCard title="Pending" value={requests.pending_requests || 0} />
            <SummaryCard title="Paid" value={requests.paid_requests || 0} />
            <SummaryCard title="Expired" value={requests.expired_requests || 0} />
            <SummaryCard
            title="Cancelled"
            value={requests.cancelled_requests || 0}
            />
        </div>
        </div>

        <div style={styles.section}>
        <h2>Latest Payments</h2>

        {latestPayments.length === 0 ? (
            <EmptyState
              title="No payments yet"
              message="Latest station payments will appear here."
            />
        ) : (
            <div style={styles.tableCard}>
            <table style={styles.table}>
                <thead>
                <tr>
                    <th style={styles.th}>Amount</th>
                    <th style={styles.th}>Fuel</th>
                    <th style={styles.th}>Method</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Date</th>
                </tr>
                </thead>
                <tbody>
                {latestPayments.map((payment) => (
                    <tr key={payment.id}>
                    <td style={styles.td}>{payment.amount} RWF</td>
                    <td style={styles.td}>
                        {payment.fuel_type
                        ? payment.fuel_type.toUpperCase()
                        : "N/A"}
                    </td>
                    <td style={styles.td}>
                        {payment.payment_method?.toUpperCase()}
                    </td>
                    <td style={styles.td}>{payment.status}</td>
                    <td style={styles.td}>
                        {new Date(payment.created_at).toLocaleString()}
                    </td>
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


const styles = {
  page: {
    minHeight: "100vh",
    padding: 24,
    background: "#f3f4f6",
    fontFamily: "Arial, sans-serif",
  },
  center: {
    padding: 40,
    textAlign: "center",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "flex-start",
    marginBottom: 24,
  },
  headerActions: {
    display: "flex",
    gap: 10,
  },
  subtle: {
    color: "#666",
    margin: "4px 0",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 16,
  },
  gridSmall: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 16,
  },
  
  
  section: {
    marginTop: 28,
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "center",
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
  buttonSmall: {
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
  empty: {
    padding: 20,
    background: "#fff",
    borderRadius: 12,
    color: "#666",
  },
  error: {
    color: "red",
    marginTop: 20,
  },
};

export default StationDashboardPage;