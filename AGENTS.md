# Dzikino

Dzikino is a web application for synchronised film screenings between registered users.

## Repository structure

- `apps/fe` contains the React frontend and Vite dev server.
- `apps/be` contains the NestJS API.
- `compose.yaml` defines the local PostgreSQL service.

## Project context

- [README.md](README.md) covers local setup and the smoke check.
- [docs/specs.md](docs/specs.md) defines the MVP and identifies proposed designs and deferred features.
- [docs/glossary.md](docs/glossary.md) defines shared terminology.

## Engineering rules

- Use pnpm for dependency management and explain any new dependency.
- Preserve the frontend and backend module boundaries. When shared contracts are introduced, keep them independent of both apps.
- Validate external input at system boundaries.
- Use Vitest for unit and integration tests and Playwright for browser end-to-end tests.
- Use test-driven development for new behaviour and bug fixes across the frontend, backend, and shared contracts. Write an automated test for the expected behaviour, confirm it fails for the expected reason, make it pass, then refactor with the tests passing. Choose the simplest test level that exercises the behaviour. For checks that need manual verification, record the acceptance check and its result.
- Keep changes within the task's scope. Use the glossary's terminology in code and docs.

## Workflow

1. For non-trivial changes, read the relevant spec sections and identify affected modules and contracts.
2. Write a short implementation plan with observable acceptance criteria and flag open product decisions before implementing.
3. Implement within the agreed scope and verify with `pnpm typecheck`, `pnpm build`, and any checks relevant to the change. To smoke-test the scaffold, run `pnpm dev` and check for **API: Connected** in the frontend.
4. Update affected documentation when behaviour or setup changes. Report the checks run and any remaining limitations.
