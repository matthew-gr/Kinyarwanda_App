import { expect, test, type Page } from '@playwright/test';

/** Says something to the person faced, and waits for their whole reply, word by word. */
async function say(page: Page, text: string, reply: string) {
  await page.getByRole('textbox', { name: 'What you say' }).fill(text);
  await page.getByRole('button', { name: 'Say it' }).click();
  // Whoever says it: a man (🧔🏾) or the seller (👩🏾).
  const escaped = reply.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await expect(page.locator('.walk-line-them').last()).toHaveText(new RegExp(` ${escaped}$`));
}

test('A walk through Nyamirambo: talk by the rules, get to know someone, and count it all', async ({
  page,
}) => {
  test.setTimeout(90_000);
  // Chance always 0: everyone takes up the spiritual, so the test knows what they say.
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.clock.install();
  await page.goto('/walk');
  await page.getByLabel('When do you go out today?').fill('15:00');
  await page.getByRole('button', { name: 'Go out' }).click();
  // Out of the house at S1, facing the street to the south.
  await expect(page.getByText('S1, facing south', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Your house is here, on the north side: face north to go in.'),
  ).toBeVisible();
  // Across the street, a woman sells fruit and vegetables, and greets.
  const talk = page.getByRole('region', { name: 'Conversation' });
  await expect(talk).toContainText('Mwiriwe.');
  await expect(page.getByText('A woman sells fruit and vegetables in front of you.')).toBeVisible();
  await say(page, 'Ufite iki?', 'Mfite avoka, amacunga, inyanya, imineke n’ibitunguru.');
  await say(page, 'Ndashaka avoka eshatu', 'Ngaho, avoka eshatu. Ni amafaranga 600.');
  await say(page, 'ndashaka amacunga atanu', 'Ngaho, amacunga atanu. Ni amafaranga 500.');
  await say(page, 'Byose ubishyire muri uyu mufuka', 'Ngaho, byose biri mu mufuka wawe.');
  await say(page, 'Ni angahe byose hamwe?', 'Byose hamwe ni amafaranga 1100.');
  await say(
    page,
    'Ufite ivunjisha ry’ibihumbi bitanu?',
    'Yego. Dore ivunjisha ryawe: amafaranga 3900.',
  );
  await say(page, 'Nimero yawe ya MoMo ni iyihe?', 'Ni 0788 123 456.');
  await page.getByRole('button', { name: 'Turn right' }).click();

  // On to S2, three minutes later: Habimana, on the left, greets for the afternoon.
  await page.getByRole('button', { name: 'Walk on to S2' }).click();
  // There at once, the clock three minutes on (decision 258).
  await expect(page.getByText('S2, facing west', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Walk time 15:03')).toBeVisible();
  await expect(talk).toContainText('Mwiriwe.');
  await expect(page.getByText('A man sits on your left.')).toBeVisible();
  await expect(talk.getByText('Turn to them to answer.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Give a tract' })).toBeDisabled();
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect(page.getByText('Prompt for Gemini, to add the people to this photo')).toBeVisible();

  // 💡 ideas of what to say to what was just heard.
  await page.getByRole('button', { name: 'Ideas for what to say' }).click();
  const ideas = page.getByRole('group', { name: 'Ideas' });
  await expect(ideas.getByRole('button')).toHaveCount(3);
  await ideas.getByRole('button', { name: 'Mwiriwe!' }).click();
  await expect(page.getByRole('textbox', { name: 'What you say' })).toHaveValue('Mwiriwe!');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(page.locator('.walk-line-them').last()).toHaveText('🧔🏾 Mwiriwe neza! Amakuru?');
  // Rules fit with leeway, and fill in who he is.
  await say(page, 'mwiriwe neza!', 'Mwiriwe neza! Amakuru?');
  // Saying something counts as practising the walk (decision 316).
  expect(
    await page.evaluate(() => localStorage.getItem('kinyarwanda.lastPractised') ?? ''),
  ).toContain('Nyamirambo Walk');
  await say(page, 'Witwa nde?', 'Nitwa Habimana. Nawe witwa nde?');
  await say(page, 'utuye he', 'Ntuye i Nyamirambo. Nawe?');
  await say(page, 'Ukora iki?', 'Ndi umucuruzi. Nawe ukora iki?');
  await say(page, 'Urubatse?', 'Yego, ndubatse.');
  await say(page, 'Ufite abana?', 'Mfite abana batatu.');
  // Asked again, he says it again.
  await say(page, 'Subiramo', 'Mfite abana batatu.');

  // Typed as if spoken: Backspace takes nothing away.
  const box = page.getByRole('textbox', { name: 'What you say' });
  await box.pressSequentially('Ndashaka amaz');
  await box.press('Backspace');
  await expect(box).toHaveValue('Ndashaka amaz');
  // No rule fits: the clock stops while the reply is written, and the rule is kept.
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(page.getByText('clock stopped', { exact: false })).toBeVisible();
  await page.getByLabel(/No rule yet for “Ndashaka amaz”/).fill('Amazi ari hano.');
  await page.getByRole('button', { name: 'Save the reply' }).click();
  await expect(talk).toContainText('Amazi ari hano.');
  await expect(page.getByText('clock stopped', { exact: false })).toHaveCount(0);

  // Spiritual talk, taken up; prayer; a purchase; a tract; the Bible.
  await say(page, 'Yesu agukunda', 'Koko? Mbwira byinshi kuri Yesu.');
  await say(page, 'Mana, mufashe', 'Amina. Urakoze cyane.');
  await page.getByRole('button', { name: 'Give a tract' }).click();
  await expect(page.locator('.walk-line-them').last()).toHaveText('🧔🏾 Murakoze! Nzarisoma.');
  await page.getByRole('button', { name: 'Open the Bible with them' }).click();
  await expect(page.getByText(/Open your own Bible now, Bibiliya Ijambo ry’Imana/)).toBeVisible();
  await page.getByLabel(/^Verse/).fill('Yohana 3:16');
  await page.getByLabel('What it says').fill('Kuko Imana yakunze abari mu isi cyane.');
  await page.getByRole('button', { name: 'Read it with them' }).click();
  await expect(talk).toContainText('📖 Yohana 3:16: Kuko Imana yakunze abari mu isi cyane.');
  await expect(page.locator('.walk-line-them').last()).toHaveText('🧔🏾 Ubwiriza ijambo ry’Imana?');

  // The notebook keeps a word to learn.
  await page.getByRole('button', { name: 'Take a note' }).click();
  await page.getByLabel('Word or phrase').fill('ubucuruzi');
  await page.getByLabel('Meaning').fill('trade, business');
  await page.getByRole('button', { name: 'Note it' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Noted ubucuruzi' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  // Quiet past his patience, he goes on with the next question of a first talk.
  await page.clock.fastForward(20_000);
  await expect(page.locator('.walk-line-them').last()).toHaveText('🧔🏾 Amakuru?');

  // Walking on ends the conversation; two men greet at the corner.
  await page.getByRole('button', { name: 'Turn right' }).click();
  await page.getByRole('button', { name: 'Walk on to SW' }).click();
  await expect(page.getByText('Two men sit in front of you.')).toBeVisible();
  await expect(talk).not.toContainText('Amazi ari hano.');
  // Home again: back to S1, and in through the door on the north side.
  await page.getByRole('button', { name: 'Turn around' }).click();
  await page.getByRole('button', { name: 'Walk on to S2' }).click();
  await page.getByRole('button', { name: 'Walk on to S1' }).click();
  await expect(page.getByRole('button', { name: '🏠 Go into the house' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Turn left' }).click();
  await page.getByRole('button', { name: '🏠 Go into the house' }).click();

  const summary = page.locator('.walk-summary');
  const row = (k: string) => summary.locator('div', { hasText: k }).locator('dd');
  await expect(row('Stops walked')).toHaveText('4');
  await expect(row('Conversations')).toHaveText('2');
  await expect(row('Locals you got to know')).toHaveText('1');
  await expect(row('Locals you prayed for')).toHaveText('1');
  await expect(row('Locals you witnessed Christ to')).toHaveText('1');
  await expect(row('Gospel shared or tract given')).toHaveText('1 time');
  await expect(row('Read the Bible with')).toHaveText('1 person');
  await expect(row('Bought')).toHaveText('3 avocados, 5 oranges');
  await expect(row('Words and phrases noted')).toHaveText('1');
  await expect(row('New rules')).toHaveText('1');
  await expect(row('Back home at')).toHaveText(/^15:\d\d$/);
  // Each conversation's score.
  await expect(page.locator('.walk-convos')).toContainText(/Mukamana: 7 lines said, 7 understood/);
  await expect(page.locator('.walk-convos')).toContainText(
    /Habimana: \d+ lines said, \d+ understood, 1 with an idea/,
  );
  await expect(row('Practising Kinyarwanda')).toHaveText(/^\d+ minutes?$/);

  // The new rule is in the list, beside the drafts.
  await page.getByRole('button', { name: 'Your rules' }).click();
  const rules = page.getByRole('list', { name: 'Rules' });
  await expect(rules).toContainText('Ndashaka amaz → Amazi ari hano.');
  await expect(rules).toContainText(
    'Mana, mufashe → Amina. Urakoze cyane. · spiritual → spiritual · prayed for them · draft',
  );
  await page.getByRole('button', { name: 'Remove Ndashaka amaz → Amazi ari hano.' }).click();
  await expect(rules).not.toContainText('Ndashaka amaz');
});

test('The walk’s photos and sounds are asked for only in debug mode on an admin’s device (decisions 256 to 259)', async ({
  page,
}) => {
  const asked: string[] = [];
  page.on('request', (r) => {
    if (/walk-(photos|sounds)/.test(r.url())) asked.push(r.url());
  });
  await page.addInitScript(() => localStorage.setItem('kinyarwanda.debug', '1'));
  await page.goto('/walk');
  await page.getByLabel('When do you go out today?').fill('09:00');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(page.getByText('S1, facing south', { exact: true })).toBeVisible();
  // Not signed in as an admin: the placeholder, and no photo asked for.
  await expect(page.getByRole('img', { name: 'Photo of S1, facing south' })).toBeVisible();
  await expect(page.locator('.walk-photo-img')).toHaveCount(0);
  await expect(page.locator('audio.walk-sound')).toHaveCount(0);
  // In debug mode the frame says why (decision 259).
  await expect(page.locator('.walk-photo-label')).toContainText(
    'no photo: not signed in as an admin on this device',
  );
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
});

test('In debug mode on an admin’s device, every direction has its photo, someone there or not (decision 259)', async ({
  page,
}) => {
  // A stand-in admin session: the server's answers are given here.
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, role: 'authenticated' })}.x`;
  const session = {
    access_token: jwt,
    refresh_token: 'r',
    expires_at: exp,
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'u1',
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: {},
    },
  };
  await page.addInitScript((s) => {
    localStorage.setItem('sb-ujrfelmkvqckurpkqyre-auth-token', JSON.stringify(s));
  }, session);
  const signed: string[] = [];
  await page.route('**/rest/v1/admins**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '[{"user_id":"u1"}]' }),
  );
  await page.route('**/storage/v1/object/sign/**', (r) => {
    const url = r.request().url();
    if (url.includes('token=t'))
      return r.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>',
      });
    const name = url.split('/').pop()!;
    signed.push(name);
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ signedURL: `/object/sign/walk-photos/${name}?token=t` }),
    });
  });

  // Debug mode off: no photo asked for.
  await page.goto('/walk');
  await page.getByLabel('When do you go out today?').fill('09:00');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(page.getByText('S1, facing south', { exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  expect(signed).toEqual([]);

  // On: each way at S1 and at S2, where the seller and Habimana sit on one side only.
  await page.evaluate(() => localStorage.setItem('kinyarwanda.debug', '1'));
  await page.reload();
  await page.getByLabel('When do you go out today?').fill('09:00');
  await page.getByRole('button', { name: 'Go out' }).click();
  for (const at of ['S1', 'S2']) {
    for (const facing of ['west', 'north', 'east', 'south']) {
      if (!(await page.getByText(`${at}, facing ${facing}`, { exact: true }).isVisible()))
        await page.getByRole('button', { name: 'Turn right' }).click();
      await expect(page.getByText(`${at}, facing ${facing}`, { exact: true })).toBeVisible();
      await expect(page.locator('.walk-photo-img')).toHaveAttribute(
        'src',
        new RegExp(`/walk-photos/${at}-${facing[0]!.toUpperCase()}\\.jpg`),
      );
      // Seen at the screen's width, someone there or not (decision 260).
      const box = (await page.locator('.walk-photo-img').boundingBox())!;
      expect(box.width).toBeGreaterThan(300);
    }
    if (at === 'S1') {
      await page.getByRole('button', { name: 'Turn right' }).click();
      await page.getByRole('button', { name: 'Walk on to S2' }).click();
    }
  }
});
