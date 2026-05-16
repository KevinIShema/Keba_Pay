function StatusBadge({ status, active }) {
  let label = "unknown";
  let background = "#6b7280";

  if (typeof active === "boolean") {
    label = active ? "active" : "inactive";
    background = active ? "#16a34a" : "#dc2626";
  } else {
    label = status ? String(status).toLowerCase() : "unknown";

    const colorMap = {
      pending: "#d97706",
      paid: "#16a34a",
      completed: "#16a34a",
      expired: "#6b7280",
      cancelled: "#dc2626",
      failed: "#dc2626",

      attendant: "#111827",
      branch_manager: "#2563eb",
      gas_company_owner: "#7c3aed",
      admin: "#dc2626",
      user: "#6b7280",

      active: "#16a34a",
      inactive: "#dc2626",
      unknown: "#6b7280",
    };

    background = colorMap[label] || "#6b7280";
  }

  const labelMap = {
    active: "ACTIVE",
    inactive: "INACTIVE",
    pending: "PENDING",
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

  return (
    <span
      style={{
        ...styles.badge,
        background,
      }}
    >
      {displayLabel}
    </span>
  );
}

const styles = {
  badge: {
    color: "#fff",
    borderRadius: 999,
    padding: "5px 10px",
    fontSize: 12,
    fontWeight: 700,
    whiteSpace: "nowrap",
    display: "inline-block",
  },
};

export default StatusBadge;