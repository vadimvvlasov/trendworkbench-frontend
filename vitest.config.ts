import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client/src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  test: {
    environment: "node",
    include: ["client/src/test/**/*.test.ts", "client/src/test/**/*.test.tsx"],
    testTimeout: 15000,
    hookTimeout: 15000,
    reporters: ["default"],
  },
});
