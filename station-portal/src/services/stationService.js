import api from "../api";

export const getMyStations = async () => {
  const response = await api.get("/fuel/my-stations");
  return response.data;
};

export const getStationDashboard = async (branchCode) => {
  const response = await api.get(`/fuel/station/${branchCode}/dashboard`);
  return response.data;
};

export const getStationRequests = async ({ branchCode, status }) => {
  const url = status
    ? `/fuel/station/${branchCode}/requests?status=${status}`
    : `/fuel/station/${branchCode}/requests`;

  const response = await api.get(url);
  return response.data;
};

export const getStationSales = async ({
  branchCode,
  startDate,
  endDate,
}) => {
  let url = `/fuel/station/${branchCode}/sales`;

  if (startDate && endDate) {
    url += `?start_date=${startDate}&end_date=${endDate}`;
  }

  const response = await api.get(url);
  return response.data;
};