'use client';

import { usePathname } from 'next/navigation';

/**
 * Renders its children everywhere except under the given paths.
 *
 * Checkout drops the shop's header, footer and floating buttons: a customer
 * about to pay ₹1 lakh should see their order and the way to pay, not thirteen
 * categories, a rate ticker and a WhatsApp bubble over the Pay button. The
 * storefront layout cannot read the path itself (it is a server component), so
 * this small client gate does it. The children are still server components.
 */
export default function HideOnPaths({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const hidden = paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return hidden ? null : <>{children}</>;
}
