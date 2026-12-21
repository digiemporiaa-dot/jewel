-- Clear the SEO title and description the demo seed filled in with boilerplate,
-- so each page writes its own from what it contains (lib/seo/templates.ts):
--   categories:  "Rings Jewellery" / "Shop Rings jewellery at Maya Jewellers."
--   products:    title = the product name, description = its short description
-- Only fields that are *exactly* that boilerplate are cleared. Anything you
-- wrote yourself in Admin is left alone. Run in psql; safe to repeat.
BEGIN;

UPDATE "Category" SET "seoTitle" = NULL
WHERE "seoTitle" = name || ' Jewellery';

UPDATE "Category" SET "seoDescription" = NULL
WHERE "seoDescription" = 'Shop ' || name || ' jewellery at Maya Jewellers.';

UPDATE "Product" SET "seoTitle" = NULL
WHERE "seoTitle" = name;

UPDATE "Product" SET "seoDescription" = NULL
WHERE "seoDescription" = "shortDescription";

SELECT 'categories still with an SEO title' AS what, count(*) FROM "Category" WHERE "seoTitle" IS NOT NULL
UNION ALL SELECT 'products still with an SEO title', count(*) FROM "Product" WHERE "seoTitle" IS NOT NULL;
COMMIT;
