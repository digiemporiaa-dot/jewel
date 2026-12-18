# Coolify installation guide

Step-by-step: from an empty VPS to a live Maya Jewellers store on Coolify (v4).

```
Browser ──HTTPS──▶ Coolify proxy (Traefik, Let's Encrypt)
                          │
                          ▼
                 app container :3000  (this repo's Dockerfile)
                          │  internal Docker network only
                          ▼
                 PostgreSQL 16 (Coolify-managed database)
```

Background and the reasoning behind each setting live in
[`DEPLOYMENT.md`](./DEPLOYMENT.md). This page is the checklist.

---

## 0. What you need

| Item | Notes |
| --- | --- |
| VPS | Ubuntu 22.04/24.04, **2 vCPU / 4 GB RAM** minimum (the Next.js build is the memory-hungry part), 30 GB+ disk |
| Domain | e.g. `shop.example.com`, with an **A record → VPS IP** (and AAAA if you use IPv6) |
| GitHub access | The repo `digiemporiaa-dot/jewel` is private → connect it through a Coolify **GitHub App** |
| Open ports | `22`, `80`, `443`, and `8000` (Coolify dashboard — close it again once you put the dashboard on a domain) |

Generate two secrets on any machine now; you will paste them in step 4:

```bash
openssl rand -base64 32   # AUTH_SECRET
```

```bash
openssl rand -hex 32      # CRON_SECRET
```

---

## 1. Install Coolify on the VPS

SSH in as root and run the official installer:

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Open `http://<server-ip>:8000`, create the admin account **immediately**
(the first visitor becomes the owner), and finish the onboarding with
**"This Machine" / localhost** as the server.

Optional but recommended: **Settings → Instance's Domain** → `https://coolify.example.com`
so the dashboard itself gets TLS, then close port 8000 in your firewall.

---

## 2. Create a project and the PostgreSQL database

1. **Projects → + Add** → name it `maya-jewellers` → open the `production` environment.
2. **+ New → Databases → PostgreSQL** → pick **PostgreSQL 16**.
3. Leave **"Make it publicly available"** OFF.
4. **Start** it, then copy **Postgres URL (internal)** — it looks like
   `postgres://postgres:<password>@<random-id>:5432/postgres`.
5. **Backups** tab → enable a scheduled backup (daily, keep ≥ 30). Point it at
   S3/R2 storage if you have it, so backups live off the server.

> Use the **internal** URL. It only resolves inside Coolify's Docker network, so
> the database is never reachable from the internet.

---

## 3. Create the application

1. **Sources → + Add → GitHub App** and install it on `digiemporiaa-dot/jewel`
   (skip if already connected).
2. In the project: **+ New → Private Repository (with GitHub App)** → select
   `digiemporiaa-dot/jewel`.
3. Settings:

| Field | Value |
| --- | --- |
| Branch | `main` |
| Build Pack | **Dockerfile** |
| Base Directory | `/` |
| Dockerfile Location | `/Dockerfile` |
| Ports Exposes | `3000` |
| Domains | `https://shop.example.com` (the `https://` makes Coolify issue the certificate) |

Do **not** set a Pre-deployment Command for migrations — the image already runs
them (see step 5).

### Alternative: Docker Compose build pack (database in the same stack)

If you picked **Build Pack → Docker Compose**, Coolify uses `docker-compose.yml`,
which starts its own Postgres (`db`). Then skip step 2 and set these variables
**in addition to** step 4. Otherwise the deploy fails with
`required variable POSTGRES_DB is missing a value`.

```env
POSTGRES_USER=maya
POSTGRES_PASSWORD=<openssl rand -hex 24>
POSTGRES_DB=maya
DATABASE_URL=postgresql://maya:<same password>@db:5432/maya?schema=public
```

- Host is `db` (the compose service name), not `localhost`.
- Use only letters and digits in the password, or URL-encode it in `DATABASE_URL`.
- Assign the domain to the **app** service (Coolify lists each service), port `3000`.
- The `seed` service is a one-off tool. It's built but never started.
- Coolify's database backups only cover separately created databases. With this
  option, schedule `pg_dump` yourself (see `DEPLOYMENT.md → Backups`).

The **Dockerfile** build pack with a separate database (steps 2–3) is
recommended: you get one-click backups, and the DB lifecycle stays separate from app deploys.

---

## 4. Environment variables

App → **Environment Variables** → *Developer view* lets you paste a block.

### Required

```env
DATABASE_URL=<Postgres URL (internal) from step 2>
AUTH_SECRET=<openssl rand -base64 32>
AUTH_TRUST_HOST=true
NEXTAUTH_URL=https://shop.example.com
NEXT_PUBLIC_SITE_URL=https://shop.example.com
SITE_URL=https://shop.example.com
CRON_SECRET=<openssl rand -hex 32>
```

- `NEXT_PUBLIC_SITE_URL` is compiled into the bundle → tick **Build Variable /
  Available at Buildtime** for it. Changing it later needs a **redeploy**, not a
  restart. `SITE_URL` is the runtime copy and wins if both are set.
