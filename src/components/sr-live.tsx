'use client'

/**
 * Screen-reader live region (Phase 5, Day 41–50).
 *
 * Games stream scores into the DOM every frame via refs — far too fast for
 * assistive tech. This visually-hidden `aria-live="polite"` region is the
 * calm channel: state-driven announcements ("Score 1,240. Time left 30
 * seconds.") land here and get read out at a human pace.
 *
 * `data-sr-live` also gives the E2E robots a stable selector to assert.
 */
export function SrLive({ message, assertive = false }: { message: string; assertive?: boolean }) {
  return (
    <div
      data-sr-live
      role="status"
      aria-live={assertive ? 'assertive' : 'polite'}
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  )
}
