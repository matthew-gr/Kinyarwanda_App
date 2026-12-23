import { expect, test } from '@playwright/test';

// Dialogs (decision 308): build one from new phrases, see what's missing, practise it.
test('Dialogs: build a dialog, see its gaps, practise it, and start one from a conversation', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('No reviews due')).toBeVisible();
  await page.goto('/dialogs');
  await expect(page.getByText('No dialogs yet.')).toBeVisible();
  await page.getByLabel('New dialog').fill('Fish');
  await page.getByRole('button', { name: 'Start a dialog' }).click();

  const first = page.locator('[aria-label="They say (group 1)"]');
  await first.getByLabel('Add a line to They say (group 1)').fill('Ufite amafi meza?');
  await first.getByLabel('Its meaning in English').fill('Do you have good fish?');
  await first.getByRole('button', { name: 'Add as a new phrase' }).click();
  await expect(first.getByText('Ufite amafi meza?')).toBeVisible();
  await expect(page.getByRole('status', { name: 'Still missing' })).toContainText(
    'No answer yet for “Ufite amafi meza?”.',
  );

  await first.getByRole('button', { name: '+ I say below' }).click();
  const second = page.locator('[aria-label="I say (group 2)"]');
  await second.getByLabel('Add a line to I say (group 2)').fill('Yego, ndayafite.');
  await second.getByLabel('Its meaning in English').fill('Yes, I have them.');
  await second.getByRole('button', { name: 'Add as a new phrase' }).click();
  await expect(second.getByText('Yego, ndayafite.')).toBeVisible();
  await expect(first).toContainText('→ 2. I say: Yego, ndayafite.');
  await expect(page.getByRole('status', { name: 'Still missing' })).toHaveCount(0);

  // English only on demand (decision 310): a line shows its own when tapped, or all at once.
  await expect(second.getByText('Yes, I have them.')).toHaveCount(0);
  await second.getByRole('button', { name: 'Yego, ndayafite.', exact: true }).click();
  await expect(second.getByText('Yes, I have them.')).toBeVisible();
  await page.getByRole('button', { name: 'Show English' }).click();
  await expect(first.getByText('Do you have good fish?')).toBeVisible();
  await page.getByRole('button', { name: 'Hide English' }).click();

  // "I say": the learner goes on after the answer.
  await second.getByRole('button', { name: '+ I say below' }).click();
  const third = page.locator('[aria-label="I say (group 3)"]');
  await third.getByLabel('Add a line to I say (group 3)').fill('Ni meza cyane.');
  await third.getByLabel('Its meaning in English').fill('They are very good.');
  await third.getByRole('button', { name: 'Add as a new phrase' }).click();
  await expect(second).toContainText('→ 3. I say: Ni meza cyane.');

  // They can go on talking: a "They say" right after a "They say" (decision 321).
  await expect(first.getByRole('button', { name: '+ They say below' })).toBeVisible();

  // Practice plays them and takes my linked answer, without minding case or commas.
  await page.getByRole('button', { name: 'Practise this dialog' }).click();
  const turn = page.getByRole('region', { name: 'Their turn' });
  await expect(turn).toContainText('Ufite amafi meza?');
  await page.getByLabel('Your answer').fill('Oya');
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Not one of your answers here');
  await expect(turn.getByText('Do you have good fish?')).toHaveCount(0);
  await turn.getByRole('button', { name: 'Show English' }).click();
  await expect(turn).toContainText('Do you have good fish?');
  await page.getByLabel('Your answer').fill('yego ndayafite');
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your turn' })).toContainText('Yego, ndayafite.');
  await page.getByLabel('Your answer').fill('Ni meza cyane');
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  const done = page.getByRole('region', { name: 'Dialog done' });
  await expect(done).toContainText('1 of 2 answered at once');
  await done.getByRole('button', { name: 'Back to the dialog' }).click();

  // The new phrases are my own words now, to learn too.
  await page.getByRole('button', { name: 'Back to Dialogs' }).click();
  await expect(page.getByRole('list', { name: 'Your dialogs' })).toContainText('Fish');
  // Find whether a phrase is in a dialog (decision 321).
  await page.getByLabel('Find a phrase in your dialogs').fill('ndayafite');
  await expect(page.getByRole('list', { name: 'Dialogs with it' })).toContainText(
    '2. Yego, ndayafite. (Yes, I have them.)',
  );
  await page.getByLabel('Find a phrase in your dialogs').fill('ndashaka inka');
  await expect(page.getByText('In none of your dialogs.')).toBeVisible();
  await page.getByLabel('Find a phrase in your dialogs').fill('');
  await page.getByRole('button', { name: 'Make a dialog from it' }).click();
  await expect(page.locator('.dialog-group').first()).toContainText('They say');
  await expect(page.getByRole('status', { name: 'Still missing' })).toHaveCount(0);
  await page.goto('/words');
  await expect(page.getByRole('list', { name: 'Your words' })).toContainText('Ufite amafi meza?');
});
