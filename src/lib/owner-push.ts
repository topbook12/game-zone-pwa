/**
 * Owner push sender — Phase 6 (Day 51–60).
 *
 * Sends Web Push ONLY to subscriptions flagged owner = 1 (the owner's own
 * device(s), registered through the admin page with the OWNER_KEY).
 * Expired endpoints (404/410) are cleaned up as a side effect — same
 * hygiene the daily reminder cron already does.
 */
import { sendNotification, setVapidDetails } from 'web-push'
import { getTurso } from '@/lib/turso'

export interface PushResult {
  sent: number
  removed: number
  owners: number
}

/** Idempotent migration for the owner flag (memoized per instance). */
let schemaReady: Promise<void> | null = null

function ensureOwnerColumn(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      try {
        await getTurso().execute(`ALTER TABLE push_subs ADD COLUMN owner INTEGER DEFAULT 0`)
      } catch {
        /* column already there */
      }
    })()
    schemaReady.catch(() => {
      schemaReady = null
    })
  }
  return schemaReady
}

/** Push a JSON payload {title, body, url} to every owner device. */
export async function sendOwnerPush(payload: {
  title: string
  body: string
  url?: string
  tag?: string
}): Promise<PushResult> {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) {
    return { sent: 0, removed: 0, owners: 0 }
  }
  setVapidDetails('mailto:game-zone@example.com', publicKey, privateKey)

  await ensureOwnerColumn()

  const rs = await getTurso().execute(
    `SELECT endpoint, p256dh, auth FROM push_subs WHERE owner = 1`
  )
  const result: PushResult = { sent: 0, removed: 0, owners: rs.rows.length }
  const body = JSON.stringify(payload)

  for (const row of rs.rows) {
    try {
      await sendNotification(
        {
          endpoint: String(row.endpoint),
          keys: { p256dh: String(row.p256dh), auth: String(row.auth) },
        },
        body
      )
      result.sent += 1
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: number }).statusCode)
          : 0
      if (status === 404 || status === 410) {
        try {
          await getTurso().execute({
            sql: `DELETE FROM push_subs WHERE endpoint = ?`,
            args: [String(row.endpoint)],
          })
          result.removed += 1
        } catch {
          /* ignore */
        }
      }
    }
  }
  return result
}
