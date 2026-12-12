import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile(".env");
} catch {
  // không có .env: dùng mặc định trong src/test/db-url.ts
}

export default defineConfig({
  test: {
    include: ["src/test/**/*.test.ts"],
    globalSetup: ["./src/test/global-setup.ts"],
    // Mọi test dùng chung một DB nên chạy tuần tự.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
