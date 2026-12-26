import { Limiter as WorkingLimiter } from '../../src/limiter';

export { default, Room } from '../../src/worker';

type Env = {
  LIMITER: DurableObjectNamespace;
  BROKEN_LIMITERS?: string;
  LOST_ALARMS?: string;
};

export class Limiter extends WorkingLimiter {
  async hit(limit: number, windowMs: number): Promise<boolean> {
    const env = this.env as Env;
    const broken = env.BROKEN_LIMITERS?.split(',').some((name) =>
      env.LIMITER.idFromName(name).equals(this.ctx.id),
    );
    if (broken) {
      throw new Error('Limiter down');
    }
    return super.hit(limit, windowMs);
  }

  async alarm(): Promise<void> {
    if ((this.env as Env).LOST_ALARMS === undefined) {
      await super.alarm();
    }
  }
}
