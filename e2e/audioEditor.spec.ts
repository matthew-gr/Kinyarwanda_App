/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { signInAsAdmin } from './helpers.ts';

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

/** 2 s at 8 kHz: two tones (words) with a pause between, as a WAV file. */
function twoWordWav(): Buffer {
  const rate = 8000;
  const n = 2 * rate;
  const out = toneWav().subarray(0, 44 + n * 2);
  out.writeUInt32LE(36 + n * 2, 4);
  out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const on = (t > 0.2 && t < 0.8) || (t > 1.1 && t < 1.7);
    out.writeInt16LE(
      on ? Math.round(20000 * Math.sin((2 * Math.PI * 440 * i) / rate)) : 0,
      44 + i * 2,
    );
  }
  return out;
}

test('An admin reviews a whole batch: one cut fixes two words, then marks them', async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto('/');
  // The course is in place before it is changed.
  await expect(page.getByText('No reviews due')).toBeVisible();
  // umuntu and umugabo, both cut from one take.
  const ids = await page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['items', 'item_forms'], 'readwrite');
          const items = tx.objectStore('items').getAll();
          const forms = tx.objectStore('item_forms').getAll();
          const out: string[] = [];
          tx.oncomplete = () => resolve(out);
          tx.onerror = () => reject(tx.error);
          forms.onsuccess = () => {
            for (const [base, clip] of [
              ['umuntu', 'a'],
              ['umugabo', 'b'],
            ] as const) {
              const item = (items.result as { id: string; base: string }[]).find(
                (i) => i.base === base,
              )!;
              const form = (forms.result as { id: string; item_id: string; text: string }[]).find(
                (f) => f.item_id === item.id && f.text === base,
              )!;
              out.push(form.id);
              tx.objectStore('item_forms').put({ ...form, audio_path: `/test-audio/${clip}.wav` });
            }
          };
        };
      }),
  );
  const take = 'http://localhost/test-audio/take.wav';
  await page.route('**/test-audio/*.wav', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: twoWordWav() }),
  );
  await page.route('**/rest/v1/audio_clips?**', (route) => {
    const url = decodeURIComponent(route.request().url());
    const body = url.includes('take_path=eq.')
      ? [
          { form_id: ids[0], path: '/test-audio/a.wav', take_start: 0.15, take_end: 0.7 },
          { form_id: ids[1], path: '/test-audio/b.wav', take_start: 1.0, take_end: 1.75 },
        ]
      : [
          {
            take_path: take,
            take_start: 0.15,
            form_id: ids[0],
            created_at: '2026-12-21T10:00:00Z',
            path: '/test-audio/a.wav',
          },
          {
            take_path: take,
            take_start: 1.0,
            form_id: ids[1],
            created_at: '2026-12-21T10:00:00Z',
            path: '/test-audio/b.wav',
          },
        ];
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  const saved: string[] = [];
  const queued: string[] = [];
  await page.route('**/rest/v1/audio_edits**', (route) => {
    if (route.request().method() === 'POST') saved.push(route.request().postData() ?? '');
    return route.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/storage/v1/object/audio/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"audio/x"}' }),
  );
  await page.route('**/rest/v1/item_forms?**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.route('**/rest/v1/rpc/withdraw_rerecord', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '0' }),
  );
  await page.route('**/rest/v1/audio_requests**', (route) => {
    queued.push(route.request().method());
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ id: 'r1' }]),
    });
  });
  await page.route('**/functions/v1/generate-audio', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"waiting":1,"batch":15}',
    }),
  );

  await page.goto('/audio');
  await page.getByRole('button', { name: 'Review whole batches' }).click();
  const batches = page.getByRole('list', { name: 'Batches' });
  await expect(batches).toContainText('umuntu, umugabo');
  // Not every word marked right yet: highlighted (decision 319).
  await expect(batches.getByRole('listitem').first()).toContainText('2 to review');
  await batches.getByRole('button', { name: 'Review' }).click();
  const words = page.getByRole('list', { name: 'Words in the batch' });
  await expect(words.getByRole('listitem')).toHaveCount(2);
  // umuntu's end was cut early: moved later past umugabo's start, it pushes that start along.
  for (let i = 0; i < 8; i++)
    await page.getByRole('button', { name: 'umuntu end: 0.05 s later' }).click();
  await expect(words.getByRole('listitem').nth(0)).toContainText('End 1.10 s');
  await expect(words.getByRole('listitem').nth(0)).toContainText('cut moved');
  await expect(words.getByRole('listitem').nth(1)).toContainText('cut moved');
  await page.getByRole('button', { name: 'umuntu: ✓ Right' }).click();
  await page.getByRole('button', { name: 'umugabo: ✗ Re-record' }).click();
  // The waveform sits in the word being edited; a word marked right keeps its cut, and stops
  // the next word's start (decision 317).
  await expect(words.getByRole('listitem').nth(0).locator('canvas')).toBeVisible();
  await words
    .getByRole('listitem')
    .nth(1)
    .getByRole('button', { name: /^umugabo/ })
    .first()
    .click();
  await expect(words.getByRole('listitem').nth(1).locator('canvas')).toBeVisible();
  await expect(words.getByRole('listitem').nth(0).locator('canvas')).toHaveCount(0);
  for (let i = 0; i < 10; i++)
    await page.getByRole('button', { name: 'umugabo start: 0.05 s earlier' }).click();
  await expect(words.getByRole('listitem').nth(1)).toContainText('Start 1.10 s');
  await words
    .getByRole('listitem')
    .nth(0)
    .getByRole('button', { name: /^umuntu/ })
    .first()
    .click();
  await expect(words.getByRole('listitem').nth(0)).toContainText('End 1.10 s');
  await page.getByRole('button', { name: 'Save 2 cuts and 2 marks' }).click();
  // umugabo is re-recorded rather than cut: one cut saved, one queued.
  await expect(page.getByRole('status')).toContainText(
    'Saved: 1 cut, 1 marked right, 1 queued for re-recording.',
  );
  expect(saved).toHaveLength(1);
  expect(saved[0]).toContain('"cut_from":"take"');
  expect(queued.length).toBeGreaterThan(0);
  const checks = await page.evaluate(() => localStorage.getItem('kinyarwanda.audio-checks'));
  expect(JSON.parse(checks!)).toEqual({ [ids[0]!]: 'ok', [ids[1]!]: 'wrong' });
  // Every word marked: the batch no longer asks for review (decision 320).
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(batches.getByRole('listitem').first()).not.toContainText('to review');
  await expect(batches.getByRole('listitem').first()).toContainText('1 ✗, 1 ✓');
});

