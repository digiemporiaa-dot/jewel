'use client';

import { useEffect, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import type { PublicTagConfig } from '@/lib/marketing/tags';
import {
  CONSENT_COOKIE,
  DEFAULT_BANNER_TEXT,
  readConsentCookie,
  writeConsentCookie,
  shouldShowBanner,
  type ConsentChoice,
} from '@/lib/marketing/consent';
import { useConsentChoice, useHydrated } from '@/lib/marketing/use-consent';
import { updateGoogleConsent } from '@/lib/marketing/events';

/**
 * Cookie-consent banner, in the store's own type and colours rather than a
 * generic grey bar. Accept / Decline only — no "manage preferences" maze, which
 * exists mostly to wear people down into accepting.
 *
 * The choice is kept in a first-party cookie for six months and can be changed
 * again from the footer link, so a decline is never a one-way door.
 */
export default function ConsentBanner({ config }: { config: PublicTagConfig }) {
  // Read through a store rather than an effect: a synchronous `setState` in an
  // effect renders twice, and the first of those renders is the one where the
  // visitor's decision is not yet known.
  const choice = useConsentChoice();
  const ready = useHydrated();
  const [reopened, setReopened] = useState(false);
  const pathname = usePathname() ?? '';
  const onCheckout = pathname.startsWith('/checkout');
  // The admin is the shop's own staff, not visitors being tracked; the banner
  // there only covered the bottom of long forms, Save button included.
  const inAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  useEffect(() => {
    const onReopen = () => setReopened(true);
    window.addEventListener(`${CONSENT_COOKIE}:reopen`, onReopen);
    return () => window.removeEventListener(`${CONSENT_COOKIE}:reopen`, onReopen);
  }, []);

  const decide = useCallback((next: ConsentChoice) => {
    // The write dispatches the change event, which the store is subscribed to,
    // so the new choice arrives the same way it would from another component.
    writeConsentCookie(next);
    setReopened(false);
    updateGoogleConsent(next === 'granted');
    // Tell TagScripts to re-read the cookie, so accepting takes effect on this
    // page rather than only on the next navigation.
    window.dispatchEvent(new Event(`${CONSENT_COOKIE}:change`));
  }, []);

  if (!ready) return null;
  if (config.consentMode === 'OFF') return null;
  if (!reopened && !shouldShowBanner(config.consentMode, choice)) return null;

  const implied = config.consentMode === 'IMPLIED';
  // At checkout the banner sat on top of the Pay button. Where consent is
  // REQUIRED nothing is loaded until it is given, so the question can wait for
  // the next page; where it is IMPLIED the notice still shows, lifted above the
  // mobile pay bar instead of covering it.
  if (onCheckout && !reopened && config.consentMode === 'REQUIRED') return null;
  if (inAdmin) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      className={`fixed inset-x-0 z-50 border-t border-line bg-paper/95 backdrop-blur-sm ${onCheckout ? 'bottom-[72px] lg:bottom-0' : 'bottom-0'}`}
    >
      <div className="shell py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-6">
        <p className="text-xs sm:text-sm text-ink-soft leading-snug sm:leading-relaxed flex-1">
          {config.consentBannerText ?? DEFAULT_BANNER_TEXT}
        </p>
        <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => decide('denied')} className="btn-outline text-xs px-4 py-2.5 sm:py-[0.85rem]">
            {implied ? 'Opt out' : 'Decline'}
          </button>
          <button type="button" onClick={() => decide('granted')} className="btn-primary text-xs px-4 py-2.5 sm:py-[0.85rem]">
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Footer link that reopens the banner. Rendered only when a banner exists at
 * all — a link that opens nothing is worse than no link.
 */
export function ConsentReopenLink({ consentMode }: { consentMode: PublicTagConfig['consentMode'] }) {
  if (consentMode === 'OFF') return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(`${CONSENT_COOKIE}:reopen`))}
      className="hover:text-paper"
    >
      Cookie preferences
    </button>
  );
}
