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
