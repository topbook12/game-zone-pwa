import { test, expect } from '@playwright/test'
import { seed, trackErrors, expectNoErrors, openGame, backToHub, CARD_ARIA } from './helpers'

/**
 * Phase 7 (v3 Day 61–70) robots — content & fairness:
 *  1. parking ships 60 levels (grid shows 60; level 41+ reachable)
 *  2. quiz shows difficulty tags while playing (150-question bank)
 *  3. leaderboard gains per-category chips + the Hall of Fame dialog
 *     (offline-safe: renders its empty state when /api/* is blacked out)
 *  4. profile swaps weekly crowns for monthly season badges
 */
test.describe('phase 7 — content & fairness', () => {
  test('parking has 60 graduated levels', async ({ page }) => {
    const finish = trackErrors(page)
    await seed(page, { premium: true })
    await openGame(page, CARD_ARIA.parking)

    const grid = page.getByRole('group', { name: 'Car Parking' })
    await grid.waitFor()
    // 60 level buttons, all in one grid (41-60 unlocked = never locked here:
    // fresh device starts at level 1, so 59 are locked — count is what matters)
    const cells = grid.locator('button')
    await expect(cells).toHaveCount(60)
    // stars counter reads the full pool: ⭐ 0/180
    await expect(page.getByText('0/180')).toBeVisible()
    // level 41 exists (the Phase 7 extension)
    await expect(grid.getByRole('button', { name: /Level 41/ })).toBeVisible()

    // parking's level-select back button reads "Back to hub" (aria-label)
    await page.getByRole('button', { name: 'Back to hub', exact: true }).click()
    await page.getByRole('heading', { name: 'Game Zone', level: 1 }).waitFor()
    expectNoErrors(finish, 'parking 60 levels')
  })

  test('quiz shows a difficulty tag on every question', async ({ page }) => {
    const finish = trackErrors(page)
    await seed(page)
    await openGame(page, CARD_ARIA.quiz)

    // the bank label now advertises the 150-question pool (select screen)
    await expect(page.getByText('150+')).toBeVisible()

    // enter the General category (first category card)
    await page.getByRole('button', { name: 'Play General quiz' }).click()
    const chip = page.getByTestId('quiz-difficulty')
    await expect(chip).toBeVisible()
    // tag is one of the three difficulties (EN)
    const text = await chip.textContent()
    expect(['Easy', 'Medium', 'Hard']).toContain(text?.trim())
    // quiz play view has no exit — assertions are done here; hub re-entry is
    // covered by the other robots
    expectNoErrors(finish, 'quiz difficulty tag')
  })

  test('leaderboard: category chips + Hall of Fame opens (offline-safe)', async ({ page }) => {
    const finish = trackErrors(page)
    await seed(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Open global leaderboard' }).click()

    // switch to the quiz tab → per-category chips appear
    await page.getByRole('tab', { name: 'Brain Quiz' }).click()
    const chips = page.getByTestId('quiz-cat-chips')
    await expect(chips).toBeVisible()
    await expect(chips.getByRole('button', { name: 'All', exact: true })).toBeVisible()
    await expect(chips.getByRole('button', { name: /Bangladesh GK/ })).toBeVisible()
    // pick a category — the dialog must not crash (API blacked out = cached/empty list)
    const bdChip = chips.getByRole('button', { name: /Bangladesh GK/ })
    await bdChip.click()
    await expect(bdChip).toHaveAttribute('aria-pressed', 'true')

    // Hall of Fame opens on top and survives the API blackout
    await page.getByRole('button', { name: /Hall of Fame/ }).click()
    await expect(page.getByRole('heading', { name: 'Hall of Fame' })).toBeVisible()
    await expect(
      page.getByText('No season winners yet — finish top-3 this month to make history!')
    ).toBeVisible()
    await page.keyboard.press('Escape')

    await page.keyboard.press('Escape')
    expectNoErrors(finish, 'leaderboard hof')
  })

  test('profile shows season badges instead of weekly crowns', async ({ page }) => {
    const finish = trackErrors(page)
    await seed(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Open player profile' }).click()

    // stat card + section exist; no weekly-crown copy remains
    await expect(page.getByText('Season badges').first()).toBeVisible()
    await expect(
      page.getByText('Finish top-3 in a monthly season to earn a badge 🏅')
    ).toBeVisible()
    await expect(page.getByText('This week’s crowns')).toHaveCount(0)

    await page.keyboard.press('Escape')
    expectNoErrors(finish, 'profile season badges')
  })
})
