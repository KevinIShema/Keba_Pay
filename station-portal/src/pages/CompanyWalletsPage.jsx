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
            className="btn btn-secondary"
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
                <div className="page-section">
                  <h3>Summary</h3>
                  <div className="grid">
                    <SummaryCard
                      title="Total Branches"
                      value={summary?.total_branches}
                    />
                    <SummaryCard
                      title="Total Wallets"
                      value={summary?.total_wallets}
                    />
                    <SummaryCard
                      title="Wallet Balance"
                      value={summary?.total_wallet_balance + " RWF"}
                    />
                    <SummaryCard
                      title="Cashback Balance"
                      value={summary?.total_cashback_balance + " RWF"}
                    />
                  </div>
                </div>

                {/* Wallets table */}
                <div className="page-section">
                  <h3>Branch Wallets</h3>

                  {wallets.length === 0 ? (
                    <EmptyState
                      title="No branch wallets found"
                      message="Branch wallets will appear here once branches are created."
                    />
                  ) : (
                    <div className="table-card">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Branch</th>
                            <th>Code</th>
                            <th>Balance</th>
                            <th>Cashback</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wallets.map((w) => (
                            <tr key={w.wallet_id}>
                              <td>{w.branch_name}</td>
                              <td>{w.branch_code}</td>
                              <td>{w.balance} RWF</td>
                              <td>{w.cashback_balance} RWF</td>
                              <td>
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

export default CompanyWalletsPage;