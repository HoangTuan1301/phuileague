import { defineConfig } from "drizzle-kit";
import { existsSync } from "node:fs";

if (existsSync("../../.env")) process.loadEnvFile("../../.env");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  schemaFilter: ["tournament"],
  dbCredentials: { url: process.env.DATABASE_URL! },
});
