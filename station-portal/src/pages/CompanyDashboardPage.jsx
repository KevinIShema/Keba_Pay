import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import { getCompanyDashboard } from "../services/companyService";
import SummaryCard from "../components/SummaryCard";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";

function CompanyDashboardPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const data = await getCompanyDashboard({
        companyId,
        startDate,
        endDate,
      });

      setDashboard(data);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load company dashboard."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
  };

  useEffect(() => {
    loadDashboard();
  }, [companyId]);

  const company = dashboard?.company;
  const periodSummary = dashboard?.period_summary || {};
  const todaySummary = dashboard?.today_summary || {};
  const requestSummary = dashboard?.request_summary || {};
  const branchPerformance = dashboard?.branch_performance || [];
  const latestPayments = dashboard?.latest_payments || [];

  return (
    <PortalLayout
      title="Company Dashboard"
      subtitle={company?.name || "Fuel company overview"}
      actions={
        <>
          <button
            style={styles.secondaryButton}
            onClick={() => navigate("/stations")}
          >
            My Stations
          </button>

          <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/companies/${companyId}/branches`)}
          >
            Branches
          </button>

          <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/companies/${companyId}/staff`)}
          >
            Staff
          </button>

          <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/companies/${companyId}/wallets`)}
          >
            Wallets
          </button>

          <button style={styles.button} onClick={loadDashboard}>
            Refresh
          </button>
        </>
      }
    >
      {isLoading ? (
        <EmptyState title="Loading company dashboard..." />
      ) : message ? (
        <ErrorBox message={message} />
      ) : !dashboard ? (
        <EmptyState
          title="No dashboard data"
          message="Company dashboard information could not be loaded."
        />
      ) : (
        <>
          <div style={styles.filterCard}>
            <div>
              <label style={styles.label}>Start date</label>
              <input
                style={styles.input}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <label style={styles.label}>End date</label>
              <input
                style={styles.input}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <button style={styles.button} onClick={loadDashboard}>
              Apply Filter
            </button>

            <button style={styles.secondaryButton} onClick={clearFilters}>
              Clear
            </button>
          </div>

          <div style={styles.grid}>
            <SummaryCard
              title="Period Revenue"
              value={`${periodSummary.total_revenue || 0} RWF`}
            />
            <SummaryCard
              title="Period Payments"
              value={periodSummary.total_payments || 0}
            />
            <SummaryCard
              title="Today Revenue"
              value={`${todaySummary.total_revenue || 0} RWF`}
            />
            <SummaryCard
              title="Today Payments"
              value={todaySummary.total_payments || 0}
            />
          </div>

          <div style={styles.section}>
            <h2>QR Request Summary</h2>

            <div style={styles.gridSmall}>
              <SummaryCard title="Pending" value={requestSummary.pending || 0} />
              <SummaryCard title="Paid" value={requestSummary.paid || 0} />
              <SummaryCard title="Expired" value={requestSummary.expired || 0} />
              <SummaryCard
                title="Cancelled"
                value={requestSummary.cancelled || 0}
              />
            </div>
          </div>

          <div style={styles.section}>
            <div style={styles.sectionHeader}>
              <h2>Branch Performance</h2>
            </div>

            {branchPerformance.length === 0 ? (
              <EmptyState
                title="No branch performance yet"
                message="Branch sales will appear here after fuel payments are completed."
              />
            ) : (
              <div style={styles.tableCard}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Branch</th>
                      <th style={styles.th}>Code</th>
                      <th style={styles.th}>Payments</th>
                      <th style={styles.th}>Revenue</th>
                      <th style={styles.th}>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {branchPerformance.map((branch) => (
                      <tr key={branch.branch_id || branch.branch_code}>
                        <td style={styles.td}>{branch.branch_name}</td>
                        <td style={styles.td}>{branch.branch_code}</td>
                        <td style={styles.td}>{branch.total_payments || 0}</td>
                        <td style={styles.td}>
                          {branch.total_revenue || 0} RWF
                        </td>
                        <td style={styles.td}>
                          <button
                            style={styles.smallButton}
                            onClick={() =>
                              navigate(
                                `/stations/${branch.branch_code}/dashboard`
                              )
                            }
                          >
                            Open Station
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div style={styles.section}>
            <div style={styles.sectionHeader}>
              <h2>Latest Payments</h2>
            </div>

            {latestPayments.length === 0 ? (
              <EmptyState
                title="No fuel payments yet"
                message="Latest company fuel payments will appear here."
              />
            ) : (
              <div style={styles.tableCard}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Amount</th>
                      <th style={styles.th}>Fuel</th>
                      <th style={styles.th}>Branch</th>
                      <th style={styles.th}>Method</th>
                      <th style={styles.th}>Date</th>
                    </tr>
                  </thead>

                  <tbody>
                    {latestPayments.map((payment) => (
                      <tr key={payment.id}>
                        <td style={styles.td}>{payment.amount} RWF</td>
                        <td style={styles.td}>
                          {payment.fuel_type?.toUpperCase() || "N/A"}
                        </td>
                        <td style={styles.td}>
                          {payment.branch_name || "N/A"}
                        </td>
                        <td style={styles.td}>
                          {payment.payment_method?.toUpperCase() || "N/A"}
                        </td>
                        <td style={styles.td}>
                          {payment.created_at
                            ? new Date(payment.created_at).toLocaleString()
                            : "N/A"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </PortalLayout>
  );
}

const styles = {
  filterCard: {
    background: "#000000",
    padding: 16,
    borderRadius: 14,
    display: "flex",
    alignItems: "end",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 22,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  label: {
    display: "block",
    marginBottom: 6,
    fontWeight: 700,
  },
  input: {
    padding: 11,
    borderRadius: 8,
    border: "1px solid #ddd",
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
    flexWrap: "wrap",
  },
  tableCard: {
    background: "#000000",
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
    background: "#000000",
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
    color: "#1e5aae",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    padding: "11px 14px",
    border: "none",
    borderRadius: 8,
    background: "#e5e7eb",
    color: "#061b49",
    fontWeight: 700,
    cursor: "pointer",
  },
  smallButton: {
    padding: "8px 10px",
    border: "none",
    borderRadius: 8,
    background: "#111827",
    color: "#053953",
    cursor: "pointer",
    fontWeight: 700,
  },
};

export default CompanyDashboardPage;