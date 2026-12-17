import { describe, it, expect } from 'vitest';
import { parseGoldRates, checkMove, htmlToLines, GoldFeedError } from '@/lib/pricing/gold-feed';

/**
 * The daily gold import reads a third-party page, so the parser is the part
 * most likely to break. These fixtures mirror the "Gold Price In Karat" panel of
 * the All India Bullion Delhi page (Dec 2026): a ticker and silver panel above
 * it, karat cards below, each card being label / price / unit text runs.
 */
const card = (k: string, price: string, unit = 'per 10 g') =>
  `<div class="card"><p>${k}</p><p>&#8377;${price}</p><span>${unit}</span></div>`;

const page = (cards: string, extra = '') => `<!doctype html><html><head>
  <script>window.__x = {"24K":"₹9,99,999"}</script><style>.a{}</style></head><body>
  <header>₹1,29,904 <b>▲ 255</b> ₹1,26,069 ₹1,29,851</header>
  <section><p>SILVER</p><h2>Silver Products</h2>
    <div><p>RETAIL 999</p><span>per kg</span><p>₹1,54,670</p></div></section>
  ${extra}
  <section><p>BY PURITY</p><h2>Gold Price In Karat</h2>
    <button>1 GRAM</button><button>10 GRAMS</button><button>1 TOLA (11.66G)</button>
    ${cards}
    <p>AIB reference rate. Values are derived for display; a bill may add GST and charges.</p>
  </section></body></html>`;

const DELHI = page(
  card('24K', '1,30,034') + card('23K', '1,24,616') + card('22K', '1,19,111') + card('20K', '1,08,362') + card('18K', '97,526')
);

describe('gold rate page parser', () => {
  it('reads 24K / 22K / 18K per 10 g and stores them per gram', () => {
    const { rates } = parseGoldRates(DELHI);
    expect(rates).toEqual({ '24K': '13003.40', '22K': '11911.10', '18K': '9752.60' });
  });

  it('ignores scripts, the ticker and the silver panel', () => {
    const lines = htmlToLines(DELHI);
    expect(lines.join(' ')).not.toContain('9,99,999');
    expect(parseGoldRates(DELHI).evidence[0]).toBe('24K ₹1,30,034 per 10 g');
  });

  it('reads the live layout, where "24" and "K" are separate elements', () => {
    // As served on 17 Dec 2026: text runs "24", "K", "₹1,29,836", "per 10 g".
    const live = (k: string, price: string) =>
      `<div><span>${k}</span><span>K</span></div><p>&#8377;${price}</p><span>per 10 g</span>`;
    const html = page(
      live('24', '1,29,836') + live('23', '1,24,426') + live('22', '1,18,930') +
      live('20', '1,08,197') + live('18', '97,377') + live('14', '75,738')
    );
    const { rates, evidence } = parseGoldRates(html);
    expect(rates).toEqual({ '24K': '12983.60', '22K': '11893.00', '18K': '9737.70' });
    expect(evidence[0]).toBe('24 K ₹1,29,836 per 10 g');
  });

  it('accepts a per-gram layout', () => {
    const html = page(card('24K', '13,003', 'per 1 g') + card('22K', '11,911', 'per 1 g') + card('18K', '9,753', 'per g'));
    expect(parseGoldRates(html).rates['22K']).toBe('11911.00');
  });

  it('accepts the same karat shown in two unit tabs when they agree', () => {
    const html = page(
      card('24K', '1,30,034') + card('22K', '1,19,111') + card('18K', '97,526') +
      card('24K', '13,003.40', 'per 1 g') + card('22K', '11,911.10', 'per 1 g') + card('18K', '9,752.60', 'per 1 g')
    );
    expect(parseGoldRates(html).rates['24K']).toBe('13003.40');
  });

  it('refuses when a karat is missing (page changed or rendered client-side)', () => {
    const html = page(card('24K', '1,30,034') + card('22K', '1,19,111'));
    expect(() => parseGoldRates(html)).toThrow(/No 18K price/);
  });

  it('refuses inconsistent karats (e.g. a typo on the source)', () => {
    const html = page(card('24K', '1,30,034') + card('22K', '1,09,111') + card('18K', '97,526'));
    expect(() => parseGoldRates(html)).toThrow(GoldFeedError);
  });

  it('refuses an implausible unit (price per kg read as per 10 g)', () => {
    const html = page(card('24K', '1,30,03,400') + card('22K', '1,19,11,100') + card('18K', '97,52,600'));
    expect(() => parseGoldRates(html)).toThrow(/plausible/);
  });

  it('refuses conflicting values for the same karat', () => {
    const html = page(
      card('24K', '1,30,034') + card('22K', '1,19,111') + card('18K', '97,526') + card('24K', '14,000', 'per 1 g')
    );
    expect(() => parseGoldRates(html)).toThrow(/Conflicting 24K/);
  });
});

describe('day-on-day move limit', () => {
  it('allows a normal move and a first-ever rate', () => {
    expect(() => checkMove('22K', '11800.00', '11911.10', 8)).not.toThrow();
    expect(() => checkMove('22K', null, '11911.10', 8)).not.toThrow();
  });
  it('refuses a jump beyond the limit', () => {
    expect(() => checkMove('22K', '6560.00', '11911.10', 8)).toThrow(/more than the 8% limit/);
  });
});
