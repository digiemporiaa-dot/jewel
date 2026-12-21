-- The shop's shipping and returns terms, in one place:
--   free shipping on every order, dispatch in 2 days, delivery 2-5 days after
--   dispatch, 7-day returns on
--   ready-to-ship pieces with a free insured pickup, made-to-order final sale.
-- Needs the 20261221100000_shipping_returns_policy migration: deploy first.
-- Updates Admin -> Settings (what checkout charges and what Google reads) and
-- the Shipping & Returns page, so the three agree. Run in psql; safe to repeat.
BEGIN;

UPDATE "StoreSetting" SET
  "freeShippingAbove"     = 0,
  "flatShippingFee"       = 0,
  "shippingHandlingDays"  = 2,
  "shippingTransitMinDays" = 2,
  "shippingTransitMaxDays" = 5,
  "returnWindowDays"      = 7,
  "returnShippingFree"    = true,
  "madeToOrderReturnable" = false,
  "returnPolicy"          = '7-day returns on ready-to-ship pieces, with a free insured pickup.',
  "updatedAt"             = now()
WHERE id = 'default';

UPDATE "CmsBlock" b SET data = jsonb_build_object(
  'heading', 'Shipping',
  'align', 'left',
  'body', E'Delivery is free across India on every order.\nReady-to-ship pieces are dispatched within 2 business days and usually arrive 2 to 5 days later. Made-to-order and personalised pieces take longer; the expected date is shown on the product page before you pay.\nEvery order ships fully insured, in tamper-evident packaging. Tracking details are emailed as soon as your piece leaves the showroom. Deliveries need a signature and a photo ID matching the name on the order.'
)
FROM "CmsPage" p
WHERE b."pageId" = p.id AND p.slug = 'shipping-returns' AND b.type = 'RICH_TEXT' AND b."order" = 0;

UPDATE "CmsBlock" b SET data = jsonb_build_object(
  'heading', 'Returns',
  'align', 'left',
  'body', E'You can return an unworn ready-to-ship piece within 7 days of delivery for a full refund to your original payment method. It must come back with its tags, certificates and original box.\nWe arrange an insured pickup at no cost to you. To start a return, write to us or WhatsApp +91 70158 47393 with your order number.\nPersonalised, engraved, resized and made-to-order pieces are made for you and cannot be returned.'
)
FROM "CmsPage" p
WHERE b."pageId" = p.id AND p.slug = 'shipping-returns' AND b.type = 'RICH_TEXT' AND b."order" = 1;

-- Exchange and buyback terms were sample text, not the shop's confirmed policy,
-- and so is the "Sample text for the demo store" note. Hidden, not deleted.
UPDATE "CmsBlock" b SET "isActive" = false
FROM "CmsPage" p
WHERE b."pageId" = p.id AND p.slug = 'shipping-returns'
  AND (b."order" >= 2 OR b.data::text ILIKE '%Sample text for the demo store%');

SELECT b."order", b."isActive", b.data->>'heading' AS heading
FROM "CmsBlock" b JOIN "CmsPage" p ON p.id = b."pageId"
WHERE p.slug = 'shipping-returns' ORDER BY b."order";
SELECT "freeShippingAbove", "flatShippingFee", "shippingHandlingDays", "shippingTransitMinDays", "shippingTransitMaxDays", "returnWindowDays", "returnShippingFree", "madeToOrderReturnable"
FROM "StoreSetting" WHERE id = 'default';
COMMIT;
