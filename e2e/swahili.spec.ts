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
  await expect(page.getByText('Seven ways to practise')).toBeVisible();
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

// Decision 313: Swahili can be learned from Kinyarwanda, chosen on Profile.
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

// Decision 314: Kinyarwanda Cousins, only in the Swahili course.
test('Kinyarwanda Cousins: meet a Swahili word through its cousin, and it goes into Review', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/cousins');
  await expect(page).toHaveURL(/\/$/);

  await page.addInitScript(() => localStorage.setItem('kinyarwanda.course-language', 'sw'));
  await page.goto('/');
  await expect(page.getByText('Seven ways to practise')).toBeVisible();
  await page.getByText('Kinyarwanda Cousins').click();
  await expect(page).toHaveURL(/\/cousins$/);
  await page.getByRole('button', { name: 'Meet new cousins' }).click();

  // The first group opens with its rule card.
  await expect(page.getByRole('heading', { name: 'Same word, shorter start' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  const cousin = page.getByRole('region', { name: 'Its Swahili cousin' }).locator('.recall-word');
  const sw = (await cousin.textContent())!.trim();
  await expect(page.getByRole('region', { name: 'The Kinyarwanda word' })).toBeVisible();
  await page.getByRole('button', { name: 'Check it' }).click();
  await page
    .getByRole('group', { name: 'Swahili words' })
    .getByRole('button', { name: sw, exact: true })
    .click();
  await expect(page.getByText(`Right: ${sw} is in Review.`)).toBeVisible();

  await page.goto('/');
  await expect(page.getByText('1 in Review')).toBeVisible();
});

// Decisions 313 and 315: learning Swahili from Kinyarwanda, a cousin's Kinyarwanda word needs no
// English, and its meaning isn't repeated under the Swahili word.
test('Kinyarwanda Cousins, learned from Kinyarwanda: no English under the Kinyarwanda word', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    localStorage.setItem('kinyarwanda.course-language', 'sw');
    localStorage.setItem('kinyarwanda.learn-from.sw', 'rw');
  });
  await page.goto('/cousins');
  await page.getByRole('button', { name: 'Meet new cousins' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  const rw = page.getByRole('region', { name: 'The Kinyarwanda word' });
  await expect(rw.locator('.recall-word')).toBeVisible();
  await expect(rw.locator('p.body-small')).toHaveCount(0);
});