- `AUTH_TRUST_HOST=true` is mandatory behind Coolify's proxy, otherwise every
  sign-in fails with `UntrustedHost`.

### Needed before real customers can log in / order

Customers sign in with a one-time code. With nothing configured the code only
goes to the server log, so set at least email:

```env
SMTP_HOST=smtp.resend.com
SMTP_PORT=587
SMTP_USER=resend
SMTP_PASSWORD=<api key>
SMTP_FROM=Maya Jewellers <noreply@shop.example.com>
OTP_CHANNELS=email
SMS_PROVIDER=console
```

Switch to `SMS_PROVIDER=msg91` (+ `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`) and
`OTP_CHANNELS=email,phone` once SMS delivery works.

### Integrations (each stays in simulated mode while blank)

```env
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

SHIPROCKET_EMAIL=
SHIPROCKET_PASSWORD=
SHIPROCKET_WEBHOOK_TOKEN=
SHIPROCKET_PICKUP_PINCODE=110005
SHIPROCKET_PICKUP_LOCATION=Primary

R2_ENDPOINT=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_URL=

GOOGLE_MERCHANT_ID=
GOOGLE_SERVICE_ACCOUNT_JSON=
```

- `GOOGLE_SERVICE_ACCOUNT_JSON` must be marked **Is Literal** in Coolify — the key
  contains `$` and newlines that normal interpolation mangles.
- Leave `UPSTASH_REDIS_*` blank — they are only for Vercel. A single Coolify
  container rate-limits in memory.
- Leave `OTP_DEBUG_PHONES` blank in production.

The full commented list is in [`.env.example`](../.env.example).

---

## 5. Deploy

Click **Deploy** and watch the build log. The first build takes ~3–6 minutes.

On every container start the image runs:

```
prisma migrate deploy  →  node server.js
```

so the schema is always migrated before the server accepts traffic. If a
migration fails, the container exits and Coolify keeps the previous version
running.

**Health check** — app → **Configuration → Healthcheck**: enable it, path
`/api/health`, port `3000`. It answers `200 {"status":"ok"}` when Postgres is
reachable and `503` when it is not. (The Dockerfile also carries this as a
`HEALTHCHECK`.)

---

## 6. Load the demo store (optional, first install only)

`prisma/demo/demo-data.sql` holds a complete demo store: 20 products with
images (in `public/products`), 12 categories with images, 3 collections, metal
rates with prices already calculated, making charges, menus, the homepage with
hero images, the About page, 7 published policy pages with sample text, 2 blog
posts and the email campaigns. It ships inside the image, so nothing has to run
on your own machine.

> ⚠️ It **replaces** the catalogue, menus, pages, blog and store settings.
> Staff users, customers and orders are not touched. Never run it on a store that
> already has real products.

1. Create your admin user first (step 7).
2. App → **Terminal** → run:

   ```bash
   node /opt/prisma-cli/node_modules/prisma/build/index.js db execute --file /app/prisma/demo/demo-data.sql --schema /app/prisma/schema.prisma
   ```

   It prints `Script executed successfully.` It runs in one transaction, so on
   any error nothing is changed.
3. **Restart** the app so cached settings and menus reload.
4. Replace the demo details: **Store Settings** (phone, address, GSTIN are fake),
   **Metal Rates** (demo rates), and the sample text on Privacy, Terms and Contact.

The demo images are illustrations, not photographs. Replace them with real
product photos before launch.

> Do **not** run `npm run db:seed` against production: it deletes every staff
> user, including the admin you created.

## 7. Create the admin user, then set up the store

Coolify → PostgreSQL resource → **Terminal** → `psql -U postgres -d postgres`, then
(email in lowercase, password of 10+ characters, no single quotes):

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
INSERT INTO "User" (id, email, name, "passwordHash", role, "isActive", "createdAt", "updatedAt")
VALUES (gen_random_uuid()::text, 'owner@example.com', 'Owner',
        crypt('YourStrongPassword', gen_salt('bf', 10)), 'SUPER_ADMIN', true, now(), now())
