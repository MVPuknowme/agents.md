# SKYGRID Heavy Traffic Website Readiness

## Purpose

This runbook documents the public website readiness path for large traffic events.

## Architecture

The website should be:

- edge-first
- cache-forward
- static where possible
- observable through a public health file
- connected to separate backend services for live proof work

## Current website hardening

The committed Next.js configuration adds:

- long-lived immutable caching for Next.js static assets
- long-lived immutable caching for public assets and logos
- short caching for `/health.json`
- short caching for advisory responses and no shared caching of quotes
- public response headers identifying the SKYGRID Option B mode
- basic browser security headers

## Public health file

The site includes:

```text
/health.json
```

This file is intended for edge checks, uptime monitoring, and future failover checks.

## Optional CloudFront failover

For high-traffic campaigns, place CloudFront in front of the public site.

Recommended pattern:

- Primary origin: Next.js origin
- Secondary origin: AWS static mirror
- Health object: `/health.json`
- Failover trigger: selected 5xx responses or connection failure

## Proof checklist

Before calling the site heavy-traffic ready:

1. `pnpm install --frozen-lockfile` passes.
2. `pnpm build` passes in CI or locally.
3. `/health.json` is publicly reachable.
4. Static assets return immutable cache headers.
5. Verify HTML and JSON responses are cached separately. Never cache quotes.
6. The optional CloudFront failover path is tested if CloudFront is enabled.

## Safe public claim

SKYGRID Option B is configured as a local-first, cloud-reserve architecture with an edge-cached website front door and a public health manifest for monitoring and future failover checks.

## Verify the origin and the AWS connection

Build on Node 24 using the pnpm version in `package.json`. Run `pnpm start -H 127.0.0.1` after the build, then run `node scripts/check-origin.mjs` in a second terminal. Both Postman collections default to loopback. Configure any shared cache to distinguish the HTML and JSON variants of `/` by the Accept header.

The **SKYGRID Verify** workflow builds and tests the site without cloud credentials. Pull requests skip the AWS job. On the trusted `main` branch that job requires an AWS role (`AWS_ROLE_ARN`, preferred) or the existing AWS key pair, plus the two approved HTTPS endpoints `SKYGRID_API_BASE` and `SKYGRID_HEALTH_URL`. Store these in Actions secrets. The region defaults to `us-east-1`. No cloud credential is a browser variable.

A push checks the endpoint configuration and calls STS. A manual run on `main` also reads the configured health endpoint and requires the advisory SKYGRID runtime contract. The static mirror alone cannot satisfy that check. Record the tested SHA, identity result and health result separately. Verify the deployed revision, service health and mirror recovery independently before any traffic change.
