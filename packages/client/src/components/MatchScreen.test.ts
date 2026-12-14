import { describe, expect, it } from 'vitest';
import { opponentStates } from '../../test/fixtures/roomScreens';
import { mountWithI18n } from '../../test/helpers/mount';
import { humanView } from '../../test/helpers/views';
import MatchScreen from './MatchScreen.vue';

const mountMatch = (
  props: Parameters<typeof humanView>[0] & { thinking?: boolean } = {},
) => {
  const { thinking = false, ...viewOptions } = props;
  return mountWithI18n(MatchScreen, {
    props: { view: humanView(viewOptions), thinking },
  });
};

describe('MatchScreen', () => {
  it('shows the round, both boards and the pieces on offer', () => {
    const wrapper = mountMatch({
      offer: ['r0', 'r1', 'r2'],
      wins: [1, 0],
      results: [0],
    });
    expect(wrapper.text()).toContain('Round 2');
    expect(wrapper.text()).toContain('Rounds won: you 1, opponent 0');
    const titles = wrapper.findAll('h2').map((title) => title.text());
    expect(titles).toEqual(['Your board', "Opponent's board", 'Your pieces']);
    expect(wrapper.findAll('.offer__piece')).toHaveLength(3);
  });

  it.each([0, 1] as const)(
    'builds a view where the own pieces sit on the board of seat %s',
    (seat) => {
      const shown = humanView({
        player: seat,
        own: ['r1', null, null, null],
        opp: ['r2', null, null, null],
      });
      expect(shown.boards[seat][0]?.pieceId).toBe('r1');
      expect(shown.boards[seat === 0 ? 1 : 0][0]?.pieceId).toBe('r2');
    },
  );

  it('shows the rounds won by the player first when seated second', () => {
    const wrapper = mountMatch({ player: 1, wins: [0, 2], results: [1, 1] });
    expect(wrapper.text()).toContain('Rounds won: you 2, opponent 0');
  });

  it('asks the player to choose a piece first', () => {
    expect(mountMatch({ offer: ['r0', 'r1', 'r2'] }).text()).toContain(
      'Your turn: choose a piece, then a square.',
    );
  });

  it('highlights the squares of the chosen piece on the own board', async () => {
    const wrapper = mountMatch({
      offer: ['r0', 'r1', 'r2'],
      own: ['r1', null, null, null],
    });
    expect(wrapper.findAll('.cell--legal')).toHaveLength(0);
    await wrapper.findAll('.offer__piece')[0]?.trigger('click');
    const legal = wrapper.findAll('.cell--legal');
    expect(legal).toHaveLength(3);
    expect(wrapper.text()).toContain('Choose a square for Rock.');
    const boards = wrapper.findAll('section.board');
    expect(boards[0]?.findAll('.cell--legal')).toHaveLength(3);
    expect(boards[1]?.findAll('.cell--legal')).toHaveLength(0);
  });

  it('plays the chosen piece on the chosen square', async () => {
    const wrapper = mountMatch({ offer: ['r0', 'r1', 'r2'] });
    await wrapper.findAll('.offer__piece')[1]?.trigger('click');
    await wrapper.findAll('button.cell--legal')[1]?.trigger('click');
    expect(wrapper.emitted('play')).toEqual([
      [{ pieceId: 'r1', cell: { column: 1, row: 0 } }],
    ]);
  });

  it('forgets the chosen piece once it is played', async () => {
    const wrapper = mountMatch({ offer: ['r0', 'r1', 'r2'] });
    await wrapper.findAll('.offer__piece')[0]?.trigger('click');
    await wrapper.findAll('button.cell--legal')[0]?.trigger('click');
    expect(wrapper.findAll('.cell--legal')).toHaveLength(0);
  });

  it('lets a Scout replace an opponent piece on the opponent board', async () => {
    const wrapper = mountMatch({
      offer: ['r0.replace', 'r1'],
      own: [null, null, null, null],
      opp: [null, 'r2', null, null],
    });
    await wrapper.findAll('.offer__piece')[0]?.trigger('click');
    const boards = wrapper.findAll('section.board');
    expect(boards[0]?.findAll('.cell--legal')).toHaveLength(0);
    expect(boards[1]?.findAll('.cell--legal')).toHaveLength(1);
    await boards[1]?.get('button.cell--legal').trigger('click');
    expect(wrapper.emitted('play')).toEqual([
      [{ pieceId: 'r0.replace', cell: { column: 0, row: 1 } }],
    ]);
  });

  it('waits for the opponent and blocks the pieces meanwhile', () => {
    const wrapper = mountMatch({ offer: ['r0', 'r1', 'r2'], thinking: true });
    expect(wrapper.text()).toContain('The opponent is choosing.');
    for (const piece of wrapper.findAll('.offer__piece')) {
      expect(piece.attributes('disabled')).toBeDefined();
    }
  });

  it('announces the status to a screen reader', () => {
    expect(mountMatch().find('[aria-live="polite"]').exists()).toBe(true);
  });

  it('puts the two boards side by side', () => {
    const wrapper = mountMatch();
    const row = wrapper.get('.match__boards');
    expect(row.findAll('section.board')).toHaveLength(2);
  });

  it('numbers the duels on both boards, the opponent board mirrored', () => {
    const wrapper = mountMatch();
    const [mine, theirs] = wrapper
      .findAll('section.board')
      .map((board) =>
        board.findAll('.cell__duel').map((n) => Number(n.text())),
      );
    expect(mine).toEqual([3, 1, 4, 2]);
    expect(theirs).toEqual([1, 3, 2, 4]);
  });

  it('explains the numbers', () => {
    expect(mountMatch().text()).toContain(
      'Squares with the same number duel each other.',
    );
  });

  it('never highlights the opponent board when you point at your squares', async () => {
    const wrapper = mountMatch({ offer: ['r0', 'r1', 'r2'] });
    const [own, opponent] = wrapper.findAll('section.board');
    for (const cell of own?.findAll('.cell') ?? []) {
      await cell.trigger('pointerenter');
      await cell.trigger('focus');
    }
    expect(wrapper.findAll('.cell--highlighted')).toHaveLength(0);
    for (const cell of opponent?.findAll('.cell') ?? []) {
      expect(cell.classes()).toEqual(['cell']);
    }
  });

  it.each(opponentStates)(
    'says the opponent is disconnected only when they are (%s)',
    (opponentConnected, shown) => {
      const wrapper = mountWithI18n(MatchScreen, {
        props: { view: humanView({}), thinking: false, opponentConnected },
      });
      expect(wrapper.text().includes('Your opponent is disconnected.')).toBe(
        shown,
      );
    },
  );
});