test('Recordings marked wrong are listed newest first (decision 319)', async ({ page }) => {
  await page.goto('/profile');
  await page.getByLabel(/Debug mode/).check();
  // Two recorded forms, marked wrong a day apart: the older one first in storage.
  const ids = await page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('kinyarwanda');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('item_forms', 'readwrite');
          const forms = tx.objectStore('item_forms').getAll();
          const ids: string[] = [];
          forms.onsuccess = () => {
            for (const f of forms.result as { id: string; text: string }[])
              if ((f.text === 'umuntu' || f.text === 'amazi') && ids.length < 2) {
                ids.push(f.id);
                tx.objectStore('item_forms').put({ ...f, audio_path: '/test-audio/x.wav' });
              }
          };
          tx.oncomplete = () => resolve(ids);
        };
      }),
  );
  expect(ids).toHaveLength(2);
  await page.evaluate(([a, b]) => {
    localStorage.setItem(
      'kinyarwanda.audio-checks',
      JSON.stringify({ [a!]: 'wrong', [b!]: 'wrong' }),
    );
    localStorage.setItem('kinyarwanda.audio-checks-at', JSON.stringify({ [a!]: 1000, [b!]: 2000 }));
  }, ids);
  await page.goto('/audio');
  const rows = page.getByRole('list', { name: 'Recordings' }).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  const second = await page.evaluate(
    (id) =>
      new Promise<string>((resolve) => {
        const open = indexedDB.open('kinyarwanda');
        open.onsuccess = () => {
          const f = open.result.transaction('item_forms').objectStore('item_forms').get(id);
          f.onsuccess = () => resolve((f.result as { text: string }).text);
        };
      }),
    ids[1]!,
  );
  await expect(rows.first()).toContainText(second);
});

