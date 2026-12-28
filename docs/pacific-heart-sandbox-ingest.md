# Pacific Heart sandbox emergency ingest

This sandbox flow defines the minimum Pacific Heart emergency payload path into SKYGRID Protocol (skygrid-protocol.net) without adding a live public medical-data workload to the website front door.

## Sandbox flow boundary

The executable flow is implemented as a local validation module and test path:

1. normalize the inbound Pacific Heart emergency event schema,
2. validate required emergency fields and vitals,
3. build a SKYGRID Protocol sandbox ingestion handoff,
4. render the dispatcher dashboard result object,
5. prepare a responder handoff packet for operator review,
6. return evidence with timestamp, endpoint, status code, dashboard result, responder handoff status, and event id.

The sandbox endpoint identifier used in evidence is `/sandbox/pacific-heart/events`. It is a validation identifier for the tested flow, not a claim that a production medical ingest endpoint is deployed.

## Supported inbound schemas

The normalizer accepts both the existing camelCase sandbox shape and a Pacific Heart-style nested snake_case shape.

### CamelCase sandbox request

```json
{
  "eventId": "ph_evt_20260527_001",
  "patientId": "ph_patient_demo_001",
  "eventType": "cardiac_alert",
  "occurredAt": "2026-05-27T23:45:00.000Z",
  "vitals": {
    "heartRateBpm": 134,
    "bloodPressureSystolic": 162,
    "bloodPressureDiastolic": 96,
    "glucoseMgDl": 118
  },
  "alerts": ["tachycardia_detected", "hypertension_stage_2"],
  "location": {
    "lat": 45.5132,
    "lng": -122.6784,
    "label": "sandbox-scene"
  },
  "medicalContext": {
    "conditions": ["hypertension"],
    "medications": ["demo-medication-record"],
    "allergies": ["demo-allergy-record"]
  }
}
```

### Nested snake_case sandbox request

```json
{
  "event": {
    "event_id": "ph_evt_snake_001",
    "patient_id": "ph_patient_demo_002",
    "event_type": "diabetic_crisis",
    "occurred_at": "2026-05-28T00:02:03Z",
    "vitals": {
      "heart_rate_bpm": "108",
      "blood_pressure_systolic": "146",
      "blood_pressure_diastolic": 91,
      "glucose_mg_dl": "54",
      "spo2": "97"
    },
    "alerts": [" hypoglycemia_detected ", "diabetic_crisis"],
    "location": {
      "latitude": "43.72973",
      "longitude": "-121.531512",
      "scene": "sandbox driveway scene"
    }
  },
  "medical": {
    "conditions": ["type 1 diabetes"],
    "medications": ["insulin"],
    "allergies": ["penicillin"]
  }
}
```

## Response behavior

- `202` with `ok: true` for valid sandbox payloads.
- `400` with `ok: false` and validation error for malformed sandbox payloads.
- Dispatcher dashboard status: `visible_for_dispatch_review`.
- Responder handoff status: `ready_for_operator_review`.

## SKYGRID Protocol handoff definition

The ingestion packet emits a bounded handoff with:

- `lane`: `skygrid-emergency-intake-sandbox`
- `handoff.queue`: `skygrid.emergency.ingest`
- `handoff.mode`: `operator-reviewed`
- `handoff.state`: `accepted_for_processing`

## MVP-62 validation evidence

Local sandbox evidence captured by the integration test:

```json
{
  "timestamp": "2026-05-29T13:45:00.000Z",
  "endpoint": "/sandbox/pacific-heart/events",
  "statusCode": 202,
  "dashboardResult": "visible_for_dispatch_review",
  "responderHandoff": "ready_for_operator_review",
  "eventId": "ph_evt_20260527_001"
}
```

Verification run on 2026-05-29 UTC:

- `pnpm install --frozen-lockfile` passed.
- `pnpm run lint` passed.
- `pnpm test` passed with the Pacific Heart normalization unit tests and end-to-end sandbox integration test.
- `pnpm dev` plus `curl -i http://127.0.0.1:3000/health.json` returned `HTTP/1.1 200 OK` for local front-door smoke coverage.

This evidence demonstrates the sandbox validation path only. It does not claim live emergency dispatch authority, production Pacific Heart integration, or a deployed medical ingest endpoint.

## MVP-63 offline audit and replay

`runPacificHeartSandboxFlow(payload)` now returns `auditTrail` and
`replayEvidence` alongside its existing result. Both fields describe the same
attempt. The flow inspects the input once and validates the bounded copy before
building any sandbox objects. A rejection returns one linked ingest record with
a fixed reason and no handoff or dashboard result.

