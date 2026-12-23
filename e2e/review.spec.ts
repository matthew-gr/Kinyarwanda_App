import { expect, test, type Page } from '@playwright/test';
import { cardWord, learnUntilGraduation } from './helpers.ts';

// These tests go straight on after a miss; typing the example is tested in typeExample.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
});

/** The Review row under Practice on Home (the module carousel has a Review card too). */
const reviewRow = (page: Page) => page.locator('button.kn-practice', { hasText: 'Review' });

/**
 * After a miss, a word with notes stays on screen with them open until Next (decision 219).
 * Waits for that, or for the card to go, and goes on.
 */
async function nextAfterMiss(page: Page, cardBefore?: string | null): Promise<void> {
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const card = page.locator('[data-card]');
  await expect
    .poll(async () => {
      if (await next.isVisible()) return 'next';
      const now = (await card.count()) ? await card.first().getAttribute('data-card') : null;
      return now !== cardBefore ? 'moved' : 'waiting';
    })
    .not.toBe('waiting');
  if (await next.isVisible()) await next.click();
}

/** Flips the Review card and grades it, then waits for the screen to move on. */
async function grade(page: Page, answer: 'got' | 'missed'): Promise<void> {
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  const button = answer === 'got' ? /I knew it/ : /I didn't/;
  const before = await page.locator('[data-card]').getAttribute('data-card');
  await page.getByRole('button', { name: button }).click();
  if (answer === 'missed') await nextAfterMiss(page, before);
  await expect(page.locator('[data-card]')).toHaveCount(0);
}

test('Review: a learned word is due 5 minutes later, moves up, and a miss is rechecked', async ({
  page,
}) => {
  test.setTimeout(90_000);
  // The page's clock, so the test can skip ahead to when reviews fall due.
  await page.clock.install();

  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');

  await page.getByRole('button', { name: /^Words/ }).click();
  await learnUntilGraduation(page);
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await expect(reviewRow(page)).toContainText(/All caught up · next in [45] minutes/);
  // The due table is folded under Details (decision 290).
  await expect(page.getByRole('definition')).toHaveCount(0);
  await page.getByText('Details', { exact: true }).click();
  await expect(page.getByRole('definition').last()).toHaveText('1');

  // Five minutes on, the word is due. Home recounts on its own.
  await page.clock.fastForward('05:01');
  await expect(reviewRow(page)).toContainText('Round of 1 · about 1 min');

  await reviewRow(page).click();
  await expect(page).toHaveURL(/\/review$/);
  await expect(page.getByText('Stage 1 of 11 · every 5 minutes')).toBeVisible();
  // Rounds (decision 201): the header counts through the round, which here is one card.
  await expect(page.getByText('1 of 1', { exact: true })).toBeVisible();

  // A reload lands on the same card.
  const word = await cardWord(page);
  await page.reload();
  await expect.poll(() => cardWord(page)).toBe(word);

  await grade(page, 'got');
  await expect(page.getByRole('status')).toContainText('Next review in 15 minutes.');
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();
  await expect(page.getByText('1 reviewed, 1 known. 1 reviewed today.')).toBeVisible();
  await expect(page.getByText(/All caught up\. Next review in 1[45] minutes\./)).toBeVisible();

  // Fifteen minutes on, it is back at stage 2. A miss drops it to stage 1 with a recheck.
  await page.clock.fastForward('15:01');
  await expect(page.getByText('Stage 2 of 11 · every 15 minutes')).toBeVisible();
  await grade(page, 'missed');
  await expect(page.getByRole('status')).toContainText('Down to stage 1. Recheck in 5 minutes.');

  await page.clock.fastForward('05:01');
  await expect(page.getByText('Recheck 1 of 2')).toBeVisible();
  await grade(page, 'got');
  await expect(page.getByRole('status')).toContainText('Recheck again in 1 hour.');

  await page.clock.fastForward('01:00:01');
  await expect(page.getByText('Recheck 2 of 2')).toBeVisible();
  await grade(page, 'got');
  // Back on the schedule at stage 1, which waits 5 minutes.
  await expect(page.getByRole('status')).toContainText('Next review in 5 minutes.');
});

