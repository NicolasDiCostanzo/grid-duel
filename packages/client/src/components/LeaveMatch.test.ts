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

  it('says the outcome is conditional when the player is offline, without promising a forfeit', async () => {
    const wrapper = mountWithI18n(LeaveMatch, { props: { offline: true } });
    await click(wrapper, 'Leave match');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'You are offline, so the server cannot record that you left. Your opponent only wins if you stay disconnected until the disconnection limit passes. Coming back before then cancels it.',
    );
    expect(labels(wrapper)).toEqual(['Leave anyway', 'Keep playing']);
  });

  it('still leaves when an offline player confirms', async () => {
    const wrapper = mountWithI18n(LeaveMatch, { props: { offline: true } });
    await click(wrapper, 'Leave match');
    await click(wrapper, 'Leave anyway');
    expect(wrapper.emitted('leave')).toHaveLength(1);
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
