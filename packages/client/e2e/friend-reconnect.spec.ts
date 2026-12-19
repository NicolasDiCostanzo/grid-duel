import { expect, test, type WebSocketRoute } from '@playwright/test';
import {
  noHorizontalScroll,
  playBoth,
  startFriendMatch,
} from './friendHelpers';

test('a player who loses the connection comes back to the same match', async ({
  page,
  browser,
}) => {
  let live: { page: WebSocketRoute; server: WebSocketRoute } | undefined;
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let held = false;
  await page.routeWebSocket(/\/ws\//, async (route) => {
    if (held) {
      await released;
    }
    live = { page: route, server: route.connectToServer() };
  });
  const { host, guest, guestContext } = await startFriendMatch(page, browser);

  held = true;
  await live?.server.close();
  await live?.page.close();

  await expect(host.getByText('Reconnecting to the server.')).toBeVisible();
  await expect(guest.getByText('Your opponent is disconnected.')).toBeVisible();
  await noHorizontalScroll(host);
  await noHorizontalScroll(guest);

  release();
  await expect(host.getByText('Reconnecting to the server.')).toBeHidden();
  await expect(guest.getByText('Your opponent is disconnected.')).toBeHidden();

  await playBoth(host, guest);
  await expect(
    host.getByText(/You win the match|The opponent wins the match/),
  ).toBeVisible();

  await guestContext.close();
});
