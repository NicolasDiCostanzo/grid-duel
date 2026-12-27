import { Room as CurrentRoom, type Env } from '../../src/room';

export { default, Limiter } from '../../src/worker';

const STALL_MS = 60_000;

const statement = {
  bind: () => statement,
  run: () => new Promise((resolve) => setTimeout(resolve, STALL_MS)),
};

export class Room extends CurrentRoom {
  constructor(ctx: DurableObjectState, env: Env) {
    const GAMES = { prepare: () => statement } as unknown as D1Database;
    super(ctx, { ...env, GAMES });
  }
}
