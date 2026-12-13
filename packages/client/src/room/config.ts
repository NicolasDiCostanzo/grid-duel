import { joinCodeFrom } from './links';
import type { RoomSocket } from './useRoomMatch';

export type RoomConfig = {
  serverUrl: string;
  token: string;
  shareUrl: string;
  joinCode?: string | null;
  createSocket?: (url: string) => RoomSocket;
};

export function roomConfigFrom(input: {
  serverUrl: string | undefined;
  token: string;
  location: Pick<URL, 'origin' | 'pathname' | 'search'>;
}): RoomConfig | undefined {
  if (!input.serverUrl) {
    return undefined;
  }
  return {
    serverUrl: input.serverUrl,
    token: input.token,
    shareUrl: input.location.origin + input.location.pathname,
    joinCode: joinCodeFrom(input.location.search),
  };
}
