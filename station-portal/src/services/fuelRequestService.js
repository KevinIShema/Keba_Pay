import api from "../api";

export const createFuelRequest = async ({
  branchCode,
  amount,
  fuelType,
  pumpNumber,
}) => {
  const response = await api.post("/fuel/requests", {
    branch_code: branchCode,
    amount,
    fuel_type: fuelType,
    pump_number: pumpNumber || null,
  });

  return response.data;
};

export const cancelFuelRequest = async ({ requestId, reason }) => {
  const response = await api.patch(`/fuel/requests/${requestId}/cancel`, {
    reason: reason || "Cancelled from station portal",
  });

  return response.data;
};