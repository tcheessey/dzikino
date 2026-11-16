# Dzikino

Dzikino is a web application for synchronised film screenings between registered users.

## Repository structure

- `apps/fe` contains the React frontend and Vite dev server.
- `apps/be` contains the NestJS API.
- `compose.yaml` defines the local PostgreSQL service.

## Project context

- [README.md](README.md) covers local setup and development commands.
- [docs/specs.md](docs/specs.md) defines product requirements, boundaries, architectural decisions and module responsibilities.
- [docs/glossary.md](docs/glossary.md) defines shared domain terminology.
- [docs/roadmap.md](docs/roadmap.md) defines milestone scope and delivery order.

Read the relevant sections before planning a change. Inspect the existing implementation and repository conventions rather than assuming a project structure.

Flag contradictions between requirements, architecture and implementation before proceeding.

## Engineering rules

- Use pnpm for dependency management and explain any new dependency.
- Preserve established module boundaries. Keep shared contracts independent of frontend and backend frameworks.
- Keep business logic separate from transport, framework integration and presentation.
- Validate external input at system boundaries.
- Use the glossary's terminology consistently in code and documentation.
- Prefer cohesive modules with explicit responsibilities and dependencies.
- Keep implementation proportional to current requirements. Avoid speculative abstractions, unnecessary wrappers and premature infrastructure.
- Reuse existing components and services where appropriate. Do not introduce parallel implementations of existing functionality.
- Follow existing naming, organisation and styling conventions. Establish consistent conventions where none exist.
- Remove obsolete code introduced or superseded by the current change.
- Build milestones into the normal application. Prefer temporarily simplified data and dependencies over milestone-specific modules, entry points, feature flags or application modes. Do not introduce infrastructure to manage incomplete functionality unless explicitly required.
- Prefer the simplest idiomatic implementation that satisfies current requirements and established architectural boundaries. Future extensibility does not justify speculative abstractions. If verification requires disproportionate infrastructure, report the limitation before expanding the scope.

## Incremental development

Milestones are production-intended unless explicitly designated as technical spikes.

Production-intended code must be integrated into the application's normal architecture and suitable for extension by subsequent milestones.

Temporary fixtures, in-memory implementations and development entry points are acceptable when explicitly scoped. Keep them at composition or infrastructure boundaries, rather than embedding temporary assumptions into reusable modules.

Do not implement deferred features merely to make the architecture appear complete.

For explicitly experimental work, isolate the experiment from production code and document its findings and limitations.

## Testing

- Use Vitest for unit and integration tests and Playwright for browser end-to-end tests.
- Use test-driven development for new behaviour and bug fixes.
- Write a test for the expected behaviour, confirm it fails for the expected reason, make it pass, then refactor with the tests passing.
- Choose the simplest test level that exercises the behaviour.
- Test observable behaviour and meaningful contracts rather than incidental implementation details.
- Use real browsers for browser-dependent media behaviour.
- Record manual verification criteria and results when automated verification is insufficient.

Passing tests are necessary but do not replace architectural and code-quality review.

## Workflow

### 1. Understand and plan

For non-trivial changes:

- Inspect relevant code, tests and documentation.
- Identify affected modules, responsibilities, dependencies and contracts.
- Describe how the proposed implementation integrates with existing code.
- Identify temporary implementations and their eventual replacement points.
- Flag unresolved product or architectural decisions.
- Define behavioural and architectural acceptance criteria.

Present the implementation plan and wait for explicit approval before modifying code. An already approved plan does not require repeated approval unless the implementation materially deviates from it.

### 2. Implement incrementally

Implement the approved plan in small, coherent slices.

Keep changes within the agreed scope. If new information requires a material architectural change, stop and present the proposed deviation before proceeding.

### 3. Review

Review the complete diff against the approved plan and architectural constraints.

Check for misplaced responsibilities, unnecessary complexity, duplicated logic, unsafe assumptions, resource cleanup and temporary code leaking into reusable modules.

Refactor identified issues while preserving passing tests.

### 4. Verify and report

Run the relevant tests, `pnpm typecheck`, `pnpm build` and the applicable development smoke checks.

Update affected documentation when behaviour, architecture or setup changes.

Report:

- Implemented behaviour and affected modules.
- Architectural decisions and deviations from the approved plan.
- Temporary implementations and known limitations.
- Verification commands and actual results.
- Remaining work or unresolved issues.

Do not claim verification that was not performed.