/** Puts `n` course words in Review, due since yesterday, as if learned long ago. */
async function seedDue(page: Page, n: number, ago = 864e5): Promise<void> {
  await page.evaluate(
    ([n, ago]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['items', 'review_items'], 'readwrite');
          const items = tx.objectStore('items').getAll();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          items.onsuccess = () => {
            const past = new Date(Date.now() - ago).toISOString();
            const words = (items.result as { id: string; kind: string; rank: number }[])
              .filter((i) => i.kind === 'word')
              .sort((a, b) => a.rank - b.rank)
              .slice(0, n);
            for (const w of words)
              tx.objectStore('review_items').put({
                item_id: w.id,
                stage: 4,
                recheck_step: 0,
                due_at: past,
                created_at: past,
                updated_at: past,
                last_form_id: null,
              });
          };
        };
      }),
    [n, ago] as const,
  );
}

test('Rounds: a big pile is reviewed 20 at a time, and Learn suggests a round first', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  // Due earlier today: a pile from before today would be spread over days (decision 291).
  await seedDue(page, 120, 60_000);
  await page.reload();

  // Home leads with the round; the pile is in the small print.
  await expect(reviewRow(page)).toContainText(/Round of 20 · about \d+ min · 120 waiting/);

  // Learn suggests a round first, and can be waved off.
  await page.goto('/learn/words');
  await expect(page.getByRole('heading', { name: '120 reviews are waiting' })).toBeVisible();
  await page.getByRole('button', { name: 'Learn anyway' }).click();
  await expect(page.getByRole('heading', { name: '120 reviews are waiting' })).toHaveCount(0);
  await page.goto('/learn/words');
  await page.getByRole('button', { name: 'Do a review round' }).click();
  await expect(page).toHaveURL(/\/review$/);

  // The header counts through the round of 20, whatever else is due.
  for (let i = 1; i <= 20; i++) {
    await expect(page.getByText(`${i} of 20`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
    await page.getByRole('button', { name: i % 5 === 0 ? /I didn't/ : /I knew it/ }).click();
    // After a miss, a word with notes waits on screen with them open (decision 219): wait for
    // that, the next card or the end of the round, whichever comes, and go on.
    const next = page.getByRole('button', { name: 'Next', exact: true });
    const after =
      i < 20
        ? page.getByText(`${i + 1} of 20`, { exact: true })
        : page.getByRole('heading', { name: 'Round done' });
    await expect(next.or(after)).toBeVisible();
    if (await next.isVisible()) {
      await next.click();
      await expect(after).toBeVisible();
    }
  }
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();
  await expect(page.getByText('20 reviewed, 16 known. 20 reviewed today.')).toBeVisible();
  await expect(page.getByText(/Next round: 20 cards, about \d+ min\./)).toBeVisible();
  await expect(page.getByText('100 waiting in all')).toBeVisible();
  // The wall: one block for this round, then gray ones for the rounds to come. Its accuracy and
  // missed words show once it is tapped.
  const wall = page.getByRole('group', { name: 'Today’s rounds' });
  await expect(wall.getByRole('button', { name: /^Round/ })).toHaveCount(1);
  await expect(page.locator('.round-wall-detail')).toHaveCount(0);
  await wall.getByRole('button', { name: 'Round 1: 80% known' }).click();
  await expect(page.getByText('Round 1: 80% known (16 of 20)')).toBeVisible();
  await expect(page.locator('.round-wall-detail li')).toHaveCount(4);
  await wall
    .getByRole('button', { name: /for what is due now/ })
    .first()
    .click();
  await expect(page.getByText(/^About \d+ more rounds for what is due now\.$/)).toBeVisible();
  await expect(page.locator('.round-wall-detail li')).toHaveCount(0);

  // A reload keeps the finished round's place: coming back starts the next one.
  await page.getByRole('button', { name: 'Another round' }).click();
  await expect(page.getByText('1 of 20', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 of 20', { exact: true })).toBeVisible();

  await page.goto('/');
  await expect(reviewRow(page)).toContainText(/Round of 20 · about \d+ min · 100 waiting/);
  await expect(page.getByText(/Next review round: about \d+ min/)).toBeVisible();
  await expect(page.getByText('20 reviewed today', { exact: true })).toBeVisible();
});

test('A round waits until 20 are due when more are coming today', async ({ page }) => {
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  // 5 due now, and 30 more due over the next hour.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['items', 'review_items'], 'readwrite');
          const items = tx.objectStore('items').getAll();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          items.onsuccess = () => {
            const words = (items.result as { id: string; kind: string; rank: number }[])
              .filter((i) => i.kind === 'word')
              .sort((a, b) => a.rank - b.rank)
              .slice(0, 35);
            words.forEach((w, k) => {
              const due = new Date(Date.now() + (k < 5 ? -60_000 : (k - 4) * 2 * 60_000));
              tx.objectStore('review_items').put({
                item_id: w.id,
                stage: 4,
                recheck_step: 0,
                due_at: due.toISOString(),
                created_at: due.toISOString(),
                updated_at: due.toISOString(),
                last_form_id: null,
              });
            });
          };
        };
      }),
  );
  await page.reload();
  await expect(reviewRow(page)).toContainText(/5 due · next round in \d+ minutes/);
  await reviewRow(page).click();
  await expect(page.getByRole('heading', { name: 'Next round soon' })).toBeVisible();
  await expect(
    page.getByText(/5 due now\. A round starts when 20 are due, in \d+ minutes\./),
  ).toBeVisible();
  await expect(page.locator('[data-card]')).toHaveCount(0);
});

test('Undo takes back the last answer, and the wall predicts the rounds still to come', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  await seedDue(page, 25);
  await page.reload();
  await reviewRow(page).click();

  // Answer the first card, then take it back: the same card is shown again, unanswered.
  await expect(page.getByText('1 of 20', { exact: true })).toBeVisible();
  const first = await cardWord(page);
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  const before = await page.locator('[data-card]').getAttribute('data-card');
  await page.getByRole('button', { name: /I didn't/ }).click();
  await nextAfterMiss(page, before);
  await expect(page.getByText('2 of 20', { exact: true })).toBeVisible();
  // It stays until the next card is answered, however long that takes (decision 249).
  await page.waitForTimeout(9_000);
  await page.getByRole('button', { name: /Undo last answer/ }).click();
  await expect(page.getByRole('status')).toContainText('Answer taken back');
  await expect(page.getByText('1 of 20', { exact: true })).toBeVisible();
  await expect.poll(() => cardWord(page)).toBe(first);
  await expect(page.getByRole('status')).toContainText('Answer taken back. Choose again.');

  // It is still turned over: this time it is known, and so is every card after it.
  await page.getByRole('button', { name: /I knew it/ }).click();
  for (let i = 2; i <= 20; i++) {
    await expect(page.getByText(`${i} of 20`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
    await page.getByRole('button', { name: /I knew it/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();
  // On the finish screen, Undo stays for 3 seconds.
  await expect(page.getByRole('button', { name: /Undo last answer/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Undo last answer/ })).toHaveCount(0, {
    timeout: 6_000,
  });
  await expect(page.getByText('20 reviewed, 20 known. 20 reviewed today.')).toBeVisible();
  // A perfect round of 20 counts towards a streak freeze (decision 208): the week's free one is
  // in hand, so the next takes 2 today. Said only under the star's block (decision 265).
  await expect(page.locator('.freeze-line')).toHaveCount(0);
  await page.getByRole('button', { name: 'Round 1: 100% known, perfect' }).click();
  await expect(page.locator('.freeze-line')).toContainText(
    'You have 1 streak freeze. Perfect rounds of 20 today: 1 of 2 for the next one.',
  );
  // Five are left: one more round, drawn in gray after today's block.
  await expect(page.locator('.round-block-soon')).toHaveCount(1);
  await page.getByRole('button', { name: 'About 1 more round for what is due now' }).click();
  await expect(page.getByText('About 1 more round for what is due now.')).toBeVisible();
});

/** Gives every form a recording, so a test needn't wait for audio to download. */
async function giveAudio(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('item_forms', 'readwrite');
          const store = tx.objectStore('item_forms');
          const all = store.getAll();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          all.onsuccess = () => {
            for (const f of all.result as { audio_path: string | null }[])
              store.put({ ...f, audio_path: 'test/missing.mp3' });
          };
        };
      }),
  );
}

test('A card with a recording marked right is typed from it, three tries', async ({ page }) => {
  // Turned on in Profile (decision 304).
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-heard', '1'));
  await page.route(/\/rest\/v1\/(items|item_forms)\?/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.addInitScript(() => {
    const w = window as unknown as { plays: number };
    w.plays = 0;
    HTMLMediaElement.prototype.play = function () {
      if (this.src && !this.src.startsWith('data:')) {
        w.plays++;
        (w as unknown as { playing: boolean }).playing = true;
      }
      return Promise.resolve();
    };
    // Whether something stopped the word after it began (decision 309).
    HTMLMediaElement.prototype.pause = function () {
      (w as unknown as { playing: boolean }).playing = false;
    };
    Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
      get: () => !(w as unknown as { playing: boolean }).playing,
    });
  });
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  await seedDue(page, 1);
  await giveAudio(page);
  await page.reload();
  await reviewRow(page).click();
  await page.getByRole('button', { name: 'Sounds right' }).click();
  await page.reload();
  // The word is hidden; one play a try, the first one given as the card comes up.
  await expect(page.locator('.kn-flash-front')).toContainText('Type what you hear');
  const field = page.getByRole('textbox', { name: 'Type what you hear' });
  await expect(field).toBeFocused();
  // The word's first play isn't stopped as the card comes up.
  expect(await page.evaluate(() => (window as unknown as { playing: boolean }).playing)).toBe(true);
  const replay = page.getByRole('button', { name: 'Play the word' });
  await expect(replay).toBeDisabled();
  await field.fill('zzzz');
  await field.press('Enter');
  await expect(replay).toBeEnabled();
  await replay.click();
  await expect(replay).toBeDisabled();
  await field.fill('qqqq');
  await field.press('Enter');
  await field.fill('xxxx');
  await field.press('Enter');
  // Three tries: the word shows under the card, which still waits to be turned (decision 309).
  await expect(page.getByLabel('What you typed')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Did you know it?' })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { plays: number }).plays)).toBe(2);
  // Going back into a field plays the word, while the try has its play: here none is left.
});

/** amazi alone due in Review, its recording marked right, typed from it (decision 305). */
async function amaziCard(page: Page) {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-heard', '1'));
  await page.route(/\/rest\/v1\/(items|item_forms)\?/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.resolve();
  });
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  // amazi alone is due: one form, class 6, ama-zi.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['items', 'review_items'], 'readwrite');
          const items = tx.objectStore('items').getAll();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          items.onsuccess = () => {
            const past = new Date(Date.now() - 864e5).toISOString();
            const w = (items.result as { id: string; base: string }[]).find(
              (i) => i.base === 'amazi',
            )!;
            tx.objectStore('review_items').put({
              item_id: w.id,
              stage: 4,
              recheck_step: 0,
              due_at: past,
              created_at: past,
              updated_at: past,
              last_form_id: null,
            });
          };
        };
      }),
  );
  await giveAudio(page);
  await page.reload();
  await reviewRow(page).click();
  await page.getByRole('button', { name: 'Sounds right' }).click();
  await page.reload();
}

