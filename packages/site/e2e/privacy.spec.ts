import { expect, test } from '@playwright/test';

const identifier = /^[0-9a-f]{32}$/;

test('stores one anonymous identifier and nothing else, and can reset it', async ({
  page,
  context,
}) => {
  await page.goto('/en/play/');
  await expect(
    page.getByRole('button', { name: 'Play', exact: true }),
  ).toBeVisible();

  const stored = await page.evaluate(() => ({
    local: Object.entries(localStorage),
    session: Object.keys(sessionStorage),
  }));
  expect(stored.local).toHaveLength(1);
  const [[, first]] = stored.local as [[string, string]];
  expect(first).toMatch(identifier);
  expect(stored.session).toEqual([]);
  expect(await context.cookies()).toEqual([]);

  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Privacy' })
    .click();
  await expect(page).toHaveURL(/\/en\/privacy\/$/);
  await page.getByRole('button', { name: 'Reset my identity' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.getByRole('button', { name: 'Yes, reset' }).click();
  await expect(page.getByRole('status')).toHaveText('Your identity was reset.');

  const after = await page.evaluate(() => Object.values(localStorage));
  expect(after).toHaveLength(1);
  expect(after[0]).toMatch(identifier);
  expect(after[0]).not.toBe(first);
});
