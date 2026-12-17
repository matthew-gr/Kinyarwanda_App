import { expect, test } from '@playwright/test';

// Study times (decision 295): plan hours, colour them, keep a streak with hour freezes.
test('Study times: planned hours turn green, a missed one is frozen, and a day off', async ({
  page,
}) => {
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

  // A day off, chosen in advance, and taken back.
  await page.getByRole('button', { name: 'Take the day off' }).click();
  const off = page.getByRole('list', { name: 'Your days off' });
  await expect(off).toContainText('Friday');
  await off.getByRole('button', { name: 'Take back' }).click();
  await expect(off).toHaveCount(0);

  // A calendar file, so the learner's own calendar reminds them.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to my calendar' }).click();
  expect((await download).suggestedFilename()).toBe('kinyarwanda-study-times.ics');

  // History's timeline shows the planned hours behind the stretches.
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByRole('button', { name: 'History' }).click();
  const hours = page.getByRole('list', { name: 'Planned study hours' });
  await expect(hours).toContainText('10 minutes or more');
  await expect(hours).toContainText('missed, saved by a freeze');
  await expect(page.locator('.timeline-hour-green')).toHaveCount(1);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/study-timeline.png` });
});
