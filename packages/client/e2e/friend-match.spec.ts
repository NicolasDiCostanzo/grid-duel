import { expect, test } from '@playwright/test';
import {
  noHorizontalScroll,
  playBoth,
  startFriendMatch,
} from './friendHelpers';

test('two players play a whole match through a room and an invitation link', async ({
  page,
  browser,
}) => {
  const { host, guest, guestContext } = await startFriendMatch(page, browser);
  await noHorizontalScroll(host);
  await noHorizontalScroll(guest);

  await playBoth(host, guest);
  await expect(
    host.getByText(/You win the match|The opponent wins the match/),
  ).toBeVisible();
  await noHorizontalScroll(guest);
  await expect(
    guest.getByRole('button', { name: 'Back to menu' }),
  ).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Play again' })).toHaveCount(
    0,
  );

  await guestContext.close();
});
