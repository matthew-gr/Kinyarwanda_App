/// <reference lib="dom" />
import { expect, test } from '@playwright/test';

/** 3 s at 8 kHz: silence, a tone, silence, as a WAV file. */
function toneWav(): Buffer {
  const rate = 8000;
  const n = 3 * rate;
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
  for (let i = rate; i < 2 * rate; i++)
    out.writeInt16LE(Math.round(20000 * Math.sin((2 * Math.PI * 440 * i) / rate)), 44 + i * 2);
  return out;
}

test('Debug mode lists recordings by their marks and cuts one in the editor', async ({ page }) => {
  await page.route('**/test-audio/*.wav', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: toneWav() }),
  );
  // The clip's row, and the clips made just before and after it in its batch (decision 247).
  await page.route('**/rest/v1/audio_clips?**', (route) => {
    const url = route.request().url();
    const body = url.includes('path=eq.')
      ? [
          {
            created_at: '2026-11-26T21:29:13Z',
            source: 'ai:pindo',
            take_path: null,
            take_start: null,
            take_end: null,
          },
        ]
      : [
          {
            path: url.includes('created_at=gt.')
              ? '/test-audio/after.wav'
              : '/test-audio/before.wav',
          },
        ];
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  await page.goto('/profile');
  await expect(page.getByRole('link', { name: 'Fix recordings' })).toHaveCount(0);
  await page.getByLabel(/Debug mode/).check();

  // umuntu's recording, marked wrong on this device.
  const formId = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(
            ['items', 'item_forms', 'number_phrases'],
            'readwrite',
          );
          const numbers = tx.objectStore('number_phrases').getAll();
          numbers.onsuccess = () => {
            const n = (numbers.result as { text: string }[]).find((x) => x.text === 'rimwe')!;
            tx.objectStore('number_phrases').put({ ...n, audio_path: '/test-audio/clip.wav' });
          };
          const items = tx.objectStore('items').getAll();
          const forms = tx.objectStore('item_forms').getAll();
          let id = '';
          tx.oncomplete = () => resolve(id);
          tx.onerror = () => reject(tx.error);
          forms.onsuccess = () => {
            items.onsuccess = null;
            const item = (items.result as { id: string; base: string }[]).find(
              (i) => i.base === 'umuntu',
            )!;
            const form = (forms.result as { id: string; item_id: string; text: string }[]).find(
              (f) => f.item_id === item.id && f.text === 'umuntu',
            )!;
            id = form.id;
            tx.objectStore('item_forms').put({ ...form, audio_path: '/test-audio/clip.wav' });
          };
        };
      }),
  );
  await page.evaluate(
    (id) => localStorage.setItem('kinyarwanda.audio-checks', JSON.stringify({ [id]: 'wrong' })),
    formId,
  );

  await page.reload();
  await page.getByRole('link', { name: 'Fix recordings' }).click();
  await expect(page).toHaveURL(/\/audio$/);
  await expect(page.getByRole('button', { name: 'Marked wrong (1)' })).toBeVisible();
  const rows = page.getByRole('list', { name: 'Recordings' }).getByRole('listitem');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('✗');
  await expect(rows.first()).toContainText('umuntu');

  await page.getByRole('button', { name: 'Edit umuntu' }).click();
  const editor = page.getByRole('region', { name: 'Editing umuntu' });
  await expect(editor.getByText('Keeps 3.00 s of 3.00 s.')).toBeVisible();
  // Trim silence keeps the tone and a little around it.
  await editor.getByRole('button', { name: 'Trim silence' }).click();
  await expect(editor.getByText(/^Keeps 1\.[12]\d s of 3\.00 s\.$/)).toBeVisible();
  await expect(editor.getByText(/^Start 0\.9\d s$/)).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/audio-editor.png` });
  // Joined with the clips beside it, the word's own part marked, to take back what was cut off.
  await editor.getByRole('button', { name: 'With the clips beside it' }).click();
  // With a cut suggested from where the word's sound starts and ends, 60 ms either side
  // (decision 262): the tone runs 4 to 5 s of the joined 9 s.
  await expect(editor.getByText(/^Keeps 1\.1\d s of 9\.00 s\.$/)).toBeVisible();
  await expect(editor.getByText(/^Start 3\.9\d s$/)).toBeVisible();
  await expect(page.getByText(/A cut is suggested/)).toBeVisible();
  await editor.getByRole('button', { name: 'This clip' }).click();
  await expect(editor.getByText('Keeps 3.00 s of 3.00 s.')).toBeVisible();
  // A piece out of the middle (decision 292): the middle third to start with, then moved.
  await editor.getByRole('button', { name: 'Cut out a piece' }).click();
  await expect(
    editor.getByText('Keeps 2.00 s of 3.00 s, with 1.00 s cut out of the middle.'),
  ).toBeVisible();
  // Moved 0.05 s at a time (decision 304): from 2.00 s to 2.50 s.
  const later = editor.getByRole('button', { name: 'Piece out to: 0.05 s later' });
  for (let i = 0; i < 10; i++) await later.click();
  await expect(
    editor.getByText('Keeps 1.50 s of 3.00 s, with 1.50 s cut out of the middle.'),
  ).toBeVisible();
  await editor.getByRole('button', { name: 'Play the cut' }).click();
  await editor.getByRole('button', { name: 'Keep the middle' }).click();
  await expect(editor.getByText('Keeps 3.00 s of 3.00 s.')).toBeVisible();
  // The number drills' recordings are there too (decision 229).
  await page.getByRole('button', { name: 'Numbers (1)' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('rimwe');
  // Saving needs an admin account.
  await expect(editor.getByRole('button', { name: 'Save the cut' })).toBeDisabled();
  await expect(page.getByText('Saving a cut needs an admin account.')).toBeVisible();
  // Not an admin: no paid re-record from here.
  await expect(editor.getByRole('button', { name: 'Re-record instead' })).toHaveCount(0);

  // Admin's Cut it first opens the recording straight away (decision 286).
  await page.goto(`/audio?form=${formId}`);
  await expect(
    page.getByRole('region', { name: 'Editing umuntu' }).getByText('Keeps 3.00 s of 3.00 s.'),
  ).toBeVisible();
});
