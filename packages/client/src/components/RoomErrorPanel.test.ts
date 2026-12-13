import { describe, expect, it } from 'vitest';
import { roomErrorTexts } from '../../test/fixtures/roomScreens';
import { mountWithI18n } from '../../test/helpers/mount';
import RoomErrorPanel from './RoomErrorPanel.vue';

describe('RoomErrorPanel', () => {
  it.each(roomErrorTexts)('explains the error %s', (code, text) => {
    const wrapper = mountWithI18n(RoomErrorPanel, { props: { code } });
    expect(wrapper.get('[role="alert"]').text()).toContain(text);
  });

  it('offers to go back to the menu', async () => {
    const wrapper = mountWithI18n(RoomErrorPanel, {
      props: { code: 'room-full' },
    });
    expect(wrapper.get('button').text()).toBe('Back to menu');
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('back')).toHaveLength(1);
  });
});
