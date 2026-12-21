import { describe, it, expect } from 'vitest';
import { pickListingVariant } from '@/lib/merchant/listing';
import { productLd } from '@/lib/seo/jsonld';

describe('the listed variant (feed = page = structured data)', () => {
  it('is the cheapest variant that can be bought', () => {
    const v = [
      { id: '22in', inStock: true, price: '3200.00' },
      { id: '18in', inStock: true, price: '2728.00' },
    ];
    expect(pickListingVariant(v)?.id).toBe('18in');
  });

  it('skips a cheaper variant that is sold out', () => {
    const v = [
      { id: '18in', inStock: false, price: '2728.00' },
      { id: '22in', inStock: true, price: '3200.00' },
    ];
    expect(pickListingVariant(v)?.id).toBe('22in');
  });

  it('falls back to the cheapest priced one when nothing is in stock, and ignores unpriced', () => {
    const v = [
      { id: 'a', inStock: false, price: null },
      { id: 'b', inStock: false, price: '5000.00' },
      { id: 'c', inStock: false, price: '4000.00' },
    ];
    expect(pickListingVariant(v)?.id).toBe('c');
    expect(pickListingVariant([])).toBeNull();
  });
});

describe('Product offer structured data for Merchant Center', () => {
  const base = {
    siteUrl: 'https://shop.example', brandName: 'Maya', currency: 'INR', path: '/p/ring',
    name: 'Ring', images: ['/products/ring.jpg', 'https://cdn.example/r2.jpg'], price: '2728.00', inStock: true,
  };

  it('publishes absolute image URLs and a new-condition offer', () => {
    const ld = productLd(base) as Record<string, unknown>;
    expect(ld.image).toEqual(['https://shop.example/products/ring.jpg', 'https://cdn.example/r2.jpg']);
    expect((ld.offers as Record<string, unknown>).itemCondition).toBe('https://schema.org/NewCondition');
  });

  it('adds shipping and returns only when stated', () => {
    const none = productLd(base) as { offers: Record<string, unknown> };
    expect(none.offers.shippingDetails).toBeUndefined();
    expect(none.offers.hasMerchantReturnPolicy).toBeUndefined();

    const ld = productLd({
      ...base,
      shipping: { rate: '0.00', handlingDays: 1, transitMinDays: 2, transitMaxDays: 5 },
      returns: { days: 15, freeReturnShipping: false },
    }) as { offers: { shippingDetails: Record<string, any>; hasMerchantReturnPolicy: Record<string, any> } };
    expect(ld.offers.shippingDetails.shippingRate).toEqual({ '@type': 'MonetaryAmount', value: '0.00', currency: 'INR' });
    expect(ld.offers.shippingDetails.shippingDestination.addressCountry).toBe('IN');
    expect(ld.offers.shippingDetails.deliveryTime.transitTime).toMatchObject({ minValue: 2, maxValue: 5, unitCode: 'DAY' });
    expect(ld.offers.hasMerchantReturnPolicy).toMatchObject({
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 15,
      returnFees: 'https://schema.org/ReturnShippingFees',
    });
  });

  it('marks a final-sale piece as not returnable', () => {
    const ld = productLd({ ...base, returns: { days: 0, freeReturnShipping: false } }) as { offers: { hasMerchantReturnPolicy: Record<string, unknown> } };
    expect(ld.offers.hasMerchantReturnPolicy.returnPolicyCategory).toBe('https://schema.org/MerchantReturnNotPermitted');
  });
});
