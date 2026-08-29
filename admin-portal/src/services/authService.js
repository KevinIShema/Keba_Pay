import api from "../api";

export const loginWithEmail = async ({ email, password }) => {
  const response = await api.post("/auth/login-email", {
    email,
    password,
  });

  return response.data;
};
