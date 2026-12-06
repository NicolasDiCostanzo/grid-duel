import { DurableObject } from 'cloudflare:workers';

const MAX_CONNECTIONS = 2;
const FULL = 409;

export class Room extends DurableObject {
  async fetch(): Promise<Response> {
    if (this.ctx.getWebSockets().length >= MAX_CONNECTIONS) {
      return new Response('Room is full', { status: FULL });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(sender: WebSocket, message: string | ArrayBuffer): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket !== sender) {
        socket.send(message);
      }
    }
  }
}
