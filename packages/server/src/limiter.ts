import { DurableObject } from 'cloudflare:workers';
import { setting } from './settings';

export const LIMITS = {
  connect: { address: 120 },
  create: { identifier: 5, address: 20 },
  join: { identifier: 20, address: 60 },
} as const;
const DEFAULT_WINDOW_MS = 60 * 1000;
const ANSWER_TIMEOUT_MS = 1000;
export const MESSAGE_LIMIT = 20;
export const RETURN_LIMIT = 30;
export const DEFAULT_MESSAGE_WINDOW_MS = 10 * 1000;

const COUNTER_KEY = 'counter';

type Counter = { count: number; resetAt: number };

export class Limiter extends DurableObject<LimiterEnv> {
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
    try {
      await this.ctx.storage.deleteAll();
    } catch (error) {
      // The platform drops an alarm after 6 failed retries, so a new one is set.
      console.error('Counter not deleted', error);
      await this.ctx.storage.setAlarm(
        Date.now() + setting(this.env.RATE_WINDOW_MS, DEFAULT_WINDOW_MS),
      );
    }
  }
}

export type LimiterEnv = {
  LIMITER: DurableObjectNamespace<Limiter>;
  RATE_LIMIT_SCALE?: string;
  RATE_WINDOW_MS?: string;
};

// Never throws and answers in time: inside blockConcurrencyWhile, a throw or a call
// past 30 seconds resets the Room.
export async function underLimit(
  env: LimiterEnv,
  name: string,
  limit: number,
  ifUnavailable: boolean,
): Promise<boolean> {
  const scaled = limit * setting(env.RATE_LIMIT_SCALE, 1);
  const windowMs = setting(env.RATE_WINDOW_MS, DEFAULT_WINDOW_MS);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('Limiter timed out')),
      ANSWER_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([
      env.LIMITER.get(env.LIMITER.idFromName(name)).hit(scaled, windowMs),
      timeout,
    ]);
  } catch (error) {
    console.error('Limiter unavailable', error);
    return ifUnavailable;
  } finally {
    clearTimeout(timer);
  }
}
