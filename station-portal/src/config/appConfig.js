const appConfig = {
  appName: import.meta.env.VITE_APP_NAME || "Keba Station Portal",
  appEnv: import.meta.env.VITE_APP_ENV || "development",
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
  isProduction: import.meta.env.VITE_APP_ENV === "production",
  isDevelopment: import.meta.env.VITE_APP_ENV === "development",
};

export default appConfig;