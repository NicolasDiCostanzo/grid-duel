import {
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

export const noHorizontalScroll = async (page: Page) => {
  const overflow = await page.evaluate(
    () =>
      (document.scrollingElement?.scrollWidth ?? 0) -
      (document.scrollingElement?.clientWidth ?? 0),
  );
  expect(overflow).toBeLessThanOrEqual(0);
};

export async function playToRoundEnd(host: Page, guest: Page): Promise<void> {
  const next = (page: Page) => page.getByRole('button', { name: 'Next round' });
  for (let step = 0; step < 600; step++) {
    if ((await next(host).isVisible()) && (await next(guest).isVisible())) {
      return;
    }
    await playOnce(host);
    await playOnce(guest);
    await host.waitForTimeout(50);
  }
  throw new Error('The first round did not end');
}

async function playOnce(page: Page): Promise<void> {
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

async function act(page: Page): Promise<void> {
  const next = page.getByRole('button', { name: 'Next round' });
  if (await next.isVisible()) {
    const enabled = page.getByRole('button', {
      name: 'Next round',
      disabled: false,
    });
    if (await enabled.isVisible()) {
      await enabled.click({ timeout: 1000 }).catch(() => undefined);
    }
    return;
  }
  await playOnce(page);
}

export async function playBoth(host: Page, guest: Page): Promise<void> {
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

export type FriendMatch = {
  host: Page;
  guest: Page;
  guestContext: BrowserContext;
};

export async function startFriendMatch(
  host: Page,
  browser: Browser,
): Promise<FriendMatch> {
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
  return { host, guest, guestContext };
}
