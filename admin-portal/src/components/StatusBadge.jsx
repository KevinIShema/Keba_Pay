function StatusBadge({ status, active }) {
  let label;
  let badgeClass;

  if (typeof active === "boolean") {
    label = active ? "active" : "inactive";
  } else {
    label = status ? String(status).toLowerCase() : "unknown";
  }

  const statusClassMap = {
    pending: "status-pending",
    approved: "status-active",
    suspended: "status-inactive",
    rejected: "status-failed",
    paid: "status-paid",
    completed: "status-completed",
    expired: "status-expired",
    cancelled: "status-cancelled",
    failed: "status-failed",

    attendant: "status-attendant",
    branch_manager: "status-branch-manager",
    gas_company_owner: "status-gas-company-owner",
    admin: "status-admin",
    user: "status-user",

    active: "status-active",
    inactive: "status-inactive",
    unknown: "status-unknown",
  };

  badgeClass = `status-badge ${statusClassMap[label] || "status-unknown"}`;

  const labelMap = {
    active: "ACTIVE",
    inactive: "INACTIVE",
    pending: "PENDING",
    approved: "APPROVED",
    suspended: "SUSPENDED",
    rejected: "REJECTED",
    paid: "PAID",
    completed: "COMPLETED",
    expired: "EXPIRED",
    cancelled: "CANCELLED",
    failed: "FAILED",

    attendant: "ATTENDANT",
    branch_manager: "BRANCH MANAGER",
    gas_company_owner: "GAS COMPANY OWNER",
    admin: "ADMIN",
    user: "USER",
    unknown: "UNKNOWN",
  };

  const displayLabel =
    labelMap[label] || String(label).replaceAll("_", " ").toUpperCase();

  return <span className={badgeClass}>{displayLabel}</span>;
}

export default StatusBadge;