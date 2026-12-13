import { expect, test, type Page } from '@playwright/test';

const noHorizontalScroll = async (page: Page) => {
  const overflow = await page.evaluate(
    () =>
      (document.scrollingElement?.scrollWidth ?? 0) -
      (document.scrollingElement?.clientWidth ?? 0),
  );
  expect(overflow).toBeLessThanOrEqual(0);
};

async function act(page: Page): Promise<void> {
  const next = page.getByRole('button', { name: 'Next round' });
  if (await next.isVisible()) {
    await next.click({ timeout: 1000 }).catch(() => undefined);
    return;
  }
  const piece = page.locator('.offer__piece:enabled').first();
  if ((await piece.count()) > 0) {
    await piece.click({ timeout: 1000 }).catch(() => undefined);
    await page
      .locator('button.cell')
      .first()
      .click({ timeout: 1000 })
      .catch(() => undefined);
  }
}

async function playBoth(host: Page, guest: Page): Promise<void> {
  const over = (page: Page) =>
    page.getByRole('heading', { name: 'Match over' });
  for (let step = 0; step < 600; step++) {
    if ((await over(host).isVisible()) && (await over(guest).isVisible())) {
      return;
    }
    await act(host);
    await act(guest);
    await host.waitForTimeout(50);
  }
  throw new Error('The friend match did not reach its result');
}

test('two players play a whole match through a room and an invitation link', async ({
  page: host,
  browser,
}) => {
  const guestContext = await browser.newContext({
    viewport: host.viewportSize(),
  });
  const guest = await guestContext.newPage();

  await host.goto('/');
  await host.getByRole('button', { name: 'Play a friend' }).click();
  await host.getByRole('button', { name: 'Create' }).click();
  await expect(host.getByText('Waiting for your friend')).toBeVisible();
  await noHorizontalScroll(host);
  const link = (await host.locator('.waiting__link').textContent()) ?? '';

  await guest.goto(link);
  await expect(guest.getByLabel('Room code')).not.toHaveValue('');
  await guest.getByRole('button', { name: 'Join' }).click();

  await expect(host.locator('.cell').first()).toBeVisible();
  await expect(guest.locator('.cell').first()).toBeVisible();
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
