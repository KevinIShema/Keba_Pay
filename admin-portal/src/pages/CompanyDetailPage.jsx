import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import AdminLayout from "../components/AdminLayout";
import ErrorBox from "../components/ErrorBox";
import EmptyState from "../components/EmptyState";
import StatusBadge from "../components/StatusBadge";
import {
  listCompanies,
  getCompanyBranches,
  createBranch,
} from "../services/companyService";

const emptyForm = {
  branch_name: "",
  location: "",
  district: "",
  wallet_owner_email: "",
};

function CompanyDetailPage() {
  const { companyId } = useParams();

  const [company, setCompany] = useState(null);
  const [branches, setBranches] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const load = async () => {
    setIsLoading(true);
    setError("");

    try {
      const [companiesData, branchesData] = await Promise.all([
        listCompanies(),
        getCompanyBranches(companyId),
      ]);

      const match = companiesData.companies?.find((c) => c.id === companyId);
      setCompany(match || branchesData.company);
      setBranches(branchesData.branches || []);

      setForm((prev) => ({
        ...prev,
        wallet_owner_email: prev.wallet_owner_email || match?.owner_email || "",
      }));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load company.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Deferred to a microtask so setState inside load doesn't run
    // synchronously within the effect body itself (react-hooks/set-state-in-effect).
    Promise.resolve().then(() => load());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleAddBranch = async (e) => {
    e.preventDefault();

    if (!form.branch_name.trim() || !form.wallet_owner_email.trim()) {
      setFormMessage("Branch name and wallet owner email are required.");
      return;
    }

    setIsSubmitting(true);
    setFormMessage("");

    try {
      await createBranch(companyId, {
        branch_name: form.branch_name.trim(),
        location: form.location.trim() || undefined,
        district: form.district.trim() || undefined,
        wallet_owner_email: form.wallet_owner_email.trim(),
      });

      setForm({ ...emptyForm, wallet_owner_email: company?.owner_email || "" });
      setShowForm(false);
      await load();
    } catch (err) {
      setFormMessage(err.response?.data?.message || "Failed to add branch.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <AdminLayout title="Company">
        <p>Loading...</p>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title={company?.name || "Company"}
      subtitle={company?.registration_number ? `Reg. ${company.registration_number}` : undefined}
      actions={
        <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "Add Branch"}
        </button>
      }
    >
      <p>
        <Link to="/companies">&larr; Back to all companies</Link>
      </p>

      {error && <ErrorBox message={error} />}

      {company && (
        <div className="card card-section">
          <p>
            <strong>Status:</strong> <StatusBadge status={company.status} />
          </p>
          <p>
            <strong>Owner:</strong> {company.owner_name} ({company.owner_email})
          </p>
        </div>
      )}

      {showForm && (
        <div className="card card-section">
          <form onSubmit={handleAddBranch}>
            <div className="form-grid">
              <div>
                <label className="form-label">Branch name</label>
                <input
                  className="form-input"
                  value={form.branch_name}
                  onChange={updateField("branch_name")}
                  placeholder="e.g. KP Kigali Downtown"
                />
              </div>

              <div>
                <label className="form-label">Wallet owner email</label>
                <input
                  className="form-input"
                  type="email"
                  value={form.wallet_owner_email}
                  onChange={updateField("wallet_owner_email")}
                  placeholder="Defaults to the company owner"
                />
              </div>

              <div>
                <label className="form-label">Location (optional)</label>
                <input
                  className="form-input"
                  value={form.location}
                  onChange={updateField("location")}
                />
              </div>

              <div>
                <label className="form-label">District (optional)</label>
                <input
                  className="form-input"
                  value={form.district}
                  onChange={updateField("district")}
                />
              </div>
            </div>

            {formMessage && <p className="form-message">{formMessage}</p>}

            <button className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "Adding..." : "Add branch"}
            </button>
          </form>
        </div>
      )}

      {branches.length === 0 ? (
        <EmptyState title="No branches yet" message="Add this company's first branch above." />
      ) : (
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>Code</th>
                <th>Location</th>
                <th>Wallet balance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((branch) => (
                <tr key={branch.id}>
                  <td>{branch.branch_name}</td>
                  <td>{branch.branch_code}</td>
                  <td>
                    {[branch.location, branch.district].filter(Boolean).join(", ") || "—"}
                  </td>
                  <td>
                    {branch.balance != null
                      ? `${branch.balance} ${branch.currency || ""}`
                      : "—"}
                  </td>
                  <td>
                    <StatusBadge active={branch.is_active} />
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

export default CompanyDetailPage;
