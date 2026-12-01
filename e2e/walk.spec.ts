import { expect, test, type Page } from '@playwright/test';

/** Says something to the person faced, and waits for their whole reply, word by word. */
async function say(page: Page, text: string, reply: string) {
  await page.getByRole('textbox', { name: 'What you say' }).fill(text);
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(page.locator('.walk-line-them').last()).toHaveText(`🧔🏾 ${reply}`);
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
  await expect(page.getByText('S1, facing south')).toBeVisible();
  await expect(
    page.getByText('Your house is here, on the north side: face north to go in.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Turn right' }).click();
  await expect(page.getByRole('region', { name: 'Conversation' })).toHaveCount(0);

  // On to S2, three minutes later: Habimana, on the left, greets for the afternoon.
  await page.getByRole('button', { name: 'Walk on to S2' }).click();
  // Ten seconds on the way, the clock running fast.
  await expect(page.getByText('On the way to S2…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Turn left' })).toBeDisabled();
  await page.clock.fastForward(5_000);
  await expect(page.getByLabel(/^Walk time 15:0[12]$/)).toBeVisible();
  await page.clock.fastForward(5_500);
  await expect(page.getByLabel('Walk time 15:03')).toBeVisible();
  const talk = page.getByRole('region', { name: 'Conversation' });
  await expect(talk).toContainText('Mwiriwe.');
  await expect(page.getByText('A man sits on your left.')).toBeVisible();
  await expect(talk.getByText('Turn to them to answer.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Give a tract' })).toBeDisabled();
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect(page.getByText('Prompt for Gemini, to add the people to this photo')).toBeVisible();

  // Rules fit with leeway, and fill in who he is.
  await say(page, 'mwiriwe neza!', 'Mwiriwe neza! Amakuru?');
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
  await say(page, 'Ndashaka avoka eshatu', 'Ngaho. Ni amafaranga magana atatu.');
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
  await page.clock.fastForward(10_500);
  await expect(page.getByText('Two men sit in front of you.')).toBeVisible();
  await expect(talk).not.toContainText('Amazi ari hano.');
  // Home again: back to S1, and in through the door on the north side.
  await page.getByRole('button', { name: 'Turn around' }).click();
  await page.getByRole('button', { name: 'Walk on to S2' }).click();
  await page.clock.fastForward(10_500);
  await page.getByRole('button', { name: 'Walk on to S1' }).click();
  await page.clock.fastForward(10_500);
  await expect(page.getByRole('button', { name: '🏠 Go into the house' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Turn left' }).click();
  await page.getByRole('button', { name: '🏠 Go into the house' }).click();

  const summary = page.locator('.walk-summary');
  const row = (k: string) => summary.locator('div', { hasText: k }).locator('dd');
  await expect(row('Stops walked')).toHaveText('4');
  await expect(row('Conversations')).toHaveText('1');
  await expect(row('Locals you got to know')).toHaveText('1');
  await expect(row('Locals you prayed for')).toHaveText('1');
  await expect(row('Locals you witnessed Christ to')).toHaveText('1');
  await expect(row('Gospel shared or tract given')).toHaveText('1 time');
  await expect(row('Read the Bible with')).toHaveText('1 person');
  await expect(row('Bought')).toHaveText('3 avocados');
  await expect(row('Words and phrases noted')).toHaveText('1');
  await expect(row('New rules')).toHaveText('1');
  await expect(row('Back home at')).toHaveText(/^15:\d\d$/);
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
