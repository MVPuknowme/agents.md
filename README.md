# AGENTS.md

## MVPuknowme project guide

This is [MVPuknowme/agents.md](https://github.com/MVPuknowme/agents.md), a fork of the upstream AGENTS.md project. This fork uses `main`; the separate [Aura-Core repository](https://github.com/MVPuknowme/Aura-core) uses `MVPuknowme` as its default branch.

- [Repository instructions](AGENTS.md) — project boundaries, Bluetooth visibility, and validation commands.
- [Project and branch locations](docs/project-locations.md) — exact branches, commits, app paths, and Jaxon container mounts.
- [December 1, 2026 activity and evidence](docs/updates/2026-12-01.md) — container isolation, independent workspaces, the local L2 dashboard, financial/communications separation, and CI repair.

## Upstream format

![AGENTS.md logo](./public/og.png)

[AGENTS.md](https://agents.md) is a simple, open format for guiding coding agents.

Think of AGENTS.md as a README for agents: a dedicated, predictable place
to provide context and instructions to help AI coding agents work on your project.

Below is a minimal example of an AGENTS.md file:

```markdown
# Sample AGENTS.md file

## Dev environment tips
- Use `pnpm dlx turbo run where <project_name>` to jump to a package instead of scanning with `ls`.
- Run `pnpm install --filter <project_name>` to add the package to your workspace so Vite, ESLint, and TypeScript can see it.
- Use `pnpm create vite@latest <project_name> -- --template react-ts` to spin up a new React + Vite package with TypeScript checks ready.
- Check the name field inside each package's package.json to confirm the right name—skip the top-level one.

## Testing instructions
- Find the CI plan in the .github/workflows folder.
- Run `pnpm turbo run test --filter <project_name>` to run every check defined for that package.
- From the package root you can just call `pnpm test`. The commit should pass all tests before you merge.
- To focus on one step, add the Vitest pattern: `pnpm vitest run -t "<test name>"`.
- Fix any test or type errors until the whole suite is green.
- After moving files or changing imports, run `pnpm lint --filter <project_name>` to be sure ESLint and TypeScript rules still pass.
- Add or update tests for the code you change, even if nobody asked.

## PR instructions
- Title format: [<project_name>] <Title>
- Always run `pnpm lint` and `pnpm test` before committing.
```

## Website

This fork includes a Next.js website and SKYGRID proof-lane examples. The upstream
project's website is [agents.md](https://agents.md/); that address is not evidence
of a working deployment of this fork. Deployment status is tracked separately
from local build and test results.

### Running the app locally
1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Start the development server:
   ```bash
   pnpm run dev
   ```
3. Open your browser and go to http://localhost:3000
