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
            className="btn btn-secondary"
            onClick={() => navigate("/stations")}
          >
            My Stations
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/companies/${companyId}/branches`)}
          >
            Branches
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/companies/${companyId}/staff`)}
          >
            Staff
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/companies/${companyId}/wallets`)}
          >
            Wallets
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
          <div className="card filter-card">
            <div>
              <label className="form-label">Start date</label>
              <input
                className="form-input"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label">End date</label>
              <input
                className="form-input"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" onClick={loadDashboard}>
              Apply Filter
            </button>

            <button className="btn btn-secondary" onClick={clearFilters}>
              Clear
            </button>
          </div>

          <div className="grid">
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

          <div className="page-section">
            <h2>QR Request Summary</h2>

            <div className="grid">
              <SummaryCard title="Pending" value={requestSummary.pending || 0} />
              <SummaryCard title="Paid" value={requestSummary.paid || 0} />
              <SummaryCard title="Expired" value={requestSummary.expired || 0} />
              <SummaryCard
                title="Cancelled"
                value={requestSummary.cancelled || 0}
              />
            </div>
          </div>

          <div className="page-section">
            <div className="section-header">
              <h2>Branch Performance</h2>
            </div>

            {branchPerformance.length === 0 ? (
              <EmptyState
                title="No branch performance yet"
                message="Branch sales will appear here after fuel payments are completed."
              />
            ) : (
              <div className="table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Branch</th>
                      <th>Code</th>
                      <th>Payments</th>
                      <th>Revenue</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {branchPerformance.map((branch) => (
                      <tr key={branch.branch_id || branch.branch_code}>
                        <td>{branch.branch_name}</td>
                        <td>{branch.branch_code}</td>
                        <td>{branch.total_payments || 0}</td>
                        <td>{branch.total_revenue || 0} RWF</td>
                        <td>
                          <button
                            className="btn btn-primary btn-sm"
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

          <div className="page-section">
            <div className="section-header">
              <h2>Latest Payments</h2>
            </div>

            {latestPayments.length === 0 ? (
              <EmptyState
                title="No fuel payments yet"
                message="Latest company fuel payments will appear here."
              />
            ) : (
              <div className="table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Amount</th>
                      <th>Fuel</th>
                      <th>Branch</th>
                      <th>Method</th>
                      <th>Date</th>
                    </tr>
                  </thead>

                  <tbody>
                    {latestPayments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{payment.amount} RWF</td>
                        <td>{payment.fuel_type?.toUpperCase() || "N/A"}</td>
                        <td>{payment.branch_name || "N/A"}</td>
                        <td>{payment.payment_method?.toUpperCase() || "N/A"}</td>
                        <td>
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

export default CompanyDashboardPage;