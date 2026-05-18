import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  preview: {
    host: "0.0.0.0",
    allowedHosts: [
      "keen-encouragement-production-9553.up.railway.app",
    ],
  },
});