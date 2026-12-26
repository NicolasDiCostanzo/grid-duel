import { DurableObject } from 'cloudflare:workers';

export const LIMITS = {
  create: { identifier: 5, address: 20 },
  join: { identifier: 20, address: 60 },
} as const;
export const DEFAULT_WINDOW_MS = 60 * 1000;
export const MESSAGE_LIMIT = 20;
export const DEFAULT_MESSAGE_WINDOW_MS = 10 * 1000;

const COUNT_KEY = 'count';

export class Limiter extends DurableObject {
  async hit(limit: number, windowMs: number): Promise<boolean> {
    const count = (await this.ctx.storage.get<number>(COUNT_KEY)) ?? 0;
    if (count >= limit) {
      return false;
    }
    if (count === 0) {
      await this.ctx.storage.setAlarm(Date.now() + windowMs);
    }
    await this.ctx.storage.put(COUNT_KEY, count + 1);
    return true;
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
