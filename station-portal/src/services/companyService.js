import api from "../api";

export const getCompanyDashboard = async ({
  companyId,
  startDate,
  endDate,
}) => {
  let url = `/fuel/companies/${companyId}/dashboard`;

  if (startDate && endDate) {
    url += `?start_date=${startDate}&end_date=${endDate}`;
  }

  const response = await api.get(url);
  return response.data;
};

export const getCompanyBranches = async (companyId) => {
  const response = await api.get(`/fuel/companies/${companyId}/branches`);
  return response.data;
};

export const getCompanyStaff = async (companyId) => {
  const response = await api.get(`/fuel/companies/${companyId}/staff`);
  return response.data;
};

export const getCompanyWallets = async (companyId) => {
  const response = await api.get(`/fuel/companies/${companyId}/wallets`);
  return response.data;
};

export const signupCompany = async (payload) => {
  const response = await api.post("/fuel/companies/signup", payload);
  return response.data;
};