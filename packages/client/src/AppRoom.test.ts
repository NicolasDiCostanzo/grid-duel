import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import {
  CODE,
  SERVER,
  TOKEN,
  openGate,
  roomMessage,
  roundEndedEvent,
  stateMessage,
} from '../test/fixtures/roomMatch';
import {
  SHARE_URL,
  roomErrorTexts,
  transientErrorTexts,
} from '../test/fixtures/roomScreens';
import { hardRollouts } from '../test/fixtures/solo';
import { FakeSocket } from '../test/helpers/socket';
import App from './App.vue';
import { createAppI18n } from './i18n';
import { createInlineBotRunner } from './solo/runners';

const options = {
  runner: createInlineBotRunner({ hardRollouts }),
  wait: () => Promise.resolve(),
  delay: () => 0,
};

const mountRoomApp = (joinCode: string | null = null) => {
  const sockets: FakeSocket[] = [];
  const wrapper = mount(App, {
    props: {
      options,
      room: {
        serverUrl: SERVER,
        token: TOKEN,
        shareUrl: SHARE_URL,
        joinCode,
        createSocket: () => {
          const socket = new FakeSocket();
          sockets.push(socket);
          return socket;
        },
      },
    },
    global: { plugins: [createAppI18n()] },
  });
  return { wrapper, sockets };
};

type Mounted = ReturnType<typeof mountRoomApp>;

const clickButton = async (wrapper: Mounted['wrapper'], text: string) => {
  const button = wrapper.findAll('button').find((b) => b.text() === text);
  if (button === undefined) {
    throw new Error(`No button "${text}"`);
  }
  await button.trigger('click');
  await flushPromises();
};

const createRoom = async ({ wrapper, sockets }: Mounted) => {
  await clickButton(wrapper, 'Play a friend');
  await wrapper.get('form.friend__create').trigger('submit');
  const socket = sockets[0] as FakeSocket;
  socket.open();
  return socket;
};

const startPlaying = async (mounted: Mounted) => {
  const socket = await createRoom(mounted);
  socket.receive(roomMessage(0, 'playing'));
  socket.receive(stateMessage(0));
  await flushPromises();
  return socket;
};

