import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import PortalLayout from "../components/PortalLayout";




function CompanyWalletsPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();

  const [company, setCompany] = useState(null);
  const [summary, setSummary] = useState(null);
  const [wallets, setWallets] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadWallets = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const response = await api.get(`/fuel/companies/${companyId}/wallets`);

      setCompany(response.data.company);
      setSummary(response.data.summary);
      setWallets(response.data.wallets || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load company wallets."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWallets();
  }, [companyId]);

  return (
    <PortalLayout
        title="Company Wallets"
        subtitle={company?.name || "Loading company..."}
        actions={
        <>
            <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/companies/${companyId}/dashboard`)}
            >
            Company Dashboard
            </button>

            <button style={styles.button} onClick={loadWallets}>
            Refresh
            </button>
        </>
        }
    >
        {isLoading ? (
        <div style={styles.empty}>Loading wallets...</div>
        ) : message ? (
        <div style={styles.error}>{message}</div>
        ) : (
        <>
            {/* keep your existing summary grid and table here */}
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

function StatusBadge({ active }) {
  return (
    <span
      style={{
        ...styles.badge,
        background: active ? "#16a34a" : "#dc2626",
      }}
    >
      {active ? "ACTIVE" : "INACTIVE"}
    </span>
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
  subText: {
    color: "#666",
    fontSize: 13,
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
  smallSecondaryButton: {
    padding: "8px 10px",
    border: "none",
    borderRadius: 8,
    background: "#e5e7eb",
    color: "#111827",
    cursor: "pointer",
    fontWeight: 700,
  },
  rowActions: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
  },
  badge: {
    color: "#fff",
    borderRadius: 999,
    padding: "5px 10px",
    fontSize: 12,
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

export default CompanyWalletsPage;