| Entry point and result | Evidence status | Routing and dashboard |
| --- | --- | --- |
| Successful sandbox flow | `sandbox_objects_built_in_memory` | Local handoff and dashboard objects were built in memory. |
| Successful standalone `buildSandboxIncidentEvidence(payload)` | `modeled_sandbox_sequence_only` | Both stages report `not_performed`. |
| Rejection from either entry point | `blocked_by_validation` | Neither stage runs. |

To replay a synthetic fixture locally, call the flow again with the same
fixture and compare the ordered stage, action and outcome fields in
`replayEvidence.replaySequence`. Each attempt gets a fresh trace ID. Match the
sequence's audit IDs to entries in that attempt's `auditTrail`. The review
metadata alone cannot reconstruct the input.

Only use the two new fields for audit review. The original `evidence`,
ingestion, dashboard and handoff objects can contain input values, including
identifiers. Never log the full result. Neither entry point sends a handoff,
renders a dashboard, changes a route, persists an incident or authorizes
dispatch. Production readiness stays `HOLD`, execution flags stay false and
the independent release acknowledgment count stays at zero of two.

The audit metadata contains structural presence flags and a fixed list of
recognized vital names. It omits input identifiers, exact input times,
numeric values, freeform strings, arbitrary property names and patient hashes.
This is an omission policy, not a claim of certified deidentification or
PHI-free data. Generated trace IDs are random observation identifiers, unrelated
to patient or incident fields. Generated observation timestamps and sequence
links support local review, but provide no durable storage, immutable logging,
source authenticity, captured-incident identity or real replay guarantee.
Caller-supplied audit trails and observation-time options cannot set the
audit record's generated timestamp. The legacy result still supports an
observation-time override.

`inspectReplayPayload` bounds both offline entry points before normalization:
16,384 structural bytes, depth 8 (root depth 0), 256 visited values, 32 enumerable
own keys per record, 16 array entries and 512 UTF-8 bytes per key or string.
Structural bytes count the visited projection's JSON punctuation, keys and
primitive values; they are not a wire-size or parser-memory measurement.
Nonfinite numbers, cycles, custom prototypes, enumerable accessors, sparse
arrays, enumerable non-index array properties and dangerous property names are
rejected with fixed errors. Arrays must contain dense enumerable own data
indices. Shared acyclic arrays and records are copied independently. Each
occurrence consumes the full traversal and byte budget for its contents.
Only enumerable own data fields enter fresh records and arrays. A hidden
required alias is treated as missing. Hidden optional arrays cannot reach the
normalizer. The private projection may contain sensitive values and must not be
logged or copied into evidence. Limit failures produce constant metadata and
never fall back to reading the original input. Direct calls to the
low-level normalizer are outside these limits. Both offline entry points
expect locally supplied JSON-like data. In particular, the sandbox flow now
rejects JavaScript Date objects. Pass an ISO timestamp string instead.
The guard assumes ordinary objects and unmodified builtins. Its limits
apply after the caller has parsed or allocated the input.
The budgets bound visited fields, projection allocation and subsequent
normalization. JavaScript may enumerate a prebuilt object and perform
work before the loop reaches a rejection. No total CPU or memory guarantee is
made for arbitrary enormous objects supplied by a local caller.

This repair is based on main at `fbdad4a98c7b0066b9a82444d7cf5b3ddf8f2ccc`.
It preserves that base's deleted ingest API route, adds no public replay route,
and preserves `.env*` ignore rules, runtime/package configuration and workflows.
The earlier PR's HTTP body/quota design is outside this offline repair. The
front-door endpoint matrix does not cover these helpers or establish API
deployment. The existing CI `pnpm test` wildcard selects the Pacific Heart
regressions without a new workflow or deployment step.

Run the focused offline regressions with:

```sh
node --test tests/pacific-heart-ingest.test.cjs
python3 -B -m unittest discover -s tests -p test_json_syntax.py
```

The local pre-commit hook also checks tracked JSON syntax. It rejects unquoted
`NaN`, `Infinity` and `-Infinity` while allowing those words in strings.

The regression additions use invented canaries only. They verify omission and
rejection behavior, exact/over input budgets, alias observations, hidden/getter
boundaries, independent trace IDs and explicit modeled/HOLD status. They do not
establish a production medical integration, access/retention controls, live
handoff, public API availability or deployment evidence.
