import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import PortalLayout from "../components/PortalLayout";



function StationSalesPage() {
  const { branchCode } = useParams();
  const navigate = useNavigate();

  const [salesData, setSalesData] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadSales = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      let url = `/fuel/station/${branchCode}/sales`;

      if (startDate && endDate) {
        url += `?start_date=${startDate}&end_date=${endDate}`;
      }

      const response = await api.get(url);
      setSalesData(response.data);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load sales report."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = async () => {
    setStartDate("");
    setEndDate("");
  };

  useEffect(() => {
    loadSales();
  }, [branchCode]);

  const branch = salesData?.branch;
  const summary = salesData?.summary || {};
  const payments = salesData?.payments || [];

  return (
    <PortalLayout
      title="Sales Report"
      subtitle={`${branch?.company_name || ""} • ${
        branch?.branch_name || ""
      } • ${branchCode}`}
      actions={
        <>
          <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
          >
            Dashboard
          </button>

          <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/requests`)}
          >
            QR Requests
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

        <button style={styles.button} onClick={loadSales}>
          Apply Filter
        </button>

        <button style={styles.secondaryButton} onClick={clearFilters}>
          Clear
        </button>
      </div>

      {isLoading ? (
        <div style={styles.empty}>Loading sales report...</div>
      ) : message ? (
        <div style={styles.error}>{message}</div>
      ) : (
        <>
          <div style={styles.grid}>
            <SummaryCard
              title="Total Sales"
              value={`${summary.total_amount || 0} RWF`}
            />
            <SummaryCard
              title="Transactions"
              value={summary.total_transactions || 0}
            />
            <SummaryCard title="QR Total" value={`${summary.qr_total || 0} RWF`} />
            <SummaryCard
              title="Manual Total"
              value={`${summary.manual_total || 0} RWF`}
            />
            <SummaryCard
              title="Petrol Total"
              value={`${summary.petrol_total || 0} RWF`}
            />
            <SummaryCard
              title="Diesel Total"
              value={`${summary.diesel_total || 0} RWF`}
            />
          </div>

          <div style={styles.section}>
            <h2>Payments</h2>

            {payments.length === 0 ? (
              <div style={styles.empty}>No payments found for this period.</div>
            ) : (
              <div style={styles.tableCard}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Amount</th>
                      <th style={styles.th}>Fuel</th>
                      <th style={styles.th}>Method</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Transaction ID</th>
                      <th style={styles.th}>Date</th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments.map((payment) => (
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
                          <span style={styles.mono}>{payment.transaction_id}</span>
                        </td>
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
  mono: {
    fontFamily: "monospace",
    fontSize: 12,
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

export default StationSalesPage;