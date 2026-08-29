const TOKEN_KEY = "admin_token";
const USER_KEY = "admin_user";

export const saveAuthSession = ({ token, user }) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const getAuthToken = () => {
  return localStorage.getItem(TOKEN_KEY);
};

export const getAuthUser = () => {
  try {
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
};

export const clearAuthSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const isAuthenticated = () => {
  return Boolean(getAuthToken());
};

// Mirrors backend/src/middleware/adminMiddleware.js's role check.
// This is a UX convenience only — every admin endpoint still enforces
// this server-side regardless of what the client thinks.
export const isAdminUser = () => {
  const user = getAuthUser();
  return user?.role === "admin" || user?.role === "owner";
};
