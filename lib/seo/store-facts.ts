import 'server-only';
import { getStoreSettings } from '@/lib/store';
import type { StoreFacts } from '@/lib/seo/templates';

/** The shop's terms as the SEO templates may state them — read, never assumed. */
export async function getStoreFacts(): Promise<StoreFacts> {
  const s = await getStoreSettings();
  const freeAbove = s.freeShippingAbove === null ? null : Number(s.freeShippingAbove.toString());
  return {
    brandName: s.brandName,
    city: s.city?.trim() || null,
    freeShipping: freeAbove === 0 || Number(s.flatShippingFee.toString()) === 0,
    returnDays: s.returnWindowDays,
  };
}
