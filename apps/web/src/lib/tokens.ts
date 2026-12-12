/**
 * Token xác thực không cần tài khoản:
 *  - `hostToken`: server chỉ trả MỘT lần khi tạo phiên → lưu `localStorage` của laptop.
 *  - `deviceToken`: điện thoại tự sinh, lưu bền vững ở `localStorage`; server gắn với `Participant`.
 */
const HOST_PREFIX = "slides:hostToken:";
const DEVICE_KEY = "slides:deviceToken";

function randomToken(length: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function saveHostToken(sessionId: string, token: string): void {
  try {
    window.localStorage.setItem(HOST_PREFIX + sessionId, token);
  } catch {
    /* localStorage bị chặn: phiên vẫn chạy trong lần mở này, chỉ không mở lại được sau khi tải lại */
  }
}

export function getHostToken(sessionId: string): string | null {
  try {
    return window.localStorage.getItem(HOST_PREFIX + sessionId);
  } catch {
    return null;
  }
}

let memoryDeviceToken: string | null = null;

export function getDeviceToken(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = randomToken(24);
    window.localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    memoryDeviceToken ??= randomToken(24);
    return memoryDeviceToken;
  }
}
