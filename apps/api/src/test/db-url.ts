/** DB dành riêng cho test; từ chối chạy nếu không phải DB `*_test` để khỏi xóa nhầm dữ liệu dev. */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://slides:slides@localhost:5440/slides_test";
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!dbName.endsWith("_test")) {
    throw new Error(`TEST_DATABASE_URL phải trỏ tới DB có tên kết thúc bằng "_test" (hiện là "${dbName}")`);
  }
  return url;
}