ON CONFLICT (email) DO UPDATE
SET "passwordHash" = EXCLUDED."passwordHash", role = 'SUPER_ADMIN', "isActive" = true, "updatedAt" = now();
DROP EXTENSION pgcrypto;
```

Running it again with the same email resets that password.

Then sign in at `/admin`:

1. **Store Settings**: brand name, logo, phone, WhatsApp, address, GST number.
2. **Metal Rates**: today's gold, silver and platinum rates.
3. **Staff**: add the rest of your team with their own roles.
4. Replace the demo products, or add your own if you skipped step 6.

## 8. Scheduled tasks (do not skip)

Nothing calls the cron endpoints by itself. Without them prices never refresh
after a rate change and no reminder/campaign emails go out — silently.

App → **Scheduled Tasks → + Add**, one per row. Coolify runs the command
**inside the app container**, which is Alpine and has `wget` but **no `curl`**,
so use this form (calls the app directly on localhost):

| Name | Frequency | Command |
| --- | --- | --- |
| recompute-prices | `*/15 * * * *` | `wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/recompute-prices` |
| shipment-reconciliation | `0 * * * *` | `wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/shipment-reconciliation` |
| abandoned-cart | `*/30 * * * *` | `wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/abandoned-cart` |
| campaigns | `30 3 * * *` | `wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/campaigns` |
| fetch-gold-rates | `*/30 * * * *` | `wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/fetch-gold-rates` |

`30 3 * * *` is 03:30 UTC = 09:00 IST (the server runs in UTC). `*/30 * * * *`
runs at :00 and :30 of every hour, whatever the time zone.

### Gold and silver rate import (every 30 minutes)

`fetch-gold-rates` reads 24K, 22K and 18K from the "Gold Price In Karat" panel of
`GOLD_RATE_SOURCE_URL` (default: All India Bullion, Delhi), and fine silver from
its "RETAIL 999 per kg" line, then reprices the catalogue. Each silver purity is
priced from the 999 rate by its fineness: 925 silver = 999 rate ÷ 1000 × 0.925. It changes nothing when the page can't be read, the karats don't agree
with each other (22K ≈ 91.6% and 18K = 75% of 24K), or a rate moves more than
`GOLD_RATE_MAX_CHANGE_PCT` (default 8%) from the current one. A refused run shows
as failed under **Dashboard → System health** and the next run tries again; if it
keeps failing, enter the rate by hand. A run that finds the same rates writes
nothing, so the rate history only grows when the rate really changes.

Silver is checked on its own. If its line can't be read or its move is over the
limit, gold is still updated, silver keeps its old rate, and the run shows as
failed with the silver reason.

Check what it would do, without saving (app Terminal):

```bash
wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:3000/api/cron/fetch-gold-rates?dryRun=1"
```

If the stored rate is stale (for example the demo rate), the first run is refused
by the 8% limit. After checking the page, run it once by hand with the limit lifted:

```bash
wget -qO- --post-data="" --header="Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:3000/api/cron/fetch-gold-rates?acceptLargeMove=1"
```

Check it worked: Admin **Dashboard → System health** shows each job's last run.
*"never run"* means the task is not wired up. Look again an hour after deploying.

---

## 9. Webhooks

In the provider dashboards:

- **Razorpay** → Webhooks → `https://shop.example.com/api/webhooks/razorpay`,
  same secret as `RAZORPAY_WEBHOOK_SECRET`. Events: `payment.captured`,
  `payment.failed`, `order.paid`, `refund.processed`.
- **Shiprocket** → `https://shop.example.com/api/webhooks/logistics`, header
  `x-api-key: <SHIPROCKET_WEBHOOK_TOKEN>`. Use `/logistics`, **not**
  `/shiprocket` — their form rejects URLs containing "shiprocket", "sr" or "kr".

---

## 10. Verify

```bash
curl -s https://shop.example.com/api/health
```
→ `{"status":"ok","database":"up",...}`

```bash
curl -sI https://shop.example.com/admin
```
→ `307` redirect to sign-in

```bash
curl -si -X POST https://shop.example.com/api/cron/campaigns | head -1
```
→ `401` (cron is protected)

```bash
curl -s https://shop.example.com/sitemap.xml | head
```
→ URLs on **your** domain, not `localhost`

Then place a test order end to end (Razorpay test keys first).

---

## Updating

- **Auto-deploy**: app → **Configuration → General → Automatic Deployment** (with
  the GitHub App, every push to `main` redeploys).
- **Manual**: click **Redeploy**.
- Take a database backup (**Backups → Backup Now**) before deploying anything that
  adds a migration in `prisma/migrations/`.

---

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `required variable POSTGRES_DB is missing a value` | Build pack is **Docker Compose**. Either switch it to **Dockerfile** (step 3) or add the `POSTGRES_*` variables (step 3, *Alternative*). |
| Build killed / `exit code 137` | Out of memory during `next build`. Use a 4 GB server or add 2–4 GB swap. |
| Sign-in fails with `UntrustedHost` | `AUTH_TRUST_HOST=true` missing. |
| Sign-in loops back to the login page | `AUTH_SECRET` changed between deploys, or `NEXTAUTH_URL` doesn't match the domain. |
| `/api/health` → `503` | `DATABASE_URL` wrong, or the public URL was used instead of the internal one. Check the DB resource is running. |
| Container restarts right after start | `prisma migrate deploy` failed — read the app logs; usually an unreachable `DATABASE_URL`. |
| Canonical URLs / sitemap show `localhost` | `NEXT_PUBLIC_SITE_URL` not set as a build variable → set it, **Redeploy**. Or set `SITE_URL`. |
| `502 Bad Gateway` | Ports Exposes isn't `3000`, or the app is still starting (give it ~40 s). |
| No certificate | DNS doesn't point at the server yet, or the domain was entered without `https://`. |
| Customers never receive a login code | SMTP not set — the code is only in the logs. See step 4. |
| Prices don't change after a rate update | Scheduled tasks missing (step 8). |
| Scheduled task fails with `curl: not found` | Use the `wget` commands above. |
