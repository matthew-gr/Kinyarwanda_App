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
  await expect(page.getByText('Sixteen ways to practise')).toBeVisible();
  await expect(page.getByText('0 of 100 learned')).toBeVisible();
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page.getByText('New card')).toBeVisible();
  expect(await cardWord(page)).toBe('muraho');
});

// Decision 312: Swahili can be learned from Kinyarwanda, chosen on Profile.
test('Swahili from Kinyarwanda: cards and search show Kinyarwanda meanings', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.course-language', 'sw'));
  await page.goto('/profile');
  const learnFrom = page.getByLabel('Learn from');
  await expect(learnFrom).toHaveValue('en');
  await learnFrom.selectOption('rw');
  await expect(page.getByText(/meaning in Kinyarwanda/)).toBeVisible();
  await expect(page.getByLabel('Learn from')).toHaveValue('rw');

  // jambo's card says muraho, not hello.
  await page.goto('/');
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page.getByText('New card')).toBeVisible();
  expect(await cardWord(page)).toBe('jambo');
  await expect(page.locator('.kn-flash-translation').first()).toHaveText('muraho');

  // Search finds kitabu by its Kinyarwanda and by its English.
  await page.goto('/search');
  const box = page.getByRole('searchbox', { name: 'Search words and phrases' });
  await box.fill('igitabo');
  await expect(page.getByText('kitabu', { exact: true }).first()).toBeVisible();
  await box.fill('book');
  await expect(page.getByText('kitabu', { exact: true }).first()).toBeVisible();

  // Back to English.
  await page.goto('/profile');
  await page.getByLabel('Learn from').selectOption('en');
  await expect(page.getByLabel('Learn from')).toHaveValue('en');
  await page.goto('/');
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page.locator('.kn-flash-translation').first()).toHaveText('hello');
});

test('Kinyarwanda is learned from English, with no choice', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByText('You learn it from English.')).toBeVisible();
  await expect(page.getByLabel('Learn from')).toHaveCount(0);
});
