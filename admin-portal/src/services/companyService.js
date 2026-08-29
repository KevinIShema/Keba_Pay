import api from "../api";

export const listCompanies = async () => {
  const response = await api.get("/fuel/companies");
  return response.data;
};

export const updateCompanyStatus = async (companyId, payload) => {
  const response = await api.patch(`/fuel/companies/${companyId}/status`, payload);
  return response.data;
};

export const getCompanyBranches = async (companyId) => {
  const response = await api.get(`/fuel/companies/${companyId}/branches`);
  return response.data;
};

export const createBranch = async (companyId, payload) => {
  const response = await api.post(`/fuel/companies/${companyId}/branches`, payload);
  return response.data;
};
