import { normalizeRoomCode } from '@game/protocol';

export const joinCodeFrom = (search: string): string | null =>
  normalizeRoomCode(new URLSearchParams(search).get('join') ?? '');

export function webSocketUrl(serverUrl: string, path: string): string {
  const url = new URL(path, serverUrl);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

export function joinLink(shareUrl: string, code: string): string {
  const url = new URL(shareUrl);
  url.search = '';
  url.searchParams.set('join', code);
  return url.toString();
}
