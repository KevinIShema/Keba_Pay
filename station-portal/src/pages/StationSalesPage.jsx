import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import { getStationSales } from "../services/stationService";
import SummaryCard from "../components/SummaryCard";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";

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

      const data = await getStationSales({
        branchCode,
        startDate,
        endDate,
      });

      setSalesData(data);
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
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
          >
            Dashboard
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/requests`)}
          >
            QR Requests
          </button>
        </>
      }
    >
      <div className="card filter-card">
        <div>
          <label className="form-label">Start date</label>
          <input
            className="form-input compact-input"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">End date</label>
          <input
            className="form-input compact-input"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <button className="btn btn-primary" onClick={loadSales}>
          Apply Filter
        </button>

        <button className="btn btn-secondary" onClick={clearFilters}>
          Clear
        </button>
      </div>

      {isLoading ? (
        <EmptyState title="Loading sales report..." />
      ) : message ? (
        <ErrorBox message={message} />
      ) : (
        <>
          <div className="grid">
            <SummaryCard
              title="Total Sales"
              value={`${summary.total_amount || 0} RWF`}
            />
            <SummaryCard
              title="Transactions"
              value={summary.total_transactions || 0}
            />
            <SummaryCard
              title="QR Total"
              value={`${summary.qr_total || 0} RWF`}
            />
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

          <div className="page-section">
            <h2>Payments</h2>

            {payments.length === 0 ? (
              <EmptyState
                title="No payments found"
                message="Try changing the date filter or check again later."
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
                      <th>Transaction ID</th>
                      <th>Date</th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{payment.amount} RWF</td>
                        <td>
                          {payment.fuel_type
                            ? payment.fuel_type.toUpperCase()
                            : "N/A"}
                        </td>
                        <td>{payment.payment_method?.toUpperCase()}</td>
                        <td>{payment.status}</td>
                        <td>
                          <span className="mono-text">
                            {payment.transaction_id}
                          </span>
                        </td>
                        <td>{new Date(payment.created_at).toLocaleString()}</td>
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

export default StationSalesPage;