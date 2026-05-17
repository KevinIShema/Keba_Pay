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
            style={styles.secondaryButton}
            onClick={() => navigate(`/stations/${branchCode}/dashboard`)}
          >
            Dashboard
          </button>

          {/* <button style={styles.button} onClick={loadStaff}>
            Refresh
          </button> */}
        </>
      }
    >
      <form onSubmit={handleAssignStaff} style={styles.formCard}>
        <h2>Assign Staff by Email</h2>

        <div style={styles.formGrid}>
          <div>
            <label style={styles.label}>Staff Email</label>
            <input
              style={styles.input}
              type="email"
              placeholder="attendant@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label style={styles.label}>Role</label>
            <select
              style={styles.input}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="attendant">Attendant</option>
              <option value="branch_manager">Branch Manager</option>
            </select>
          </div>

          <button style={styles.button} disabled={isSubmitting}>
            {isSubmitting ? "Assigning..." : "Assign Staff"}
          </button>
        </div>

        {message && <p style={styles.message}>{message}</p>}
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
        <div style={styles.tableCard}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Name</th>
                <th style={styles.th}>Email</th>
                <th style={styles.th}>Phone</th>
                <th style={styles.th}>Role</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Assigned At</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {staff.map((person) => (
                <tr key={person.id}>
                  <td style={styles.td}>{person.full_name}</td>
                  <td style={styles.td}>{person.email}</td>
                  <td style={styles.td}>{person.phone_number || "N/A"}</td>
                  <td style={styles.td}>
                    <StatusBadge status={person.role} />
                  </td>
                  <td style={styles.td}>
                    <StatusBadge active={person.is_active} />
                  </td>
                  <td style={styles.td}>
                    {new Date(person.created_at).toLocaleString()}
                  </td>
                  <td style={styles.td}>
                    <div style={styles.rowActions}>
                      {person.role === "attendant" ? (
                        <button
                          style={styles.smallSecondaryButton}
                          onClick={() =>
                            handleRoleChange(person.id, "branch_manager")
                          }
                          disabled={!person.is_active}
                        >
                          Promote
                        </button>
                      ) : (
                        <button
                          style={styles.smallSecondaryButton}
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
                          style={styles.dangerButton}
                          onClick={() => handleDeactivate(person.id)}
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          style={styles.smallButton}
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

const styles = {
  formCard: {
    background: "#fff",
    padding: 20,
    borderRadius: 14,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
    marginBottom: 24,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 14,
    alignItems: "end",
  },
  label: {
    display: "block",
    marginBottom: 6,
    fontWeight: 700,
  },
  input: {
    width: "100%",
    padding: 12,
    borderRadius: 8,
    border: "1px solid #ddd",
    boxSizing: "border-box",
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
    padding: "12px 14px",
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
  dangerButton: {
    padding: "8px 10px",
    border: "none",
    borderRadius: 8,
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  rowActions: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
  },
  empty: {
    padding: 20,
    background: "#fff",
    borderRadius: 12,
    color: "#666",
  },
  message: {
    marginTop: 14,
    fontWeight: 700,
    color: "#111827",
  },
};

export default StationStaffPage;