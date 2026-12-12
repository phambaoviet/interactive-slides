import { loadConfig } from "../src/config.js";
import { createDb } from "../src/db.js";
import { seedTicketBox } from "../src/seed.js";

const db = createDb(loadConfig().databaseUrl);
try {
  await seedTicketBox(db);
  console.log('Đã nạp dữ liệu mẫu "TicketBox — Đặt vé xem phim" (deck-ticketbox).');
} finally {
  await db.$disconnect();
}
