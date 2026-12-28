# Sandbox privacy boundary

SKYGRID Protocol (skygrid-protocol.net) keeps the selected Pacific Heart flow
closed until production source, consent, operator and override authority are
configured and evidenced. This local change is based on the unmerged PR20
source `996fa690180394d723263931ea6365667162875e`, not main. Actual main was
separately verified at `fbdad4a98c7b0066b9a82444d7cf5b3ddf8f2ccc`.

## Existing entry point: intentional compatibility change

Every call to `runPacificHeartSandboxFlow(payload, options)` now returns a fixed
403/HOLD **before inspecting either argument**. This includes valid, invalid,
missing, denied, revoked, granted and emergency-override-requested payloads.
Schema validation is `not_evaluated`, rather than an implied validation failure.
No caller consent/approval/simulation string can authorize itself. Payload
getters and option getters are not read. Endpoint and observation-time options
are not reflected. There is no ingestion, event, dashboard, responder-handoff,
endpoint, input-time or caller-derived evidence field in this result.

This replaces the earlier 202/raw-object success and 400/schema-error flow
contracts. Callers that need schema checks may use the unchanged direct
validator; schema success does not authorize data visibility or execution. The
old successful integration test and source are retained in the local historical
evidence snapshot, and the test expectation is intentionally updated.

The normalizer, validator, clinical priority policy, direct dashboard/handoff
builders, minimized audit helpers, preview model and DOM renderer are unchanged.
Direct clinical builders remain exported for compatibility as low-level
internal object builders. Their input-valued returns are **not approved log,
UI or transport surfaces** and are outside this selected flow gate. This change
does not claim that every possible direct use of those builders is protected.

## Separate fixed synthetic review

`runPacificHeartSyntheticReview(choices)` accepts exactly one plain local
control object containing three own enumerable data strings:

| Control | Allowed values |
| --- | --- |
| `consent` | `not_recorded`, `declined`, `revoked`, `simulate_consent` |
| `operatorReview` | `not_reviewed`, `simulate_review` |
| `emergencyOverride` | `not_requested`, `requested` |

Only `simulate_consent` plus `simulate_review` plus `not_requested` shows fixed
synthetic context. All other combinations withhold it; an override request is
always HOLD because authority is unconfigured. Extra arguments, unknown/hidden
fields, accessors, symbols, wrong types/prototypes, missing controls and unknown
values reject with constant reasons. These controls simulate a local review;
they do not verify real consent, an operator, emergency authority or source
identity. Real operator/consent review labels remain `required_not_performed`.

The review function sources a private fixed deeply immutable synthetic fixture.
It takes no patient payload and does not consult the mutable exported
`sandboxPayload`. Forged clones, mutated sample data and caller simulation flags
cannot select caller data. The function reuses the reviewed minimized preview
model, rather than returning legacy clinical objects. Its result and model
remain HOLD, `execution: not_performed`, `allowedToExecute: false`, with zero of
two release acknowledgments.
Agent/source reviews do not count as independent release-party attestations.

The existing local HTML builder now selects these literal simulation choices
and packages only the resulting fixture model. Show/Clear remain review-only
controls. The DOM renderer's bytes and real-authority labels are unchanged.
The review functions perform no I/O; the explicitly invoked local builder writes
only that minimized document to stdout.
Generated HTML and fake-DOM tests do not establish actual browser acceptance;
the existing real-browser BLOCKED/NOT_RUN limit remains.

## Allowed surfaces and remaining production risks

| Surface | Caller flow | Explicit fixed-fixture simulation |
| --- | --- | --- |
| Dispatcher context | None | Fixed event/alert categories, existing sandbox priority and numeric-schema availability only; no dispatcher UI proof |
| Responder context | None | Same minimized preview model; no identifiers, input times, coordinates, numeric values, medical records or freeform alert data |
| Gate evidence | Fixed status/reason and unverified/not-performed/HOLD/u=2 fields only | Fixed simulation decision plus the minimized model |
| Review-function logs/transport | No console or transport action | No console or transport action; explicit CLI stdout is limited to the minimized document |

The existing audit format remains separately minimized and unchanged. No format
is certified PHI-free, deidentified, authenticated, immutable or authorized for
production medical use. No real patient record, live endpoint, source/consent
provider, emergency exception, dispatch or deployment was exercised. Production
authority provenance, scope, revocation/expiry policy and responsible operator
procedures still require explicit external decisions and release evidence.

The control parser bounds recognized keys/primitive choices; it cannot undo a
caller's earlier object allocation or all engine enumeration work. Hostile
JavaScript proxies/global-builtin mutation are not an input security membrane.
The original flow's unconditional HOLD does not inspect even those objects.

MVP58 remains a scoped sandbox enforcement change. It does not complete the
dispatcher/responder delivery goals, unblock real-browser proof, grant clinical
authority, restore public medical routes or enable operational release.
