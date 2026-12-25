# Coding guidelines

Stack: React, Vite, TypeScript and Tailwind (frontend). Node and TypeScript (backend).

All of Brok follows these rules.

## Structure

```
frontend/src/
  app/          routes, providers, global setup
  features/     one folder per feature (components, hooks, api, types)
  components/   shared UI only (Button, Modal, Input)
  lib/          shared helpers and API client

backend/src/
  modules/      one folder per feature (routes, service, repository, schema)
  lib/          database, logger, shared helpers
  config/       validated environment variables

mascot/src/
  main/         the Mac app itself, one folder per feature
  preload/      what its windows may ask the app for
  windows/      the notch and the other small windows, in React

shared/         request and response schemas used by all of them
```

1. Features expose a public `index.ts`. Do not import another feature's internal files.
2. Shared folders never import from features.

## TypeScript

1. Enable `strict` and `noUncheckedIndexedAccess`.
2. No `any`. Use `unknown` and narrow it.
3. Define Zod schemas in `shared/` and infer types from them.
4. Prefer union types to enums, and named exports to default exports.

## React

1. Function components only, one main component per file.
2. Keep components presentational where possible. Move logic into hooks.
3. Use TanStack Query for server data. Do not copy it into local or global state.
4. Start with local state. Add a global store only when there is a clear need.
5. Avoid `useEffect` for values that can be calculated during render.
6. Handle loading, empty and error states.
7. Use semantic HTML and make everything usable by keyboard.

## Tailwind

1. Define colours, spacing and fonts as theme tokens. Avoid arbitrary values.
2. Repeated class lists become a component, not an `@apply` rule.
3. Use a `cn` helper for conditional classes.

## Backend

1. Routes handle HTTP, services hold business rules, repositories access data.
2. Services know nothing about request or response objects.
3. Validate all input and environment variables with Zod.
4. Use typed errors and one central error handler.
5. Use structured logging. Never log secrets or personal data.
6. Check authorisation on the server for every protected action.

## Readability

1. Components and types use `PascalCase`; variables and functions use `camelCase`.
2. Review functions over 40 lines and files over 300.
3. Return early rather than nesting.
4. No comments in the code. Names, types and small functions say what it does. A reason that would surprise the next reader goes into the commit message or the notes.

## Quality

1. ESLint and Prettier must pass, plus `tsc` with no errors, all enforced in CI.
2. Vitest for logic, React Testing Library for components, Playwright for key journeys.
3. Ask before adding a dependency.

## Rewrite rules

1. Capture existing behaviour in tests before replacing it.
2. Migrate one feature at a time and keep the app working.
3. No new features during the rewrite. Log them for later.
4. Abstract only after something repeats about three times.
