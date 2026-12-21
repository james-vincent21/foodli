# foodli: web platform

Marketplace for home-cooked food: customers order from several home kitchens in one checkout, cooks run their kitchen from a dashboard, and the foodli team manages everything from the admin panel. The mobile app uses the same API at `/api/v1`.

**Stack:** Next.js 16 (App Router) · TypeScript · Hono API · PostgreSQL + Prisma 7 · Redis + BullMQ worker · Better Auth · Stripe · Cloudinary · SMTP email · HTTP SMS gateway · Docker + Caddy.

## Run it locally

Requires Node 22 and Docker.

```bash
npm install
cp .env.example .env.local        # then fill BETTER_AUTH_SECRET at least
npm run services:up               # Postgres on :5452, Redis on :6392
npm run db:migrate                # create the tables
npm run db:seed                   # cities, zones, cuisines, settings, demo kitchens and accounts
npm run dev                       # http://localhost:3000
npm run worker                    # second terminal: sends SMS/email, expires unpaid orders, runs live updates on :3030
```

Without Redis the app still works: notifications are sent from the web process instead of the worker.

### Live updates and the notification bell

Signed-in people see changes without reloading: a new order appears on the kitchen's and admin's order lists,
the customer's order page moves along as the kitchen cooks and the rider delivers, and the bell in the header shows a red dot and
the number of unread notices. It works like this:

- The worker runs a socket.io server on `REALTIME_PORT` (3030). Browsers connect to `NEXT_PUBLIC_REALTIME_URL` in development;
  in production leave that empty: Caddy sends `/socket.io/*` on the site's own domain to the worker.
- The connection is signed in with the normal session cookie. Each person joins their own room; admins also join `admins`.
- Services call `live.changed(...)` (the page fetches its data again in place) and `inbox.push(...)` (a bell notice, stored in
  `UserNotification`) from `src/server/realtime`. Messages go through Redis, so any web process can send them.
- If the live connection is down, pages that show orders fall back to checking every few seconds.
- The mobile app can use the same socket (pass the session token as `auth.token`) and `GET /api/v1/notifications`,
  `POST /api/v1/notifications/read`.

### Demo accounts (from the seed)

Password for all of them: `ChangeMe123!`

| Role | Email |
| --- | --- |
| Admin | `admin@foodli.local` |
| Cook | `nanis-kitchen@foodli.local` (also `biryani-ghor@`, `pitha-bari@`, `green-bowl@`, `wok-bari@`) |
| Customer | `customer@foodli.local` |
| Delivery | `rider@foodli.local` |

In development the SMS login code is printed in the terminal, and so are emails when SMTP is not set.

## Super admin

The email in `SUPER_ADMIN_EMAILS` becomes admin the first time it signs in with the address verified (Google sign-in, or the confirmation link after email sign-up). Only a super admin can add or remove other admins, and no one can demote or block a super admin. Nobody can register that address with a password before it is verified; it must come through Google first.

## Services to connect

Fill these in `.env.local` (development) or `.env` (production). Every variable is explained in `.env.example`.

| Service | Variables | Without it |
| --- | --- | --- |
| Better Auth | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | required |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (redirect URI `{APP_URL}/api/auth/callback/google`) | Google button hidden |
| Cloudinary | `CLOUDINARY_URL`, or `CLOUDINARY_CLOUD_NAME` + `CLOUDINARY_API_KEY` + `CLOUDINARY_API_SECRET` | photos saved to `./storage` (development only) |
| Email (Gmail app password) | `SMTP_USER`, `SMTP_PASS` (`SMTP_HOST`/`SMTP_PORT` default to Gmail) | emails printed to the log |
| SMS gateway | `SMS_API_URL`, `SMS_API_KEY`, `SMS_SENDER_ID` (+ `SMS_FIELD_*` names) | codes printed to the log, so mobile login only works in development |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Cash on Delivery only; promotion slots can't be bought |
| Parcelo courier | `PARCELO_CLIENT_ID`, `PARCELO_CLIENT_SECRET`, `PARCELO_WEBHOOK_SECRET` (`PARCELO_API_URL` for a local Parcelo) | own delivery team only |

