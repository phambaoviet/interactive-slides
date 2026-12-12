import { networkInterfaces } from "node:os";
import { loadConfig } from "./config.js";
import { createDb } from "./db.js";
import { createServer } from "./server.js";

const config = loadConfig();
const db = createDb(config.databaseUrl);
const server = createServer({ db, config });

// 0.0.0.0: điện thoại thật trong cùng mạng LAN kết nối được qua IP nội bộ.
server.httpServer.listen(config.port, "0.0.0.0", () => {
  console.log(`API sẵn sàng: http://localhost:${config.port}`);
  for (const addrs of Object.values(networkInterfaces())) {
    for (const a of addrs ?? []) if (a.family === "IPv4" && !a.internal) console.log(`  LAN:      http://${a.address}:${config.port}`);
  }
  if (!config.geminiApiKey) console.warn("Chưa có GEMINI_API_KEY: các endpoint AI sẽ trả AI_FAILED.");
});

const shutdown = async () => {
  await server.close();
  await db.$disconnect();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
