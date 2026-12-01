import { expect, test } from '@playwright/test';
import { closeCallout, endActivation, rollDice } from './helpers';

test('play against the computer: it takes its own decisions and explains them', async ({ page }) => {
  // The computer now pauses while each of its cards is dealt, so a Round takes longer.
  test.setTimeout(240_000);
  await page.goto('/#play');
  await expect(page.getByTestId('mode')).toHaveValue('ai');
  await page.getByLabel('Seed').fill('4242');
  await page.getByTestId('terrain').selectOption('none');
  await page.getByTestId('roll-sides').click();
  await page.getByTestId('choose-p1').click();
  await page.getByTestId('start-battle').click();

  // Our Reinforcements; the computer (P2) does its own.
  await page.getByTestId('reinforce-P1').click();
  // Our own roll waits in the dice box for Roll; the computer's roll by themselves.
  await expect(page.getByTestId('roll-dice')).toBeVisible();
  await rollDice(page);
  await expect(page.getByTestId('log')).toContainText('AI: ', { timeout: 15_000 });
  await rollDice(page);
  await page.getByTestId('ai-next').click();
  await page.getByTestId('stack-P1').click();
  await page.getByTestId('supremacy-roll').click();
  // Whoever won chooses; if it was us, go first.
  const first = page.getByTestId('first-P1');
  if (await first.isVisible().catch(() => false)) await first.click();

  // Play our activations (march on 3″, else end) until the Round can be ended; the computer plays its own.
  for (let i = 0; i < 200; i++) {
    if (await page.getByTestId('end-round').isVisible()) break;
    await rollDice(page);
    if (await page.getByTestId('ai-next').isVisible().catch(() => false)) {
      await page.getByTestId('ai-next').click();
      continue;
    }
    await closeCallout(page);
    if (await page.getByTestId('draw-card').isVisible()) {
      await page.getByTestId('draw-card').click();
      await page.getByTestId('activate-drawn').first().click();
      if (await page.getByTestId('march-on').isVisible()) {
        await page.getByTestId('march-on').click();
        const files = page.getByLabel('Files');
        await files.selectOption((await files.locator('option').last().getAttribute('value'))!);
        await page.getByLabel('Along').fill(String(10 + i * 9));
        await page.getByTestId('move-text').fill('forward 3');
        await page.getByRole('button', { name: 'Set', exact: true }).click();
        await page.getByTestId('commit-move').click();
      }
      await endActivation(page);
      // Regression: the floating unit card must not collapse into an empty bar after an Activation.
      const card = page.getByTestId('unit-callout');
      if (await card.count()) expect((await card.locator('..').boundingBox())!.height).toBeGreaterThan(60);
    } else await page.waitForTimeout(400);
  }
  await page.getByTestId('end-round').click();
  await expect(page.getByTestId('log')).toContainText('Round 2 begins');
  await expect(page.getByTestId('log')).toContainText(/AI: .*(marches on|activates|draws)/);
});
