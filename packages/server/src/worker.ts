import { Room } from './room';

export { Room };

type Env = { ROOM: DurableObjectNamespace<Room> };

const ROOM_PATH = /^\/ws\/([A-Z0-9]+)$/;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const code = ROOM_PATH.exec(new URL(request.url).pathname)?.[1];
    if (code === undefined) {
      return new Response('Not found', { status: 404 });
    }
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 });
    }
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(request);
  },
};
