import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountWithI18n } from '../../test/helpers/mount';
import MoveCountdown from './MoveCountdown.vue';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MoveCountdown', () => {
  it('shows the seconds left', () => {
    const wrapper = mountWithI18n(MoveCountdown, { props: { endsAt: 12_000 } });
    expect(wrapper.get('[role="timer"]').text()).toBe('Time left: 12 s');
  });

  it('counts down as time passes', async () => {
    const wrapper = mountWithI18n(MoveCountdown, { props: { endsAt: 12_000 } });
    vi.advanceTimersByTime(3_000);
    await nextTick();
    expect(wrapper.get('[role="timer"]').text()).toBe('Time left: 9 s');
  });

  it('uses the message it is given', () => {
    const wrapper = mountWithI18n(MoveCountdown, {
      props: { endsAt: 12_000, message: 'match.opponentReturn' },
    });
    expect(wrapper.get('[role="timer"]').text()).toBe(
      'Your opponent has 12 s to come back.',
    );
  });

  it('shows nothing when no clock is running', () => {
    const wrapper = mountWithI18n(MoveCountdown, { props: { endsAt: null } });
    expect(wrapper.find('[role="timer"]').exists()).toBe(false);
  });
});
