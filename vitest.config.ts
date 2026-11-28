import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Las pruebas siempre corren en modo simulado y sin latencia: nunca tocan red ni OpenAI.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "evaluacion/**/*.test.ts"],
    css: false,
    env: {
      VITE_SUPABASE_URL: "http://localhost:8000",
      VITE_SUPABASE_PUBLISHABLE_KEY: "clave-publica-de-prueba",
      VITE_ASISTENTE_SIMULADO: "true",
      VITE_ASISTENTE_LATENCIA_MS: "0",
    },
  },
});
