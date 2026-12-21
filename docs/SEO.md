# SEO

How the site's search setup works and what to run after a fresh install.

## What the code does

- **Every page has its own title and description.** When a product, category,
  collection or page has no SEO title/description of its own, one is written
  from its content (`lib/seo/templates.ts`):
  - products: `22K Gold Mangalsutra – BIS Hallmarked`, described from the short
    description, purity and the shop's real shipping and return terms;
  - categories: `Buy Rings Online`, `Buy Wedding Jewellery Online`;
  - collections: `Bridal Trousseau Collection`;
  - policy pages: their own opening text.
  What you type in Admin always wins.
- **Category and collection pages carry content.** "About" paragraphs and FAQs
  (Admin → Categories / Collections) show under the products on page one, with
  FAQPage structured data. Gold, Silver, Diamond and New Arrivals read the
  category of the same slug.
- **Structured data:** Product (price, availability, shipping, returns),
  BreadcrumbList, Organization, WebSite, FAQPage, and JewelryStore with the
  showroom address and hours (Admin → SEO → local business).
- `/track`, the bag, checkout and account pages are kept out of search.

## After deploying on a store that was loaded with demo data

Run in the Postgres terminal (`psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"`):

1. `docs/sql/seo-clear-demo-boilerplate.sql`: removes the seed's "Rings
   Jewellery" / "Shop Rings jewellery at…" SEO fields so the pages write their
   own.
2. `docs/sql/seo-content.sql`: About copy and FAQs for every category and
   collection, the home page title and description, and the JewelryStore
   listing with opening hours.

Then open **Admin → SEO** and press **Save** once. SEO settings are cached, and
saving is what refreshes them; without it the home page and the JewelryStore
data keep showing the old values.

## Writing your own

- **Titles:** under 60 characters including " · Maya Jewellers"; lead with what
  the shopper searches ("22K Gold Jhumka Earrings"), not adjectives.
- **Descriptions:** 140–160 characters, specific to the page, with one true
  reason to buy (hallmark, live-rate pricing, free delivery).
- **FAQs:** questions customers actually ask on WhatsApp or in the showroom.
  Format, one per line: `Q: …` then `A: …`.
- **Product short descriptions** feed the product's meta description: write one
  real sentence per product (design, occasion, finish).
