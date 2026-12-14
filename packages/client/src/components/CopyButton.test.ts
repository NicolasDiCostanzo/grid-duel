import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { mountWithI18n } from '../../test/helpers/mount';
import CopyButton from './CopyButton.vue';

const mountButton = (copy: (text: string) => Promise<void>) =>
  mountWithI18n(CopyButton, {
    props: { text: 'ABC234', label: 'Copy code', copy },
  });

describe('CopyButton', () => {
  it('copies the text and announces it', async () => {
    const copy = vi.fn().mockResolvedValue(undefined);
    const wrapper = mountButton(copy);
    expect(wrapper.get('button').text()).toBe('Copy code');

    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(copy).toHaveBeenCalledWith('ABC234');
    expect(wrapper.get('[role="status"]').text()).toBe('Copied.');
  });

  it('asks the player to copy by hand when copying fails', async () => {
    const wrapper = mountButton(vi.fn().mockRejectedValue(new Error('no')));
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="status"]').text()).toBe(
      'Could not copy. Select the text and copy it yourself.',
    );
  });
});