test('A word typed right is then typed split into its pieces (decision 305)', async ({ page }) => {
  await amaziCard(page);
  const field = page.getByRole('textbox', { name: 'Type what you hear' });
  await field.fill('amazi');
  await field.press('Enter');
  const split = page.getByRole('textbox', { name: /Now split it/ });
  await split.fill('amaz');
  await split.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Type the same letters');
  await split.fill('am-azi');
  await split.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'where pieces meet' })).toContainText(
    '1 hyphen isn’t where pieces meet; 1 cut missing.',
  );
  await split.fill('ama-zi');
  await split.press('Enter');
  // Right, but what the pieces mean waits for the turn: the stem's meaning is the card's.
  await expect(page.getByText(/^Split right: ama-zi\. What each piece means shows/)).toBeVisible();
  await expect(page.locator('.split-pieces')).toHaveCount(0);
  // Typed right, the card still waits to be turned (decision 304).
  await expect(page.getByRole('group', { name: 'Did you know it?' })).toHaveCount(0);
  // Then its class, from four: right or not, and which only once the card turns (decision 317).
  const classes = page.getByRole('group', { name: 'Its class' });
  await classes.getByRole('button', { name: 'Class 6' }).click();
  await expect(page.getByText('Right class.')).toBeVisible();
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await expect(page.locator('.split-pieces')).toContainText('the class 6 prefix');
});

