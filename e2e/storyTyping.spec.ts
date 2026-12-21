import { expect, test, type Page } from '@playwright/test';

const STORY_ID = '5e0c2c4e-6c43-4a8e-9a39-1d2b7a3f0261';

/** A story never read, with its recording, as the server would have written it. */
async function putStory(page: Page, reads = 0, audio: string | null = '/test-audio/story.wav') {
  await page.evaluate(
    ([id, reads, audio]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['stories'], 'readwrite');
          const now = new Date().toISOString();
          tx.objectStore('stories').put({
            id,
            title: 'Umwana n’imbwa',
            title_en: 'The child and the dog',
            sentences: [
              { rw: 'Umwana arakina mu rugo.', en: 'The child plays at home.', audio_path: null },
              { rw: 'Imbwa irasinziriye.', en: 'The dog is asleep.', audio_path: null },
            ],
            glossary: [],
            questions: [],
            settings: { share: 70 },
            coverage: 72,
            source: 'ai:test',
            audio_source: 'ai:test',
            audio_path: audio,
            splits: null,
            status: 'ai_draft',
            reads,
            last_read_at: null,
            next_due_at: null,
            retired: false,
            feedback: null,
            feedback_note: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: now,
            dirty: 0,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    [STORY_ID, reads, audio] as const,
  );
}

test('A new story is typed line by line, first as heard, then in English (decision 261)', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);

  // The text and English are hidden until typed.
  await expect(page.getByText('Umwana arakina mu rugo.')).toHaveCount(0);
  // So is hearing the English after each line (decision 268).
  await expect(page.getByLabel('Play the story with each line in English after it')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show English' })).toHaveCount(0);
  await expect(page.getByText('0 of 2 lines done.')).toBeVisible();

  // Each line plays once a try (decision 270): after one play, not again until a try.
  const play2 = page.getByRole('button', { name: 'Play sentence 2' });
  await play2.click();
  await expect(play2).toBeDisabled();
  // And looks it: struck through, 0× (decision 272).
  await expect(play2).toHaveClass(/is-used/);
  await expect(play2).toContainText('0×');
  await expect(page.getByRole('button', { name: 'Play the story' })).toBeDisabled();

  // Line 2 first: any order. One word wrong locks the others.
  const line2 = page.getByRole('textbox', { name: 'Line 2: what you hear' });
  await line2.fill('imbwa irasinzira');
  await line2.press('Enter');
  // The word nearly right keeps its right letters, a blank for each missing (decision 264).
  await expect(page.getByLabel('Line 2: what you hear: the words so far')).toHaveText(
    /^Imbwairasinzir___$/,
  );
  await expect(page.getByText('1 of 2 words right · 2 tries left')).toBeVisible();
  await expect(play2).toBeEnabled();
  await line2.fill('irasinziriye');
  await line2.press('Enter');
  // The cursor goes on to the line's English (decision 274).
  await expect(page.getByRole('textbox', { name: 'Line 2 in English' })).toBeFocused();
  // Done: green where right at once, between where right on the second try.
  const result2 = page.locator('.story-text > li').nth(1).locator('.dictation-result').first();
  await expect(result2).toHaveText('Imbwairasinziriye.');
  await expect(result2.locator('.dictation-t2')).toHaveText(['i', 'y', 'e']);
  // While its English is typed, the word right at once is blurred (decision 278).
  await expect(result2.locator('.dictation-blur')).toHaveText(['Imbwa']);

  // Its English, before line 1 is heard. Three wrong tries show it.
  const en2 = page.getByRole('textbox', { name: 'Line 2 in English' });
  for (let i = 0; i < 3; i++) {
    await en2.fill('x');
    await en2.press('Enter');
  }
  // Then to the next open line, here back at line 1.
  await expect(page.getByRole('textbox', { name: 'Line 1: what you hear' })).toBeFocused();
  await expect(result2.locator('.dictation-blur')).toHaveCount(0);
  // And plays it, using this try's play (decision 277).
  await expect(page.getByRole('button', { name: 'Play sentence 1' })).toBeDisabled();
  // English is coloured word by word (decision 270): four words, red.
  await expect(page.locator('.story-text > li').nth(1).locator('.dictation-t0')).toHaveCount(4);
  await expect(page.getByText('1 of 2 lines done.')).toBeVisible();

  // Line 1, in one go, capitals and full stop aside; then its English.
  const line1 = page.getByRole('textbox', { name: 'Line 1: what you hear' });
  await line1.fill('umwana arakina mu rugo');
  await line1.press('Enter');
  const en1 = page.getByRole('textbox', { name: 'Line 1 in English' });
  await en1.fill('the child plays at home');
  await en1.press('Enter');

  // Its finish screen: the share right the first time, today's wall (decision 269).
  const finish = page.getByRole('region', { name: 'Story typed' });
  await expect(finish).toContainText(
    '50% right the first time (2 of 4, Kinyarwanda and English). 🏆 New record: most right the first time!',
  );
  await expect(finish).toContainText('Practise the lines not right, until every one is.');
  await finish.getByRole('button', { name: 'Close' }).click();

  // Done: the story reads as before, its English in view, coloured.
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await expect(page.locator('.story-en').first()).toHaveText('Thechildplaysathome.');
  await expect(page.getByRole('button', { name: 'Hide English' })).toBeVisible();
  // And so after a reload.
  await page.reload();
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);

  // Line 2 wasn't right at once: it is typed again, line 1 stays (decision 264).
  await page.getByRole('button', { name: 'Practise the 1 line not right the first time' }).click();
  await expect(page.getByRole('textbox', { name: 'Line 2: what you hear' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Line 1: what you hear' })).toHaveCount(0);
  // Its English waits for it, though English was on (decision 266).
  await expect(page.locator('.story-text > li').nth(1).locator('.story-en')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Line 2: what you hear' }).fill('Imbwa irasinziriye');
  await page.getByRole('textbox', { name: 'Line 2: what you hear' }).press('Enter');
  await page.getByRole('textbox', { name: 'Line 2 in English' }).fill('the dog is asleep');
  await page.getByRole('textbox', { name: 'Line 2 in English' }).press('Enter');
  await expect(page.getByRole('button', { name: /^↻ Practise/ })).toHaveCount(0);
  // A practice run counts only the lines practised, and doesn't raise "right the first time";
  // with every line right now, the time to all right is kept (decision 269).
  const practice = page.getByRole('region', { name: 'Practice done' });
  await expect(practice).toContainText('2 of 2 practised right at once.');
  await expect(practice).toContainText(
    'Every line right. Go back to Stories to see it on today’s wall.',
  );
  // One block for the story, once every line is right: its first run's share, and the runs it
  // took (decision 270).
  const wall = await page.evaluate(
    () =>
      (
        JSON.parse(localStorage.getItem('kinyarwanda.wall') ?? '{}') as {
          blocks?: { kind: string; done: number; known: number; runs?: number }[];
        }
      ).blocks ?? [],
  );
  expect(wall.filter((b) => b.kind === 'story').map((b) => [b.known, b.done, b.runs])).toEqual([
    [2, 4, 2],
  ]);
  // The story's records: the best share, and the time to all right at once.
  const records = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('kinyarwanda.storyRecords') ?? '{}') as Record<
        string,
        { bestShare: number; bestMs: number | null }
      >,
  );
  expect(records[STORY_ID]!.bestShare).toBe(0.5);
  expect(records[STORY_ID]!.bestMs).toBeGreaterThan(0);
  // On the overview: the wall with the story's block, and how it went (decision 270).
  await page.goto('/stories');
  const finished = page.getByRole('region', { name: /every line right$/ });
  await expect(finished.getByRole('group', { name: 'Today’s rounds' })).toBeVisible();
  await expect(
    finished.getByRole('button', {
      name: 'Story 1: 50% right the first time, all right after 2 runs',
    }),
  ).toBeVisible();
  await expect(finished).toContainText(
    /50% right the first time; all right after 2 runs, in \d+ s\./,
  );
  // Once: not on the next visit.
  await page.reload();
  await expect(page.getByRole('region', { name: /every line right$/ })).toHaveCount(0);
  await page.goto(`/stories/${STORY_ID}`);
  // And the whole story can be typed again.
  await page.getByRole('button', { name: '⌨️ Type it again' }).click();
  await expect(page.getByRole('textbox', { name: 'Line 1: what you hear' })).toBeVisible();
});

test('Typing a story can be skipped', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  await page.getByRole('button', { name: 'Show it all without typing' }).click();
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show English' })).toBeVisible();
});

test('A story read before can be typed too (decision 264)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page, 1);
  await page.goto(`/stories/${STORY_ID}`);
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await page.getByRole('button', { name: '⌨️ Type it: what you hear, then in English' }).click();
  await expect(page.getByText('Umwana arakina mu rugo.')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Line 1: what you hear' })).toBeVisible();
});

test('A recording that arrives while the story is open starts its typing at once (decision 266)', async ({
  page,
}) => {
  await page.route('**/functions/v1/generate-story', async (route) => {
    const body = route.request().postDataJSON() as { story_id: string };
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        story: {
          id: body.story_id,
          sentences: [
            { rw: 'Umwana arakina mu rugo.', en: 'The child plays at home.', audio_path: null },
            { rw: 'Imbwa irasinziriye.', en: 'The dog is asleep.', audio_path: null },
          ],
          audio_path: '/test-audio/story.wav',
          audio_source: 'ai:test',
          splits: null,
        },
      }),
    });
  });
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page, 0, null);
  await page.goto(`/stories/${STORY_ID}`);
  // No recording yet: it reads as before.
  await expect(page.getByText('Umwana arakina mu rugo.')).toBeVisible();
  await page.getByRole('button', { name: 'Play the story' }).click();
  await expect(page.getByRole('textbox', { name: 'Line 1: what you hear' })).toBeVisible();
  await expect(page.getByText('Umwana arakina mu rugo.')).toHaveCount(0);
});

