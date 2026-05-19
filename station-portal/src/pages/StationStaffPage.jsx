import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "../components/PortalLayout";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import ErrorBox from "../components/ErrorBox";

import {
  assignStationStaff,
  deactivateStationStaff,
  getStationStaff,
  reactivateStationStaff,
  updateStationStaffRole,
} from "../services/staffService";

function StationStaffPage() {
  const { branchCode } = useParams();
  const navigate = useNavigate();

  const [staff, setStaff] = useState([]);
  const [branch, setBranch] = useState(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("attendant");

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const loadStaff = async () => {
    try {
      setIsLoading(true);
      setMessage("");

      const data = await getStationStaff(branchCode);

      setStaff(data.staff || []);

      if (data.staff?.length > 0) {
        const first = data.staff[0];

        setBranch({
          branch_name: first.branch_name,
          branch_code: first.branch_code,
          company_name: first.company_name,
        });
      }
    } catch (error) {
      setMessage(error.response?.data?.message || "Failed to load station staff.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssignStaff = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      setMessage("Staff email is required.");
      return;
    }

    try {
      setIsSubmitting(true);
      setMessage("");

      await assignStationStaff({
        branchCode,
        email,
        role,
      });

      setEmail("");
      setRole("attendant");

      await loadStaff();

      setMessage("Station staff assigned successfully.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Failed to assign staff.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivate = async (staffId) => {
    const confirmed = window.confirm("Deactivate this staff member?");

    if (!confirmed) return;

    try {
      await deactivateStationStaff({ branchCode, staffId });
      await loadStaff();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to deactivate staff.");
    }
  };

  const handleReactivate = async (staffId) => {
    const confirmed = window.confirm("Reactivate this staff member?");

    if (!confirmed) return;

    try {
      await reactivateStationStaff({ branchCode, staffId });
      await loadStaff();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to reactivate staff.");
    }
  };

  const handleRoleChange = async (staffId, newRole) => {
    const confirmed = window.confirm(`Change role to ${newRole}?`);

    if (!confirmed) return;

    try {
      await updateStationStaffRole({
        branchCode,
        staffId,
        role: newRole,
      });

      await loadStaff();
    } catch (error) {
      alert(error.response?.data?.message || "Failed to update staff role.");
    }
  };

  useEffect(() => {
    loadStaff();
  }, [branchCode]);

  return (
    <PortalLayout
      title="Station Staff"
      subtitle={`${branch?.company_name || ""} • ${
        branch?.branch_name || branchCode
      }`}
      actions={
        <>
          <button
            className="btn btn-secondary"
            onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
          >
            Dashboard
          </button>
        </>
      }
    >
      <form onSubmit={handleAssignStaff} className="card form-card">
        <h2>Assign Staff by Email</h2>

        <div className="form-grid">
          <div>
            <label className="form-label">Staff Email</label>
            <input
              className="form-input"
              type="email"
              placeholder="attendant@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">Role</label>
            <select
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="attendant">Attendant</option>
              <option value="branch_manager">Branch Manager</option>
            </select>
          </div>

          <button className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? "Assigning..." : "Assign Staff"}
          </button>
        </div>

        {message && <p className="form-message">{message}</p>}
      </form>

      {message && message.toLowerCase().includes("failed") && (
        <ErrorBox message={message} />
      )}

      {isLoading ? (
        <EmptyState title="Loading staff..." />
      ) : staff.length === 0 ? (
        <EmptyState
          title="No staff assigned"
          message="Assigned attendants and branch managers will appear here."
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
                <th>Status</th>
                <th>Assigned At</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {staff.map((person) => (
                <tr key={person.id}>
                  <td>{person.full_name}</td>
                  <td>{person.email}</td>
                  <td>{person.phone_number || "N/A"}</td>
                  <td>
                    <StatusBadge status={person.role} />
                  </td>
                  <td>
                    <StatusBadge active={person.is_active} />
                  </td>
                  <td>{new Date(person.created_at).toLocaleString()}</td>
                  <td>
                    <div className="row-actions">
                      {person.role === "attendant" ? (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            handleRoleChange(person.id, "branch_manager")
                          }
                          disabled={!person.is_active}
                        >
                          Promote
                        </button>
                      ) : (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            handleRoleChange(person.id, "attendant")
                          }
                          disabled={!person.is_active}
                        >
                          Demote
                        </button>
                      )}

                      {person.is_active ? (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeactivate(person.id)}
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleReactivate(person.id)}
                        >
                          Reactivate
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
    </PortalLayout>
  );
}

export default StationStaffPage;