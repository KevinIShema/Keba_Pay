export const getStationAccessRole = () => {
  return localStorage.getItem("station_access_role") || null;
};

export const isAttendant = () => {
  return getStationAccessRole() === "attendant";
};

export const isBranchManager = () => {
  return getStationAccessRole() === "branch_manager";
};

export const isCompanyOwner = () => {
  return getStationAccessRole() === "gas_company_owner";
};

export const canViewStationManagement = () => {
  const role = getStationAccessRole();

  return (
    role === "branch_manager" ||
    role === "gas_company_owner" ||
    role === "admin"
  );
};