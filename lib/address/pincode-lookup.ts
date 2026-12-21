import 'server-only';
import { parsePincodeResponse, type PincodePlace } from '@/lib/address/pincode';

const API = 'https://api.postalpincode.in/pincode/';
/** Pincodes do not move; a small in-process cache saves repeat lookups. */
const cache = new Map<string, PincodePlace | null>();
const MAX_CACHE = 2000;

/**
 * Look a pincode up for checkout autofill. Never throws and never waits long:
 * this only saves typing, so a slow or unavailable service must leave the form
 * exactly as usable as before. Returns null when nothing is known.
 */
export async function lookupPincode(pincode: string): Promise<PincodePlace | null> {
  if (!/^[1-9]\d{5}$/.test(pincode)) return null;
  if (cache.has(pincode)) return cache.get(pincode) ?? null;
  try {
    const res = await fetch(API + pincode, { signal: AbortSignal.timeout(3500), cache: 'no-store' });
    if (!res.ok) return null;
    const place = parsePincodeResponse(await res.json());
    if (cache.size >= MAX_CACHE) cache.clear();
    cache.set(pincode, place);
    return place;
  } catch {
    return null;
  }
}