test('A word typed with a letter too many is marked, and an apostrophe needn’t be typed (decision 266)', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  const line1 = page.getByRole('textbox', { name: 'Line 1: what you hear' });
  await line1.fill('umwana arakinaa mu rugo');
  await line1.press('Enter');
  await expect(page.locator('.dictation-extra')).toHaveCount(1);
  await expect(page.getByText('3 of 4 words right · 2 tries left')).toBeVisible();

  // Typed right: yellow now, and not blurred with the words right at once (decision 285).
  await line1.fill('arakina');
  await line1.press('Enter');
  const result1 = page.locator('.story-text > li').first().locator('.dictation-result').first();
  await expect(result1.locator('.dictation-extra-fixed')).toHaveText('arakina');
  await expect(result1.locator('.dictation-blur')).toHaveCount(3);
  await expect(result1.locator('.dictation-extra-fixed.dictation-blur')).toHaveCount(0);

  // Its English: one play a try, used as the cursor came in (decision 285).
  await expect(page.getByRole('textbox', { name: 'Line 1 in English' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Play sentence 1' })).toBeDisabled();
  const en1 = page.getByRole('textbox', { name: 'Line 1 in English' });
  await en1.fill('the kid');
  await en1.press('Enter');
  await expect(page.getByRole('button', { name: 'Play sentence 1' })).toBeEnabled();
  await en1.fill('the child plays at home');
  await en1.press('Enter');

  // Done: its words open their meanings, as in reading.
  await expect(result1.locator('button.story-word-btn')).toHaveCount(4);
  await expect(result1.locator('.dictation-blur')).toHaveCount(0);
});

test('English right within three tries, none red, doesn’t send a line back (decision 272)', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  const type = async (name: string, ...tries: string[]) => {
    const field = page.getByRole('textbox', { name });
    for (const t of tries) {
      await field.fill(t);
      await field.press('Enter');
    }
  };
  await type('Line 1: what you hear', 'umwana arakina mu rugo');
  // Another right translation first, then the stored one.
  await type('Line 1 in English', 'the kid plays in the house', 'child at home');
  await type('Line 2: what you hear', 'imbwa irasinziriye');
  await type('Line 2 in English', 'the dog is asleep');
  await expect(page.getByRole('region', { name: 'Story typed' })).toContainText(
    '100% right the first time',
  );
  await expect(page.getByRole('button', { name: /^↻ Practise/ })).toHaveCount(0);
});

test('English can be typed by voice where the browser hears it (decision 284)', async ({
  page,
}) => {
  // A stand-in for the browser's speech recognition: it "hears" the English at once.
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = '';
      interimResults = false;
      continuous = false;
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      start() {
        setTimeout(() => {
          this.onresult?.({ results: [[{ transcript: 'The dog is asleep' }]] });
          this.onend?.();
        }, 50);
      }
      stop() {
        this.onend?.();
      }
    }
    const w = window as unknown as { SpeechRecognition: unknown; webkitSpeechRecognition: unknown };
    w.SpeechRecognition = FakeRecognition;
    w.webkitSpeechRecognition = FakeRecognition;
  });
  await page.goto('/');
  await expect(page.locator('button.kn-practice', { hasText: 'Review' })).toBeVisible();
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);

  // No microphone on the Kinyarwanda: browsers don't hear it.
  await expect(page.getByRole('button', { name: /type by voice/ })).toHaveCount(0);
  const line2 = page.getByRole('textbox', { name: 'Line 2: what you hear' });
  await line2.fill('imbwa irasinziriye');
  await line2.press('Enter');
  await page.getByRole('button', { name: 'Line 2 in English: type by voice' }).click();
  await expect(page.getByRole('textbox', { name: 'Line 2 in English' })).toHaveValue(
    'The dog is asleep',
  );
  await page.getByRole('textbox', { name: 'Line 2 in English' }).press('Enter');
  await expect(page.getByText('1 of 2 lines done.')).toBeVisible();
});
