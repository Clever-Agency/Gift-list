import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/db/disposable-pg/contact-matching.pgtest.ts"], hookTimeout: 120_000, testTimeout: 30_000 },
});
