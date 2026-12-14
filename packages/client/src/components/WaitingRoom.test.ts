import { describe, expect, it } from 'vitest';
import { SHARE_URL } from '../../test/fixtures/roomScreens';
import { mountWithI18n } from '../../test/helpers/mount';
import WaitingRoom from './WaitingRoom.vue';

describe('WaitingRoom', () => {
  it('shows the code and the invitation link, each with a copy button', () => {
    const link = `${SHARE_URL}?join=ABC234`;
    const wrapper = mountWithI18n(WaitingRoom, {
      props: { code: 'ABC234', link },
    });
    expect(wrapper.text()).toContain('Waiting for your friend');
    expect(wrapper.text()).toContain('ABC234');
    expect(wrapper.text()).toContain(link);
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
      'Copy code',
      'Copy link',
    ]);
  });
});
