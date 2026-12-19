import { describe, expect, it } from 'vitest';
import { mountWithI18n } from '../../test/helpers/mount';
import LeaveMatch from './LeaveMatch.vue';

const labels = (wrapper: ReturnType<typeof mountWithI18n>) =>
  wrapper.findAll('button').map((button) => button.text());

const click = async (
  wrapper: ReturnType<typeof mountWithI18n>,
  label: string,
) => {
  const button = wrapper.findAll('button').find((b) => b.text() === label);
  await button?.trigger('click');
};

describe('LeaveMatch', () => {
  it('offers only the leave button at first', () => {
    expect(labels(mountWithI18n(LeaveMatch))).toEqual(['Leave match']);
  });

  it('asks for confirmation before leaving, without leaving yet', async () => {
    const wrapper = mountWithI18n(LeaveMatch);
    await click(wrapper, 'Leave match');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Leave the match? You forfeit and your opponent wins.',
    );
    expect(labels(wrapper)).toEqual(['Forfeit the match', 'Keep playing']);
    expect(wrapper.emitted('leave')).toBeUndefined();
  });

  it('warns that the forfeit reaches the opponent late when the player is offline', async () => {
    const wrapper = mountWithI18n(LeaveMatch, { props: { offline: true } });
    await click(wrapper, 'Leave match');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'You are offline. Leaving forfeits the match, but your opponent will only see it once the disconnection delay has passed.',
    );
  });

  it('goes back to the leave button when the player keeps playing', async () => {
    const wrapper = mountWithI18n(LeaveMatch);
    await click(wrapper, 'Leave match');
    await click(wrapper, 'Keep playing');
    expect(labels(wrapper)).toEqual(['Leave match']);
    expect(wrapper.emitted('leave')).toBeUndefined();
  });

  it('leaves when the player confirms the forfeit', async () => {
    const wrapper = mountWithI18n(LeaveMatch);
    await click(wrapper, 'Leave match');
    await click(wrapper, 'Forfeit the match');
    expect(wrapper.emitted('leave')).toHaveLength(1);
  });
});
