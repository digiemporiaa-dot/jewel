import { resolveStateCode, stateName } from '@/lib/tax/gst';

/** A pincode's district and state, in the names the checkout's state list uses. */
export type PincodePlace = { city: string; state: string | null };

/**
 * Read India Post's pincode API response:
 *   [{ "Status": "Success", "PostOffice": [{ "District": "Jhajjar", "State": "Haryana", … }] }]
 *
 * The state is passed through the GST state list, so "Delhi" or "NCT of Delhi"
 * comes back as the exact option in the checkout's dropdown, or as null if it
 * cannot be matched (a wrong state is worse than an empty one: it decides the
 * GST split). The district is the city: it is what every post office for the
 * pincode shares, where the office names are villages and localities.
 */
export function parsePincodeResponse(body: unknown): PincodePlace | null {
  if (!Array.isArray(body) || body.length === 0) return null;
  const first = body[0] as { Status?: unknown; PostOffice?: unknown };
  if (first?.Status !== 'Success' || !Array.isArray(first.PostOffice) || first.PostOffice.length === 0) return null;
  const office = first.PostOffice[0] as { District?: unknown; State?: unknown };
  const district = typeof office.District === 'string' ? office.District.trim() : '';
  const rawState = typeof office.State === 'string' ? office.State.trim() : '';
  if (!district && !rawState) return null;
  const code = resolveStateCode(rawState);
  return { city: district, state: code ? stateName(code) : null };
}
