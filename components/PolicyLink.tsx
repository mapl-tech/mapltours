'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import LegalModal from '@/components/checkout/LegalModal'

/**
 * Above the tour details dialog (zIndex 2200, components/TourDetailsSheet) and below the trip notice (2300).
 * LegalModal's own layers (1000 and 1001) are pinned by consent-wiring.spec and shared with the checkout, so the
 * popup is lifted here instead: this wrapper makes a stacking context at this level, and LegalModal's two layers
 * order themselves inside it.
 */
export const POLICY_LAYER = 2250

/**
 * "Full policy", under a tour's price on the reel and in the tour's details: the cancellation policy opens in place,
 * as it does at checkout (LegalModal, led by the plain-language answer), never as /terms in a new tab. A guest
 * choosing a tour who leaves the page to read a policy has left the tour.
 *
 * - A button, not a link: it opens a dialog, so it says so (aria-haspopup) and has no address to open in a tab.
 * - Portaled to <body>. The reel's right panel and the details dialog are scroll and stacking contexts of their own;
 *   rendered in place, a fixed popup would sit inside them.
 * - Escape, Tab and focus come from LegalModal's focus trap, which stacks: Escape closes the popup alone (the details
 *   dialog stays open under it), and focus goes back to this button.
 * - A click inside the popup never reaches what it was opened from (the reel's handlers, the details dialog's scrim).
 */
export default function PolicyLink({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        style={{
          background: 'none', border: 'none', padding: 0, margin: 0, appearance: 'none', WebkitAppearance: 'none',
          font: 'inherit', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', textAlign: 'inherit',
          ...style,
        }}
      >
        {children}
      </button>
      {open && createPortal(
        <div style={{ position: 'relative', zIndex: POLICY_LAYER }} onClick={(e) => e.stopPropagation()}>
          <LegalModal kind="terms" answer="cancellation" onClose={() => setOpen(false)} />
        </div>,
        document.body,
      )}
    </>
  )
}
