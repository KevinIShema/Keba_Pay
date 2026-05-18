import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import PortalLayout from "../components/PortalLayout";
import { getCompanyWallets } from "../services/companyService";
import SummaryCard from "../components/SummaryCard";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";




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

      const data = await getCompanyWallets(companyId);

      setCompany(data.company);
      setSummary(data.summary);
      setWallets(data.wallets || []);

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

           
        </>
        }
    >
        {isLoading ? (
        <EmptyState title="Loading wallets..." />
        ) : message ? (
        <ErrorBox message={message} />
        ) : (
          <>
            {wallets.length === 0 ? (
              <EmptyState
                title="No branch wallets found"
                message="Branch wallets will appear here once branches are created."
              />
            ) : (
              <>
                <>
                  {/* Summary section */}
                  <div style={styles.section}>
                    <h3>Summary</h3>
                    <div style={styles.grid}>
                      <SummaryCard title="Total Branches" value={summary?.total_branches} />
                      <SummaryCard title="Total Wallets" value={summary?.total_wallets} />
                      <SummaryCard title="Wallet Balance" value={summary?.total_wallet_balance + " RWF"} />
                      <SummaryCard title="Cashback Balance" value={summary?.total_cashback_balance + " RWF"} />
                    </div>
                  </div>

                  {/* Wallets table */}
                  <div style={styles.section}>
                    <h3>Branch Wallets</h3>

                    {wallets.length === 0 ? (
                      <EmptyState
                        title="No branch wallets found"
                        message="Branch wallets will appear here once branches are created."
                      />
                    ) : (
                      <div style={styles.tableCard}>
                        <table style={styles.table}>
                          <thead>
                            <tr>
                              <th style={styles.th}>Branch</th>
                              <th style={styles.th}>Code</th>
                              <th style={styles.th}>Balance</th>
                              <th style={styles.th}>Cashback</th>
                              <th style={styles.th}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {wallets.map((w) => (
                              <tr key={w.wallet_id}>
                                <td style={styles.td}>{w.branch_name}</td>
                                <td style={styles.td}>{w.branch_code}</td>
                                <td style={styles.td}>{w.balance} RWF</td>
                                <td style={styles.td}>{w.cashback_balance} RWF</td>
                                <td style={styles.td}>
                                  <StatusBadge active={w.wallet_active} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>

              </>
            )}
          </>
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