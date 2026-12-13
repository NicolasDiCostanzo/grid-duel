import type { RoomSocket } from './useRoomMatch';

export type RoomConfig = {
  serverUrl: string;
  token: string;
  shareUrl: string;
  joinCode?: string | null;
  createSocket?: (url: string) => RoomSocket;
};
