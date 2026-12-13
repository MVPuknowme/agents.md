# Agent instructions for MVPuknowme/agents.md

## Start with the right repository

This repository is Michael Vincent Patrick's `MVPuknowme/agents.md` fork. Its default branch is `main`. The SKYGRID/Aura-Core implementation lives in the separate `MVPuknowme/Aura-core` repository, whose default branch is `MVPuknowme`.

Read [the project and branch locations](docs/project-locations.md) before choosing a checkout. Read [the December 1 activity record](docs/updates/2026-12-01.md) for the current work snapshot. A dated snapshot is evidence of that revision, not an instruction to overwrite a newer branch.

Before editing, identify the repository, branch, commit, and working-tree changes:

```powershell
git remote -v
git branch --show-current
git rev-parse HEAD
git status --short --branch
```

Use a dedicated feature branch or worktree for each independent task. Preserve other tasks' changes. Do not move work between these repositories merely because both contain SKYGRID files. Resolve each PR's actual head and base; a successful check on another commit does not validate the current head.

## Project boundaries

- Keep SKYGRID emergency communications, financial transaction preflight, Speak, Jaxon's Aura, and Whisper Breaker identifiable by their own paths and purpose.
- Communication messages may mention amounts and receipt references. That does not authorize transferring funds or forwarding a structured transaction request.
- PNPK transaction previews and test receipts are unsigned simulations unless a separately authorized execution path and its evidence establish otherwise.
- Preserve independent application state, permissions, Stop/revoke/delete controls, private evidence, and explicit device selection. A shared repository or local launcher is not permission to share runtime credentials or content.
- Keep the intentional Jaxon Node 22 runtime separate from the Node 24 project/CI requirement. Do not copy container configuration from a different branch without checking its effective mounts, network, user, ports, and evidence volume.
- Container restrictions take effect when that container is rebuilt. Do not describe committed configuration as proof that an already-running container has changed.

## Bluetooth visibility

Check all Bluetooth capabilities and available connections exposed by the execution device. If an adapter and discovery interface are available, use a bounded discovery and report its scope. Report an unavailable interface honestly; a cloud environment cannot establish what is connected to the user's phone or computer. Discovery does not authorize automatic pairing, connection, recording, or data forwarding. Keep device identifiers out of public logs and commits.

## Development and validation

Use Node 24.x for this repository. Use the exact pnpm version in `package.json`; do not introduce a conflicting version in another workflow. Install dependencies only after selecting the intended Node runtime.

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm build
git diff --check
```

Run checks relevant to the change. For dependency, TypeScript configuration, or CI repairs, verify the full existing test and typecheck paths; build the website when the change can affect its build. Keep synthetic test output in temporary directories. Do not erase retained evidence to make a test pass.

Use the user's existing authorization for routine reversible work. Deployments, payments, signing, provisioning, production routing, and messages to external recipients need authorization appropriate to the actual action. Read [the permission doctrine](docs/training/skygrid-permission-doctrine.md) when changing application network behavior; its UI controls are not a reason to repeatedly ask permission for already-authorized repository inspection and fixes.

## Evidence and handoff

Record repository, branch, full commit SHA, file paths, verification command/run, timestamp, and result. Distinguish requested, implemented, tested, merged, deployed, and observed-live states. Skipped checks are not passes. An unkeyed SHA-256 checksum detects changes but does not authenticate an operator, prove settlement, or establish revenue.

Use `America/Los_Angeles` for daily reports and preserve UTC timestamps for machine evidence. Keep original logs unchanged. Summarize failures and add new evidence instead of rewriting historical results. A public RPC observation does not establish node ownership, consensus participation, rewards, or customer income.
