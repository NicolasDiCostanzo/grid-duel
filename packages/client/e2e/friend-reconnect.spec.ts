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
  await page.routeWebSocket(/\/ws\//, (route) => {
    live = { page: route, server: route.connectToServer() };
  });
  const { host, guest, guestContext } = await startFriendMatch(page, browser);

  await live?.server.close();
  await live?.page.close();

  await expect(host.getByText('Reconnecting to the server.')).toBeVisible();
  await expect(guest.getByText('Your opponent is disconnected.')).toBeVisible();
  await noHorizontalScroll(host);
  await noHorizontalScroll(guest);

  await expect(host.getByText('Reconnecting to the server.')).toBeHidden();
  await expect(guest.getByText('Your opponent is disconnected.')).toBeHidden();

  await playBoth(host, guest);
  await expect(
    host.getByText(/You win the match|The opponent wins the match/),
  ).toBeVisible();

  await guestContext.close();
});
