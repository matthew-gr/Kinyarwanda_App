import { expect, test, type Page } from '@playwright/test';
import {
  cardWord,
  GRADUATED,
  learnUntilGraduation,
  pastBatch,
  takeStep,
  toNextCard,
} from './helpers.ts';

// These tests go straight on after a miss; typing the example is tested in typeExample.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
});

/** The "n of N learned" line on a Home practice row. Blank until Home has loaded its counts. */
function rowSubtitle(page: Page, title: 'Words' | 'Phrases') {
  return page.getByRole('button', { name: new RegExp(`^${title}`) }).locator('.kn-practice-sub');
}

test('Learn walkthrough: words, then phrases without touching words', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await expect(page.getByText('Start Learning today')).toBeVisible();
  await expect(page.getByText('0 of 100 learned')).toBeVisible();

  // Open Words: two introductions, front and back together.
  await page.getByRole('button', { name: /^Words/ }).click();
  await expect(page).toHaveURL(/\/learn\/words$/);
  await expect(page.getByRole('heading', { name: 'Words', level: 1 })).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await expect(page.getByText('New card')).toBeVisible();
    await expect(page.locator('.kn-flash-intro .kn-flash-translation')).toBeVisible();
    await toNextCard(page, () => page.getByRole('button', { name: 'Next' }).click());
  }

  // Then tests: flip shows the meaning, then ✓ and ✗ appear.
  await expect(page.getByText(/^Streak 0 of 3$/)).toBeVisible();
  await expect(page.getByText('2 of 8 in play')).toBeVisible();
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await expect(page.getByRole('button', { name: /I didn't/ })).toBeVisible();
  await toNextCard(page, () => page.getByRole('button', { name: /I knew it/ }).click());

  // Keep grading ✓ until a word graduates after 3 in a row.
  await learnUntilGraduation(page);
  await expect(page.getByRole('status')).toContainText(GRADUATED);

  // Reload mid-round and land on the same card (past a batch's finish screen, if the answers
  // happened to make 20).
  await pastBatch(page);
  const before = await cardWord(page);
  expect(before).not.toBe('');
  await page.reload();
  await expect.poll(() => cardWord(page)).toBe(before);

  // Back to Home: Words shows progress.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(rowSubtitle(page, 'Words')).toHaveText(/^Common 100 · [1-9]\d* of 100 learned$/);
  const wordsBefore = (await rowSubtitle(page, 'Words').textContent()) ?? '';

  // Phrases, through the switch on the Learn screen.
  await page.getByRole('button', { name: /^Words/ }).click();
  await page.getByRole('link', { name: 'Phrases' }).click();
  await expect(page).toHaveURL(/\/learn\/phrases$/);
  await expect(page.getByRole('heading', { name: 'Phrases', level: 1 })).toBeVisible();
  await expect(page.getByText('New card')).toBeVisible();
  await expect(page.locator('.kn-flash-intro .kn-flash-word')).toHaveText('Mwaramutse');
  await learnUntilGraduation(page);

  await pastBatch(page);
  const phraseCard = await cardWord(page);
  await page.reload();
  await expect.poll(() => cardWord(page)).toBe(phraseCard);

  // Words progress is untouched by Phrases.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(rowSubtitle(page, 'Phrases')).toHaveText(/^[1-9]\d* of 126 learned$/);
  await expect(rowSubtitle(page, 'Words')).toHaveText(wordsBefore);
});

test('Keyboard: Space flips, arrows grade', async ({ page }) => {
  await page.goto('/learn/phrases');
  const next = page.getByRole('button', { name: 'Next' });
  await toNextCard(page, () => next.click());
  await toNextCard(page, () => next.click());
  await expect(page.getByRole('button', { name: /Tap to reveal meaning/ })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: /I knew it/ })).toBeVisible();
  await toNextCard(page, () => page.keyboard.press('ArrowRight'));
  await expect(page.getByText(/^Streak [01] of 3$/)).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: /I didn't/ })).toBeVisible();
  await toNextCard(page, () => page.keyboard.press('ArrowRight'));
  // Both right ends the round of two, so 2 new phrases are introduced.
  await expect(next).toBeVisible();
  await expect(page.getByText('4 of 8 in play')).toBeVisible();
});

test('Learn comes in batches of 20 answers, each a block on the wall, blue when all were right', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: /^Words/ }).click();
  const done = page.getByRole('heading', { name: 'Batch done' });
  for (let i = 0; i < 80 && !(await done.isVisible()); i++) await takeStep(page).catch(() => {});
  await expect(done).toBeVisible();
  const wall = page.getByRole('group', { name: 'Today’s rounds' });
  await expect(wall.getByRole('button')).toHaveCount(1);
  await expect(wall.getByRole('button')).toHaveAccessibleName(
    'Learn batch 1: 20 of 20 right, perfect',
  );
  // A perfect batch of 20 has a star (decision 252).
  await expect(wall.getByRole('button')).toHaveText('★');
  // All right: blue (decision 213).
  await expect(wall.getByRole('button')).toHaveCSS('background-color', 'oklch(0.68 0.16 250)');
  await page.getByRole('button', { name: 'Another batch' }).click();
  await expect(page.getByRole('button', { name: /Tap to reveal meaning|^Next$/ })).toBeVisible();
});

test('A missed last word of a batch stays on screen with its notes, then the batch is done', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: /^Words/ }).click();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const flip = page.getByRole('button', { name: /Tap to reveal meaning/ });
  const done = page.getByRole('heading', { name: 'Batch done' });
  let answers = 0;
  for (let i = 0; i < 80 && answers < 19; i++) {
    await expect(next.or(flip)).toBeVisible();
    await toNextCard(page, async () => {
      if (await next.isVisible()) return next.click();
      await flip.click();
      answers++;
      await page.getByRole('button', { name: /I knew it/ }).click();
    });
  }
  // The 20th answer is a miss (learner feedback of 2 December, decision 251).
  while (!(await flip.isVisible())) await toNextCard(page, () => next.click());
  await flip.click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  await expect(next.or(done)).toBeVisible();
  if (await next.isVisible()) {
    // Held with its notes: the finish screen waits for Next.
    await expect(done).toHaveCount(0);
    await expect(page.getByText('Missed. Have a look, then go on.')).toBeVisible();
    await next.click();
  }
  await expect(done).toBeVisible();
});

test('Learn: the last answer can be taken back, and the card comes back (decision 280)', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Words/ }).click();
  for (let i = 0; i < 2; i++)
    await toNextCard(page, () => page.getByRole('button', { name: 'Next' }).click());
  await expect(page.getByText(/^Streak 0 of 3$/)).toBeVisible();
  const word = await cardWord(page);
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await toNextCard(page, () => page.getByRole('button', { name: /I knew it/ }).click());

  await page.getByRole('button', { name: /Undo last answer/ }).click();
  await expect(page.getByRole('status')).toContainText('Answer taken back. Choose again.');
  // The same card, turned over, its streak as before.
  await expect.poll(() => cardWord(page)).toBe(word);
  await expect(page.getByText(/^Streak 0 of 3$/)).toBeVisible();
  await expect(page.getByRole('button', { name: /I didn't/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Undo last answer/ })).toHaveCount(0);
  // And so after a reload.
  await page.reload();
  await expect.poll(() => cardWord(page)).toBe(word);
});
