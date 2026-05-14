import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import PortalLayout from "../components/PortalLayout";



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

      let url = `/fuel/companies/${companyId}/dashboard`;

      if (startDate && endDate) {
        url += `?start_date=${startDate}&end_date=${endDate}`;
      }

      const response = await api.get(url);
      setDashboard(response.data);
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
        title={company?.name || "Company Dashboard"}
        subtitle={`Registration: ${company?.registration_number || "N/A"}`}
        actions={
        <>
            <button
            style={styles.secondaryButton}
            onClick={() => navigate("/stations")}
            >
            My Stations
            </button>

            <button style={styles.button} onClick={loadDashboard}>
            Refresh
            </button>
        </>
        }
    >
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

        {isLoading ? (
        <div style={styles.empty}>Loading company dashboard...</div>
        ) : message ? (
        <div style={styles.error}>{message}</div>
        ) : (
        <>
            <h2>Selected Period</h2>

            <div style={styles.grid}>
            <SummaryCard
                title="Total Sales"
                value={`${periodSummary.total_sales || 0} RWF`}
            />
            <SummaryCard
                title="Transactions"
                value={periodSummary.total_transactions || 0}
            />
            <SummaryCard
                title="QR Total"
                value={`${periodSummary.qr_total || 0} RWF`}
            />
            <SummaryCard
                title="Manual Total"
                value={`${periodSummary.manual_total || 0} RWF`}
            />
            <SummaryCard
                title="Petrol Total"
                value={`${periodSummary.petrol_total || 0} RWF`}
            />
            <SummaryCard
                title="Diesel Total"
                value={`${periodSummary.diesel_total || 0} RWF`}
            />
            </div>

            <div style={styles.section}>
            <h2>Today</h2>

            <div style={styles.grid}>
                <SummaryCard
                title="Today Sales"
                value={`${todaySummary.today_sales || 0} RWF`}
                />
                <SummaryCard
                title="Today Transactions"
                value={todaySummary.today_transactions || 0}
                />
                <SummaryCard
                title="Today QR"
                value={`${todaySummary.today_qr_total || 0} RWF`}
                />
                <SummaryCard
                title="Today Manual"
                value={`${todaySummary.today_manual_total || 0} RWF`}
                />
            </div>
            </div>

            <div style={styles.section}>
            <h2>Fuel Request Summary</h2>

            <div style={styles.gridSmall}>
                <SummaryCard
                title="Pending"
                value={requestSummary.pending_requests || 0}
                />
                <SummaryCard
                title="Paid"
                value={requestSummary.paid_requests || 0}
                />
                <SummaryCard
                title="Expired"
                value={requestSummary.expired_requests || 0}
                />
                <SummaryCard
                title="Cancelled"
                value={requestSummary.cancelled_requests || 0}
                />
            </div>
            </div>

            <div style={styles.section}>
            <div style={styles.sectionHeader}>
                <h2>Branch Performance</h2>

                <div style={styles.actions}>
                <button
                    style={styles.secondaryButton}
                    onClick={() => navigate(`/companies/${companyId}/branches`)}
                >
                    View Branches
                </button>

                <button
                    style={styles.secondaryButton}
                    onClick={() => navigate(`/companies/${companyId}/staff`)}
                >
                    View Staff
                </button>

                <button
                    style={styles.secondaryButton}
                    onClick={() => navigate(`/companies/${companyId}/wallets`)}
                >
                    View Wallets
                </button>
                </div>
            </div>

            {branchPerformance.length === 0 ? (
                <div style={styles.empty}>No branch performance data yet.</div>
            ) : (
                <div style={styles.tableCard}>
                <table style={styles.table}>
                    <thead>
                    <tr>
                        <th style={styles.th}>Branch</th>
                        <th style={styles.th}>Code</th>
                        <th style={styles.th}>Location</th>
                        <th style={styles.th}>Transactions</th>
                        <th style={styles.th}>Total Sales</th>
                        <th style={styles.th}>QR</th>
                        <th style={styles.th}>Manual</th>
                        <th style={styles.th}>Open</th>
                    </tr>
                    </thead>

                    <tbody>
                    {branchPerformance.map((branch) => (
                        <tr key={branch.branch_id}>
                        <td style={styles.td}>{branch.branch_name}</td>
                        <td style={styles.td}>{branch.branch_code}</td>
                        <td style={styles.td}>
                            {branch.location || "N/A"},{" "}
                            {branch.district || "N/A"}
                        </td>
                        <td style={styles.td}>{branch.total_transactions}</td>
                        <td style={styles.td}>{branch.total_sales} RWF</td>
                        <td style={styles.td}>{branch.qr_total} RWF</td>
                        <td style={styles.td}>{branch.manual_total} RWF</td>
                        <td style={styles.td}>
                            <button
                            style={styles.smallButton}
                            onClick={() =>
                                navigate(
                                `/stations/${branch.branch_code}/dashboard`
                                )
                            }
                            >
                            Dashboard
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
            <h2>Latest Payments</h2>

            {latestPayments.length === 0 ? (
                <div style={styles.empty}>No latest payments yet.</div>
            ) : (
                <div style={styles.tableCard}>
                <table style={styles.table}>
                    <thead>
                    <tr>
                        <th style={styles.th}>Branch</th>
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
                        <td style={styles.td}>
                            {payment.branch_name} ({payment.branch_code})
                        </td>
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
        </>
        )}
    </PortalLayout>
    );
}

function SummaryCard({ title, value }) {
  return (
    <div style={styles.card}>
      <p style={styles.cardTitle}>{title}</p>
      <h2 style={styles.cardValue}>{value}</h2>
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
    flexWrap: "wrap",
  },
  subtle: {
    color: "#666",
    marginTop: 4,
  },
  filterCard: {
    background: "#fff",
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
  card: {
    background: "#fff",
    padding: 18,
    borderRadius: 14,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  cardTitle: {
    color: "#666",
    margin: 0,
    fontSize: 14,
  },
  cardValue: {
    margin: "8px 0 0",
    fontSize: 24,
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
  smallButton: {
    padding: "8px 10px",
    border: "none",
    borderRadius: 8,
    background: "#111827",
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
};

export default CompanyDashboardPage;