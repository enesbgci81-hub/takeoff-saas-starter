<p align="center">
  <img src="docs/logo.svg" width="80" alt="Takeoff">
</p>

<h1 align="center">Takeoff</h1>

<p align="center">
  A Flutter + Node.js starter for SaaS apps.<br>
  Auth, subscriptions, push notifications and an admin panel, running with one command.
</p>

<p align="center">
  <a href="https://github.com/enesbgci81-hub/takeoff-saas-starter/actions/workflows/ci.yml"><img src="https://github.com/enesbgci81-hub/takeoff-saas-starter/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT"></a>
  <img src="https://img.shields.io/badge/Flutter-3.x-02569B?logo=flutter&logoColor=white" alt="Flutter">
  <img src="https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Stripe-ready-635BFF?logo=stripe&logoColor=white" alt="Stripe">
</p>

<p align="center"><a href="README.tr.md">Türkçe</a></p>

<p align="center">
  <img src="docs/demo.gif" width="720" alt="Takeoff demo">
</p>

```bash
git clone https://github.com/enesbgci81-hub/takeoff-saas-starter.git && cd takeoff-saas-starter && docker compose up --build
```

That's it. API docs at [localhost:3000/docs](http://localhost:3000/docs), admin panel at [localhost:8080](http://localhost:8080). Then `cd app && flutter run` and you have a working app with login, a paywall and push.

---

## Why I built this

I'm a freelance full stack developer and most of what I build is a Flutter app with a Node.js backend. Every new project started the same way: write the auth flow again, refresh tokens again, figure out Stripe webhooks again, wire up FCM again, throw together some admin screen so the client can see their users. Two weeks gone before writing a single line of the actual product.

After doing this more times than I want to admit, I pulled the parts I kept rewriting into one repo. The goal is simple: clone it, run one command, and spend your first day on the thing that makes your app different.

What I tried to keep in mind:

- **It has to run without any accounts.** No Stripe key, no Firebase project, no Google console. Payments run through a built in mock checkout and push notifications get logged. You plug in the real services when you're ready, not before.
- **Plain, readable code.** No custom framework, no magic. Fastify, Prisma, Riverpod, go_router, React. If you know these, you already know the codebase.
- **The boring stuff done right.** Refresh token rotation with reuse detection, Stripe webhook signature checks, account deletion (both stores require it now), rate limits on auth, tests that hit a real database.

## What's inside

**Server** (Node.js, TypeScript, Fastify, Prisma, PostgreSQL)

- Email and password auth, Google sign-in
- Short lived JWT access tokens, rotating refresh tokens, reuse detection that kills the whole session family
- Roles (user, admin) and account disabling
- Subscriptions behind a `PaymentProvider` interface. Stripe and a mock provider are included, adding iyzico or anything else means implementing one interface
- Stripe Checkout, customer portal, cancel at period end, webhooks
- Push notifications with Firebase Cloud Messaging, device registration, dead token cleanup
- Admin API: stats, MRR, users, subscriptions, push campaigns
- OpenAPI docs generated from the route schemas (Zod)
- Integration tests with Vitest against Postgres

**Mobile app** (Flutter)

- Login, register, Google sign-in
- Subscription screen with plans, checkout, cancel and billing portal
- A sample "pro only" card so you can see how gating works
- Profile, change password, delete account
- Push notifications with foreground messages shown in app
- Light and dark theme, English and Turkish (adding a language is one `.arb` file)
- Riverpod for state, go_router with auth redirects, Dio with automatic token refresh
- Android, iOS and web

**Admin panel** (React, Vite)

- Overview with users, active subscriptions, MRR and a 30 day signup chart
- User list with search, promote to admin, disable
- Subscriptions with status filter
- Send push notifications to everyone, paying users or a single user, with history

**Everything else**

- `docker compose up` for the whole stack, migrations and seed data run on start
- GitHub Actions for all three parts
- Dependabot, issue forms, PR template

## Screenshots

| Login | Subscription | Admin |
| --- | --- | --- |
| <img src="docs/screenshots/login.png" width="240"> | <img src="docs/screenshots/subscription.png" width="240"> | <img src="docs/screenshots/admin.png" width="420"> |

## How it fits together

```mermaid
flowchart LR
  App[Flutter app] -- REST + JWT --> API
  Admin[Admin panel] -- /api via nginx --> API
  API[Fastify API] --> DB[(PostgreSQL)]
  API -- checkout, portal --> Pay[Stripe / mock]
  Pay -- webhooks --> API
  API -- send --> FCM[Firebase Cloud Messaging]
  FCM -- push --> App
```

