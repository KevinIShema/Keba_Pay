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
            style={styles.secondaryButton}
            onClick={() => navigate(`/companies/${companyId}/dashboard`)}
            >
            Company Dashboard
            </button>

            <button style={styles.button} onClick={loadStaff}>
            Refresh
            </button>
        </>
        }
    >
        <div style={styles.filterCard}>
        <label style={styles.label}>Filter role</label>

        <select
            style={styles.select}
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
        <div style={styles.tableCard}>
            <table style={styles.table}>
            <thead>
                <tr>
                <th style={styles.th}>Name</th>
                <th style={styles.th}>Email</th>
                <th style={styles.th}>Phone</th>
                <th style={styles.th}>Role</th>
                <th style={styles.th}>Branch</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Assigned At</th>
                </tr>
            </thead>

            <tbody>
                {filteredStaff.map((person) => (
                <tr key={person.staff_id}>
                    <td style={styles.td}>{person.full_name}</td>
                    <td style={styles.td}>{person.email}</td>
                    <td style={styles.td}>{person.phone_number || "N/A"}</td>
                    <td style={styles.td}>
                    <StatusBadge status={person.role} />
                    </td>
                    <td style={styles.td}>
                    {person.branch_name} ({person.branch_code})
                    </td>
                    <td style={styles.td}>
                    <StatusBadge active={person.is_active} />
                    </td>
                    <td style={styles.td}>
                    {new Date(person.created_at).toLocaleString()}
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
  filterCard: {
    background: "#fff",
    padding: 16,
    borderRadius: 14,
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  },
  label: {
    fontWeight: 700,
  },
  select: {
    padding: 10,
    borderRadius: 8,
    border: "1px solid #ddd",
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
  badge: {
    color: "#fff",
    borderRadius: 999,
    padding: "5px 10px",
    fontSize: 12,
    fontWeight: 700,
    whiteSpace: "nowrap",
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

export default CompanyStaffPage;