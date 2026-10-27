# Dzikino

Dzikino is a web app for private, synchronised film screenings with friends.

The current scaffold runs a React frontend and a NestJS API. The frontend displays the result of the API health check.

- [Product specification](docs/specs.md)
- [Domain glossary](docs/glossary.md)
- [Contributor and agent instructions](AGENTS.md)

## Local development

Use Node.js 24.15 or later within the 24.x line and pnpm 12.15.0, as specified in `package.json`.

```sh
pnpm install
pnpm dev
```

Open [the frontend](http://localhost:5173) and look for **API: Connected**. The Vite dev server proxies `/api` to NestJS. You can also check [the API health endpoint](http://localhost:3000/api/health) directly.

```sh
pnpm typecheck
pnpm build
```

## Single-service deployment

On Render, use the repository root as the service root. Build both apps with
`pnpm install --frozen-lockfile --prod=false && pnpm build` using the pinned
Node.js and pnpm versions. Set the start command to
`node apps/be/dist/main.js` and the health check path to `/api/health`.

NestJS serves the built React app at `/` and the API under `/api` on the same
origin. Open the service URL and look for **API: Connected**.

## Local PostgreSQL

Docker with Compose is needed only for the local PostgreSQL service. The UI and health endpoint run without it.

```sh
test -f .env || cp .env.example .env
pnpm db:up
```

Keep `DATABASE_URL` in sync with any local database credentials or port changes. Set `PORT` in `.env` to change the API port, then restart the dev servers. PostgreSQL initialisation variables apply when the data volume is first created. Use `pnpm db:down` to stop the service and keep the volume.