test('A split typed with the word counts, and a word missed is split too (decision 317)', async ({
  page,
}) => {
  await amaziCard(page);
  const field = page.getByRole('textbox', { name: 'Type what you hear' });
  await expect(field).toHaveAccessibleName(/with hyphens if you like/);
  await field.fill('ama-zi');
  await field.press('Enter');
  await expect(page.getByText(/^Split right at once: ama-zi\./)).toBeVisible();
  await expect(page.getByRole('textbox', { name: /Now split it/ })).toHaveCount(0);

  // Typed wrong three times: the word shows, and it can still be split (Image 1).
  await page.reload();
  const again = page.getByRole('textbox', { name: 'Type what you hear' });
  for (let i = 0; i < 3; i++) {
    await again.fill('xxxx');
    await again.press('Enter');
  }
  await expect(page.getByLabel('What you typed')).toBeVisible();
  await expect(page.getByRole('textbox', { name: /Now split it/ })).toBeVisible();
});

test('A recording confirmed as right turns the play button green', async ({ page }) => {
  // The course as bundled: with the live course arriving mid-test, the card would get its real
  // recording, and a new recording loses its mark (decision 263), so what plays would change
  // under the test (decision 273).
  await page.route(/\/rest\/v1\/(items|item_forms)\?/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  // Counts clips played, to see what plays by itself.
  await page.addInitScript(() => {
    const w = window as unknown as { plays: number };
    w.plays = 0;
    HTMLMediaElement.prototype.play = function () {
      // Any recording, but not the moment of silence the first tap plays (cardText.ts): in CI
      // the live course can arrive mid-test and give the card its real recording instead of
      // missing.mp3 (decision 273).
      if (this.src && !this.src.startsWith('data:')) w.plays++;
      return Promise.resolve();
    };
  });
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  await seedDue(page, 1);
  await giveAudio(page);
  await page.reload();
  await reviewRow(page).click();
  await expect(page.locator('.kn-flash-speak-unchecked:visible').first()).toBeVisible();
  await page.getByRole('button', { name: 'Sounds right' }).click();
  await expect(page.getByText('✓ Recording confirmed')).toBeVisible();
  await expect(page.locator('.kn-flash-speak-ok:visible').first()).toBeVisible();
  // Kept on this device.
  await page.reload();
  await expect(page.getByText('✓ Recording confirmed')).toBeVisible();
  // Typing from the recording is off unless turned on in Profile (decision 304).
  await expect(page.locator('.kn-flash-front')).not.toContainText('Type what you hear');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sounds right' })).toBeVisible();

  // On the back too: marked wrong, the button turns red, and the clip stops playing by itself.
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: 'Sounds wrong' }).click();
  await expect(page.getByText('✗ Recording marked wrong')).toBeVisible();
  await expect(page.locator('.kn-flash-speak-wrong:visible').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('.kn-flash-speak-wrong:visible').first()).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { plays: number }).plays)).toBe(0);
  // Tapping it still plays it.
  await page.getByRole('button', { name: 'Play pronunciation' }).first().click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { plays: number }).plays))
    .toBe(1);
});

