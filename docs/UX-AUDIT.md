# UI/UX audit: mayajewellers.com

**Date:** 17 Dec 2026 · **Scope:** live site, 15 pages × mobile (iPhone 13) and desktop (1440px), plus the code behind them.
**Method:** Playwright screenshots, automated checks run in the page (contrast, tap targets, labels, alt text, overflow, console errors), a manual visual review, a code review, and the `ui-ux-pro-max` guidelines.

Pages checked: `/`, `/c/gold`, `/collections`, `/search`, `/cart`, `/checkout`, `/my-account`, `/signup`, `/wishlist`, `/appointments`, `/track`, `/blog`, `/pages/about`, `/admin/login`, plus a 404 page.

---

## Summary

The design language (deep green, ivory and brass, Playfair + Montserrat, sharp 2px corners) **fits a heirloom jewellery brand** and looks premium. The skill database suggests glassmorphism for luxury e-commerce. I don't recommend that here: this editorial, minimal style builds more trust for jewellery.

The real problems are in three areas:

1. **Store content is missing.** 14 navigation links return 404, there are no products, no metal rates, and no hero images.
2. **A styling bug.** 110 Tailwind opacity classes generate no CSS at all.
3. **Accessibility basics.** Tap targets are too small, some text has low contrast, and some text is 11px.

| Severity | Count |
| --- | --- |
| 🔴 Critical (fix before launch) | 3 |
| 🟠 High | 4 |
| 🟡 Medium | 6 |
| ✅ Already good | 9 |

---

## 🔴 Critical

### C1. 14 links in the menu and footer go to 404
Checked on the live site:

| Broken link | Where it appears |
| --- | --- |
| `/c/rings`, `/c/earrings`, `/c/necklaces`, `/c/bracelets`, `/c/bangles`, `/c/mangalsutra`, `/c/wedding`, `/c/gifting` | Main navigation (8 of the 13 menu items) |
| `/pages/privacy`, `/pages/terms` | Footer (**Razorpay checks these before approving live payments**) |
| `/pages/shipping-returns`, `/pages/contact`, `/pages/jewellery-care` | Footer → Help |
| `/pages/about`, `/pages/hallmark`, `/pages/certifications` | Footer → About |

**Cause:** the database was never seeded or bootstrapped. The menu fallback links to categories and pages that don't exist.
**Fix:**
- `npm run db:bootstrap` (or the seed) creates 7 policy pages (privacy, terms, shipping-returns, contact, jewellery-care, hallmark, certifications) without touching existing data. They are created as **DRAFT**, so they keep returning 404 until you review and **Publish** each one in **Admin → CMS**. Run bootstrap the same way as the seed (database temporarily public). See `docs/COOLIFY.md` step 6.
- Create the categories in **Admin → Categories**, and the "Our Story" (`about`) page in **Admin → CMS**.
- Or remove the categories you don't need from **Admin → Navigation**.

### C2. The homepage looks empty: no products, rates or images
- The hero image area only shows the text "Maya Jewellers" in a box, and the second banner shows a faint "T" (contrast 1.11:1).
- The rate ticker says **"Today's rates are being updated"** permanently, because no metal rate has been entered.
- No product rows appear. There is about 80px of blank space after the trust badges.
- `/c/gold` shows "No pieces found".

**Fix (in admin, no code):** Metal Rates → enter today's rates. Products → add at least 8–12 products with photos. CMS → Homepage → upload the hero and banner images (R2 storage must be configured first).

### C3. Tailwind opacity classes silently do nothing (110 uses)
`tailwind.config.ts` defines the colours as `'var(--paper)'`. With that format Tailwind can't apply an opacity modifier, so classes like `text-paper/70`, `bg-ink/40`, `border-line/60` and `hover:bg-brass/90` **generate no CSS**. I confirmed this on the live stylesheet.

What you see because of it:
- **The mobile menu has no dark backdrop** (`bg-ink/40` → transparent). The page behind it stays fully bright, so it's unclear the menu is a modal.
- **Footer headings "SHOP / HELP / ABOUT" are almost invisible.** `text-paper/70` didn't apply, so the eyebrow's default grey-brown sits on dark green at **1.89:1 contrast** (needs 4.5:1).
- 18 `border-line/60` and 17 `divide-line/60` dividers render at full strength or not at all, so the designed subtle lines are lost.
- The Subscribe hover state (`bg-brass/90`) does nothing.

**Fix (code, about 15 lines):** store each colour as RGB channels and give Tailwind an `<alpha-value>` slot:
```css
/* globals.css */
--paper-rgb: 250 248 244;  --ink-rgb: 26 24 21;  /* …one per token */
```
```ts
// tailwind.config.ts
paper: 'rgb(var(--paper-rgb) / <alpha-value>)',
```
All 110 classes then start working without touching any component.

---

## 🟠 High

