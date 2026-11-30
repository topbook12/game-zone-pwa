/**
 * Secret-path owner admin page — Phase 6 (Day 51–60).
 *
 * Never linked from the hub, noindex, key-gated (OWNER_KEY via /api/owner).
 * The path itself is deliberately unlisted; the dashboard renders only
 * after the key unlocks the API.
 */
import type { Metadata } from 'next'
import { OwnerDashboard } from '@/components/owner-dashboard'

export const metadata: Metadata = {
  title: 'Owner Console',
  robots: { index: false, follow: false, nocache: true },
}

export default function OwnerPage() {
  return <OwnerDashboard />
}
