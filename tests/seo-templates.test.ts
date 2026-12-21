import { describe, it, expect } from 'vitest';
import { productTitle, productDescription, listingTitle, listingDescription, contentDescription, clip } from '@/lib/seo/templates';

const store = { brandName: 'Maya Jewellers', city: 'Bahadurgarh', freeShipping: true, returnDays: 7 };
const gold = {
  name: '22K Gold Mangalsutra', categoryName: 'Mangalsutra', metalName: 'Gold', metalType: 'GOLD',
  purityName: '22K', shortDescription: 'Black-bead mangalsutra with gold vati', hallmarked: true,
};

describe('product SEO fallbacks', () => {
  it('titles a hallmarked piece without repeating the brand the template adds', () => {
    expect(productTitle(gold)).toBe('22K Gold Mangalsutra – BIS Hallmarked');
  });
  it('adds the category to a non-hallmarked piece that does not name it', () => {
    expect(productTitle({ ...gold, name: 'Kundan Choker', categoryName: 'Necklaces', hallmarked: false, metalType: 'GOLD_PLATED' }))
      .toBe('Kundan Choker – Necklaces');
  });
  it('drops the suffix rather than overflowing', () => {
    expect(productTitle({ ...gold, name: 'Antique Temple Lakshmi Long Haram With Matching Jhumkas' }))
      .toBe('Antique Temple Lakshmi Long Haram With Matching Jhumkas');
  });
  it('describes the piece, its metal and the shop’s real terms within 160 characters', () => {
    const d = productDescription(gold, store);
    expect(d).toBe('Black-bead mangalsutra with gold vati. BIS hallmarked, 22K gold, priced on today’s live rate. Free insured delivery across India and 7-day returns.');
    expect(d.length).toBeLessThanOrEqual(160);
  });
  it('does not claim free delivery or returns the shop does not offer', () => {
    const d = productDescription(gold, { ...store, freeShipping: false, returnDays: null });
    expect(d).not.toMatch(/free|returns/i);
  });
});

describe('listing SEO fallbacks', () => {
  it('replaces "Rings Jewellery" with a search-shaped title', () => {
    expect(listingTitle({ name: 'Rings', description: null, total: 2, kind: 'category' })).toBe('Buy Rings Online');
    expect(listingTitle({ name: 'Bridal Trousseau', description: null, total: 5, kind: 'collection' })).toBe('Bridal Trousseau Collection');
    expect(listingTitle({ name: 'Wedding', description: null, total: 1, kind: 'category' })).toBe('Buy Wedding Jewellery Online');
    expect(listingTitle({ name: 'Gold Jewellery', description: null, total: 1, kind: 'category' })).toBe('Buy Gold Jewellery Online');
    expect(listingTitle({ name: 'Mangalsutra', description: null, total: 1, kind: 'category' })).toBe('Buy Mangalsutra Online');
    expect(listingTitle({ name: 'New Arrivals', description: null, total: 9, kind: 'category' })).toBe('New Arrivals – Latest Jewellery Designs');
    expect(listingDescription({ name: 'Wedding', description: null, total: 3, kind: 'category' }, store)).toMatch(/^Shop wedding jewellery at /);
  });
  it('gives every category its own description', () => {
    const a = listingDescription({ name: 'Rings', description: null, total: 4, kind: 'category' }, store);
    const b = listingDescription({ name: 'Earrings', description: null, total: 2, kind: 'category' }, store);
    expect(a).not.toBe(b);
    expect(a).toBe('Shop rings at Maya Jewellers, Bahadurgarh: 4 designs, priced on today’s live rates. Free insured delivery across India and 7-day returns.');
    expect(a).not.toMatch(/hallmarked/i);
    expect(a.length).toBeLessThanOrEqual(160);
  });
});

describe('content pages', () => {
  it('uses the page’s opening text, stripped and clipped', () => {
    const d = contentDescription(['<p>Delivery is <b>free</b> across India on every order.</p>', 'x'.repeat(300)]);
    expect(d!.startsWith('Delivery is free across India on every order.')).toBe(true);
    expect(d!.length).toBeLessThanOrEqual(160);
    expect(contentDescription([null, ''])).toBeNull();
  });
  it('clips on a word boundary', () => {
    expect(clip('one two three four five', 12)).toBe('one two…');
  });
});
