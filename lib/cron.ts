import { timingSafeEqual } from 'node:crypto';

/**
 * Validate a cron request against CRON_SECRET (brief §56 — cron endpoints must
 * never be public). Accepts `Authorization: Bearer <secret>` or
 * `x-cron-secret: <secret>`. Uses a constant-time comparison.
 */
export function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header =
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
    request.headers.get('x-cron-secret') ??
    '';

  if (header.length !== secret.length) return false;
  try {
    return timingSafeEqual(Buffer.from(header), Buffer.from(secret));
  } catch {
    return false;
  }
}

/**
 * The Shopping feed's own check: everything `isAuthorizedCron` accepts, plus
 * HTTP Basic auth whose password is the secret.
 *
 * Merchant Center's scheduled fetch can send a username and password and
 * nothing else; it has no way to add an `Authorization: Bearer` header. With
 * only the cron check the feed answered 401 to Google on every fetch. The
 * password is `FEED_PASSWORD` when set, so the cron secret need not be typed
 * into Google's dashboard, and `CRON_SECRET` otherwise. The username is not
 * checked.
 */
export function isAuthorizedFeed(request: Request): boolean {
  if (isAuthorizedCron(request)) return true;
  const expected = process.env.FEED_PASSWORD || process.env.CRON_SECRET;
  if (!expected) return false;
  const header = request.headers.get('authorization') ?? '';
  const match = /^Basic\s+(.+)$/i.exec(header);
  if (!match) return false;
  let decoded: string;
  try {
    decoded = Buffer.from(match[1]!, 'base64').toString('utf8');
  } catch {
    return false;
  }
  const password = decoded.slice(decoded.indexOf(':') + 1);
  if (decoded.indexOf(':') < 0 || password.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(password), Buffer.from(expected));
  } catch {
    return false;
  }
}
