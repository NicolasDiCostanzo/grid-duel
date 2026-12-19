import { expect, test } from '@playwright/test';
import { playToRoundEnd, startFriendMatch } from './friendHelpers';

test('the next round starts once both players clicked "Next round"', async ({
  page,
  browser,
}) => {
  const { host, guest, guestContext } = await startFriendMatch(page, browser);
  await playToRoundEnd(host, guest);

  await host.getByRole('button', { name: 'Next round' }).click();
  await expect(host.getByText('You are ready.')).toBeVisible();
  await expect(guest.getByText('Your opponent is ready.')).toBeVisible();
  await expect(guest.locator('[inert]')).toHaveCount(1);

  await guest.getByRole('button', { name: 'Next round' }).click();
  await expect(host.getByRole('button', { name: 'Next round' })).toBeHidden();
  await expect(guest.getByRole('button', { name: 'Next round' })).toBeHidden();
  await expect(host.locator('[inert]')).toHaveCount(0);

  await guestContext.close();
});
