# Google Merchant Center: setup and readiness

How to list the shop's products on Google Shopping (free listings and Shopping
ads), what the code already does, and what must be true before you apply.

Google reviews the **whole site**, not only the feed. A shop with demo products,
sample policies or a contact page that disagrees with the footer is suspended
for "misrepresentation", and a suspension is slow to lift. Do section 1 first.

---

## 1. Before you apply (blockers)

| # | Check | Where |
| --- | --- | --- |
| 1 | **Real products only.** Delete or unpublish every demo product. | Admin → Products |
| 2 | **Real photos.** The demo images are drawn illustrations; Google disapproves items whose image is not a photo of the product. Plain or white background, no text or watermark, at least 800×800 px. | Admin → Products → images |
| 3 | **Contact page matches the footer**: same address, phone, email and hours. The demo page still shows a Karol Bagh address and a placeholder number — see `docs/sql/contact-page.sql`. | Admin → CMS → Contact |
| 4 | **Privacy and Terms are your own.** Both demo pages begin "Sample text for the demo store", which fails review on sight. | Admin → CMS |
| 5 | **Shipping & Returns page states your real terms** (`docs/sql/shipping-returns.sql` applies free shipping, 2-day dispatch and 7-day returns to both the page and Admin → Settings), and they match Admin → Settings: free-shipping threshold, flat fee, dispatch and delivery days, return window, who pays return shipping, whether made-to-order pieces can be returned. | Admin → CMS, Admin → Settings |
| 6 | **About page claims are true** ("Since 1974", "Three generations"…). Remove anything that is not. | Admin → CMS → About |
| 7 | **Checkout takes a real payment** (Razorpay live keys) and the order confirmation email arrives. | Razorpay, SMTP |
| 8 | **GSTIN, BIS registration, address** are in Admin → Settings (they print on the footer and invoice). | Admin → Settings |

---

## 2. Store settings Google reads

Admin → Settings → **Shipping & returns for Google**. These become the
`shippingDetails` and `hasMerchantReturnPolicy` of every product's structured
data, which Google shows as "Free delivery · 3–5 days" and "15-day returns".

| Field | Example | Notes |
| --- | --- | --- |
| Dispatch time for ready-to-ship (days) | 2 | Made-to-order pieces use each product's lead time instead. |
| Delivery time after dispatch — from / to (days) | 2 / 6 | Courier transit time. |
| Return window (days) | 15 | 0 = no returns. |
| Return shipping free for the customer | ☐ | |
| Made-to-order pieces can be returned | ☐ | Usually not; they are then published as not returnable. |

The shipping charge comes from **Free shipping above** and **Flat shipping fee**
in the same page. Use the **same numbers** in Merchant Center (section 4) and on
the Shipping & Returns page: Google compares all three.

---

## 3. Verify and claim the domain

1. Create the account at <https://merchants.google.com> with the shop's Google
   account. Business name: **Maya Jewellers**; country: India; currency: INR.
2. Business info → **Website** → `https://mayajewellers.com` → verify with the
   **HTML tag** method. Copy only the `content="…"` value into Admin → Marketing
   → Tags → **Google site verification**, save, then press Verify in Merchant
   Center. Then **Claim**.
3. Business info: address, phone (verify by SMS) and customer service email,
   all the same as the Contact page.

---

## 4. Shipping and returns in Merchant Center

Merchant Center → Shipping and returns:

- **Shipping service** "India standard": country India, currency INR.
  - Delivery time: handling = your dispatch days, transit = your from/to days.
  - Rate: *Free over amount* → order total ≥ your free-shipping threshold is
    ₹0, otherwise the flat fee.
- **Return policy**: India, the same window and fee rule as Admin → Settings.
  Link it to `https://mayajewellers.com/pages/shipping-returns`.

Tax: not needed for India; prices on the site and in the feed already include GST.

---

## 5. Products: how they get to Google

Two routes, both built from the same catalogue reader
(`lib/merchant/catalogue.ts`), so they cannot disagree on a price.

### A. Merchant API push (recommended)

Prices follow the gold and silver rate through the day, so they must reach
Google as fast as they change. With these two variables set in Coolify, the
catalogue is pushed to Merchant Center **every time the rate import changes a
rate** (every 30 minutes when the rate moves) and by the nightly reprice:

```
GOOGLE_MERCHANT_ID=<the number at the top of Merchant Center>
GOOGLE_SERVICE_ACCOUNT_JSON=<the service account key file, on one line>
```

Create the service account in Google Cloud (enable the *Merchant API* /
*Content API for Shopping*), download a JSON key, then in Merchant Center →
Settings → Account access add the service account's email as **Admin**.
Admin → Products has a **Sync to Merchant Center** button for a manual push.

### B. Scheduled feed (fallback, or before the API is set up)

Merchant Center → Products → Feeds → Add → **Scheduled fetch**:

| Field | Value |
| --- | --- |
| File URL | `https://mayajewellers.com/api/feeds/google-shopping` |
| Username | anything, e.g. `google` |
| Password | the value of `FEED_PASSWORD` (or `CRON_SECRET` if that is not set) |
| Frequency | Daily |

Set `FEED_PASSWORD` in Coolify to a separate random string so the cron secret is
not typed into Google's dashboard. A daily fetch is slower than the rate
changes; keep route A as the main one and this as the safety net. Google also
updates prices between fetches from each product page's structured data
("automatic item updates", on by default).

---

## 6. What the code guarantees

- **One price everywhere.** The feed, the product page's structured data and
  the price on screen when the page opens all use the same variant: the
  cheapest one that can be bought (`lib/merchant/listing.ts`). Checked on all
  20 demo products: feed = page = structured data, price and availability.
- **Live prices.** The feed prices every item from the current rate, not from
  the cached nightly price.
- **Made to order is "in stock"**; sold-out ready-to-ship pieces are "out of
  stock"; products with no price or no image are skipped and reported.
- **No GTIN.** Jewellery has none; items say `identifier_exists: no`.
- **Absolute image URLs** in both the feed and the structured data.
- Category `188` (Apparel & Accessories > Jewelry); `custom_label_0` = purity
  and `custom_label_1` = category, for bidding 22K separately from silver.

---

## 7. After approval

- Merchant Center → Products → **Diagnostics** once a week. "Price mismatch"
  means a push failed: press Sync in Admin → Products and check that the
  scheduled rate import is running.
- Changing shipping or return terms: change Admin → Settings, the Shipping &
  Returns page and Merchant Center together.
