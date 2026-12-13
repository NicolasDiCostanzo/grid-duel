import { describe, expect, it } from 'vitest';
import {
  friendBoardSizes,
  invalidJoinInputs,
  joinInputs,
} from '../../test/fixtures/roomScreens';
import { mountWithI18n } from '../../test/helpers/mount';
import FriendRoomScreen from './FriendRoomScreen.vue';

describe('FriendRoomScreen', () => {
  it.each(friendBoardSizes)('creates a %s room', async (boardSize) => {
    const wrapper = mountWithI18n(FriendRoomScreen);
    await wrapper.get(`input[value="${boardSize}"]`).setValue(true);
    await wrapper.get('form.friend__create').trigger('submit');
    expect(wrapper.emitted('create')).toEqual([[boardSize]]);
  });

  it.each(joinInputs)('joins with %s', async (_name, typed, code) => {
    const wrapper = mountWithI18n(FriendRoomScreen);
    await wrapper.get('input[name="code"]').setValue(typed);
    await wrapper.get('form.friend__join').trigger('submit');
    expect(wrapper.emitted('join')).toEqual([[code]]);
  });

  it.each(invalidJoinInputs)(
    'refuses %s with a message and does not join',
    async (_name, typed) => {
      const wrapper = mountWithI18n(FriendRoomScreen);
      await wrapper.get('input[name="code"]').setValue(typed);
      await wrapper.get('form.friend__join').trigger('submit');
      expect(wrapper.emitted('join')).toBeUndefined();
      expect(wrapper.get('[role="alert"]').text()).toBe(
        'This is not a room code. A code has 6 letters and digits.',
      );
    },
  );
});