test('Sounds wrong asks for a re-record in the same tap, still shown at the next review', async ({
  page,
}) => {
  // The request itself is stood in for: a learner's request waits for an admin.
  await page.route('**/rest/v1/audio_requests**', (route) =>
    route.fulfill({ status: 201, body: '' }),
  );
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  await seedDue(page, 1);
  await giveAudio(page);
  await page.reload();
  await reviewRow(page).click();
  // One tap marks it wrong and asks for a re-record (decision 211).
  await page.getByRole('button', { name: 'Sounds wrong' }).click();
  await expect(page.getByText('✗ Recording marked wrong')).toBeVisible();
  // The request's state shows as text; the separate Re-record button is gone (decision 225).
  const sent = page.getByText('✗ Recording marked wrong · re-record requested');
  await expect(sent).toBeVisible();
  await expect(page.getByRole('button', { name: /Re-record/ })).toHaveCount(0);
  await page.reload();
  await expect(sent).toBeVisible();

  // Right after all: the request is withdrawn from the queue (decision 263).
  const withdrawn: string[] = [];
  await page.route('**/rest/v1/rpc/withdraw_rerecord', (route) => {
    withdrawn.push(route.request().postData() ?? '');
    return route.fulfill({ status: 200, contentType: 'application/json', body: '1' });
  });
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await page.getByRole('button', { name: 'Sounds right' }).click();
  await expect(page.getByText('✓ Recording confirmed')).toBeVisible();
  await expect(page.getByText(/re-record requested/i)).toHaveCount(0);
  await expect.poll(() => withdrawn.length).toBe(1);
  expect(withdrawn[0]).toContain('p_form');
});

test('A big overdue pile is spread over days, 100 a day (decision 291)', async ({ page }) => {
  await page.goto('/');
  await expect(reviewRow(page)).toContainText('Opens when you learn your first word');
  await seedDue(page, 130);
  await page.reload();
  // Today's share is the 100 waiting longest; the other 30 wait for tomorrow.
  await expect(reviewRow(page)).toContainText(
    /Round of 20 · about \d+ min · 100 waiting · 30 more over the next day/,
  );
  // Learn counts today's share only: five rounds don't make it suggest a round first.
  await page.goto('/learn/words');
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /reviews are waiting/ })).toHaveCount(0);
});
