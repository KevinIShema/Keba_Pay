import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import PortalLayout from "../components/PortalLayout";


function CompanyBranchesPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();

  const [company, setCompany] = useState(null);
  const [branches, setBranches] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadBranches = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const response = await api.get(`/fuel/companies/${companyId}/branches`);

      setCompany(response.data.company);
      setBranches(response.data.branches || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load company branches."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, [companyId]);

  return (
    <PortalLayout
        title="Company Branches"
        subtitle={company?.name || "Loading company..."}
        actions={
        <>
            <button
            style={styles.secondaryButton}
            onClick={() => navigate(`/companies/${companyId}/dashboard`)}
            >
            Company Dashboard
            </button>

            <button style={styles.button} onClick={loadBranches}>
            Refresh
            </button>
        </>
        }
    >
        {isLoading ? (
        <div style={styles.empty}>Loading branches...</div>
        ) : message ? (
        <div style={styles.error}>{message}</div>
        ) : branches.length === 0 ? (
        <div style={styles.empty}>No branches found for this company.</div>
        ) : (
        <div style={styles.tableCard}>
            <table style={styles.table}>
            <thead>
                <tr>
                <th style={styles.th}>Branch</th>
                <th style={styles.th}>Code</th>
                <th style={styles.th}>Location</th>
                <th style={styles.th}>Wallet Balance</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
                </tr>
            </thead>

            <tbody>
                {branches.map((branch) => (
                <tr key={branch.id}>
                    <td style={styles.td}>{branch.branch_name}</td>
                    <td style={styles.td}>{branch.branch_code}</td>
                    <td style={styles.td}>
                    {branch.location || "N/A"}, {branch.district || "N/A"}
                    </td>
                    <td style={styles.td}>
                    {branch.balance || 0} {branch.currency || "RWF"}
                    </td>
                    <td style={styles.td}>
                    <StatusBadge active={branch.is_active} />
                    </td>
                    <td style={styles.td}>
                    <div style={styles.rowActions}>
                        <button
                        style={styles.smallButton}
                        onClick={() =>
                            navigate(`/stations/${branch.branch_code}/dashboard`)
                        }
                        >
                        Dashboard
                        </button>

                        <button
                        style={styles.smallSecondaryButton}
                        onClick={() =>
                            navigate(`/stations/${branch.branch_code}/sales`)
                        }
                        >
                        Sales
                        </button>

                        <button
                        style={styles.smallSecondaryButton}
                        onClick={() =>
                            navigate(`/stations/${branch.branch_code}/requests`)
                        }
                        >
                        Requests
                        </button>
                    </div>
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

export default CompanyBranchesPage;