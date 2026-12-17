import { expect, test } from '@playwright/test';
import { cardWord, learnUntilGraduation } from './helpers.ts';

// Decision 296: Swahili beside Kinyarwanda, each with its own course and progress.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
});

test('the language choice waits for debug mode until Swahili is checked', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Switch to Swahili' })).toHaveCount(0);
  await page.locator('#debug-mode').check();
  await expect(page.getByRole('button', { name: 'Switch to Swahili' })).toBeVisible();
});

test('Swahili: switch on Profile, learn apart from Kinyarwanda, switch back', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.debug', '1'));
  await page.goto('/');
  await expect(page.getByText('Start Learning today')).toBeVisible();
  await expect(page.getByText('Fifteen ways to practise')).toBeVisible();

  await page.goto('/profile');
  await expect(page.getByText('You’re learning Kinyarwanda.')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Swahili' }).click();

  // Home in Swahili: only the modules its course has.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Four ways to practise')).toBeVisible();
  await expect(page.getByText('Verb Builder').first()).toBeVisible();
  await expect(page.getByText('Noun Classes')).toHaveCount(0);
  await expect(page.getByText('Already know some Swahili?')).toHaveCount(0);
  await expect(page.getByText('0 of 100 learned')).toBeVisible();

  // The Swahili course starts with jambo.
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page.getByText('New card')).toBeVisible();
  expect(await cardWord(page)).toBe('jambo');
  await learnUntilGraduation(page);

  // The Verb Builder teaches Swahili pieces.
  await page.goto('/verbs');
  await expect(page.getByRole('heading', { name: 'Build your first verbs' })).toBeVisible();
  await expect(page.getByText(/ninacheza, I play/)).toBeVisible();

  // A Kinyarwanda-only screen goes to Home.
  await page.goto('/drills/classes');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('1 of 100 learned')).toBeVisible();

  // Back to Kinyarwanda: its progress is untouched, and its course starts with muraho.
  await page.goto('/profile');
  await expect(page.getByText('You’re learning Swahili.')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Kinyarwanda' }).click();
  await expect(page.getByText('Fifteen ways to practise')).toBeVisible();
  await expect(page.getByText('0 of 100 learned')).toBeVisible();
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page.getByText('New card')).toBeVisible();
  expect(await cardWord(page)).toBe('muraho');
});
