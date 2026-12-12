import { execFileSync } from "node:child_process";
import { testDatabaseUrl } from "./db-url.js";

/** Áp toàn bộ migration (gồm partial unique index) lên DB test trước khi chạy test. */
export default function setup(): void {
  const url = testDatabaseUrl();
  try {
    execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
  } catch (e) {
    const err = e as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(
      `Không áp được migration lên DB test (đã chạy "docker compose up -d" chưa?)\n${err.stdout?.toString() ?? ""}${err.stderr?.toString() ?? ""}`,
    );
  }
}