### Parcelo deliveries

1. Get partner API keys from Parcelo and put them in `.env`. Restart the website and the worker.
2. Give Parcelo the webhook URL `https://www.foodli.uk/api/v1/webhooks/parcelo` and put the `whsec_…` secret they return in `PARCELO_WEBHOOK_SECRET`.
3. Admin → **Delivery partner**: check it says "Connected", choose **Parcelo**, and when to book the rider (default: when the food is ready).

From then on each kitchen's part of an order gets its own Parcelo parcel (pickup at the kitchen, drop at the customer). The customer gets the rider's name and a 4-digit delivery code by SMS and email and on the order page; the order moves to "On the way" and "Delivered" by itself. Failed or Parcelo-cancelled bookings show under "Needs attention" with a **Book again** button. Cash on delivery is collected by the rider only when the shop currency is GBP. With `pc_test_…` keys use **Simulate next step** to walk a parcel through.

## Deploy to a VPS

1. Point your domain's DNS at the server (Cloudflare: proxied, SSL/TLS mode **Full (strict)**). Caddy gets the certificate on its own; if the first attempt fails behind Cloudflare, set the record to "DNS only" until the certificate is issued, then turn the proxy back on.
2. On the server, copy the project and create `.env` from `.env.example` with `DOMAIN=foodli.uk`, `POSTGRES_PASSWORD`, `APP_URL=https://www.foodli.uk`, `BETTER_AUTH_URL=https://www.foodli.uk` and the service keys. Point both `foodli.uk` and `www.foodli.uk` at the server; the bare domain redirects to `www`.
3. Start everything:

   ```bash
   docker compose --profile caddy up -d --build
   docker compose run --rm -e SEED_DEMO=0 web npm run db:seed   # first time only: cities, zones, cuisines, settings
   ```

   That runs Postgres, Redis, a one-off migration job, the website, the worker and Caddy (ports 80 and 443).

   **Server that already runs nginx** (for example next to Parcelo): leave out `--profile caddy`. The website then listens on
   `127.0.0.1:3100` and live updates on `127.0.0.1:3130`; install `deploy/nginx-foodli.conf` (instructions at its top) and get the
   certificate with certbot.
4. In Stripe, add the webhook `https://www.foodli.uk/api/v1/webhooks/stripe` (events listed in `.env.example`) and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
5. Sign in with the super admin's Google account, then set up cities, zones and fees, commission and contact details in the admin panel.

To update: `git pull && docker compose up -d --build` (add `--profile caddy` if Caddy runs the certificates; migrations run on their own).

Firewall tip: allow ports 80 and 443 only from Cloudflare's IP ranges, so nobody can bypass Cloudflare.

## Where things are

| Path | What |
| --- | --- |
| `src/app/(shop)` | customer site: search, kitchen pages, cart, checkout, orders, account |
| `src/app/vendor` | cook dashboard: orders, menu, kitchen profile and photos, availability, earnings, promotions, reviews, account settings |
| `src/app/admin` | admin panel: dashboard, kitchens, orders, zones and fees, cuisines, payouts, promotions, reviews, users, notification log, settings |
| `src/app/delivery` | delivery staff view |
| `src/server/services` | business rules (checkout, order state machine, payouts, promotions, reviews) shared by the website and the API |
| `src/server/api/app.ts` | REST API for the mobile app (`/api/v1`) |
| `src/worker` | background worker: notifications, expiring unpaid orders and promotion holds, the live-update socket server |
| `src/server/realtime` | live updates (`live.changed`) and bell notices (`inbox.push`) |
| `prisma/schema.prisma` | database schema |

Checks: `npm run typecheck`, `npm run lint`, `npm run build`.