The app and the admin panel only talk to the API. The API never trusts the client about payments: a subscription becomes active only when the payment provider says so through a webhook (or the mock checkout in development).

## Project structure

```
takeoff/
├── server/                 Fastify API
│   ├── prisma/             schema, migrations, seed
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/       register, login, google, refresh tokens
│   │   │   ├── users/      profile, password, devices, account deletion
│   │   │   ├── billing/    plans, checkout, webhooks, providers/
│   │   │   ├── push/       FCM and log senders
│   │   │   └── admin/      stats, users, subscriptions, push
│   │   ├── plugins/        jwt and auth guards
│   │   ├── app.ts          builds the Fastify instance
│   │   └── config.ts       env validation
│   └── test/
├── app/                    Flutter app
│   └── lib/
│       ├── core/           api client, router, theme, storage
│       ├── features/       auth, billing, home, profile, settings, push
│       └── l10n/           translations
├── admin/                  React admin panel
└── docker-compose.yml
```

## Running the app

With the stack up, start the Flutter app:

```bash
cd app
flutter run
```

The app picks the API address on its own: `10.0.2.2:3000` on the Android emulator, `localhost:3000` everywhere else. On a real device pass your machine's IP:

```bash
flutter run --dart-define=API_URL=http://192.168.1.20:3000
```

Sign up with any email, open the subscription screen and pick a plan. In mock mode you get a fake checkout page, press Pay, come back to the app and you're on Pro.

Admin login is `admin@takeoff.dev` / `takeoff-admin`. Change it in `.env` before you deploy anything.

## Configuration

Copy `.env.example` to `.env` in the root (for Docker) or in `server/` (for local development). Everything has a sensible default except what's marked.

| Variable | Default | What it does |
| --- | --- | --- |
| `JWT_SECRET` | dev value | Secret for access tokens. **Set a long random value in production.** |
| `PUBLIC_URL` | `http://localhost:3000` | Public address of the API, used for checkout return links |
| `CORS_ORIGINS` | `http://localhost:8080` | Comma separated list of allowed web origins |
| `ACCESS_TOKEN_TTL` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | Refresh token lifetime |
| `GOOGLE_CLIENT_IDS` | empty | Comma separated OAuth client ids (web, iOS, Android). Empty disables Google sign-in |
| `PAYMENT_PROVIDER` | `mock` | `mock` or `stripe` |
| `STRIPE_SECRET_KEY` | empty | Needed when the provider is `stripe` |
| `STRIPE_WEBHOOK_SECRET` | empty | Needed when the provider is `stripe` |
| `STRIPE_PRICE_PRO_MONTHLY` | empty | Stripe price id for the monthly plan, picked up by the seed |
| `STRIPE_PRICE_PRO_YEARLY` | empty | Stripe price id for the yearly plan |
| `FIREBASE_SERVICE_ACCOUNT` | empty | Service account JSON on a single line. Empty means pushes are only logged |
| `ADMIN_EMAIL` | `admin@takeoff.dev` | Admin account created by the seed |
| `ADMIN_PASSWORD` | `takeoff-admin` | Its password |

App side settings are passed with `--dart-define`: `API_URL` and `GOOGLE_SERVER_CLIENT_ID`.

## Payments

### Mock (default)

Works out of the box. Checkout opens a small page served by the API with a Pay button, pressing it activates the subscription for a month. Handy for development and demos. Pending mock checkouts live in memory, so restarting the server drops them.

### Stripe

1. Create a product with a monthly and a yearly price in the Stripe dashboard.
2. Fill in `.env`:
   ```
   PAYMENT_PROVIDER=stripe
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_PRICE_PRO_MONTHLY=price_...
   STRIPE_PRICE_PRO_YEARLY=price_...
   ```
3. Forward webhooks locally with the Stripe CLI and put the printed secret in `STRIPE_WEBHOOK_SECRET`:
   ```bash
   stripe listen --forward-to localhost:3000/billing/webhook
   ```
4. Restart the server. The seed links the price ids to the plans.

Plans live in the `Plan` table, so changing names, prices or features is a seed edit, not a code change.

### Adding another provider

Implement `PaymentProvider` from `server/src/modules/billing/providers/types.ts`:

```ts
export interface PaymentProvider {
  readonly name: string
  createCheckout(input: CheckoutInput): Promise<{ url: string }>
  createPortal(input: { customerId: string; returnUrl: string }): Promise<{ url: string }>
  cancel(subscriptionId: string): Promise<void>
  parseWebhook(payload: Buffer, headers: Record<string, string | string[] | undefined>): Promise<BillingEvent | null>
}
```

Turn the provider's webhooks into `subscription.sync` or `subscription.ended` events and the billing service handles the rest. iyzico is next on my list.

