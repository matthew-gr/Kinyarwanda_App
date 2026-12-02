import { expect, test, type Page } from '@playwright/test';

// These tests go straight on after a miss; typing the example is tested in typeExample.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.type-example', '0'));
});

/** Puts the course words with these dictionary forms in Review, due since yesterday. */
async function seedDue(page: Page, bases: string[], dueIds?: string[]): Promise<void> {
  await page.evaluate(
    ({ bases, dueIds }) =>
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
            const later = new Date(Date.now() + 30 * 864e5).toISOString();
            for (const w of items.result as { id: string; base: string; kind: string }[]) {
              if (w.kind !== 'word' || !bases.includes(w.base)) continue;
              tx.objectStore('review_items').put({
                item_id: w.id,
                stage: 4,
                recheck_step: 0,
                due_at: !dueIds || dueIds.includes(w.base) ? past : later,
                created_at: past,
                updated_at: past,
                last_form_id: null,
              });
            }
          };
        };
      }),
    { bases, dueIds },
  );
}

test('A noun’s back shows its class prefix in colour, its family, and memory hints', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  // Swahili hints on (decision 211).
  await page.goto('/profile');
  await page.getByRole('checkbox', { name: 'Swahili' }).check();
  // umuntu is due; ubuntu, of its family, is learned. ahantu shares the stem by chance only.
  await seedDue(page, ['umuntu', 'ubuntu', 'ahantu'], ['umuntu']);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();

  const prefix = page.locator('.kn-flash-back .word-prefix');
  await expect(prefix).toHaveClass(/nc-c1/);
  await expect(prefix).toHaveText(/^(umu|aba)$/);
  await page.getByRole('button', { name: 'Stem ntu: words that share it' }).click();
  const panel = page.locator('.stem-panel');
  await expect(panel).toContainText('Stem -ntu-');
  await expect(panel).toContainText(/is the prefix of noun class [12]: people/);
  // How it is built, and where it comes from (decision 225).
  await expect(panel).toContainText('How it’s built');
  await expect(panel).toContainText('the old Bantu word for person');
  await expect(panel.getByRole('listitem').first()).toContainText(/^ubuntu: .* ✓ learned/);
  // ahantu shares the stem by chance: not family, but a word not to confuse it with.
  const family = panel.locator('ul').first();
  await expect(family).not.toContainText('ahantu');
  await expect(panel).toContainText('Don’t confuse with');
  await expect(panel).toContainText('ahantu: place');
  // And a memory bridge for the stem (decision 219).
  await expect(panel).toContainText(
    'umu-ntu: Ubuntu says a person (umu-ntu) is a person through other people.',
  );
  await expect(panel).toContainText('Swahili mtu');
  // The same panel opens from About this word, and closes again.
  await page.getByRole('button', { name: '💡 About this word' }).click();
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: '💡 About this word' }).click();
  await expect(panel).toContainText('Same family');

  // A miss keeps the card on screen with its notes open, until Next (decision 219).
  await page.getByRole('button', { name: '💡 About this word' }).click();
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: /I didn't/ }).click();
  await expect(page.getByText('Missed. Have a look, then go on.')).toBeVisible();
  await expect(panel).toContainText(
    'umu-ntu: Ubuntu says a person (umu-ntu) is a person through other people.',
  );
  // The word it was mixed up with, found by its English, is marked (decision 223)…
  // A family word can be marked as mixed up too (decision 241).
  await expect(panel.getByRole('button', { name: 'I mixed up umuntu and ubuntu' })).toBeVisible();
  // Folded to one line until opened (decision 225).
  await expect(panel.getByRole('searchbox')).toBeHidden();
  await panel.getByText(/^Don’t confuse with ahantu/).click();
  await panel.getByRole('searchbox', { name: 'Mixed it up with another word?' }).fill('salt');
  await panel.getByRole('button', { name: 'I mixed up umuntu and umunyu' }).first().click();
  await expect(panel).toContainText('mixed up, in Sound Pairs');
  // One mix-up a card: the other words lose their button, the family's too (decision 241).
  await expect(panel.getByRole('button', { name: /^I mixed up/ })).toHaveCount(0);
  // Only the word chosen stays in the lists (decision 226).
  for (const list of await panel.locator('.look-alikes').all()) {
    await expect(list).not.toContainText('ahantu');
    await expect(list).toContainText('umunyu');
  }
  // The learner's own bridge stands in for the app's, until they remove it (decision 224).
  // Typed key by key: a space in a text box mustn't move on to the next card.
  await panel
    .getByRole('textbox', { name: 'Your own bridge' })
    .pressSequentially('A man is a person.');
  await expect(page.getByText('Missed. Have a look, then go on.')).toBeVisible();
  await panel.getByRole('button', { name: 'Save bridge' }).click();
  await expect(panel).toContainText('Your bridge: A man is a person.');
  await expect(panel).not.toContainText('umu-ntu: Ubuntu says');
  await expect(panel).toContainText('Swahili mtu');
  await panel.getByRole('button', { name: 'Remove it' }).click();
  await expect(panel).toContainText(
    'umu-ntu: Ubuntu says a person (umu-ntu) is a person through other people.',
  );
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Missed. Have a look, then go on.')).toHaveCount(0);

  // … and Sound Pairs opens with that pair, though fewer than five pairs are learned.
  await page.goto('/drills/pairs');
  await page.getByRole('button', { name: 'Start' }).click();
  const options = page.getByRole('group', { name: 'Words' }).getByRole('button');
  await expect(options).toHaveCount(2);
  // In the form the card showed, umuntu or abantu (decision 250).
  const texts = (await options.allTextContents()).map((t) => t.trim());
  expect(texts).toContain('umunyu');
  expect(texts.filter((t) => t !== 'umunyu')[0]).toMatch(/^(umuntu|abantu)$/);
});

