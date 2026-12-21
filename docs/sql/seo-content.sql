-- SEO content for Maya Jewellers.
--   1. "About" copy and FAQs under each category and collection page.
--   2. The home page title and description.
--   3. JewelryStore (LocalBusiness) structured data with opening hours, so
--      the showroom can appear for local searches in Bahadurgarh.
--
-- Needs the 20261221200000_listing_seo_content migration (deploy first).
-- Every line is editable later in Admin -> Categories / Collections / SEO.
-- Only the shop's real terms are stated: BIS registration, live-rate pricing,
-- free insured delivery, 2-day dispatch, 2-5 day delivery, 7-day returns on
-- ready-to-ship pieces, showroom open daily 10 AM to 7 PM. Run in psql; safe
-- to repeat.
BEGIN;

UPDATE "Category" c SET "seoContent" = v.content, faqs = v.faqs
FROM (VALUES

('gold',
$$Our gold jewellery is made in 22K and 18K gold and carries the BIS hallmark: the purity mark (916 for 22K, 750 for 18K) and a six-character HUID you can check in the BIS Care app. Maya Jewellers is a BIS-registered jeweller (HM/C-9590145725).

Every price is worked out live from today's gold rate, the weight of the piece, wastage, making charges and GST, and the full breakup is shown on each product page, so you can see exactly what you are paying for. Rates update through the day, and the price is held for you once you place the order.

Shop online with free insured delivery across India, or visit our showroom in Main Bazar, Bahadurgarh, open every day from 10 AM to 7 PM.$$,
$$Q: What is the difference between 22K and 18K gold?
A: 22K gold is 91.6% pure and has the rich yellow colour traditional jewellery is known for. 18K gold is 75% pure; the added metals make it harder, which suits stone-set and everyday pieces that need to hold their shape.
Q: How is the price of a gold piece calculated?
A: Gold value (today's rate multiplied by the weight, plus wastage), plus making charges, plus GST. Each product page shows this breakup, and the gold rate is updated through the day.
Q: How do I check the hallmark?
A: Every hallmarked piece has a six-character HUID stamped on it. Enter it in the free BIS Care app to see the purity and the jeweller it was registered to.
Q: Can I return gold jewellery?
A: Unworn ready-to-ship pieces can be returned within 7 days of delivery with their tags, certificate and box; we arrange a free insured pickup. Made-to-order and personalised pieces cannot be returned.$$),

('diamond',
$$Our diamond jewellery is usually set in 18K gold, which holds stones securely and suits both yellow and white finishes. Where a piece comes with a diamond grading report, such as IGI or GIA, the lab and report number are named on the product page with a link to verify them.

Prices include the gold, the diamonds priced by carat and quality, making charges and GST, shown line by line on each piece. Solitaires, studs, pendants and bracelets ship free and insured across India, and you can see them in person at our Bahadurgarh showroom or on a video consultation.$$,
$$Q: Are your diamonds certified?
A: Certified pieces show the grading lab and report number on the product page. GIA reports can be checked straight from the link; IGI reports on IGI's website.
Q: Why is diamond jewellery set in 18K gold?
A: 18K gold is harder than 22K, so prongs and settings keep their shape and hold the stones securely. The gold carries the BIS hallmark.
Q: Can I see a diamond before buying?
A: Yes. Book a showroom visit or a video consultation and we will keep the pieces you want to see ready.$$),

('silver',
$$Our silver jewellery is 925 sterling silver: 92.5% pure silver, alloyed for strength so chains, anklets and toe rings stand up to daily wear. Hallmarked pieces carry the BIS mark for 925 silver; Maya Jewellers' BIS registration for silver is HM/C-9590145927.

Silver prices follow today's silver rate, just like our gold, with the weight, making charges and GST shown on each product. Delivery is free across India, and ready-to-ship pieces leave within 2 business days.$$,
$$Q: What does 925 sterling silver mean?
A: 92.5% pure silver, with the rest usually copper for hardness. Pure (999) silver is too soft for most jewellery.
Q: Will silver jewellery tarnish?
A: Silver slowly darkens in air and moisture. Keep it in its pouch, away from perfume and water, and wipe it with a soft cloth. Our Jewellery Care page has more tips.
Q: How is silver jewellery priced?
A: From today's silver rate and the weight of the piece, plus making charges and GST, shown on every product page.$$),

('rings',
$$Rings in 22K and 18K gold, set with diamonds or coloured stones, and in sterling silver, from everyday bands to engagement solitaires. Each product page lists the weight, purity and full price breakup, and gold rings carry the BIS hallmark.

Not sure of your size? Use the size guide on the product page, or visit our Bahadurgarh showroom to be measured. Ready-to-ship rings are dispatched within 2 business days with free insured delivery across India.$$,
$$Q: How do I find my ring size?
A: Use the size guide on any ring's page to match a ring you already own to Indian ring sizes, or come to our showroom to be measured.
Q: Can a ring be resized?
A: Most plain gold rings can be resized; some stone-set and eternity designs cannot. Write to us before ordering if you need a size that is not listed. Resized rings cannot be returned.
Q: Do diamond rings come with a certificate?
A: Diamond rings that come with a grading report show the lab and report number on the product page.$$),

('earrings',
$$Studs, jhumkas, hoops and drops in hallmarked gold, diamonds and sterling silver. Lightweight studs suit daily wear; temple and jhumka designs are made for weddings and festivals.

Every pair is priced live from the metal rate and weight, with making charges and GST listed on the product page. Earrings ship free and insured across India, and unworn ready-to-ship pairs can be returned within 7 days.$$,
$$Q: Is the price for a pair?
A: Yes, unless the product page says otherwise.
Q: Can earrings be returned?
A: Only unworn ready-to-ship pairs, within 7 days of delivery, with their tags and box. Made-to-order and personalised pairs cannot be returned.
Q: Are gold earrings hallmarked?
A: Yes. Gold earrings carry the BIS hallmark with a HUID you can check in the BIS Care app.$$),

('necklaces',
$$Necklaces, chains and chokers in 22K and 18K gold, diamond sets and sterling silver, along with gold-plated kundan and temple designs for occasions. Gold necklaces carry the BIS hallmark; gold-plated pieces are clearly labelled and sold at a fixed price, not by the gold rate.

Each piece lists its length, weight and full price breakup. Heavier bridal necklaces are often made to order, and the expected date is shown before you pay.$$,
$$Q: What is the difference between gold and gold-plated?
A: Gold necklaces are solid 22K or 18K gold and BIS hallmarked. Gold-plated pieces have a layer of gold over brass, cost far less, and are not hallmarked.
Q: Which chain length should I choose?
A: 16 to 18 inches sits at the collarbone; 20 to 22 inches falls below it and suits pendants. The length is listed on every product.
Q: Does a necklace come with matching earrings?
A: Only when the title and description say it is a set; otherwise the necklace is sold on its own.$$),

('bracelets',
$$Bracelets, cuffs and tennis bracelets in hallmarked gold and diamonds, and sterling silver designs for everyday wear. Each piece lists its length or inner size, weight and price breakup.

Ready-to-ship bracelets are dispatched within 2 business days with free insured delivery across India, and unworn pieces can be returned within 7 days.$$,
$$Q: How do I choose a bracelet size?
A: Measure your wrist snugly and add about 1.5 to 2 cm for a comfortable fit. Cuffs list their inner size on the product page.
Q: Are diamond bracelets certified?
A: Where a grading report comes with the piece, the lab and report number are shown on the product page.$$),

('bangles',
$$Bangles and kadas in 22K gold, bridal bangle sets and gold-plated designs. Gold bangles carry the BIS hallmark and are priced live from today's gold rate, weight, making charges and GST.

Bangle sizes are the inner diameter in inches, such as 2.4 or 2.6. Match the size of a bangle that already slips over your hand comfortably, or visit our Bahadurgarh showroom to try them on.$$,
$$Q: What bangle size do I need?
A: Sizes are the inner diameter in inches; 2.4 and 2.6 are the most common. If a bangle you own fits well, choose the same inner diameter.
Q: Is the price for one bangle or a pair?
A: The product page says whether the price is for one bangle, a pair or a set.$$),

('mangalsutra',
$$Mangalsutras in 22K and 18K gold with traditional black beads, from short daily-wear chains to longer designs with a gold or diamond pendant. The gold is BIS hallmarked and the price follows today's gold rate, with the breakup on every product.

Ready-to-ship mangalsutras are dispatched within 2 business days with free insured delivery across India. For a custom length or design, book a showroom visit or video consultation.$$,
$$Q: Which mangalsutra length should I choose?
A: 16 to 18 inches sits close to the neck for daily wear; 20 to 24 inches suits traditional longer styles.
Q: Can I get a mangalsutra made to my design?
A: Yes. Book an appointment or a video consultation and we will discuss the design, weight and timeline with you.$$),

('wedding',
$$Wedding jewellery for the bride and the family: necklace sets, bangles, jhumkas, mangalsutras and rings in BIS hallmarked gold and diamonds, with gold-plated options for the many functions around the wedding.

Heavier pieces are often made to order, so plan early; the expected delivery date is shown before you pay. Book a showroom visit in Bahadurgarh or a video consultation to see a full set together.$$,
$$Q: How early should we order wedding jewellery?
A: For made-to-order pieces, allow the lead time shown on the product page plus delivery. Ordering a month or more ahead leaves time for any adjustments.
Q: Can we see the jewellery before buying?
A: Yes. Book a showroom visit or a video consultation and we will have the pieces ready.
Q: Will the price change with the gold rate after we order?
A: No. Today's rate is held once you place the order, and the price you pay is final.$$),

('gifting',
$$Gifts in gold, diamonds and silver: pendants, studs, chains and small sets for birthdays, anniversaries and festivals, plus gold-plated gift sets at lower prices.

Every piece comes boxed and ships free and insured across India, and gold pieces carry the BIS hallmark. Ready-to-ship gifts leave within 2 business days and usually arrive 2 to 5 days later.$$,
$$Q: Can I send a gift straight to someone else?
A: Yes. Enter their name, address and phone number as the delivery address at checkout; the order confirmation and invoice come to your email.
Q: Can a gift be returned?
A: Unworn ready-to-ship pieces can be returned within 7 days of delivery. Personalised and made-to-order pieces cannot.$$),

('new-arrivals',
$$The newest designs at Maya Jewellers, in hallmarked gold, diamonds and silver. New pieces are added regularly, so check back often.

Like everything in the shop, new arrivals are priced live from today's metal rate with the full breakup on the product page, and ship free and insured across India.$$,
NULL)

) AS v(slug, content, faqs)
WHERE c.slug = v.slug;

UPDATE "Collection" c SET "seoContent" = v.content, faqs = v.faqs
FROM (VALUES

('bridal',
$$The Bridal Trousseau brings together the pieces a bride wears through the wedding: necklace sets, bangles, jhumkas and mangalsutras in BIS hallmarked gold and diamonds.

Many bridal pieces are made to order, with the expected date shown before you pay. Visit our Bahadurgarh showroom or book a video consultation to see a complete trousseau and plan the weights and budget with us.$$,
$$Q: Can I customise a bridal set?
A: Yes. Book an appointment and we will discuss design, gold weight and timeline. Customised pieces cannot be returned.
Q: How is a bridal set priced?
A: Each piece is priced from today's gold rate, weight, making charges and GST, with the breakup on the product page.$$),

('everyday-gold',
$$Everyday Gold is lightweight 22K and 18K jewellery made for daily wear: slim chains, studs, small pendants and rings that sit comfortably from morning to night. Every piece is BIS hallmarked and priced live from today's gold rate.

Ready-to-ship pieces are dispatched within 2 business days with free insured delivery across India.$$,
NULL),

('diamond-solitaires',
$$Diamond Solitaires collects our single-stone rings and studs, set in 18K gold. Where a solitaire comes with a grading report, the lab and report number are shown on the product page with a link to verify them.

See them in person at our Bahadurgarh showroom or on a video consultation before you decide.$$,
NULL)

) AS v(slug, content, faqs)
WHERE c.slug = v.slug;

-- Home page and site defaults.
INSERT INTO "SeoSettings" (id, "defaultTitle", "defaultDescription", "localBusinessEnabled", "businessType", "openingHours", "updatedAt")
VALUES (
  'default',
  'Maya Jewellers Bahadurgarh – Gold & Diamond Jewellery',
  'BIS hallmarked gold, diamond and silver jewellery from Maya Jewellers, Bahadurgarh. Live gold-rate pricing, free insured delivery across India and 7-day returns.',
  true,
  'JewelryStore',
  '[{"days":["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],"opens":"10:00","closes":"19:00"}]'::jsonb,
  now()
)
ON CONFLICT (id) DO UPDATE SET
  "defaultTitle"         = EXCLUDED."defaultTitle",
  "defaultDescription"   = EXCLUDED."defaultDescription",
  "localBusinessEnabled" = true,
  "businessType"         = 'JewelryStore',
  "openingHours"         = EXCLUDED."openingHours",
  "updatedAt"            = now();

-- The home page's own SEO fields win over the defaults above, so set them too
-- when the shop has a CMS home page.
UPDATE "CmsPage" SET
  "seoTitle"       = 'Maya Jewellers Bahadurgarh – Gold & Diamond Jewellery',
  "seoDescription" = 'BIS hallmarked gold, diamond and silver jewellery from Maya Jewellers, Bahadurgarh. Live gold-rate pricing, free insured delivery across India and 7-day returns.'
WHERE slug = 'home';

SELECT 'categories with content' AS what, count(*) FROM "Category" WHERE "seoContent" IS NOT NULL
UNION ALL SELECT 'collections with content', count(*) FROM "Collection" WHERE "seoContent" IS NOT NULL
UNION ALL SELECT 'local business on', count(*) FROM "SeoSettings" WHERE "localBusinessEnabled";
COMMIT;
