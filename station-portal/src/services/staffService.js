import api from "../api";

export const getStationStaff = async (branchCode) => {
  const response = await api.get(`/fuel/station/${branchCode}/staff`);
  return response.data;
};

export const assignStationStaff = async ({ branchCode, email, role }) => {
  const response = await api.post(`/fuel/station/${branchCode}/staff`, {
    email,
    role,
  });

  return response.data;
};

export const deactivateStationStaff = async ({ branchCode, staffId }) => {
  const response = await api.patch(
    `/fuel/station/${branchCode}/staff/${staffId}/deactivate`
  );

  return response.data;
};

export const reactivateStationStaff = async ({ branchCode, staffId }) => {
  const response = await api.patch(
    `/fuel/station/${branchCode}/staff/${staffId}/reactivate`
  );

  return response.data;
};

export const updateStationStaffRole = async ({ branchCode, staffId, role }) => {
  const response = await api.patch(
    `/fuel/station/${branchCode}/staff/${staffId}/role`,
    { role }
  );

  return response.data;
};