describe('App with a server', () => {
  it('does not offer a friend match without a server address', () => {
    const wrapper = mount(App, {
      props: { options },
      global: { plugins: [createAppI18n()] },
    });
    expect(wrapper.text()).not.toContain('Play a friend');
  });

  it('opens the join screen with the code of a join link, without joining', () => {
    const { wrapper, sockets } = mountRoomApp(CODE);
    expect(
      (wrapper.get('input[name="code"]').element as HTMLInputElement).value,
    ).toBe(CODE);
    expect(sockets).toHaveLength(0);
  });

  it('plays a friend match from the waiting room to the result', async () => {
    const mounted = mountRoomApp();
    const socket = await createRoom(mounted);
    socket.receive(roomMessage(0));
    await flushPromises();
    expect(mounted.wrapper.text()).toContain('Waiting for your friend');
    expect(mounted.wrapper.text()).toContain(CODE);
    expect(mounted.wrapper.text()).toContain(`${SHARE_URL}?join=${CODE}`);

    socket.receive(roomMessage(0, 'playing'));
    socket.receive(stateMessage(0));
    await flushPromises();
    expect(mounted.wrapper.text()).toContain('Round 1');
    expect(mounted.wrapper.text()).toContain('Your board');

    socket.receive({ type: 'ended', winner: 0, reason: 'result' });
    await flushPromises();
    expect(mounted.wrapper.get('h1').text()).toBe('Match over');
    expect(mounted.wrapper.text()).toContain('You win the match.');
    expect(
      mounted.wrapper.findAll('button').map((button) => button.text()),
    ).toEqual(['Back to menu']);
  });

  it('shows the time left to both players', async () => {
    const mounted = mountRoomApp();
    const socket = await createRoom(mounted);
    socket.receive(roomMessage(0, 'playing'));
    socket.receive(stateMessage(0, { moveMsLeft: 12_000 }));
    await flushPromises();
    expect(mounted.wrapper.get('[role="timer"]').text()).toBe(
      'Time left: 12 s',
    );
  });

  it('shows the summary, the readiness of the opponent and a countdown above a frozen board', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    socket.receive(
      stateMessage(0, {
        results: [1],
        events: [roundEndedEvent],
        gate: openGate,
      }),
    );
    await flushPromises();
    const text = mounted.wrapper.text();
    expect(text).toContain('Round 1 is over');
    expect(text).toContain('Your opponent is ready.');
    expect(text).toContain('Next round starts in 20 s.');
    expect(text).toContain('Your board');
    expect(mounted.wrapper.find('[inert]').exists()).toBe(true);
  });

  it('says ready on "Next round", then goes on when the server closes the gate', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    socket.receive(
      stateMessage(0, {
        results: [1],
        events: [roundEndedEvent],
        gate: openGate,
      }),
    );
    await flushPromises();
    await clickButton(mounted.wrapper, 'Next round');
    expect(socket.sentMessages().at(-1)).toEqual({ type: 'ready' });
    expect(mounted.wrapper.text()).toContain('Round 1 is over');

    socket.receive(stateMessage(0, { results: [1] }));
    await flushPromises();
    expect(mounted.wrapper.text()).not.toContain('Round 1 is over');
    expect(mounted.wrapper.find('[inert]').exists()).toBe(false);
  });

  it('warns a player who leaves while offline that the outcome is conditional', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    socket.drop();
    await flushPromises();
    await clickButton(mounted.wrapper, 'Leave match');
    expect(mounted.wrapper.text()).toContain(
      'You are offline, so the server cannot record that you left.',
    );
  });

  it.each([
    [0, 'Your turn: choose a piece, then a square.'],
    [1, 'The opponent is choosing.'],
  ] as const)(
    'when %s is to play, the status reads "%s"',
    async (turn, text) => {
      const mounted = mountRoomApp();
      const socket = await createRoom(mounted);
      socket.receive(roomMessage(0, 'playing'));
      socket.receive(stateMessage(0, { turn }));
      await flushPromises();
      expect(mounted.wrapper.get('.match__status').text()).toBe(text);
    },
  );

  it.each([
    ['connecting', [], { type: 'create', boardSize: '2x2' }],
    ['waiting', [roomMessage(0)], { type: 'leave' }],
  ] as const)(
    'leaves the room and goes back to the menu while %s',
    async (_phase, messages, lastSent) => {
      const mounted = mountRoomApp();
      const socket = await createRoom(mounted);
      messages.forEach((message) => socket.receive(message));
      await flushPromises();
      await clickButton(mounted.wrapper, 'Back to menu');
      expect(socket.sentMessages().at(-1)).toEqual(lastSent);
      expect(socket.closed).toBe(true);
      expect(mounted.wrapper.text()).toContain('Board size');
    },
  );

  it('shows only the error, not the match, when the server sends something unexpected during the match', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    socket.receive({ type: 'cheat' });
    await flushPromises();
    expect(mounted.wrapper.text()).toContain(
      'The server sent something unexpected.',
    );
    expect(mounted.wrapper.text()).not.toContain('Your board');
  });

  it('tells the player the connection is being restored and freezes the board', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    socket.drop();
    await flushPromises();
    expect(mounted.wrapper.text()).toContain('Reconnecting to the server.');
    expect(mounted.wrapper.text()).toContain('Your board');
    expect(mounted.wrapper.find('[inert]').exists()).toBe(true);
  });

  it('hides the clocks while reconnecting, since the player cannot know the time left', async () => {
    const mounted = mountRoomApp();
    const socket = await createRoom(mounted);
    socket.receive(roomMessage(0, 'playing'));
    socket.receive(stateMessage(0, { moveMsLeft: 12_000 }));
    socket.receive({
      type: 'opponent',
      connected: false,
      returnMsLeft: 60_000,
    });
    await flushPromises();
    expect(mounted.wrapper.findAll('[role="timer"]')).toHaveLength(2);
    socket.drop();
    await flushPromises();
    expect(mounted.wrapper.findAll('[role="timer"]')).toHaveLength(0);
  });

  it('shows how long the opponent has to come back', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    socket.receive({
      type: 'opponent',
      connected: false,
      returnMsLeft: 60_000,
    });
    await flushPromises();
    expect(mounted.wrapper.text()).toContain('Your opponent is disconnected.');
    expect(mounted.wrapper.text()).toContain(
      'Your opponent has 60 s to come back.',
    );
  });

  it('asks before leaving a match, then forfeits and goes back to the menu', async () => {
    const mounted = mountRoomApp();
    const socket = await startPlaying(mounted);
    await clickButton(mounted.wrapper, 'Leave match');
    expect(mounted.wrapper.text()).toContain(
      'Leave the match? You forfeit and your opponent wins.',
    );
    await clickButton(mounted.wrapper, 'Forfeit the match');
    expect(socket.sentMessages().at(-1)).toEqual({ type: 'leave' });
    expect(socket.closed).toBe(true);
    expect(mounted.wrapper.text()).toContain('Board size');
  });

  it.each(roomErrorTexts.slice(0, 2))(
    'explains the error %s and goes back to the menu',
    async (code, text) => {
      const mounted = mountRoomApp();
      const socket = await createRoom(mounted);
      socket.receive({ type: 'error', code });
      await flushPromises();
      expect(mounted.wrapper.text()).toContain(text);

      await clickButton(mounted.wrapper, 'Back to menu');
      expect(mounted.wrapper.text()).toContain('Board size');
    },
  );

  it.each(transientErrorTexts)(
    'shows the refused move (%s) and keeps the match on screen',
    async (code, text) => {
      const mounted = mountRoomApp();
      const socket = await startPlaying(mounted);
      socket.receive({ type: 'error', code });
      await flushPromises();
      expect(mounted.wrapper.get('[role="alert"]').text()).toBe(text);
      expect(mounted.wrapper.text()).toContain('Your board');
    },
  );
});
