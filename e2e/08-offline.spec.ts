import { test, expect } from '@playwright/test'
import { seed, trackErrors, expectNoErrors, CARD_ARIA } from './helpers'

/**
 * Airplane-mode certification (Phase 4, Day 38–40).
 *
 * A real player's first session happens online (chunks land in the SW
 * runtime cache); every session after that must survive full offline:
 * reload, the whole game catalog, the leaderboard and the profile.
 */

const OFFLINE_TIMEOUT = 30_000

async function waitSwControlled(page: import('@playwright/test').Page) {
  await page.waitForFunction(
    () => navigator.serviceWorker.controller !== null,
    null,
    { timeout: 20_000 }
  )
}

test.describe('offline completeness', () => {
  /* Dev chunks ship `Cache-Control: no-store` (HMR correctness), so the SW
   * — rightly — never caches them. Certification is therefore only valid
   * against the production build, which is exactly what CI tests. */
  test.skip(!process.env.CI, 'airplane-mode certification runs against the production build (CI only)')

  test('online warm-up → airplane mode → full catalog still playable', async ({
    page,
    context,
  }) => {
    const errs = trackErrors(page)
    await seed(page, { premium: true })

    /* ---------- warm pass (online): cache the shell + every game chunk ---------- */
    await page.goto('/')
    await waitSwControlled(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Game Zone' })).toBeVisible()

    // racing
    await page.getByRole('button', { name: CARD_ARIA.racing }).first().click()
    await page.getByRole('button', { name: 'START RACE' }).waitFor()
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    // quiz
    await page.getByRole('button', { name: CARD_ARIA.quiz }).first().click()
    await page.getByRole('button', { name: 'Play General quiz' }).waitFor()
    await page.getByRole('button', { name: 'Back to hub' }).last().click()

    // 2048
    await page.getByRole('button', { name: CARD_ARIA.g2048 }).first().click()
    await page.getByRole('button', { name: 'NEW GAME' }).waitFor()
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    // snake
    await page.getByRole('button', { name: CARD_ARIA.snake }).first().click()
    await page.getByRole('button', { name: 'START', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    // parking (VIP-seeded)
    await page.getByRole('button', { name: CARD_ARIA.parking }).first().click()
    await page.getByRole('button', { name: 'Level 1', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Back to hub' }).first().click()

    // leaderboard dialog chunk + graceful empty state with APIs blacked out
    await page.getByRole('button', { name: 'Open global leaderboard' }).click()
    await expect(page.getByRole('dialog').first()).toBeVisible({ timeout: 15_000 })
    await page.keyboard.press('Escape')

    /* ---------- airplane mode ---------- */
    await context.setOffline(true)
    await page.reload()
    await waitSwControlled(page)

    await expect(page.getByRole('heading', { level: 1, name: 'Game Zone' })).toBeVisible({
      timeout: OFFLINE_TIMEOUT,
    })

    // offline racing
    await page.getByRole('button', { name: CARD_ARIA.racing }).first().click()
    await page.getByRole('button', { name: 'START RACE' }).waitFor({ timeout: OFFLINE_TIMEOUT })
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    // offline quiz
    await page.getByRole('button', { name: CARD_ARIA.quiz }).first().click()
    await page.getByRole('button', { name: 'Play General quiz' }).waitFor({ timeout: OFFLINE_TIMEOUT })
    await page.getByRole('button', { name: 'Back to hub' }).last().click()

    // offline 2048
    await page.getByRole('button', { name: CARD_ARIA.g2048 }).first().click()
    await page.getByRole('button', { name: 'NEW GAME' }).waitFor({ timeout: OFFLINE_TIMEOUT })
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    // offline snake
    await page.getByRole('button', { name: CARD_ARIA.snake }).first().click()
    await page.getByRole('button', { name: 'START', exact: true }).waitFor({ timeout: OFFLINE_TIMEOUT })
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    // offline parking
    await page.getByRole('button', { name: CARD_ARIA.parking }).first().click()
    await page.getByRole('button', { name: 'Level 1', exact: true }).waitFor({ timeout: OFFLINE_TIMEOUT })
    await page.getByRole('button', { name: 'Back to hub' }).first().click()

    // offline leaderboard
    await page.getByRole('button', { name: 'Open global leaderboard' }).click()
    await expect(page.getByRole('dialog').first()).toBeVisible({ timeout: OFFLINE_TIMEOUT })
    await page.keyboard.press('Escape')

    await context.setOffline(false)

    expectNoErrors(errs, 'airplane mode')
  })
})
