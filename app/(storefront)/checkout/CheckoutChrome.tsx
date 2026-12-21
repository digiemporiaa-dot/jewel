import Link from 'next/link';
import BrandMark from '@/components/layout/BrandMark';
import { LockIcon } from '@/components/icons';
import { getStoreSettings } from '@/lib/store';

/**
 * The checkout's own header: the brand, a quiet "Secure checkout", and a way
 * back to the bag. Everything else the shop header carries is a way out of the
 * purchase, and on this page that is the last thing to offer.
 */
export async function CheckoutHeader() {
  const store = await getStoreSettings();
  return (
    <header className="border-b border-line bg-paper">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Link href="/cart" className="text-xs uppercase tracking-[0.12em] text-ink-soft hover:text-ink">
          <span aria-hidden="true">←</span> Bag
        </Link>
        <Link href="/" aria-label={`${store.brandName} home`} className="min-w-0">
          <BrandMark
            brandName={store.brandName}
            logoUrl={store.logoUrl}
            height={26}
            wordmarkClassName="font-heading text-xl tracking-wide"
          />
        </Link>
        <span className="flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-ink-soft">
          <LockIcon width={14} height={14} aria-hidden="true" />
          <span className="hidden sm:inline">Secure checkout</span>
          <span className="sm:hidden">Secure</span>
        </span>
      </div>
    </header>
  );
}

/** A single line of help and the legal links — what a buyer may still need here. */
export async function CheckoutFooter() {
  const store = await getStoreSettings();
  const phone = store.phone ?? store.whatsappNumber;
  return (
    <footer className="border-t border-line">
      <div className="shell flex flex-col items-center justify-between gap-2 py-6 text-xs text-ink-soft sm:flex-row">
        <p>
          Need help with your order?{' '}
          {phone ? (
            <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="text-ink underline underline-offset-4 hover:text-brass">
              Call {phone}
            </a>
          ) : (
            <Link href="/pages/contact" className="text-ink underline underline-offset-4 hover:text-brass">Contact us</Link>
          )}
        </p>
        <p className="flex gap-4">
          <Link href="/pages/shipping-returns" className="hover:text-ink">Shipping &amp; returns</Link>
          <Link href="/pages/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/pages/terms" className="hover:text-ink">Terms</Link>
        </p>
      </div>
    </footer>
  );
}
