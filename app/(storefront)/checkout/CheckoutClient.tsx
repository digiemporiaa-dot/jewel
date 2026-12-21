'use client';

import { useState, useTransition, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils/cn';
import { sendCheckoutOtp, verifyCheckoutOtp, placeOrder, confirmCheckoutPayment, previewCouponAction, lookupPincodeAction, type CouponPreview } from './actions';
import { GST_STATE_CODES, resolveStateCode, stateName } from '@/lib/tax/gst';
import { formatCurrency } from '@/lib/utils/format';
import { ChevronDownIcon } from '@/components/icons';
import { trackEcommerce, type EventItem } from '@/lib/marketing/events';
import { resolvePayable, type SummaryTotals } from '@/lib/checkout/totals';
import CheckoutSummary from './CheckoutSummary';
import type { SummaryLine } from '@/components/storefront/OrderSummary';
import Link from 'next/link';
import Image from 'next/image';
import { loadRazorpay, type RazorpayHandlerResponse } from '@/lib/payments/browser';

/** The fields checkout needs from a saved address. */
export type SavedAddressOption = {
  id: string; label: string | null; name: string; phone: string;
  line1: string; line2: string | null; city: string; state: string; pincode: string;
  isDefault: boolean;
};

/** State names for the dropdown, alphabetical, from the GST list the tax split uses. */
const STATES = Object.entries(GST_STATE_CODES)
  .filter(([code]) => code !== '97')
  .map(([, name]) => name)
  .sort((a, b) => a.localeCompare(b));

/** A saved or typed state, in the dropdown's spelling when it can be matched. */
function canonicalState(value: string): string {
  const code = resolveStateCode(value);
  return code ? stateName(code) : value;
}

export default function CheckoutClient({
  summary, lines, customerEmail, verifiedEmail, panRequired, codAllowed, brandName, analyticsItems,
  savedAddresses, customerName, trust = [], rateLockMinutes = 15,
}: {
  summary: SummaryTotals; lines: SummaryLine[];
  /** The address on the record, verified or not. Pre-fills the field. */
  customerEmail: string | null;
  /** Set only once an OTP has proven it. Locks the field. */
  verifiedEmail: string | null;
  panRequired: boolean; codAllowed: boolean; brandName: string;
  analyticsItems: EventItem[];
  /** Addresses this customer has already saved, default first. */
  savedAddresses: SavedAddressOption[];
  customerName: string | null;
  /** Reassurance lines shown beside the Pay button. */
  trust?: string[];
  /** How long the rate is held once the order is placed. */
  rateLockMinutes?: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // `begin_checkout` marks reaching this page, not completing it, so it fires
  // once on mount. The ref survives React's development double-invoke of effects.
  const checkoutTracked = useRef(false);

  // The default address, when there is one, fills the form on arrival. Retyping
  // a shipping address is where a ₹1.2 lakh order gets abandoned.
  const preset = savedAddresses[0] ?? null;

  // Contact + OTP
  const [name, setName] = useState(preset?.name ?? customerName ?? '');
  const [phone, setPhone] = useState('');
  /**
   * Pre-filled from the record, not blank.
   *
   * This was `useState('')` with nothing able to fill it, so a signed-in
   * customer saw an empty field that the OTP step had already disabled — and
   * an order they could not place, because the empty string is what reached
   * validation and, before that, Razorpay's prefill.
   */
  const [email, setEmail] = useState(customerEmail ?? '');
  const [verified, setVerified] = useState(!!verifiedEmail);

  /**
   * Locked, not merely pre-filled — and only when an OTP has proven it *and*
   * there is something in the box.
   *
   * Letting a verified customer retype the address here would send the order
   * confirmation somewhere the account cannot be signed into, and leave the
   * account's own address stale. An address that is on the record but *not*
   * verified stays editable: it is a starting point, and it still has to go
   * through the code below before an order can be placed.
   *
   * The emptiness check is the part that is not obvious. The bug this replaced
   * was a field that was blank *and* uneditable at the same time — nothing to
   * pay with and no way to fix it — and the second half of that is what made it
   * unrecoverable. Tying the lock to the value rather than to the prop alone
   * means no combination of props can reproduce it: an empty box is always
   * something the customer can type into, whatever the session claims.
   */
  const emailLocked = verifiedEmail !== null && email.trim() !== '';
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);

  // Address
  const [addressId, setAddressId] = useState<string | null>(preset?.id ?? null);
  const [addr, setAddr] = useState({
    line1: preset?.line1 ?? '', line2: preset?.line2 ?? '',
    city: preset?.city ?? '', state: preset ? canonicalState(preset.state) : '', pincode: preset?.pincode ?? '',
  });

  // Pincode → city and state. Fills only what is empty (or what this lookup
  // filled last time), so a customer's own typing is never overwritten; and a
  // slow or failed lookup simply leaves the form as it was.
  const autoFilled = useRef<{ city: string; state: string } | null>(null);
  // Keyed by the pincode it describes, so it disappears as soon as the pincode
  // changes without an effect having to clear it.
  const [pinHint, setPinHint] = useState<{ pin: string; text: string } | null>(null);
  useEffect(() => {
    if (!/^\d{6}$/.test(addr.pincode)) return;
    let cancelled = false;
    void lookupPincodeAction(addr.pincode).then((place) => {
      if (cancelled || !place) return;
      setAddr((cur) => {
        if (cur.pincode !== addr.pincode) return cur;
        const prev = autoFilled.current;
        const city = !cur.city || (prev && cur.city === prev.city) ? place.city || cur.city : cur.city;
        const state = !cur.state || (prev && cur.state === prev.state) ? place.state ?? cur.state : cur.state;
        autoFilled.current = { city, state };
        return { ...cur, city, state };
      });
      setPinHint({ pin: addr.pincode, text: [place.city, place.state].filter(Boolean).join(', ') });
    });
    return () => { cancelled = true; };
  }, [addr.pincode]);

  function applySavedAddress(saved: SavedAddressOption) {
    setAddressId(saved.id);
    setName(saved.name);
    setPhone(saved.phone);
    autoFilled.current = null;
    setAddr({ line1: saved.line1, line2: saved.line2 ?? '', city: saved.city, state: canonicalState(saved.state), pincode: saved.pincode });
  }
  const [pan, setPan] = useState('');
  const [method, setMethod] = useState<'RAZORPAY' | 'COD' | 'BANK_TRANSFER'>('RAZORPAY');

  const [error, setError] = useState<string | null>(null);

  // Coupon. The preview is advisory — the authoritative check runs again when
  // the order is created, so the code is what gets submitted, never the amount.
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponPending, setCouponPending] = useState(false);

  // THE single source of truth for what the shopper pays. The Total row, the
  // button label, the cash-on-delivery wording and the analytics value all read
  // `totals.grandTotal`. Nothing in this component may reach past it to
  // `summary.grandTotal` — that split is exactly what made the button advertise
  // a different figure from the Total above it.
  const totals = resolvePayable(summary, coupon?.ok ? coupon : null);

  // `begin_checkout` marks reaching this page, not completing it, so it fires
  // once on mount — before any code could have been applied. The ref survives
  // React's development double-invoke of effects.
  useEffect(() => {
    if (checkoutTracked.current || analyticsItems.length === 0) return;
    checkoutTracked.current = true;
    trackEcommerce('begin_checkout', {
      currency: 'INR',
      value: Number(totals.grandTotal),
      items: analyticsItems,
    });
  }, [analyticsItems, totals.grandTotal]);

  function applyCoupon() {
    if (!couponInput.trim()) return;
    setCouponPending(true);
    void previewCouponAction(couponInput).then((res) => {
      setCoupon(res);
      setCouponPending(false);
    });
  }

  function sendCode() {
    setError(null);
    start(async () => {
      const res = await sendCheckoutOtp(email);
      if (res.ok) { setOtpSent(true); setDevCode(res.devCode ?? null); }
      else setError(res.error ?? 'Could not send code');
    });
  }
  function verify() {
    setError(null);
    start(async () => {
      const res = await verifyCheckoutOtp(email, otp);
      if (res.ok) setVerified(true);
      else setError(res.error ?? 'Invalid code');
    });
  }

  function submit() {
    setError(null);
    start(async () => {
      const res = await placeOrder({
        contactName: name, contactPhone: phone, contactEmail: email, pan,
        shippingAddress: { name, phone, ...addr, country: 'India' },
        paymentMethod: method,
        couponCode: coupon?.ok ? coupon.code : '',
      });

      if (res.stage === 'error') { setError(res.error); return; }
      if (res.stage === 'done' || res.stage === 'bank') { router.push(`/order/${res.orderNumber}`); return; }

      // stage === 'pay'
      if (res.razorpay.dev) {
        // Simulated gateway (no live keys): confirm with a dev token.
        const payId = `pay_dev_${Math.random().toString(36).slice(2, 12)}`;
        const confirm = await confirmCheckoutPayment({ orderId: res.orderId, razorpayPaymentId: payId, razorpayOrderId: res.razorpay.orderId, signature: 'dev_signature' });
        if (confirm.ok) router.push(`/order/${confirm.orderNumber}`);
        else setError(confirm.error ?? 'Payment failed');
        return;
      }

      // Live Razorpay checkout.
      await loadRazorpay();
      if (!window.Razorpay || !res.razorpay.keyId) { setError('Payment unavailable — please try again'); return; }
      const rzp = new window.Razorpay({
        key: res.razorpay.keyId,
        amount: res.razorpay.amount,
        currency: 'INR',
        name: brandName,
        order_id: res.razorpay.orderId,
        prefill: { name: res.prefill.name, email: res.prefill.email, contact: res.prefill.phone },
        // EMI and cardless EMI are offered alongside the usual methods. The bank
        // sets the actual tenure and rate here — the figures shown on the
        // product page and in the bag are indicative only.
        method: { emi: true, cardless_emi: true },
        handler: async (r: RazorpayHandlerResponse) => {
          const confirm = await confirmCheckoutPayment({ orderId: res.orderId, razorpayPaymentId: r.razorpay_payment_id, razorpayOrderId: r.razorpay_order_id, signature: r.razorpay_signature });
          if (confirm.ok) router.push(`/order/${confirm.orderNumber}`);
          else setError(confirm.error ?? 'Payment could not be verified');
        },
      });
      rzp.open();
    });
  }

  const canPlace = Boolean(
    // `email` is checked explicitly rather than inferred from `verified`. It is
    // the field that was silently empty, and a button that stays enabled over an
    // empty required field just moves the failure to the payment screen.
    verified && email.includes('@') && name && phone && addr.line1 && addr.city && addr.state &&
    /^\d{6}$/.test(addr.pincode) && (!panRequired || pan.length === 10)
  );

  const payable = formatCurrency(totals.grandTotal, { withDecimals: true });
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  // Why the button is not ready yet, in one line, for the mobile pay bar.
  const blocker = !verified
    ? 'Verify your email with the code to continue.'
    : !canPlace
      ? 'Complete your address to continue.'
      : null;

  return (
    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-8 pb-24 lg:pb-0">
      <div className="space-y-6">
        {/* Mobile: what you are buying, before you are asked for anything.
            On a phone the full summary sits below three sections of form, so a
            customer filled in everything without seeing the piece or the total. */}
        <details className="group border border-line bg-white lg:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <span className="flex -space-x-3">
              {lines.slice(0, 3).map((l) => (
                <span key={l.itemId} className="relative h-12 w-12 overflow-hidden border border-line bg-paper-2">
                  {l.image && <Image src={l.image} alt="" fill sizes="48px" className="object-cover" />}
                </span>
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{lines.length === 1 ? lines[0]!.name : `${itemCount} pieces`}</span>
              <span className="flex items-center gap-1 text-xs text-ink-soft">
                <span className="group-open:hidden">Show details</span>
                <span className="hidden group-open:inline">Hide details</span>
                <ChevronDownIcon width={12} height={12} aria-hidden="true" className="transition-transform group-open:rotate-180" />
              </span>
            </span>
            <span className="font-heading text-lg">{payable}</span>
          </summary>
          <ul className="divide-y divide-line/60 border-t border-line px-4">
            {lines.map((l) => (
              <li key={l.itemId} className="flex justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{l.name}</span>
                  <span className="text-xs text-ink-soft">
                    {[l.variantLabel, `Qty ${l.quantity}`].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span>{formatCurrency(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-3 text-xs text-ink-soft">
            Full price breakup, GST and discount code are below the payment options.
          </p>
        </details>

        {/* Contact */}
        <Section step="1" title="Contact & verification">
          <Input label="Full name" value={name} onChange={setName} autoComplete="name" />
          {/* The code goes here. Email is the identifier that gets verified;
              the number below is how the courier reaches you, and nothing
              sends a code to it. */}
          <div className="flex gap-2 items-end mt-3">
            <Input
              label="Email address"
              value={email}
              onChange={(v) => { setEmail(v); setVerified(false); setOtpSent(false); }}
              type="email"
              autoComplete="email"
              inputMode="email"
              // `readOnly`, not `disabled`. A disabled input is skipped by the
              // tab order, cannot be selected or copied, and reads to a screen
              // reader as unavailable — which is wrong for a value that is
              // present and correct. It also renders greyed out, which looks
              // like the form is broken rather than like the field is settled.
              readOnly={emailLocked}
              required
              className="flex-1"
            />
            {!verified && <button onClick={sendCode} disabled={pending || !email.includes('@')} className="btn-outline text-xs h-[42px]">{otpSent ? 'Resend' : 'Send OTP'}</button>}
          </div>
          {emailLocked ? (
            <p className="text-xs text-ink-soft mt-1">
              <span className="text-velvet">✓ Verified</span>
              {' · Your order confirmation goes here. '}
              {/* Changing it belongs where the account lives, not mid-order:
                  the address is the sign-in identifier, and editing it inline
                  would leave the account pointing at the old one. */}
              <Link href="/my-account" className="underline underline-offset-4 hover:text-brass">
                Not you?
              </Link>
            </p>
          ) : (
            verified && <p className="text-xs text-velvet mt-1">✓ Email verified</p>
          )}
          <div className="mt-3">
            <Input label="Mobile number (for delivery)" value={phone} onChange={setPhone} type="tel" autoComplete="tel" inputMode="tel" />
          </div>
          {otpSent && !verified && (
            <div className="mt-3 flex gap-2 items-end">
              <Input label="Enter the code from your email" value={otp} onChange={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))} autoComplete="one-time-code" inputMode="numeric" className="flex-1" />
              <button onClick={verify} disabled={pending || otp.length !== 6} className="btn-primary text-xs h-[42px]">Verify</button>
            </div>
          )}
          {devCode && !verified && <p className="text-xs text-ink-soft mt-1">Dev code: <strong>{devCode}</strong></p>}
        </Section>

        {/* Address */}
        <Section step="2" title="Shipping address">
          {savedAddresses.length > 0 && (
            <div className="mb-4 space-y-2">
              <p className="text-xs text-ink-soft">Deliver to a saved address</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {savedAddresses.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => applySavedAddress(s)}
                    aria-pressed={addressId === s.id}
                    className={cn(
                      'border p-3 text-left text-sm transition-colors',
                      addressId === s.id ? 'border-velvet bg-paper-2' : 'border-line hover:border-brass'
                    )}
                  >
                    <span className="block font-medium">
                      {s.label ?? s.name}
                      {s.isDefault && <span className="ml-2 text-xs text-brass">Default</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {s.line1}, {s.city} {s.pincode}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => { setAddressId(null); setAddr({ line1: '', line2: '', city: '', state: '', pincode: '' }); }}
                  aria-pressed={addressId === null}
                  className={cn(
                    'border p-3 text-left text-sm transition-colors',
                    addressId === null ? 'border-velvet bg-paper-2' : 'border-line hover:border-brass'
                  )}
                >
                  <span className="block font-medium">Somewhere else</span>
                  <span className="mt-0.5 block text-xs text-ink-soft">Enter a new address</span>
                </button>
              </div>
            </div>
          )}
          <div className="space-y-3">
            {/* Pincode first: it fills the city and state below. */}
            <div className="sm:max-w-[50%]">
              <Input
                label="Pincode"
                value={addr.pincode}
                onChange={(v) => { setAddressId(null); setAddr({ ...addr, pincode: v.replace(/\D/g, '').slice(0, 6) }); }}
                autoComplete="postal-code"
                inputMode="numeric"
              />
              {pinHint?.pin === addr.pincode && <p className="mt-1 text-xs text-ink-soft" aria-live="polite">{pinHint.text}</p>}
            </div>
            <Input label="House / flat, street" value={addr.line1} onChange={(v) => { setAddressId(null); setAddr({ ...addr, line1: v }); }} autoComplete="address-line1" />
            <Input label="Area, landmark (optional)" value={addr.line2} onChange={(v) => setAddr({ ...addr, line2: v })} autoComplete="address-line2" />
            <div className="grid grid-cols-2 gap-3">
              <Input label="City" value={addr.city} onChange={(v) => setAddr({ ...addr, city: v })} autoComplete="address-level2" />
              <label className="block text-sm">
                <span className="block mb-1 text-xs text-ink-soft">State</span>
                <select
                  value={addr.state}
                  onChange={(e) => setAddr({ ...addr, state: e.target.value })}
                  autoComplete="address-level1"
                  className="w-full border border-line bg-white px-3 py-2.5 outline-none focus:border-brass"
                >
                  <option value="">Select</option>
                  {/* A saved address with a spelling we cannot match keeps it. */}
                  {addr.state && !STATES.includes(addr.state) && <option value={addr.state}>{addr.state}</option>}
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            </div>
            {panRequired && (
              <Input label="PAN (required for this order value)" value={pan} onChange={(v) => setPan(v.toUpperCase().slice(0, 10))} />
            )}
          </div>
        </Section>

        {/* Payment */}
        <Section step="3" title="Payment method">
          <div className="space-y-2">
            <Method id="RAZORPAY" active={method === 'RAZORPAY'} onClick={() => setMethod('RAZORPAY')} title="Pay online (UPI / Card / Netbanking)" desc="Secure payment via Razorpay" />
            <Method id="COD" active={method === 'COD'} onClick={() => codAllowed && setMethod('COD')} title="Cash on delivery" desc={codAllowed ? 'Pay when your order arrives' : 'Not available for this order value'} disabled={!codAllowed} />
            <Method id="BANK_TRANSFER" active={method === 'BANK_TRANSFER'} onClick={() => setMethod('BANK_TRANSFER')} title="Bank transfer" desc="Transfer to our account; we confirm manually" />
          </div>
        </Section>

        {error && <p role="alert" className="text-sm text-red-700 border border-red-300 bg-red-50 px-3 py-2">{error}</p>}
      </div>

      <CheckoutSummary
        lines={lines}
        totals={totals}
        itemsTotal={summary.itemsTotal}
        method={method}
        pending={pending}
        canPlace={canPlace}
        verified={verified}
        couponInput={couponInput}
        couponPending={couponPending}
        couponFeedback={
          coupon === null
            ? null
            : coupon.ok
              ? { ok: true, freeShipping: coupon.freeShipping, discount: coupon.discount, appliesTo: coupon.appliesTo }
              : { ok: false, error: coupon.error }
        }
        onCouponInput={(v) => { setCouponInput(v); setCoupon(null); }}
        onApplyCoupon={applyCoupon}
        onSubmit={submit}
        trust={trust}
        rateLockMinutes={rateLockMinutes}
      />

      {/* Mobile pay bar: the total and the button stay in reach while the form
          scrolls. The full summary's button below does the same thing. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
        {blocker && <p className="mb-1.5 text-center text-xs text-ink-soft">{blocker}</p>}
        <button
          onClick={submit}
          disabled={!canPlace || pending}
          data-testid="pay-button-mobile"
          className="btn-primary w-full disabled:opacity-60"
        >
          {pending ? 'Processing…' : method === 'COD' ? `Place order · ${payable} on delivery` : `Pay ${payable}`}
        </button>
      </div>
    </div>
  );
}

function Section({ step, title, children }: { step: string; title: string; children: React.ReactNode }) {
  return (
    <div className="border border-line bg-white p-5">
      <h2 className="font-heading text-lg mb-4 flex items-center gap-2">
        <span className="grid place-items-center h-6 w-6 text-xs bg-velvet text-paper rounded-full">{step}</span>{title}
      </h2>
      {children}
    </div>
  );
}
function Input({
  label, value, onChange, type = 'text', disabled, readOnly, required, className, autoComplete, inputMode,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; disabled?: boolean; readOnly?: boolean; required?: boolean; className?: string;
  /** Lets the phone's keyboard and autofill do the typing. */
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  return (
    <label className={cn('block text-sm', className)}>
      <span className="block mb-1 text-xs text-ink-soft">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        autoComplete={autoComplete}
        inputMode={inputMode}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'w-full border px-3 py-2.5 outline-none focus:border-brass disabled:bg-paper-2',
          // Settled, not unavailable. Full-strength text on a faint tint with a
          // slightly firmer edge — legible at a glance as "this is fixed",
          // without the washed-out grey that reads as a broken field.
          readOnly ? 'border-line-strong bg-paper-2 text-ink cursor-default' : 'border-line'
        )}
      />
    </label>
  );
}
function Method({ active, onClick, title, desc, disabled }: { id: string; active: boolean; onClick: () => void; title: string; desc: string; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={cn('w-full text-left border p-3 rounded-[2px] transition-colors', active ? 'border-velvet bg-paper-2' : 'border-line hover:border-brass', disabled && 'opacity-50 cursor-not-allowed')}>
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-ink-soft">{desc}</p>
    </button>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-ink-soft"><dt>{label}</dt><dd className="text-ink">{value}</dd></div>;
}
