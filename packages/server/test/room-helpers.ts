import {
  legalMoves,
  type GameState,
  type Move,
  type PlayerId,
} from '@game/engine';
import type { ClientMessage } from '@game/protocol';
import { createRoom, step, type Output, type Room } from '../src/room-logic';
import { CLOCK, CODE, ENGINE_VERSION, SEED, TOKENS } from './fixtures/room';

export const join: ClientMessage = { type: 'join', code: CODE };
export const move = (candidate: Move): ClientMessage => ({
  type: 'move',
  pieceId: candidate.pieceId,
  cell: candidate.cell,
});

export const create = () =>
  createRoom({
    code: CODE,
    boardSize: '2x2',
    seed: SEED,
    token: TOKENS[0],
    engineVersion: ENGINE_VERSION,
  });

export const started = (): Room => step(create().room, TOKENS[1], join).room;

export const startedWithClock = (): Room =>
  step(create().room, TOKENS[1], join, CLOCK).room;

export const gameOf = (room: Room): GameState => {
  if (room.game === null) {
    throw new Error('The game has not started');
  }
  return room.game;
};

export const turnOf = (room: Room): PlayerId => {
  const player = gameOf(room).round.currentPlayer;
  if (player === null) {
    throw new Error('No player to move');
  }
  return player;
};

export const nextMove = (room: Room): Move => {
  const first = legalMoves(gameOf(room))[0];
  if (first === undefined) {
    throw new Error('No legal move');
  }
  return first;
};

export const to = (outputs: Output[], seat: Output['to']) =>
  outputs.filter((output) => output.to === seat).map((o) => o.message);

export const typesTo = (outputs: Output[], seat: Output['to']) =>
  to(outputs, seat).map((message) => message.type);

export const playToEnd = (room: Room) => {
  let current = room;
  const outputs: Output[] = [];
  while (current.status === 'playing') {
    const result = step(
      current,
      TOKENS[turnOf(current)],
      move(nextMove(current)),
    );
    current = result.room;
    outputs.push(...result.outputs);
  }
  return { room: current, outputs };
};