### H1. Header icons are below the 44×44px touch size
| Element | Size now | Minimum |
| --- | --- | --- |
| Search / Wishlist / Cart icons (mobile header) | 32×32 | 44×44 |
| Menu (hamburger) button | 34×34 | 44×44 |
| Footer "Privacy · Terms · Cookie preferences" | ~40×16 | 44px tall |

`components/layout/Header.tsx:56-63` uses `p-1.5`. Change it to `p-2.5` (or `min-w-11 min-h-11 inline-flex items-center justify-center`). On a phone, these are the most-tapped buttons on the site.

### H2. The Subscribe button fails contrast
Ivory text on brass `#a8813c` at 13px = **3.37:1** (needs 4.5:1). Either use ink `#161513` text on brass (5.1:1), or darken the button background to `#8a6a2f` and keep the ivory text (4.7:1). Velvet green text on brass is only 3.7:1, so it doesn't fix the problem.

### H3. Text at 11px
`.eyebrow` (`globals.css:81`) is 11px, and the rate ticker is 11.2px. Both appear on every page: "THE BRIDAL EDIT", "PERSONAL CONSULTATION", footer headings. Letter-spaced uppercase holds up a little at that size, but the guideline minimum is 12px. Change it to `0.75rem` (12px).

### H4. The cookie banner covers a third of the mobile screen
On mobile the banner is about 290px tall and covers the hero's second button, "Book a showroom visit", and the bottom of forms (sign-in, appointment). Make it compact: shorten the copy to 1–2 lines and put the buttons in the same row (about 120px total). The banner itself is good: Decline and Accept have equal weight, which is GDPR/DPDP-friendly.

---

## 🟡 Medium

| # | Issue | Where | Fix |
| --- | --- | --- | --- |
| M1 | The empty category says "Try adjusting or clearing your filters" even when no filter is applied | `components/storefront/ProductGrid.tsx:16` | Show that line only when filters are active. Otherwise: "New pieces arriving soon. Book a showroom visit to see the full collection." |
| M2 | The category page eyebrow says "MAYA JEWELLERS" where you'd expect breadcrumbs | `/c/[category]` | Breadcrumb: `Home / Gold`. Helps both navigation and SEO (BreadcrumbList schema). |
| M3 | Sign-in: "Send login code" is pale grey (disabled) with no reason given, and "Create account" also looks disabled | `/my-account` | Keep the button enabled and validate on submit, or add a hint below the email field: "Enter your email to continue". Make "Create account" look like a normal secondary button. |
| M4 | "Request appointment" is also greyed out until all fields are filled, with no hint | `/appointments` | Same pattern: enable it and show the error next to each field. |
| M5 | 13 categories in one line in the desktop nav (letter-spaced, 13px) | Desktop header | Too much for one row. Make "Gold / Diamond / Silver" mega-menus with type (Rings, Earrings…) underneath, or show 6–7 top items. |
| M6 | The 404 page returns a 404 for its own image or font request (console error) | Every 404 | Small: find and fix the missing asset. |

---

## ✅ Already good

- **No horizontal scroll** on any page, mobile or desktop.
- Every `<img>` has `alt`, and every input has a `<label>`.
- **Skip-to-content link** (`#main`) is present.
- `:focus-visible` gives a clear brass outline for keyboard users.
- `prefers-reduced-motion` is respected (ticker and spin wheel).
- Mobile menu: `role="dialog"`, `aria-modal`, closes on Escape, focus moves inside, and the button has `aria-expanded`.
- `lang="en-IN"`, one `<h1>` per page, and sensible titles.
- Trust strip (BIS Hallmarked, Certified Diamonds, Live Rate Pricing, Pan-India Delivery) is good jewellery-specific reassurance.
- Admin login is clean and minimal, with the "Authorized staff only" notice.

---

## Fix order

1. **Admin content (today, no code):** run bootstrap, add categories and the About page, enter metal rates, add 10+ products with photos, upload hero images. This fixes C1 and C2.
2. **Code (one small PR):** C3 colour tokens, H1 tap targets, H2 Subscribe contrast, H3 12px eyebrow, H4 compact cookie banner, M1 empty-state copy. ✅ Done. The same change also fixed two bugs found while checking it: the open mobile menu sat under the cookie banner (the header's stacking context trapped it, so it is now portalled to `<body>`), and the banner had no background at all (`bg-paper/98` is not on Tailwind's opacity scale).
3. **Then:** M2 breadcrumbs, M3/M4 form button behaviour, M5 nav restructure. ✅ Done:
   - **M2:** listing pages show `Home / …` with BreadcrumbList data.
   - **M3/M4:** the sign-in and appointment buttons stay pressable and name the missing field.
   - **M5:** the desktop nav keeps one row and moves the rest under **More** (8 items at 1024px, 10 at 1280px, all from 1536px).
   - **M6:** not a bug. The only failed request on the 404 page is the page itself, which the browser logs as a console error.
4. **Re-audit with real products:** product page, image zoom/gallery, price breakup, size guide, cart, checkout and Razorpay flow. These couldn't be audited yet because the store has no products.
