import { DurableObject } from 'cloudflare:workers';
import { setting } from './settings';

export const LIMITS = {
  connect: { address: 120 },
  create: { identifier: 5, address: 20 },
  join: { identifier: 20, address: 60 },
} as const;
const DEFAULT_WINDOW_MS = 60 * 1000;
export const MESSAGE_LIMIT = 20;
export const RETURN_LIMIT = 30;
export const DEFAULT_MESSAGE_WINDOW_MS = 10 * 1000;

const COUNTER_KEY = 'counter';

type Counter = { count: number; resetAt: number };

export class Limiter extends DurableObject {
  async hit(limit: number, windowMs: number): Promise<boolean> {
    const now = Date.now();
    const stored = await this.ctx.storage.get<Counter>(COUNTER_KEY);
    const counter =
      stored !== undefined && now < stored.resetAt
        ? stored
        : { count: 0, resetAt: now + windowMs };
    if (counter.count >= limit) {
      return false;
    }
    if (counter.count === 0) {
      await this.ctx.storage.setAlarm(counter.resetAt);
    }
    await this.ctx.storage.put(COUNTER_KEY, {
      ...counter,
      count: counter.count + 1,
    });
    return true;
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

export type LimiterEnv = {
  LIMITER: DurableObjectNamespace<Limiter>;
  RATE_LIMIT_SCALE?: string;
  RATE_WINDOW_MS?: string;
};

// Never throws: inside blockConcurrencyWhile a throw would reset the Room.
export async function underLimit(
  env: LimiterEnv,
  name: string,
  limit: number,
  ifUnavailable: boolean,
): Promise<boolean> {
  const scaled = limit * setting(env.RATE_LIMIT_SCALE, 1);
  const windowMs = setting(env.RATE_WINDOW_MS, DEFAULT_WINDOW_MS);
  try {
    return await env.LIMITER.get(env.LIMITER.idFromName(name)).hit(
      scaled,
      windowMs,
    );
  } catch (error) {
    console.error('Limiter unavailable', error);
    return ifUnavailable;
  }
}
