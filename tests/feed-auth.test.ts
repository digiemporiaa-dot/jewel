import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { isAuthorizedFeed } from '@/lib/cron';

const basic = (user: string, pass: string) => `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
const req = (auth?: string) => new Request('https://example.com/api/feeds/google-shopping', auth ? { headers: { authorization: auth } } : {});

describe('Shopping feed auth', () => {
  const saved = { cron: process.env.CRON_SECRET, feed: process.env.FEED_PASSWORD };
  beforeEach(() => { process.env.CRON_SECRET = 'cron-secret-123'; delete process.env.FEED_PASSWORD; });
  afterEach(() => { process.env.CRON_SECRET = saved.cron; process.env.FEED_PASSWORD = saved.feed; });

  it('accepts what the cron endpoints accept', () => {
    expect(isAuthorizedFeed(req('Bearer cron-secret-123'))).toBe(true);
  });

  it('accepts Basic auth with the secret as password, any username (Merchant Center fetch)', () => {
    expect(isAuthorizedFeed(req(basic('google', 'cron-secret-123')))).toBe(true);
    expect(isAuthorizedFeed(req(basic('', 'cron-secret-123')))).toBe(true);
  });

  it('prefers FEED_PASSWORD when it is set', () => {
    process.env.FEED_PASSWORD = 'feed-only-pass';
    expect(isAuthorizedFeed(req(basic('google', 'feed-only-pass')))).toBe(true);
    expect(isAuthorizedFeed(req(basic('google', 'cron-secret-123')))).toBe(false);
  });

  it('refuses no auth, a wrong password and malformed headers', () => {
    expect(isAuthorizedFeed(req())).toBe(false);
    expect(isAuthorizedFeed(req(basic('google', 'nope')))).toBe(false);
    expect(isAuthorizedFeed(req('Basic not-base64-colonless'))).toBe(false);
  });
});
