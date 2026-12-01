import { expect, test } from '@playwright/test';

test('A walk through Nyamirambo: greet, talk by the rules, and write a missing reply', async ({
  page,
}) => {
  await page.goto('/walk');
  await page.getByLabel('When do you go out today?').fill('15:00');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(page.getByText('S1, facing west')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Conversation' })).toHaveCount(0);

  // On to S2, three minutes later: a man on the left greets for the afternoon.
  await page.getByRole('button', { name: 'Walk on to S2' }).click();
  await expect(page.getByLabel('Walk time 15:03')).toBeVisible();
  const talk = page.getByRole('region', { name: 'Conversation' });
  await expect(talk).toContainText('Mwiriwe.');
  await expect(page.getByText('A man sits on your left.')).toBeVisible();
  await expect(talk.getByText('Turn to them to answer.')).toBeVisible();

  // Turn to him and answer; the rules fit with leeway.
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect(page.getByText('A man sits in front of you.')).toBeVisible();
  await expect(page.getByText('Prompt for Gemini, to add the people to this photo')).toBeVisible();
  const say = page.getByRole('textbox', { name: 'What you say' });
  await say.fill('mwiriwe neza!');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(talk).toContainText('Mwiriwe neza! Amakuru?');

  // No rule fits: the clock stops while the reply is written, and the rule is kept.
  await say.fill('Ndashaka amazi');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(page.getByText('clock stopped', { exact: false })).toBeVisible();
  await page.getByLabel(/No rule yet for “Ndashaka amazi”/).fill('Amazi ari hano.');
  await page.getByRole('button', { name: 'Save the reply' }).click();
  await expect(talk).toContainText('Amazi ari hano.');
  await expect(page.getByText('clock stopped', { exact: false })).toHaveCount(0);
  await say.fill('ndashaka amazi');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(talk.getByText('Amazi ari hano.')).toHaveCount(2);
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/walk.png`, fullPage: true });

  // Walking on ends the conversation; two men greet at the corner.
  await page.getByRole('button', { name: 'Turn right' }).click();
  await page.getByRole('button', { name: 'Walk on to SW' }).click();
  await expect(page.getByText('Two men sit in front of you.')).toBeVisible();
  await expect(talk).not.toContainText('Amazi ari hano.');
  await page.getByRole('button', { name: 'Go home' }).click();
  await expect(page.getByText('2 stops walked, 1 conversation, 1 new rule.')).toBeVisible();

  // The new rule is in the list, beside the drafts.
  await page.getByRole('button', { name: 'Your rules' }).click();
  const rules = page.getByRole('list', { name: 'Rules' });
  await expect(rules).toContainText('Ndashaka amazi → Amazi ari hano.');
  await expect(rules).toContainText('Mwiriwe → Mwiriwe neza! Amakuru?');
  await page.getByRole('button', { name: 'Remove Ndashaka amazi' }).click();
  await expect(rules).not.toContainText('Ndashaka amazi');
});
