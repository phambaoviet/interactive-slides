/**
 * Địa chỉ gốc của `apps/api` (REST ở `/api`, Socket.IO ở `/socket.io`).
 * Ưu tiên `VITE_API_URL`; nếu không đặt thì dùng chính hostname đang mở trang ở cổng 3001,
 * nhờ vậy laptop và điện thoại trong cùng mạng LAN đều gọi đúng máy chạy backend.
 */
export function apiOrigin(): string {
  const fromEnv = import.meta.env.VITE_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  return '';
}

export function apiBase(): string {
  return `${apiOrigin()}/api`;
}
