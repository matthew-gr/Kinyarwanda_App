import { expect, test } from '@playwright/test';

// Study times (decision 295): plan hours, colour them, keep a streak with hour freezes.
test('Study times: planned hours turn green, and a missed one is frozen', async ({ page }) => {
  // Thursday 17 December 2026, 9:20 local time.
  await page.clock.install({ time: new Date(2026, 11, 17, 9, 20) });
  await page.goto('/study');
  await expect(page.getByText(/^No study times yet/)).toBeVisible();

  // Monday to Friday are chosen to begin with.
  await page.getByLabel('From', { exact: true }).fill('09:00');
  await page.getByLabel('To', { exact: true }).fill('13:00');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const plan = page.getByRole('list', { name: 'Your study times' });
  await expect(plan).toContainText('Mon, Tue, Wed, Thu, Fri · 09:00–13:00');
  // The hour already running when the plan was made doesn't count.
  await expect(page.getByText('Next study time: today at 10:00', { exact: false })).toBeVisible();

  // In the 10 o'clock hour: ten minutes of learning, a tap at least once a minute.
  await page.clock.fastForward('45:00');
  await expect(page.getByText(/^Study time now, until 10:59/)).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.getByRole('heading', { name: 'How it works' }).click();
    await page.clock.fastForward('00:55');
  }
  await page.clock.fastForward('00:30');
  await expect(page.getByText(/green ✓/)).toBeVisible();
  await expect(page.getByText(/^Study streak: 1 hour/)).toBeVisible();

  // The 11 o'clock hour passes without practice: the freeze a plan starts with saves it.
  await page.clock.fastForward('02:00:00');
  const today = page.getByRole('list', { name: 'Today’s hours' });
  await expect(today).toContainText('10 minutes or more');
  await expect(today).toContainText('missed, saved by a freeze');
  await expect(page.getByText(/Study streak: 1 hour · ❄ 0 of 2 hour freezes/)).toBeVisible();

  // A calendar file, so the learner's own calendar reminds them.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to my calendar' }).click();
  expect((await download).suggestedFilename()).toBe('kinyarwanda-study-times.ics');

  // History's timeline shows the planned hours behind the stretches.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByRole('button', { name: 'History' }).click();
  // The streak is on History (decision 298), with today's goal: 10 minutes of 3 hours planned.
  await expect(page.getByText(/^1 hour · ❄ 0 of 2 hour freezes/)).toBeVisible();
  // The hour now moved from Home to History too (decision 300).
  await expect(page.getByText(/^Study time now, until 12:59/)).toBeVisible();
  await expect(page.getByText(/^Today’s goal: 10 min of 3 h learned/)).toBeVisible();
  const hours = page.getByRole('list', { name: 'Planned study hours' });
  await expect(hours).toContainText('10 minutes or more');
  await expect(hours).toContainText('missed, saved by a freeze');
  await expect(page.locator('.timeline-hour-green')).toHaveCount(1);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/study-timeline.png` });
});

// Decision 298: reaching the day's goal rolls a die for each green hour.
test('Study times: reaching the day’s goal rolls the green hours’ dice', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 17, 9, 50) });
  await page.goto('/study');
  // One block of a quarter of an hour: 15 minutes of learning reach the goal.
  await page.getByLabel('From', { exact: true }).fill('10:00');
  await page.getByLabel('To', { exact: true }).fill('10:15');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.clock.fastForward('10:30');
  // Started on time, then a tap at least once a minute until past the goal.
  for (let i = 0; i < 18; i++) {
    await page.getByRole('heading', { name: 'How it works' }).click();
    await page.clock.fastForward('00:55');
  }
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(
    page.getByText(/^Today’s goal reached: 1[5-9] min of 15 min\. 1 die rolled/),
  ).toBeVisible();
  const dice = page.getByRole('list', { name: 'Today’s dice' });
  await expect(dice.getByRole('listitem')).toHaveCount(1);
  await expect(dice.getByRole('listitem')).toHaveAccessibleName(/started on time/);
  await expect(page.getByText(/^Started on time ⏱ this week: 1 of 1 planned hour/)).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/study-dice.png` });
});

// Decision 305: a cut-off for each weekday, and today's plan stays once today has begun.
test('Study times: cut-offs, and changes wait for tomorrow once today has begun', async ({
  page,
}) => {
  // Thursday 17 December 2026, 8:00: before the first hour.
  await page.clock.install({ time: new Date(2026, 11, 17, 8, 0) });
  await page.goto('/study');
  await page.getByLabel('From', { exact: true }).fill('09:00');
  await page.getByLabel('To', { exact: true }).fill('13:00');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  // A cut-off before the day's last study time can't be saved.
  const thu = page.getByLabel('Thu cut-off');
  await thu.fill('12:00');
  await expect(page.getByRole('alert')).toContainText('can’t be before that day’s last study time');
  await expect(page.getByRole('button', { name: 'Save cut-offs' })).toBeDisabled();
  await thu.fill('21:30');
  await page.getByRole('button', { name: 'Save cut-offs' }).click();
  await expect(page.getByText(/your changes apply from tomorrow/)).toHaveCount(0);

  // At 9:05 today has begun: a change waits for tomorrow.
  await page.clock.fastForward('01:05:00');
  await page.reload();
  await page.getByLabel('Thu cut-off').fill('23:00');
  await page.getByRole('button', { name: 'Save cut-offs' }).click();
  await expect(page.getByText(/your changes apply from tomorrow/)).toBeVisible();
  // History's timeline runs from the first planned hour to today's cut-off.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.locator('.timeline-axis')).toHaveText('09:0012:0015:0018:0022:00');
});
