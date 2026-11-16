# Dzikino

Dzikino is a web app for private, synchronised film screenings with friends.

Open Dzikino to watch the predefined screening with synchronised playback across browser sessions.

- [Product specification](docs/specs.md)
- [Domain glossary](docs/glossary.md)
- [Contributor and agent instructions](AGENTS.md)

## Local development

Use Node.js 24.15 or later within the 24.x line and pnpm 12.15.0, as specified in `package.json`.

```sh
pnpm install
pnpm dev
```

Open [Dzikino](http://127.0.0.1:5173) in two independent browser sessions. Play, pause or seek in either session. If the browser blocks autoplay when you join a playing screening, select **Enable playback**.

M1 uses a predefined screening, a 30-second test video and an in-memory timeline. The frontend and API listen on localhost while authentication is pending. Vite proxies HTTP and WebSocket requests under `/api` to NestJS. The [API health endpoint](http://127.0.0.1:3000/api/health) is available directly.

## Verification

The API uses `ws` for WebSocket upgrades on NestJS’s HTTP server and `@types/ws` for its TypeScript declarations. Vitest covers application behaviour and Playwright exercises native playback in browsers.

```sh
pnpm typecheck
pnpm test
pnpm exec playwright install --with-deps chromium firefox
pnpm test:e2e
```

Playwright builds the app and runs Chrome for Testing and Firefox against NestJS on one localhost origin. See the [M1 playback results](docs/plan/001-playback.md#results) for the measurement method and results.

## Run the built app

```sh
pnpm build
pnpm --filter @dzikino/api start
```

NestJS serves [Dzikino](http://127.0.0.1:3000) at `/` and the API under `/api` on the same origin. The built app also binds to localhost until authentication is implemented.

## Local PostgreSQL

Docker with Compose is needed only for the local PostgreSQL service. The screening and health endpoint run without it.

```sh
test -f .env || cp .env.example .env
pnpm db:up
```

Keep `DATABASE_URL` in sync with any local database credentials or port changes. Set `PORT` in `.env` to change the API port, then restart the dev servers. PostgreSQL initialisation variables apply when the data volume is first created. Use `pnpm db:down` to stop the service and keep the volume.
