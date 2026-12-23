# Contributing

Thanks for taking the time. Takeoff is meant to stay small and boring in the good way, so the best contributions are the ones that save everyone a day of work without adding a lot of surface.

## Before you start

- For anything bigger than a bug fix, open an issue first so we can agree on the approach. It saves you from writing code that ends up not getting merged.
- Check the roadmap in the README. If something is listed there and you want to take it, say so in an issue.

## Running it locally

You need Node 20+, Docker and Flutter (stable).

```bash
docker compose up -d db
cd server
cp .env.example .env
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

In another terminal:

```bash
cd admin && npm install && npm run dev
cd app && flutter run
```

## Tests

The server tests run against a real Postgres database. By default they use `postgresql://postgres:postgres@localhost:5432/takeoff_test`, set `TEST_DATABASE_URL` if yours is different. The tests wipe that database, so never point it at anything you care about.

```bash
cd server && npm test
cd app && flutter analyze && flutter test
cd admin && npm run build
```

CI runs the same commands on every pull request.

## Style

- TypeScript is formatted with Prettier using the config in the repo. Dart uses `dart format` with the default settings.
- Keep names clear enough that the code reads without explanation.
- One feature per pull request. Small PRs get reviewed fast, big ones sit around.
- If you add an environment variable, add it to `.env.example` and the configuration table in the README.

## Adding a payment provider

Implement the `PaymentProvider` interface in `server/src/modules/billing/providers/types.ts`, register it in `providers/index.ts` and add it to the `PAYMENT_PROVIDER` enum in `config.ts`. The Stripe provider is a good reference. Map the provider's webhook events to `subscription.sync` and `subscription.ended` and the rest of the app does not need to know which provider is behind it.

## Commit messages

Short and in the imperative, like `add apple sign in` or `fix refresh token reuse check`. No need for a strict convention.
