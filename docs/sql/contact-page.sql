-- Replace the demo Contact page text with the shop's real details.
-- Run in the Postgres terminal: psql -U "$POSTGRES_USER" -d "$POSTGRES_DB", then paste.
-- Safe to run more than once.
BEGIN;

UPDATE "CmsBlock" b SET data = jsonb_build_object(
  'heading', 'Visit our showroom',
  'align', 'left',
  'body', E'Maya Jewellers, Shop No. 6, Bombay Wali Gali, near Subash Chowk, Main Bazar, Bahadurgarh, Haryana 124507.\nOpen every day, 10:00 AM to 7:00 PM. Book an appointment and we will keep the pieces you want to see ready for you.'
)
FROM "CmsPage" p
WHERE b."pageId" = p.id AND p.slug = 'contact' AND b.type = 'RICH_TEXT' AND b."order" = 0;

UPDATE "CmsBlock" b SET data = jsonb_build_object(
  'heading', 'Call, WhatsApp or email',
  'align', 'left',
  'body', E'Phone and WhatsApp: +91 70158 47393.\nEmail: mayajewellers124507@gmail.com. We reply within one business day.\nFor an existing order, keep your order number handy so we can help you faster.'
)
FROM "CmsPage" p
WHERE b."pageId" = p.id AND p.slug = 'contact' AND b.type = 'RICH_TEXT' AND b."order" = 1;

-- The "These are demo contact details" note.
UPDATE "CmsBlock" b SET "isActive" = false
FROM "CmsPage" p
WHERE b."pageId" = p.id AND p.slug = 'contact' AND b."order" = 2 AND b.data->>'heading' = 'Demo details';

SELECT b."order", b."isActive", b.data->>'heading' AS heading
FROM "CmsBlock" b JOIN "CmsPage" p ON p.id = b."pageId"
WHERE p.slug = 'contact' ORDER BY b."order";
COMMIT;
