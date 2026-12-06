import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ids } from '../../test/fixtures/identity';
import { mountWithI18n } from '../../test/helpers/mount';
import ResetIdentity from './ResetIdentity.vue';

const fakeIdentity = () => ({
  current: vi.fn(() => ids[0]),
  reset: vi.fn(() => ids[1]),
});

const mounts: { unmount(): void }[] = [];

const mountButton = (identity = fakeIdentity()) => {
  const wrapper = mountWithI18n(ResetIdentity, {
    props: { identity },
    attachTo: document.body,
  });
  mounts.push(wrapper);
  return { wrapper, identity };
};

const button = (
  wrapper: ReturnType<typeof mountButton>['wrapper'],
  name: string,
) => wrapper.findAll('button').find((candidate) => candidate.text() === name);

afterEach(() => {
  for (const wrapper of mounts.splice(0)) {
    wrapper.unmount();
  }
});

describe('ResetIdentity', () => {
  it('offers a reset button and asks nothing yet', () => {
    const { wrapper } = mountButton();
    expect(button(wrapper, 'Reset my identity')).toBeDefined();
    expect(wrapper.text()).not.toContain('Continue?');
    expect(wrapper.find('[role="group"]').exists()).toBe(false);
  });

  it('asks for a confirmation and resets nothing before it is given', async () => {
    const { wrapper, identity } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    expect(wrapper.text()).toContain(
      'This deletes your anonymous identifier from this browser and creates a new one. Continue?',
    );
    expect(identity.reset).not.toHaveBeenCalled();
  });

  it('puts the keyboard focus on the safe choice when it asks', async () => {
    const { wrapper } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    await flushPromises();
    expect(document.activeElement?.textContent).toBe('Cancel');
  });

  it('resets once when the player confirms, and says so politely', async () => {
    const { wrapper, identity } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    await button(wrapper, 'Yes, reset')?.trigger('click');
    expect(identity.reset).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[role="group"]').exists()).toBe(false);
    const status = wrapper.get('[role="status"]');
    expect(status.text()).toBe('Your identity was reset.');
    expect(status.attributes('aria-live')).toBe('polite');
  });

  it('gives the focus back to the reset button after a reset', async () => {
    const { wrapper } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    await button(wrapper, 'Yes, reset')?.trigger('click');
    await flushPromises();
    expect(document.activeElement?.textContent).toBe('Reset my identity');
  });

  it('resets nothing when the player cancels, and gives the focus back', async () => {
    const { wrapper, identity } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    await button(wrapper, 'Cancel')?.trigger('click');
    await flushPromises();
    expect(identity.reset).not.toHaveBeenCalled();
    expect(wrapper.find('[role="group"]').exists()).toBe(false);
    expect(wrapper.find('[role="status"]').text()).toBe('');
    expect(document.activeElement?.textContent).toBe('Reset my identity');
  });

  it('cancels with the Escape key', async () => {
    const { wrapper, identity } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    await wrapper.get('[role="group"]').trigger('keydown', { key: 'Escape' });
    expect(identity.reset).not.toHaveBeenCalled();
    expect(wrapper.find('[role="group"]').exists()).toBe(false);
  });

  it('labels the question for a screen reader', async () => {
    const { wrapper } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    const group = wrapper.get('[role="group"]');
    const label = wrapper.get(`#${group.attributes('aria-labelledby')}`);
    expect(label.text()).toContain('Continue?');
  });

  it('forgets the last result when it asks again', async () => {
    const { wrapper } = mountButton();
    await button(wrapper, 'Reset my identity')?.trigger('click');
    await button(wrapper, 'Yes, reset')?.trigger('click');
    await button(wrapper, 'Reset my identity')?.trigger('click');
    expect(wrapper.get('[role="status"]').text()).toBe('');
  });
});
