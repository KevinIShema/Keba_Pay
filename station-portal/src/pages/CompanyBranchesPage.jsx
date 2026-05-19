import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import { getCompanyBranches } from "../services/companyService";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";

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

      const data = await getCompanyBranches(companyId);

      setCompany(data.company);
      setBranches(data.branches || []);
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
            className="btn btn-secondary"
            onClick={() => navigate(`/companies/${companyId}/dashboard`)}
          >
            Company Dashboard
          </button>
        </>
      }
    >
      {isLoading ? (
        <EmptyState title="Loading requests..." />
      ) : message ? (
        <ErrorBox message={message} />
      ) : branches.length === 0 ? (
        <EmptyState
          title="No branches found"
          message="Branches created for this company will appear here."
        />
      ) : (
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>Code</th>
                <th>Location</th>
                <th>Wallet Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {branches.map((branch) => (
                <tr key={branch.id}>
                  <td>{branch.branch_name}</td>
                  <td>{branch.branch_code}</td>
                  <td>
                    {branch.location || "N/A"}, {branch.district || "N/A"}
                  </td>
                  <td>
                    {branch.balance || 0} {branch.currency || "RWF"}
                  </td>
                  <td>
                    <StatusBadge active={branch.is_active} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          navigate(`/stations/${branch.branch_code}/dashboard`)
                        }
                      >
                        Dashboard
                      </button>

                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          navigate(`/stations/${branch.branch_code}/sales`)
                        }
                      >
                        Sales
                      </button>

                      <button
                        className="btn btn-secondary btn-sm"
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

export default CompanyBranchesPage;