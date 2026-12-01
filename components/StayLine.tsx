'use client'

import { isZonePriced, tourPrice, zonesSold, type Experience } from '@/lib/experiences'
import { AREA_TOWN, stayingLine, useAreaAsk } from '@/lib/stay-area'
import { useStayZone } from '@/lib/use-stay-zone'
import { useI18n } from '@/lib/i18n'

/**
 * Under the price of a tour priced by where we pick the guest up: which area
 * the price is for, with Change, or, before the guest has said, a way to see
 * their own price. Both open the "Where are you staying?" sheet without
 * adding anything. Nothing for a tour with one price everywhere.
 */
export default function StayLine({ exp, tone }: { exp: Experience; tone: 'dark' | 'light' }) {
  const zone = useStayZone()
  const open = useAreaAsk((s) => s.open)
  const { t, formatPrice } = useI18n()
  if (!isZonePriced(exp.pricing)) return null
  // Before the guest has said: the honest range, both ends (the headline's
  // "From" is the cheapest area), each the price for the party the unit names.
  const prices = zonesSold(exp.pricing).map((z) => tourPrice(exp.pricing, 1, z))
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  // Kept from the reel under it, as its other buttons are.
  const ask = (e: React.MouseEvent) => { e.stopPropagation(); open({ exp, from: 'change', then: null }) }
  return (
    <p className="stay-line" style={{ color: tone === 'dark' ? 'rgba(255,255,255,0.88)' : 'var(--text-secondary)' }}>
      {zone ? (
        <>
          <span>{t(stayingLine(zone))}</span>
          <span aria-hidden="true">·</span>
          <button type="button" className="stay-line-btn" onClick={ask} aria-label={`${t('Change')} ${t('where you are staying')} (${AREA_TOWN[zone]})`}>
            {t('Change')}
          </button>
        </>
      ) : (
        <>
          <span>{high > low ? `${formatPrice(low)} ${t('to')} ${formatPrice(high)} ${t('by where you stay')}` : t('Price by where you stay')}</span>
          <span aria-hidden="true">·</span>
          <button type="button" className="stay-line-btn" onClick={ask} aria-label={`${t('See your price')}: ${t('choose where you are staying')}`}>
            {t('See your price')}
          </button>
        </>
      )}
    </p>
  )
}
