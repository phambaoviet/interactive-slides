import { defineConfig } from "prisma/config";

try {
  process.loadEnvFile(".env");
} catch {
  // không có .env: dùng biến môi trường có sẵn
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
