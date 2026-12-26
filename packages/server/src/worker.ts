import { RATE_LIMITED_CLOSE_CODE } from '@game/protocol';
import { clientAddress } from './client-address';
import { LIMITS, Limiter, underLimit } from './limiter';
import { Room, type Env } from './room';
import { CODE_PATTERN, generateCode, tryCodes } from './room-codes';

export { Limiter, Room };

const ROOM_PATH = /^\/ws\/([A-Za-z0-9]+)$/;
const MAX_CODE_ATTEMPTS = 5;
const NOT_FOUND = 404;
const UPGRADE_REQUIRED = 426;
const UNAVAILABLE = 503;
const CONFLICT = 409;
const UPGRADED = 101;

const randomBytes = (length: number) =>
  crypto.getRandomValues(new Uint8Array(length));

const forward = (
  request: Request,
  code: string,
  mode: 'create' | 'join',
  addressAllowed: boolean,
): Request => {
  const headers = new Headers(request.headers);
  headers.set('x-room-code', code);
  headers.set('x-room-mode', mode);
  headers.set('x-address-allowed', String(addressAllowed));
  return new Request(request.url, { headers });
};

// An HTTP refusal would be unreadable to a browser; a close code is not.
const refuseConnection = (): Response => {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(RATE_LIMITED_CLOSE_CODE, 'Too many connections');
  return new Response(null, { status: UPGRADED, webSocket: client });
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = ROOM_PATH.exec(
      new URL(request.url).pathname,
    )?.[1]?.toUpperCase();
    if (path === undefined || (path !== 'NEW' && !CODE_PATTERN.test(path))) {
      return new Response('Not found', { status: NOT_FOUND });
    }
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', {
        status: UPGRADE_REQUIRED,
      });
    }
    const address = clientAddress(request.headers);
    const open = await underLimit(
      env,
      `connect:address:${address}`,
      LIMITS.connect.address,
      true,
    );
    if (!open) {
      return refuseConnection();
    }
    const mode = path === 'NEW' ? 'create' : 'join';
    const addressAllowed = await underLimit(
      env,
      `${mode}:address:${address}`,
      LIMITS[mode].address,
      false,
    );
    const room = (code: string) => env.ROOM.get(env.ROOM.idFromName(code));
    if (mode === 'join') {
      return room(path).fetch(forward(request, path, mode, addressAllowed));
    }
    const created = await tryCodes(
      () => generateCode(randomBytes),
      async (code) => {
        const response = await room(code).fetch(
          forward(request, code, mode, addressAllowed),
        );
        return response.status === CONFLICT ? null : response;
      },
      MAX_CODE_ATTEMPTS,
    );
    return (
      created ?? new Response('No room code available', { status: UNAVAILABLE })
    );
  },
};