test('Batches of your own words are reviewed and cut on this device (decision 322)', async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.route('**/rest/v1/audio_clips?**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.route('**/rest/v1/audio_edits**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  await page.goto('/');
  await expect(page.getByText('No reviews due')).toBeVisible();
  // Two own words and the take Pindo said them in, as a recording run leaves them.
  const take = twoWordWav().toString('base64');
  await page.evaluate(
    (b64) =>
      new Promise<void>((resolve, reject) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const open = indexedDB.open('kinyarwanda');
        open.onsuccess = () => {
          const tx = open.result.transaction(['my_words', 'my_word_takes'], 'readwrite');
          const now = new Date().toISOString();
          const words = [
            ['w1', 'f1', 'igiti cyanjye', 'my tree', 'p/audio/1.wav', 0.15, 0.7],
            ['w2', 'f2', 'inzu yanjye', 'my house', 'p/audio/2.wav', 1.0, 1.75],
          ] as const;
          for (const [id, form, rw, en, audio] of words)
            tx.objectStore('my_words').put({
              id,
              form_id: form,
              rw,
              en,
              tags: [],
              audio_path: audio,
              created_at: now,
              updated_at: now,
              deleted: false,
              dirty: 0,
            });
          tx.objectStore('my_word_takes').put({
            id: 't1',
            created_at: now,
            take: new Blob([bytes], { type: 'audio/wav' }),
            words: words.map(([id, form, , , audio, start, end]) => ({
              word_id: id,
              form_id: form,
              start,
              end,
              audio_path: audio,
            })),
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    take,
  );

  await page.goto('/audio');
  await page.getByRole('button', { name: 'Review whole batches' }).click();
  const batches = page.getByRole('list', { name: 'Batches' });
  const row = batches.getByRole('listitem').filter({ hasText: 'Your words' });
  await expect(row).toContainText('igiti cyanjye, inzu yanjye');
  await expect(row).toContainText('2 to review');
  await row.getByRole('button', { name: 'Review' }).click();
  const words = page.getByRole('list', { name: 'Words in the batch' });
  await expect(words.getByRole('listitem')).toHaveCount(2);
  // Glued, the next word's start moves too; it is marked to record again, so not cut.
  await page.getByRole('button', { name: 'igiti cyanjye end: 0.05 s later' }).click();
  await page.getByRole('button', { name: 'igiti cyanjye: ✓ Right' }).click();
  await page.getByRole('button', { name: 'inzu yanjye: ✗ Re-record' }).click();
  await page.getByRole('button', { name: 'Save 2 cuts and 2 marks' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Saved: 1 cut, 1 marked right, 1 to record again with your next words.',
  );
  // The cut is the word's recording now, and still comes from the take.
  const after = await page.evaluate(
    () =>
      new Promise<{ audio: string; take: { audio_path: string; end: number }[] }>((resolve) => {
        const open = indexedDB.open('kinyarwanda');
        open.onsuccess = () => {
          const tx = open.result.transaction(['my_words', 'my_word_takes']);
          const w = tx.objectStore('my_words').get('w1');
          const t = tx.objectStore('my_word_takes').get('t1');
          tx.oncomplete = () =>
            resolve({ audio: w.result.audio_path as string, take: t.result.words });
        };
      }),
  );
  expect(after.audio).not.toBe('p/audio/1.wav');
  expect(after.take[0]!.audio_path).toBe(after.audio);
  expect(after.take[0]!.end).toBeCloseTo(0.75);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(row).not.toContainText('to review');
});
