import { Limiter as WorkingLimiter } from '../../src/limiter';

export { default, Room } from '../../src/worker';

type Env = {
  LIMITER: DurableObjectNamespace;
  BROKEN_LIMITERS?: string;
  SILENT_LIMITERS?: string;
  LOST_ALARMS?: string;
  FAILED_DELETIONS?: string;
};

const SILENCE_MS = 10_000;

export class Limiter extends WorkingLimiter {
  private failures = 0;

  private isListed(names: string | undefined): boolean {
    const env = this.env as Env;
    return (
      names
        ?.split(',')
        .some((name) => env.LIMITER.idFromName(name).equals(this.ctx.id)) ??
      false
    );
  }

  async stored(): Promise<unknown> {
    return this.ctx.storage.get('counter');
  }

  async hit(limit: number, windowMs: number): Promise<boolean> {
    const env = this.env as Env;
    if (this.isListed(env.BROKEN_LIMITERS)) {
      throw new Error('Limiter down');
    }
    if (this.isListed(env.SILENT_LIMITERS)) {
      await new Promise((resolve) => setTimeout(resolve, SILENCE_MS));
    }
    return super.hit(limit, windowMs);
  }

  async alarm(): Promise<void> {
    const env = this.env as Env;
    if (env.LOST_ALARMS !== undefined) {
      return;
    }
    const storage = this.ctx.storage;
    const deleteAll = storage.deleteAll;
    if (this.failures < Number(env.FAILED_DELETIONS ?? 0)) {
      this.failures += 1;
      storage.deleteAll = () => Promise.reject(new Error('Storage down'));
    }
    try {
      await super.alarm();
    } finally {
      storage.deleteAll = deleteAll;
    }
  }
}
