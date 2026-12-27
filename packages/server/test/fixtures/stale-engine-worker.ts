import { Room as CurrentRoom } from '../../src/room';
import type { StoredRoom } from '../../src/room-storage';

export { default, Limiter } from '../../src/worker';

export class Room extends CurrentRoom {
  async ageEngineVersion(): Promise<void> {
    const stored = await this.ctx.storage.get<StoredRoom>('room');
    if (stored === undefined) {
      throw new Error('No stored room to age');
    }
    await this.ctx.storage.put('room', {
      ...stored,
      engineVersion: 'older-engine',
    });
  }
}
