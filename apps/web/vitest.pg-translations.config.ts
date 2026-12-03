import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * CLE-157: the expand migration of the content translation tables. Kept apart
 * from `vitest.config.ts` so the disposable PostgreSQL suite never joins the
 * normal run; `content-translations.pgtest.ts` refuses an unsafe target before
 * the first connection and needs a new, empty database.
 */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/db/disposable-pg/content-translations.pgtest.ts"],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 300_000,
  },
});
