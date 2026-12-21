'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import Image from 'next/image';
import { CloseIcon } from '@/components/icons';
import { formatCurrency } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import { getCartPreviewAction, type CartPreview } from '@/app/(storefront)/cart/actions';
import { CART_DRAWER_EVENT, type CartDrawerDetail } from '@/lib/cart-drawer';

/**
 * The bag, sliding in from the right after "Add to bag".
 *
 * Before this the only sign of an add was a line of grey text under the
 * button, easy to miss on a phone, and no way on to checkout without finding
 * the bag icon. The drawer confirms the piece with its picture, shows the bag's
 * total, and puts Checkout one tap away, while "Continue shopping" leaves the
 * customer exactly where they were.
 *
 * It is a modal dialog: focus moves into it, Escape and the backdrop close it,
 * the page behind does not scroll, and focus returns to the button that opened
 * it. The slide is skipped for people who ask for reduced motion.
 */
export default function CartDrawer() {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // drives the slide-in after mount
  const [preview, setPreview] = useState<CartPreview | null>(null);
  const [addedVariantId, setAddedVariantId] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setShown(false);
    // Let the slide-out play before unmounting.
    window.setTimeout(() => {
      setOpen(false);
      returnFocus.current?.focus();
    }, 220);
  }, []);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<CartDrawerDetail>).detail ?? {};
      // The add button is disabled while the add is in flight, which drops
      // focus to <body>; fall back to the button itself so closing the drawer
      // puts a keyboard user back where they were.
      const active = document.activeElement as HTMLElement | null;
      returnFocus.current = active && active !== document.body
        ? active
        : document.querySelector<HTMLElement>('[data-bag-trigger]');
      setAddedVariantId(detail.addedVariantId ?? null);
      setPreview(null);
      setOpen(true);
      void getCartPreviewAction().then(setPreview).catch(() => setPreview({ lines: [], itemCount: 0, itemsTotal: '0', freeShippingEligible: false }));
    };
    window.addEventListener(CART_DRAWER_EVENT, onOpen);
    return () => window.removeEventListener(CART_DRAWER_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => setShown(true));
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  if (!open) return null;

  const added = preview?.lines.find((l) => l.variantId && l.variantId === addedVariantId) ?? null;
  const others = preview?.lines.filter((l) => l !== added) ?? [];

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="bag-drawer-title">
      <div
        aria-hidden="true"
        onClick={close}
        className={cn(
          'absolute inset-0 bg-ink/40 transition-opacity duration-200 motion-reduce:transition-none',
          shown ? 'opacity-100' : 'opacity-0'
        )}
      />
      <aside
        className={cn(
          'absolute inset-y-0 right-0 flex w-[88%] max-w-[420px] flex-col bg-paper shadow-xl',
          'transition-transform duration-200 ease-out motion-reduce:transition-none',
          shown ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <h2 id="bag-drawer-title" className="font-heading text-xl">
            {added ? 'Added to your bag' : 'Your bag'}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mr-2.5 inline-flex h-11 w-11 items-center justify-center"
          >
            <CloseIcon width={22} height={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!preview ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading your bag">
              {[0, 1].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-20 w-20 animate-pulse bg-paper-2 motion-reduce:animate-none" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-3/4 animate-pulse bg-paper-2 motion-reduce:animate-none" />
                    <div className="h-3 w-1/3 animate-pulse bg-paper-2 motion-reduce:animate-none" />
                  </div>
                </div>
              ))}
            </div>
          ) : preview.lines.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-soft">Your bag is empty.</p>
          ) : (
            <ul className="divide-y divide-line/60">
              {(added ? [added, ...others] : others).map((l) => (
                <li key={l.itemId} className="flex gap-4 py-4 first:pt-0">
                  <Link href={`/p/${l.slug}`} onClick={close} className="relative h-20 w-20 shrink-0 overflow-hidden border border-line bg-paper-2">
                    {l.image && <Image src={l.image} alt="" fill sizes="80px" className="object-cover" />}
                  </Link>
                  <div className="min-w-0 flex-1">
                    {l === added && (
                      <p className="mb-0.5 text-[0.7rem] uppercase tracking-[0.12em] text-brass">Just added</p>
                    )}
                    <Link href={`/p/${l.slug}`} onClick={close} className="block truncate text-sm hover:text-brass">
                      {l.name}
                    </Link>
                    <p className="text-xs text-ink-soft">
                      {[l.variantLabel, `Qty ${l.quantity}`].filter(Boolean).join(' · ')}
                    </p>
                    <p className="mt-1 text-sm">{formatCurrency(l.lineTotal)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {preview && preview.lines.length > 0 && (
          <div className="border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-ink-soft">
                Bag total · {preview.itemCount} {preview.itemCount === 1 ? 'piece' : 'pieces'}
              </span>
              <span className="font-heading text-xl">{formatCurrency(preview.itemsTotal)}</span>
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              Inclusive of GST{preview.freeShippingEligible ? ' · Free shipping' : ''}
            </p>
            <Link href="/checkout" onClick={close} className="btn-primary mt-4 w-full">Checkout</Link>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link href="/cart" onClick={close} className="btn-outline w-full px-2 text-xs tracking-[0.1em]">View bag</Link>
              <button type="button" onClick={close} className="btn-outline w-full whitespace-nowrap px-2 text-xs tracking-[0.1em]">Keep shopping</button>
            </div>
          </div>
        )}
      </aside>
    </div>,
    document.body
  );
}
