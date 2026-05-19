import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import PortalLayout from "../components/PortalLayout";
import { getCompanyStaff } from "../services/companyService";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";

function CompanyStaffPage() {
  const { companyId } = useParams();
  const navigate = useNavigate();

  const [company, setCompany] = useState(null);
  const [staff, setStaff] = useState([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadStaff = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const data = await getCompanyStaff(companyId);

      setCompany(data.company);
      setStaff(data.staff || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Failed to load company staff."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [companyId]);

  const filteredStaff = roleFilter
    ? staff.filter((person) => person.role === roleFilter)
    : staff;

  return (
    <PortalLayout
      title="Company Staff"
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
      <div className="card filter-card">
        <label className="form-label">Filter role</label>

        <select
          className="form-input compact-input"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All</option>
          <option value="branch_manager">Branch Managers</option>
          <option value="attendant">Attendants</option>
        </select>
      </div>

      {isLoading ? (
        <EmptyState title="Loading staff..." />
      ) : message ? (
        <ErrorBox message={message} />
      ) : filteredStaff.length === 0 ? (
        <EmptyState
          title="No staff found"
          message="Assigned managers and attendants will appear here."
        />
      ) : (
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Branch</th>
                <th>Status</th>
                <th>Assigned At</th>
              </tr>
            </thead>

            <tbody>
              {filteredStaff.map((person) => (
                <tr key={person.staff_id}>
                  <td>{person.full_name}</td>
                  <td>{person.email}</td>
                  <td>{person.phone_number || "N/A"}</td>
                  <td>
                    <StatusBadge status={person.role} />
                  </td>
                  <td>
                    {person.branch_name} ({person.branch_code})
                  </td>
                  <td>
                    <StatusBadge active={person.is_active} />
                  </td>
                  <td>{new Date(person.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PortalLayout>
  );
}

export default CompanyStaffPage;