test('A mix-up can name the other word’s form, and Sound Pairs asks about that form', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await seedDue(page, ['umuntu'], ['umuntu']);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  const panel = page.locator('.stem-panel');
  await panel.getByText(/^Don’t confuse with/).click();
  await panel.getByRole('searchbox', { name: 'Mixed it up with another word?' }).fill('child');
  await panel
    .getByRole('button', { name: /^I mixed up \S+ and umwana$/ })
    .first()
    .click();
  // Which form: singular or plural (decision 250).
  const forms = panel.getByRole('group', { name: 'Which form did you mix it up with?' });
  // Singular before plural (decision 254).
  await expect(forms.getByRole('button')).toHaveText(['umwana (singular)', 'abana (plural)']);
  await forms.getByRole('button', { name: /^abana \(plural\)$/ }).click();
  await expect(forms.getByRole('button', { name: /^abana/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Next', exact: true }).click();

  await page.goto('/drills/pairs');
  await page.getByRole('button', { name: 'Start' }).click();
  const options = page.getByRole('group', { name: 'Words' }).getByRole('button');
  await expect(options).toHaveCount(2);
  expect((await options.allTextContents()).map((t) => t.trim())).toContain('abana');
});

test('The changelog opens at the top', async ({ page }) => {
  await page.goto('/profile');
  await page.getByRole('link', { name: 'What’s new' }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'What’s new' }).click();
  await expect(page.getByRole('heading', { name: /^Version / }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('A round ends on its finish screen after a bridge is written for the last word', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toContainText(
    'Opens when you learn your first word',
  );
  await seedDue(page, ['umuntu', 'inzu'], ['umuntu', 'inzu']);
  await page.goto('/review');
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I knew it/ }).click();
  await page.getByRole('button', { name: /Tap to reveal meaning/ }).click();
  await page.getByRole('button', { name: /I didn't/ }).click();
  await page.getByRole('textbox', { name: 'Your own bridge' }).pressSequentially('My own one');
  await page.getByRole('button', { name: 'Save bridge' }).click();
  await page.keyboard.press(' ');
  await expect(page.getByRole('heading', { name: 'Round done' })).toBeVisible();
});