## Push notifications

Without Firebase everything still works, the server logs what it would have sent and the app skips push setup.

To turn it on:

1. Create a Firebase project and add your Android and iOS apps.
2. In `app/`, run `flutterfire configure`, or drop `google-services.json` into `android/app/` and `GoogleService-Info.plist` into `ios/Runner/`.
3. Download a service account key (Project settings, Service accounts) and put the JSON in `FIREBASE_SERVICE_ACCOUNT` as one line.

The app registers its token after login and removes it on logout. Tokens that Firebase reports as invalid are deleted automatically when you send a push.

## Google sign-in

1. Create OAuth client ids in Google Cloud for web, Android and iOS.
2. Put all of them in `GOOGLE_CLIENT_IDS` on the server.
3. Run the app with `--dart-define=GOOGLE_SERVER_CLIENT_ID=<web client id>`.

The server checks the id token with Google, matches the account by Google id or email, and links them if the email already exists.

## Running without Docker

```bash
docker compose up -d db

cd server
cp .env.example .env
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

```bash
cd admin
npm install
npm run dev
```

The admin dev server proxies `/api` to `localhost:3000`, so there's nothing to configure.

## API

Full interactive docs are at `/docs` once the server is running. The short version:

| Method | Path | |
| --- | --- | --- |
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Email and password |
| POST | `/auth/google` | Google id token |
| POST | `/auth/refresh` | Rotate the refresh token |
| POST | `/auth/logout` | Revoke the refresh token |
| GET | `/auth/me` | Current user |
| PATCH | `/me` | Update name, avatar, locale |
| POST | `/me/password` | Change or set a password |
| DELETE | `/me` | Delete the account |
| POST | `/me/devices` | Register a push token |
| GET | `/billing/plans` | Public plan list |
| GET | `/billing/subscription` | Current subscription |
| POST | `/billing/checkout` | Start a checkout |
| POST | `/billing/portal` | Open the billing portal |
| POST | `/billing/cancel` | Cancel at period end |
| POST | `/billing/webhook` | Payment provider webhooks |
| GET | `/admin/stats` | Dashboard numbers |
| GET | `/admin/users` | Users, with search and paging |
| PATCH | `/admin/users/:id` | Change role or disable |
| GET | `/admin/subscriptions` | Subscriptions, filter by status |
| POST | `/admin/push` | Send a push campaign |

## Tests

```bash
cd server && npm test
cd app && flutter test
```

Server tests run against Postgres (`TEST_DATABASE_URL`, defaults to a local `takeoff_test` database). They truncate tables between tests, so use a database you don't mind losing.

## Deploying

The server is a regular Docker image. It runs migrations and the seed on start, then boots the API. Anything that runs containers works: Railway, Render, Fly.io, a VPS with Docker Compose.

Before going live:

- Set a real `JWT_SECRET` and change the admin password
- Set `PUBLIC_URL` to the public API address and `CORS_ORIGINS` to your admin panel domain
- Switch `PAYMENT_PROVIDER` to `stripe` and register the production webhook endpoint (`https://your-api/billing/webhook`)
- Build the app with `--dart-define=API_URL=https://your-api`

## Things that might trip you up

- **Mock checkout on the Android emulator.** The checkout page opens in the emulator's browser, where `localhost` is the emulator itself. Set `PUBLIC_URL=http://10.0.2.2:3000` while testing on the emulator.
- **Flutter web and CORS.** The web build calls the API from another origin. Run it on a fixed port, like `flutter run -d chrome --web-port 5000`, and add `http://localhost:5000` to `CORS_ORIGINS`.
- **Cleartext HTTP.** Debug Android builds allow `http://` so local development works. Release builds don't, use HTTPS in production.
- **Changing the JWT secret** logs everyone out once their access token expires. Refresh tokens stay valid, so most users won't notice.

## Roadmap

- [x] Email, password and Google auth
- [x] Stripe subscriptions with webhooks
- [x] Push notifications and admin campaigns
- [x] Admin panel
- [ ] iyzico provider
- [ ] Sign in with Apple
- [ ] Email verification and password reset (with pluggable mail providers)
- [ ] In app purchases (App Store and Google Play) as a payment provider
- [ ] Teams and invitations
- [ ] File uploads to S3 compatible storage
- [ ] Moving push registration to FCM installation ids

If one of these matters to you, open an issue or grab it.

## Contributing

Issues and pull requests are very welcome. Have a look at [CONTRIBUTING.md](CONTRIBUTING.md) first, it's short.

If Takeoff saved you some time, a star helps other people find it.

## License

[MIT](LICENSE). Use it for client work, your own products, whatever you like.
