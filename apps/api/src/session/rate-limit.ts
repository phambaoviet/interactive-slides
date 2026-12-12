export type Clock = () => number;

/**
 * Giới hạn tần suất theo khóa (sessionId + participant). `tryAcquire` kiểm và đặt
 * ĐỒNG BỘ nên hai request song song không thể cùng lọt qua.
 */
export class RateLimiter {
  private readonly last = new Map<string, number>();

  constructor(private readonly clock: Clock = Date.now) {}

  /** `seedLastAt`: thời điểm lần gần nhất đã biết ở nơi khác (DB) khi bộ nhớ chưa có. */
  tryAcquire(key: string, intervalMs: number, seedLastAt?: number): boolean {
    const now = this.clock();
    const last = this.last.get(key) ?? seedLastAt;
    if (last !== undefined && now - last < intervalMs) return false;
    this.last.set(key, now);
    return true;
  }

  lastAt(key: string): number | undefined {
    return this.last.get(key);
  }

  /** Hoàn lại lượt khi thao tác thất bại sau khi đã chiếm lượt. */
  release(key: string, previous: number | undefined): void {
    if (previous === undefined) this.last.delete(key);
    else this.last.set(key, previous);
  }

  clear(prefix: string): void {
    for (const k of this.last.keys()) if (k.startsWith(prefix)) this.last.delete(k);
  }
}
