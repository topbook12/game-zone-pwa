import { test, expect, type Route } from '@playwright/test'
import { APP_VERSION } from '../src/lib/app-version'
import { seed } from './helpers'

/**
 * Phase 6 robots — observability.
 *
 * The hub robots (01–09) already prove the app never logs console errors;
 * these robots prove the observability plumbing works:
 *   1. uncaught errors + unhandled rejections + Web Vitals reach /api/log
 *      (intercepted here — hermetic like every other spec)
 *   2. the secret /owner dashboard renders live API data
 *   3. the /owner key gate behaves when the API is down / rejects the key
 */

/** Fulfill /api/log (registered AFTER seed's abort) and record payloads. */
async function interceptLog(page: import('@playwright/test').Page): Promise<Record<string, unknown>[]> {
  const payloads: Record<string, unknown>[] = []
  await page.route('**/api/log', (route: Route) => {
    const data = route.request().postDataJSON() as Record<string, unknown> | null
    if (data) payloads.push(data)
    return route.fulfill({ status: 204 })
  })
  return payloads
}

test.describe('observability', () => {
  // Deterministic interception: an ACTIVE service worker re-routes app fetches
  // (and beacons) through itself, which page.route cannot see — so the robots
  // block SW registration and observe the raw network, like the other specs.
  test.use({ serviceWorkers: 'block' })

  test('mobile: uncaught error, unhandled rejection and Web Vitals all reach /api/log', async ({
    page,
  }) => {
    await seed(page)
    const payloads = await interceptLog(page)

    await page.goto('/')
    await page.getByRole('heading', { name: 'Game Zone', level: 1 }).waitFor()

    // Robot-driven crashes — exactly what a real player's phone would emit.
    // Three spaced attempts: under parallel-suite CPU load the dev overlay can
    // swallow a single dispatch; the pipeline itself is what we assert.
    for (const name of ['robot-boom-uncaught-1', 'robot-boom-uncaught-2', 'robot-boom-uncaught-3']) {
      await page.evaluate((n) => {
        setTimeout(() => {
          throw new Error(n)
        }, 10)
      }, name)
      await page.waitForTimeout(2_600)
    }
    await page.evaluate(() => {
      setTimeout(() => {
        void Promise.reject(new Error('robot-boom-rejection'))
      }, 10)
    })

    // Errors arrive (kind 'error', real message, page + version metadata).
    await expect
      .poll(
        () =>
          payloads.some(
            (p) => p.kind === 'error' && String(p.message).includes('robot-boom-uncaught')
          ),
        { timeout: 15_000 }
      )
      .toBe(true)
    await expect
      .poll(
        () =>
          payloads.some((p) => p.kind === 'error' && String(p.message).includes('robot-boom-rejection')),
        { timeout: 15_000 }
      )
      .toBe(true)

    // Vitals flow on page load (TTFB/FCP/CLS/LCP are one-shot senders).
    await expect.poll(() => payloads.some((p) => p.kind === 'vitals'), { timeout: 15_000 }).toBe(true)

    const sample = payloads.find((p) => p.kind === 'error')
    expect(sample).toBeTruthy()
    expect(String(sample?.page)).toBe('/')
    expect(String(sample?.version)).toBe(APP_VERSION)
    expect(['low', 'mid', 'high']).toContain(String(sample?.device))

    // The crash must NOT have taken the hub down.
    await expect(page.getByRole('heading', { name: 'Game Zone', level: 1 })).toBeVisible()
  })

  test('mobile: /owner dashboard renders live status data', async ({ page }) => {
    await seed(page)
    // Mocked owner API (registered AFTER seed → wins over the abort).
    await page.route('**/api/owner/status**', (route: Route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          version: APP_VERSION,
          dbUp: true,
          ts: Date.now(),
          counts: {
            scores: 42,
            referrals: 3,
            pushSubs: 5,
            ownerSubs: 1,
            coinEvents: 120,
            cloudSaves: 2,
            premiumDevices: 2,
            clientLogs: 30,
            errors24h: 1,
            errors7d: 4,
            subs24h: 0,
            plays24h: 6,
            plays7d: 31,
          },
          errors: [
            {
              id: 1,
              message: 'robot mock error',
              value: null,
              rating: null,
              detail: 'Error: robot mock error\n    at robot',
              page: '/',
              device: 'low',
              version: APP_VERSION,
              session: 'abc123',
              at: Date.now() - 60_000,
            },
          ],
          vitals: [
            { id: 2, message: 'LCP', value: 1200, rating: 'good', detail: null, page: '/', device: 'mid', version: APP_VERSION, session: 'abc123', at: Date.now() },
            { id: 3, message: 'LCP', value: 5200, rating: 'poor', detail: null, page: '/', device: 'low', version: APP_VERSION, session: 'def456', at: Date.now() },
          ],
          queue: [
            { id: 4, message: 'score flush failed', value: null, rating: null, detail: '{"remaining":1}', page: '/', device: 'low', version: APP_VERSION, session: 'ghi789', at: Date.now() },
          ],
          uptime: [
            { ok: true, detail: null, at: Date.now() - 3_600_000 },
            { ok: false, detail: 'SELECT 1 timed out', at: Date.now() - 90_000_000 },
          ],
        }),
      })
    )
    await page.route('**/api/version', (route: Route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: APP_VERSION }) })
    )

    // ?key= unlocks and is stripped from the URL bar
    await page.goto('/owner?key=robot-secret')
    await expect(page).toHaveURL(/\/owner$/)

    await expect(page.getByRole('heading', { name: 'Owner Console', level: 1 })).toBeVisible()
    await expect(page.getByTestId('db-badge')).toContainText('DB up')
    await expect(page.getByTestId('stat-plays24h')).toContainText('6')
    await expect(page.getByTestId('stat-owner-devices')).toContainText('1')
    await expect(page.getByText('robot mock error', { exact: true })).toBeVisible()

    // Errors section with expandable stack detail
    await page.getByText('detail').first().click()
    await expect(page.getByText(/at robot/)).toBeVisible()

    // Vitals aggregation: 2 LCP samples, median/p75, 1 poor
    await expect(page.getByTestId('vitals-rows').getByText('LCP')).toBeVisible()
    await expect(page.getByTestId('vitals-rows').locator('tr')).toHaveCount(1)
    await expect(page.getByTestId('uptime-rows').getByText(/^healthy/)).toBeVisible()
    await expect(page.getByTestId('uptime-rows').getByText(/unhealthy — SELECT 1 timed out/)).toBeVisible()

    // Sync-queue health section
    await expect(page.getByText('score flush failed')).toBeVisible()
  })

  test('desktop: key gate survives API-down and wrong keys', async ({ page }) => {
    await seed(page) // every /api/* aborted — API is "down"

    // No key → gate screen (the secret path is worthless without the key)
    await page.goto('/owner')
    await expect(page.getByRole('heading', { name: 'Owner Console', level: 1 })).toBeVisible()
    await expect(page.getByLabel('Owner key')).toBeVisible()

    // Key entered but API down → honest network-error state, no crash
    await page.getByLabel('Owner key').fill('robot-key')
    await page.getByRole('button', { name: 'Unlock' }).click()
    await expect(page.getByText(/Owner API unreachable/)).toBeVisible()

    // Wrong key → 401 → gate returns with an explicit message
    await page.route('**/api/owner/status**', (route: Route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'unauthorized' }) })
    )
    await page.getByRole('button', { name: 'Refresh' }).click()
    await expect(page.getByText('Wrong key — try again.')).toBeVisible()
    await expect(page.getByLabel('Owner key')).toBeVisible()
  })
})
