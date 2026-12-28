# Project, branch, and container locations

Snapshot: **December 1, 2026, America/Los_Angeles**. Verify remote refs before starting later work. The tables describe source and review locations, not production deployment locations.

## Repository map

| Repository | Default branch | Verified baseline | Purpose |
| --- | --- | --- | --- |
| [MVPuknowme/agents.md](https://github.com/MVPuknowme/agents.md) | `main` | `a09b92543d5c6afe7e3b56f22a3f60dfa5e62dd0` | Agent guidance website fork, proof-lane examples, and this activity/location record. |
| [MVPuknowme/Aura-core](https://github.com/MVPuknowme/Aura-core) | `MVPuknowme` | `b8c474970df9b5436f5ece265c999d9d8d0ebbec` | SKYGRID runtime, PNPK, L2 observation, and independent research workspaces. |

This update is prepared on `MVPuknowme/agents.md:codex/agents-daily-update-20261201`, based on `main`. It does not move or merge the Aura-Core branches below.

The fork's `README.md` contains a sample AGENTS.md. The real repository instructions are now the root [AGENTS.md](../AGENTS.md); do not treat the generic sample as a description of this repository's actual tools.

## Aura-Core work branches

All listed Aura-Core PRs target **`MVPuknowme`** and are **unmerged** at this snapshot.

| Work | Head branch | Exact head commit | Review state |
| --- | --- | --- | --- |
| [Windows diagnostic, #262](https://github.com/MVPuknowme/Aura-core/pull/262) | `draft/windows-network-diagnostic` | `0bb4aed38666dbf9bd8395bb9797c21519d5fb13` | Draft; authorized physical Windows verification still required. |
| [Normalized L2 observations, #263](https://github.com/MVPuknowme/Aura-core/pull/263) | `codex/normalize-skygrid-l2-evidence` | `344607cd807669c6a6b4138dff1d3581bb5ae71d` | Draft; dedicated observation CI passed. |
| [Speak Bluetooth/device stop, #264](https://github.com/MVPuknowme/Aura-core/pull/264) | `codex/speak-bluetooth-controls` | `6cd2c989986fe4ff88c745f6704369972bf79931` | Draft; current code is ahead of the PR's initial-status narrative. |
| [Independent communication workspaces, #265](https://github.com/MVPuknowme/Aura-core/pull/265) | `codex/speak-three-workspaces` | `95c28368f4e36737ed00ca67431a6d7d889f532d` | Draft; browser/native verification passed. |
| [Financial/communications boundary, #266](https://github.com/MVPuknowme/Aura-core/pull/266) | `codex/separate-financial-transactions-from-communications` | `50cb61df8cd40fcb0f397d3350255307fad02a96` | Draft; controlled-pilot verification passed on Ubuntu and Windows. |
| [Jaxon container isolation, #267](https://github.com/MVPuknowme/Aura-core/pull/267) | `fix/isolate-jaxons-aura-runtime` | `ded12334d6d01d24027d2d80aaacaaadfebd2ae5` | Ready for review; Docker isolation/volume verification passed. |

PR #265 uses a separate branch because another task advanced the earlier Speak branch. Preserve #264 and #265 until their changes are compared. Do not infer that either branch contains all of the other's device controls.

The standalone `SKYGRID-L2-Status.html` and `SKYGRID-L2-Status-Kit.zip` delivered December 1 are local preview artifacts based on #263. Their source-kit path `tools/l2-status-preview/` is not proof that that directory has been pushed to #263 or merged into Aura-Core.

## Exact application and container paths

Paths in this table are relative to **Aura-Core on the stated PR branch**.

| Component | Source location | Runtime/storage location or boundary |
| --- | --- | --- |
| Jaxon offline container, #267 | `.devcontainer/jaxons-aura/` | App-only read-only bind: `apps/jaxons-aura` to `/workspace/jaxons-aura`; private named volume `jaxons-aura-private-evidence` at `/home/vscode/.jaxons-aura`. |
| Jaxon wording workspace, #265 | `apps/jaxons-aura/` | Independent local content/state. The #267 baseline has documentation in this path; the functioning UI is on #265. |
| Speak browser workspace, #265 | `apps/speak/research/` | Synthetic research controls with their own lifecycle. |
| Speak native companion, #264/#265 | `ios/SpeakResearch/` | iPhone/iPad controls; compare the two branches before integration. |
| Whisper emergency workspace, #265 | `apps/whisper-breaker/` | Independent manual intake and bounded review state. |
| Local suite launcher/server, #265 | `apps/speak-suite/index.html`; `scripts/speak-research-server.mjs` | Local review entry point, documented at `http://127.0.0.1:8091`; not a SKYGRID production route. |
| Communication/financial boundary, #266 | `lib/communication-boundary.mjs` | Shared classification applied before communication forwarding; unsigned transaction preflight remains a separate entry point. |
| L2 collector, #263 | `scripts/skygrid-l2-observations.mjs`; `lib/skygrid-l2-observations.mjs`; `lib/skygrid-l2-rpc.mjs` | Local `skygrid.l2-status.v1` reports and receipts. |

### What container separation proves

The [#267 configuration at its verified commit](https://github.com/MVPuknowme/Aura-core/blob/ded12334d6d01d24027d2d80aaacaaadfebd2ae5/.devcontainer/jaxons-aura/devcontainer.json) sets `--network=none`, drops all Linux capabilities, enables `no-new-privileges`, disables Docker logging, runs as `vscode`, and publishes/forwards no ports. Its runtime check and dedicated CI inspect the effective container and verify that a disposable private volume survives recreation.

That is a concrete Jaxon container boundary. The three independent applications in #265 are not evidence of three separately deployed containers. Source remains in a shared Git repository; repository events and existing hosting subscriptions are a different boundary. Existing containers require a rebuild to acquire the new restrictions, using the same named evidence volume.

### Worktree locations for parallel review

Use distinct directories, with one task responsible for each worktree. From an existing clean Aura-Core clone, these PowerShell-compatible commands prepare detached review checkouts at the fetched branch tips:

```powershell
git fetch origin MVPuknowme codex/speak-bluetooth-controls codex/speak-three-workspaces codex/separate-financial-transactions-from-communications fix/isolate-jaxons-aura-runtime
git worktree add --detach ../aura-jaxon-review origin/fix/isolate-jaxons-aura-runtime
git worktree add --detach ../aura-speak-review origin/codex/speak-three-workspaces
git worktree add --detach ../aura-finance-boundary-review origin/codex/separate-financial-transactions-from-communications
```

These are suggested review locations, not directories created by this update. Check each worktree's SHA against the table. To edit, first create a task-specific branch in that worktree. Keep the `agents.md` checkout in its own sibling directory; do not mount the entire set of repositories into Jaxon's offline container.

## Remaining integration decisions

1. Review #267's container policy and rebuild only the intended container when rollout is authorized.
2. Compare #264 and #265 to preserve single-device Stop and the completed independent workspaces.
3. Apply #265's app files and #267's isolation policy together in an integration branch, then verify the resulting container; isolated branch checks do not prove their combined result.
4. Keep #266's communication boundary in the SKYGRID integration path and rerun its rejection/acceptance tests after merging other runtime changes.
5. Track hosting/account recovery separately from source branches and successful CI.

See the [dated activity and evidence record](updates/2026-12-01.md) for run links, historical log identity, and outstanding work.
