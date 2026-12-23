/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

const STORY_ID = '0b8f4f7e-6a1d-4c39-9f0e-5d2a3c4b5e61';

/** 8 kHz: a tone 0–1 s, a pause, a tone 1.5–2.5 s, a pause, a tone 3–4 s: three sentences. */
function storyWav(): Buffer {
  const rate = 8000;
  const n = 4 * rate;
  const out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + n * 2, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    if (t < 1 || (t >= 1.5 && t < 2.5) || t >= 3)
      out.writeInt16LE(Math.round(15000 * Math.sin((2 * Math.PI * 300 * i) / rate)), 44 + i * 2);
  }
  return out;
}

async function putStory(page: Page) {
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['stories'], 'readwrite');
          tx.objectStore('stories').put({
            id,
            title: 'Umwana',
            title_en: 'The child',
            // Lengths 10, 40 and 10: by length the splits would be far from the pauses.
            sentences: [
              { rw: 'Ndi umwana', en: 'I am a child.', audio_path: null },
              {
                rw: 'Umwana arakina mu rugo hamwe na mama we.',
                en: 'The child plays.',
                audio_path: null,
              },
              { rw: 'Ni byiza.', en: 'It is good.', audio_path: null },
            ],
            glossary: [],
            questions: [],
            settings: {},
            coverage: 80,
            source: 'ai:test',
            audio_path: '/test-audio/story.wav',
            audio_source: 'ai:test',
            status: 'ai_draft',
            reads: 0,
            last_read_at: null,
            next_due_at: null,
            retired: false,
            feedback: null,
            feedback_note: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: new Date().toISOString(),
            dirty: 0,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    STORY_ID,
  );
}

const savedSplits = (page: Page) =>
  page.evaluate(
    (id) =>
      new Promise<number[] | null>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('stories').objectStore('stories').get(id);
          get.onsuccess = () => resolve((get.result as { splits?: number[] }).splits ?? null);
        };
      }),
    STORY_ID,
  );

test('Debug mode moves where a story’s recording splits into sentences, onto its pauses', async ({
  page,
}) => {
  await page.route('**/test-audio/story.wav', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: storyWav() }),
  );
  await page.goto('/');
  await putStory(page);
  await page.goto(`/stories/${STORY_ID}`);
  await expect(page.getByRole('button', { name: 'Play the story' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Adjust where the sentences split' })).toHaveCount(
    0,
  );

  await page.evaluate(() => localStorage.setItem('kinyarwanda.debug', '1'));
  await page.reload();
  await page.getByRole('button', { name: 'Adjust where the sentences split' }).click();
  const editor = page.getByRole('region', { name: 'Where the sentences split' });
  const lines = editor.locator('.split-sentences li');
  // By length: 10, 40 and 10 letters (with spaces) of 4 s.
  await expect(lines.nth(0)).toContainText(/0\.00–0\.6\d s/);
  // A split moves by a tenth of a second (decisions 263 and 266).
  const before = (await lines.nth(0).innerText()).match(/–(\d\.\d\d) s/)![1]!;
  await editor.getByRole('button', { name: 'Move the split after sentence 1 0.1 s later' }).click();
  await expect(lines.nth(0)).toContainText(`–${(Number(before) + 0.1).toFixed(2)} s`);
  // The waveform moves right above the sentence whose split is moved (decision 317).
  await expect(lines.nth(0).locator('canvas')).toBeVisible();
  await expect(editor.locator('canvas')).toHaveCount(1);
  await editor
    .getByRole('button', { name: 'Move the split after sentence 1 0.1 s earlier' })
    .click();
  await expect(lines.nth(0)).toContainText(`–${before} s`);
  await editor.getByRole('button', { name: 'Find pauses' }).click();
  await expect(lines.nth(0)).toContainText(/0\.00–1\.2\d s/);
  await expect(lines.nth(1)).toContainText(/1\.2\d–2\.7\d s/);
  await expect(lines.nth(2)).toContainText(/2\.7\d–4\.00 s/);
  await expect(editor.getByRole('button', { name: 'Play sentence 2' })).toBeVisible();
  await editor.getByRole('button', { name: 'Save the splits' }).click();
  await expect(editor).toHaveCount(0);
  const splits = await savedSplits(page);
  expect(splits).toHaveLength(2);
  expect(splits![0]).toBeCloseTo(1.25 / 4, 1);
  expect(splits![1]).toBeCloseTo(2.75 / 4, 1);

  // They stay: opening the editor again starts from them.
  await page.reload();
  await page.getByRole('button', { name: 'Adjust where the sentences split' }).click();
  await expect(lines.nth(1)).toContainText(/1\.2\d–2\.7\d s/);
});
