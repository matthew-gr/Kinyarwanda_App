import { expect, test } from '@playwright/test';
import { cardWord, learnUntilGraduation } from './helpers.ts';

// Decision 296: Swahili beside Kinyarwanda, each with its own course and progress.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
});

test('everyone sees the language choice on Profile, with Swahili marked as a draft', async ({
  page,
}) => {
  await page.goto('/profile');
  await expect(page.getByRole('button', { name: 'Switch to Swahili' })).toBeVisible();
  await expect(page.getByText(/Swahili course is new/)).toBeVisible();
});

test('Swahili: switch on Profile, learn apart from Kinyarwanda, switch back', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await expect(page.getByText('Start Learning today')).toBeVisible();
  await expect(page.getByText('Sixteen ways to practise')).toBeVisible();

  await page.goto('/profile');
  await expect(page.getByText('You’re learning Kinyarwanda.')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Swahili' }).click();

  // Home in Swahili: only the modules its course has.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Five ways to practise')).toBeVisible();
  await expect(page.getByText('Verb Builder').first()).toBeVisible();
  await expect(page.getByText('Noun Classes')).toHaveCount(0);
  await expect(page.getByText('Already know some Swahili?')).toBeVisible();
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
  await expect(page.getByText('Sixteen ways to practise')).toBeVisible();
  await expect(page.getByText('0 of 100 learned')).toBeVisible();
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page.getByText('New card')).toBeVisible();
  expect(await cardWord(page)).toBe('muraho');
});

// Decision 312: Swahili has the placement check and ready-made dialogs.
test('Swahili: the placement check asks Swahili words, and ready-made dialogs open and practise', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.course-language', 'sw'));
  await page.goto('/profile');
  await expect(page.getByText('You’re learning Swahili.')).toBeVisible();
  await expect(page.getByText(/Already know some Swahili\? About five minutes/)).toBeVisible();
  await page.getByRole('link', { name: 'Take the placement check' }).click();
  await expect(page.getByRole('heading', { name: 'Already know some Swahili?' })).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.placement-word')).toHaveAttribute('lang', 'sw');
  await expect(page.locator('.placement-choices').getByRole('button')).toHaveCount(5);

  // The ready-made dialogs: add one, find it complete, practise it.
  await page.goto('/dialogs');
  const ready = page.getByRole('list', { name: 'Ready-made dialogs' });
  await expect(ready).toContainText('At the market');
  await expect(page.getByText(/A Swahili speaker hasn’t checked these lines yet/)).toBeVisible();
  await ready.getByRole('button', { name: 'Add At the market' }).click();
  await expect(page.locator('.dialog-group').first()).toContainText('Karibu! Unataka nini?');
  await expect(page.getByRole('status', { name: 'Still missing' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Practise this dialog' }).click();
  await expect(page.getByRole('region', { name: 'Their turn' })).toContainText(/Karibu/);
  await page.getByLabel('Your answer').fill('nataka nyanya');
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your turn' })).toContainText('Nataka nyanya');
  await page.getByLabel('Your answer').fill('Bei gani?');
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Their turn' })).toContainText(/elfu moja/i);

  // Opening it again goes back to the same copy.
  await page.getByRole('button', { name: 'Back to the dialog' }).click();
  await page.getByRole('button', { name: 'Back to Dialogs' }).click();
  await expect(page.getByRole('list', { name: 'Your dialogs' }).getByRole('listitem')).toHaveCount(
    1,
  );
  await ready.getByRole('button', { name: 'Open At the market' }).click();
  await page.getByRole('button', { name: 'Back to Dialogs' }).click();
  await expect(page.getByRole('list', { name: 'Your dialogs' }).getByRole('listitem')).toHaveCount(
    1,
  );
});
