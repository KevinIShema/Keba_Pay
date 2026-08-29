import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../components/AdminLayout";
import ErrorBox from "../components/ErrorBox";
import EmptyState from "../components/EmptyState";
import StatusBadge from "../components/StatusBadge";
import { listCompanies, updateCompanyStatus } from "../services/companyService";

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "suspended", label: "Suspended" },
  { key: "rejected", label: "Rejected" },
];

function CompaniesPage() {
  const [companies, setCompanies] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actioningId, setActioningId] = useState(null);

  const loadCompanies = async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await listCompanies();
      setCompanies(data.companies || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load companies.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Deferred to a microtask so setState inside loadCompanies doesn't run
    // synchronously within the effect body itself (react-hooks/set-state-in-effect).
    Promise.resolve().then(() => loadCompanies());
  }, []);

  const handleStatusChange = async (companyId, status) => {
    if (status === "rejected") {
      const confirmed = window.confirm(
        "Reject this company's application? This can be reversed later."
      );
      if (!confirmed) return;
    }

    setActioningId(companyId);

    try {
      await updateCompanyStatus(companyId, { status });
      await loadCompanies();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update status.");
    } finally {
      setActioningId(null);
    }
  };

  const filteredCompanies =
    activeTab === "all"
      ? companies
      : companies.filter((c) => c.status === activeTab);

  return (
    <AdminLayout
      title="Gas Companies"
      subtitle="Review applications and manage every gas company on the platform"
    >
      <div className="tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`tab-button ${activeTab === tab.key ? "tab-button-active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <ErrorBox message={error} />}

      {isLoading ? (
        <p>Loading...</p>
      ) : filteredCompanies.length === 0 ? (
        <EmptyState
          title="No companies found"
          message="Nothing matches this filter yet."
        />
      ) : (
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Owner</th>
                <th>Registration #</th>
                <th>Status</th>
                <th>Applied</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCompanies.map((company) => (
                <tr key={company.id}>
                  <td>
                    <Link to={`/companies/${company.id}`}>{company.name}</Link>
                  </td>
                  <td>
                    {company.owner_name}
                    <br />
                    <small>{company.owner_email}</small>
                  </td>
                  <td>{company.registration_number || "—"}</td>
                  <td>
                    <StatusBadge status={company.status} />
                  </td>
                  <td>{new Date(company.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="row-actions">
                      {company.status !== "approved" && (
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={actioningId === company.id}
                          onClick={() => handleStatusChange(company.id, "approved")}
                        >
                          Approve
                        </button>
                      )}

                      {company.status !== "suspended" && company.status === "approved" && (
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={actioningId === company.id}
                          onClick={() => handleStatusChange(company.id, "suspended")}
                        >
                          Suspend
                        </button>
                      )}

                      {company.status === "pending" && (
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={actioningId === company.id}
                          onClick={() => handleStatusChange(company.id, "rejected")}
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}

export default CompaniesPage;
