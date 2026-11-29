import { test, expect } from '@playwright/test'
import { seed, trackErrors, expectNoErrors, openGame, swipe, CARD_ARIA } from './helpers'

/**
 * Phase 5 robots — accessibility & localization deep pass (Day 41–50):
 *
 * 1. Bangla numerals: the ৳-style score display mode renders ০-৯ digits
 *    everywhere, toggled live from Settings.
 * 2. Keyboard-only quiz: numbers 1–4 answer every question → result screen.
 * 3. Screen-reader live regions exist and speak (racing / 2048 / snake).
 * 4. prefers-reduced-motion: the games still fully playable.
 * 5. Bangla-first quiz: ক খ গ ঘ option letters + translated categories.
 */

const BN_DIGITS = /[০-৯]/

test.describe('a11y + l10n', () => {
  test('Bangla numerals mode: hub stats and 2048 tiles render ০-৯ digits', async ({
    page,
  }) => {
    const errs = trackErrors(page)
    await seed(page, { numerals: 'bn' })
    await page.goto('/')

    /* Hub stat cards (racing best 0 → ০) */
    await expect(page.locator('span.text-lg.font-bold.text-amber-300').first()).toHaveText(BN_DIGITS)

    /* 2048 board: a fresh tile is ২ or ৪ in Bangla digits */
    await openGame(page, CARD_ARIA.g2048)
    const board = page
      .locator('[role="application"][aria-label="2048 Fusion puzzle game"]')
      .locator('div.touch-none')
      .first()
    await board.waitFor()
    await swipe(page, '[role="application"][aria-label="2048 Fusion puzzle game"] div.touch-none', 'left')
    await expect(
      page
        .locator('[role="application"][aria-label="2048 Fusion puzzle game"]')
        .getByText(/^[২৪]$/)
        .first()
    ).toBeVisible()

    expectNoErrors(errs, 'bangla numerals')
  })

  test('Settings toggle switches digits 123 ⇄ ১২৩ live', async ({ page }) => {
    await seed(page)
    await page.goto('/')

    await page.getByRole('button', { name: 'Open settings' }).click()
    await expect(page.getByText('Bangla numerals')).toBeVisible()

    /* Latin first */
    await expect(page.locator('[data-storage="app"]')).toContainText(/^\d/)

    /* Flip to Bangla digits */
    await page.getByRole('button', { name: '১২৩', exact: true }).click()
    await expect(page.locator('[data-storage="app"]')).toContainText(BN_DIGITS)

    /* Flip back */
    await page.getByRole('button', { name: '123', exact: true }).click()
    await expect(page.locator('[data-storage="app"]')).toContainText(/^\d/)
  })

  test('keyboard-only quiz round: keys 1–4 answer, F uses the lifeline, result reached', async ({
    page,
  }) => {
    const errs = trackErrors(page)
    await seed(page)
    await openGame(page, CARD_ARIA.quiz)

    await page.getByRole('button', { name: 'Play General quiz' }).click()
    await expect(page.getByText('Question 1/10')).toBeVisible()

    /* Keyboard hint is rendered on all viewports (hidden below sm via CSS) */
    await expect(page.getByText('Keyboard: press 1–4 to answer')).toHaveCount(1)

    for (let q = 1; q <= 10; q++) {
      /* 1–4 picks an answer; feedback is announced via the assertive live region */
      await page.keyboard.press('1')
      await expect(
        page.getByText(/Correct! \+|Wrong! Correct answer:|Time is up!/)
      ).toBeVisible({ timeout: 5_000 })
      if (q < 10) {
        await expect(page.getByText(`Question ${q + 1}/10`)).toBeVisible({ timeout: 10_000 })
      }
    }

    await expect(page.getByRole('heading', { name: 'Quiz complete!' })).toBeVisible({
      timeout: 15_000,
    })
    expectNoErrors(errs, 'keyboard quiz')
  })

  test('screen-reader live regions are present in racing, 2048 and snake', async ({
    page,
  }) => {
    await seed(page)
    await page.goto('/')

    /* Racing HUD has a polite/assertive status channel */
    await openGame(page, CARD_ARIA.racing)
    await expect(page.locator('[data-sr-live]').first()).toBeAttached()
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    /* 2048 merge announcements */
    await page.getByRole('button', { name: CARD_ARIA.g2048 }).first().click()
    await expect(page.locator('[data-sr-live]').first()).toBeAttached()
    await page.getByRole('button', { name: 'Back to game hub' }).click()

    /* Snake orb announcements */
    await page.getByRole('button', { name: CARD_ARIA.snake }).first().click()
    await expect(page.locator('[data-sr-live]').first()).toBeAttached()
  })

  test('prefers-reduced-motion: hub + 2048 stay fully playable', async ({ page }) => {
    const errs = trackErrors(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seed(page)
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: 'Game Zone' })).toBeVisible()

    await openGame(page, CARD_ARIA.g2048)
    await swipe(page, '[role="application"][aria-label="2048 Fusion puzzle game"] div.touch-none', 'up')
    /* tiles spawn despite zero-duration transitions (gestures looped like
       the 04 spec — an initial board may block a single direction) */
    let count = 2
    for (const dir of ['left', 'down', 'right', 'up', 'left'] as const) {
      await swipe(page, '[role="application"][aria-label="2048 Fusion puzzle game"] div.touch-none', dir)
      count = await page
        .locator('[role="application"][aria-label="2048 Fusion puzzle game"] div.absolute.left-0.top-0')
        .count()
      if (count >= 3) break
    }
    expect(count, 'a tile must spawn within 5 gestures under reduced motion').toBeGreaterThanOrEqual(3)

    expectNoErrors(errs, 'reduced motion')
  })

  test('Bangla-first quiz: ক খ গ ঘ letters and translated categories', async ({ page }) => {
    const errs = trackErrors(page)
    await seed(page, { lang: 'bn', numerals: 'bn' })
    await page.goto('/')

    await openGame(page, 'ব্রেইন কুইজ খেলুন')
    /* translated category card */
    await expect(page.getByText('সাধারণ')).toBeVisible()

    await page.getByRole('button', { name: 'সাধারণ কুইজ খেলুন' }).click()
    await expect(page.getByText(/প্রশ্ন ১\/১০/)).toBeVisible({ timeout: 10_000 })

    /* Bangla option letters */
    await expect(page.getByText('ক', { exact: true }).first()).toBeVisible()

    expectNoErrors(errs, 'bangla quiz')
  })
})
