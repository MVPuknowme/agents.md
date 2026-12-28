const test = require('node:test');
const assert = require('node:assert/strict');

const {
  SANDBOX_ENDPOINT,
  sandboxPayload,
  normalizePacificHeartEvent,
  validatePacificHeartPayload,
  buildSkyGridHandoff,
  runPacificHeartSandboxFlow,
} = require('../src/emergency/pacific-heart-ingest');

test('sandbox payload normalizes and validates', () => {
  const normalized = normalizePacificHeartEvent(sandboxPayload);

  assert.equal(normalized.ok, true);
  assert.equal(normalized.event.eventId, sandboxPayload.eventId);
  assert.equal(normalized.event.occurredAt, '2026-05-27T23:45:00.000Z');
  assert.deepEqual(validatePacificHeartPayload(sandboxPayload), {
    ok: true,
    event: normalized.event,
  });
});

test('snake_case inbound emergency event schema normalizes to SkyGrid fields', () => {
  const inboundPayload = {
    event: {
      event_id: 'ph_evt_snake_001',
      patient_id: 'ph_patient_demo_002',
      event_type: 'diabetic_crisis',
      occurred_at: '2026-05-28T00:02:03Z',
      vitals: {
        heart_rate_bpm: '108',
        blood_pressure_systolic: '146',
        blood_pressure_diastolic: 91,
        glucose_mg_dl: '54',
        spo2: '97',
      },
      alerts: [' hypoglycemia_detected ', 'diabetic_crisis'],
      location: {
        latitude: '43.72973',
        longitude: '-121.531512',
        scene: 'sandbox driveway scene',
      },
    },
    medical: {
      conditions: ['type 1 diabetes'],
      medications: ['insulin'],
      allergies: ['penicillin'],
    },
  };

  const normalized = normalizePacificHeartEvent(inboundPayload);

  assert.equal(normalized.ok, true);
  assert.equal(normalized.event.eventId, 'ph_evt_snake_001');
  assert.equal(normalized.event.eventType, 'diabetic_crisis');
  assert.equal(normalized.event.vitals.heartRateBpm, 108);
  assert.equal(normalized.event.vitals.glucoseMgDl, 54);
  assert.equal(normalized.event.location.lng, -121.531512);
  assert.deepEqual(normalized.event.medicalContext.allergies, ['penicillin']);
});

test('missing required field is rejected after normalization', () => {
  const payload = { ...sandboxPayload };
  delete payload.vitals;
  assert.equal(validatePacificHeartPayload(payload).ok, false);
});

test('buildSkyGridHandoff creates deterministic lane metadata', () => {
  const handoff = buildSkyGridHandoff(sandboxPayload);
  assert.equal(handoff.lane, 'skygrid-emergency-intake-sandbox');
  assert.equal(handoff.handoff.queue, 'skygrid.emergency.ingest');
  assert.equal(handoff.event.eventId, sandboxPayload.eventId);
});

test('integration path ingests event, renders dashboard result, and prepares responder handoff evidence', () => {
  const observedAt = '2026-05-29T13:45:00.000Z';
  const result = runPacificHeartSandboxFlow(sandboxPayload, { observedAt });

  assert.equal(result.ok, true);
  assert.equal(result.endpoint, SANDBOX_ENDPOINT);
  assert.equal(result.statusCode, 202);
  assert.equal(result.ingestion.handoff.state, 'accepted_for_processing');
  assert.equal(result.dashboardResult.status, 'visible_for_dispatch_review');
  assert.equal(result.dashboardResult.priority, 'high');
  assert.equal(result.responderHandoff.status, 'ready_for_operator_review');
  assert.deepEqual(result.evidence, {
    timestamp: observedAt,
    endpoint: SANDBOX_ENDPOINT,
    statusCode: 202,
    dashboardResult: 'visible_for_dispatch_review',
    responderHandoff: 'ready_for_operator_review',
    eventId: sandboxPayload.eventId,
  });
});

// Additional audit tests use invented values only; they are not clinical records.
const {
  redactPacificHeartForAudit, buildSandboxIncidentEvidence,
  buildSandboxAuditTrail, buildIncidentReplayEvidence,
} = require('../src/emergency/pacific-heart-ingest');
const {
  inspectReplayPayload, MAX_STRUCTURAL_BYTES, MAX_DEPTH, MAX_NODES,
  MAX_KEYS, MAX_ARRAY, MAX_STRING_BYTES,
} = require('../src/emergency/pacific-heart-replay-guard');

function syntheticPayload() {
  return {
    eventId: 'SYNTHETIC_CANARY_EVENT', patientId: 'SYNTHETIC_CANARY_PATIENT',
    eventType: 'SYNTHETIC_CANARY_TYPE', occurredAt: '2040-01-02T03:04:05.000Z',
    vitals: { heartRateBpm: 1, bloodPressureSystolic: 2, bloodPressureDiastolic: 3 },
  };
}

function assertLimit(payload) {
  assert.deepEqual(inspectReplayPayload(payload), { ok: false, error: 'replay_payload_limit_exceeded' });
  const result = buildSandboxIncidentEvidence(payload);
  assert.equal(result.auditTrail.length, 1);
  assert.equal(result.auditTrail[0].reason, 'replay_payload_limit_exceeded');
  assert.equal(result.replayEvidence.status, 'blocked_by_validation');
  assert.equal(result.replayEvidence.allowedToExecute, false);
}

function assertNoCanaries(result, canaries) {
  const serialized = JSON.stringify(result);
  for (const canary of canaries) assert.equal(serialized.includes(canary), false);
}

test('audit metadata omits synthetic input values and unknown keys on accepted and rejected inputs', () => {
  const payload = syntheticPayload();
  payload.alerts = ['SYNTHETIC_CANARY_ALERT'];
  payload.location = { lat: 1, lng: 2, label: 'SYNTHETIC_CANARY_LOCATION' };
  payload.medical = { conditions: ['SYNTHETIC_CANARY_CONDITION'], medications: ['SYNTHETIC_CANARY_MEDICATION'], allergies: ['SYNTHETIC_CANARY_ALLERGY'] };
  payload.consent = { mode: 'SYNTHETIC_CANARY_CONSENT' };
  payload.SYNTHETIC_CANARY_UNKNOWN = 'SYNTHETIC_CANARY_VALUE';
  payload.vitals.SYNTHETIC_CANARY_VITAL = 'SYNTHETIC_CANARY_VITAL_VALUE';
  const canaries = JSON.stringify(payload).match(/SYNTHETIC_CANARY_[A-Z_]+/g);
  canaries.push(payload.occurredAt);
  for (const input of [payload, { ...payload, patientId: '' }]) {
    const result = buildSandboxIncidentEvidence(input);
    assertNoCanaries(result, canaries);
    assertNoCanaries(redactPacificHeartForAudit(input), canaries);
    assert.deepEqual(result.auditTrail[0].safePayload.vitalKeys, ['heartRateBpm', 'bloodPressureSystolic', 'bloodPressureDiastolic']);
    assert.equal(result.replayEvidence.evidenceReview.deidentificationVerified, false);
    assert.equal(Object.hasOwn(result.replayEvidence.evidenceReview, 'rawPhiIncluded'), false);
  }
});

test('presence metadata matches supported nested aliases and does not infer ID from an empty patient container', () => {
  const payload = { event: { id: 'SYNTHETIC_CANARY_EVENT', type: 'SYNTHETIC_CANARY_TYPE', vitals: syntheticPayload().vitals },
    patient: { id: 'SYNTHETIC_CANARY_PATIENT' }, receivedAt: '2040-01-02T03:04:05.000Z' };
  const result = buildSandboxIncidentEvidence(payload);
  assert.equal(result.auditTrail[0].outcome, 'validated');
  const metadata = result.auditTrail[0].safePayload;
  assert.equal(metadata.eventIdPresent, true);
  assert.equal(metadata.patientIdPresent, true);
  assert.equal(metadata.eventTypePresent, true);
  assert.equal(metadata.inputTimePresent, true);
  payload.patient = {};
  assert.equal(redactPacificHeartForAudit(payload).patientIdPresent, false);
  assert.equal(buildSandboxIncidentEvidence(payload).auditTrail[0].reason, 'invalid_patientId');
});

test('valid modeled replay retains HOLD and never claims actual routing or dashboard execution', () => {
  const result = buildSandboxIncidentEvidence(syntheticPayload());
  assert.deepEqual(result.auditTrail.map(({ stage, action, outcome }) => [stage, action, outcome]), [
    ['ingest', 'sandbox_input_evaluated', 'validated'],
    ['normalization', 'payload_normalized_in_memory', 'success'],
    ['routing', 'handoff_execution_not_performed', 'not_performed'],
    ['dashboard', 'dashboard_rendering_not_performed', 'not_performed'],
  ]);
  const replay = result.replayEvidence;
  assert.equal(replay.status, 'modeled_sandbox_sequence_only');
  assert.equal(replay.productionReadiness, 'HOLD');
  for (const key of ['sourceIncidentIdentityVerified', 'allowedToExecute', 'handoffExecuted', 'dashboardRendered', 'routeSwitched']) assert.equal(replay[key], false);
  assert.deepEqual(replay.u2, { requiredIndependentParties: 2, observedReleaseAcknowledgments: 0 });
  assert.equal(replay.evidenceReview.immutableAuditStoreVerified, false);
  assert.equal(Object.isFrozen(replay.evidenceReview.productionRisks), true);
  assert.throws(() => replay.evidenceReview.productionRisks.push('SYNTHETIC_CANARY_RISK_INJECTION'), TypeError);
  assert.deepEqual(replay.replaySequence.map(row => row.auditId), result.auditTrail.map(row => row.auditId));
});

test('generated trace identity is independent of input and caller supplied audit/time claims are ignored', () => {
  const options = { observedAt: 'SYNTHETIC_CANARY_INJECTED_TIME', auditTrail: [{ action: 'SYNTHETIC_CANARY_FORGED_SUCCESS' }] };
  const first = buildSandboxIncidentEvidence(syntheticPayload(), options);
  const second = buildSandboxIncidentEvidence(syntheticPayload(), options);
  assert.notEqual(first.replayEvidence.traceId, second.replayEvidence.traceId);
  assert.match(first.replayEvidence.traceId, /^[0-9a-f-]{36}$/);
  assert.equal(Number.isNaN(Date.parse(first.auditTrail[0].observedAt)), false);
  assertNoCanaries(first, Object.values(options).filter(value => typeof value === 'string'));
  assertNoCanaries(buildIncidentReplayEvidence(syntheticPayload(), options), ['SYNTHETIC_CANARY_FORGED_SUCCESS']);
  assert.equal(buildSandboxAuditTrail(syntheticPayload()).length, 4);
});

test('all malformed root shapes produce fixed errors without echoing values', () => {
  for (const input of [null, [], 'SYNTHETIC_CANARY_MALFORMED', 1, Buffer.from('SYNTHETIC_CANARY_BUFFER')]) {
    const result = buildSandboxIncidentEvidence(input);
    assert.equal(result.auditTrail[0].reason, 'payload_must_be_object');
    assert.deepEqual(result.auditTrail[0].safePayload, { inputInspection: 'not_inspected_after_shape_or_limit_rejection', privacyBoundary: 'input_values_omitted' });
    assertNoCanaries(result, ['SYNTHETIC_CANARY_MALFORMED', 'SYNTHETIC_CANARY_BUFFER']);
  }
});

test('UTF8 string and key budgets accept exact boundary and reject one byte over', () => {
  const exact = 'é'.repeat(MAX_STRING_BYTES / 2);
  assert.equal(inspectReplayPayload({ text: exact }).ok, true);
  assertLimit({ text: exact + 'a' });
  assert.equal(inspectReplayPayload({ [exact]: true }).ok, true);
  assertLimit({ [exact + 'a']: true });
});

test('structural byte budget accepts exact limit and rejects one byte over', () => {
  const exact = Object.fromEntries(Array.from({ length: MAX_KEYS }, (_, i) => [`p${String(i).padStart(2, '0')}`, '']));
  let remaining = MAX_STRUCTURAL_BYTES - Buffer.byteLength(JSON.stringify(exact));
  for (const key of Object.keys(exact)) { const size = Math.min(remaining, MAX_STRING_BYTES); exact[key] = 'x'.repeat(size); remaining -= size; }
  assert.equal(remaining, 0);
  const result = inspectReplayPayload(exact);
  assert.equal(result.ok, true);
  assert.equal(result.bytes, MAX_STRUCTURAL_BYTES);
  exact.p31 += 'x';
  assertLimit(exact);
});

test('depth budget accepts exact boundary and rejects deeper input', () => {
  function nested(depth) { let value = true; for (let i = 0; i < depth; i++) value = { nested: value }; return value; }
  assert.equal(inspectReplayPayload(nested(MAX_DEPTH)).ok, true);
  assertLimit(nested(MAX_DEPTH + 1));
});

test('node budget accepts exactly 256 visited values and rejects the next', () => {
  const exact = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`n${i}`, Array(i === 15 ? 14 : 15).fill(true)]));
  const result = inspectReplayPayload(exact);
  assert.equal(result.ok, true);
  assert.equal(result.nodes, MAX_NODES);
  exact.n15.push(true);
  assertLimit(exact);
});

test('object key and array budgets accept exact boundary and reject excess', () => {
  const exact = Object.fromEntries(Array.from({ length: MAX_KEYS }, (_, i) => [`k${i}`, true]));
  assert.equal(inspectReplayPayload(exact).ok, true);
  assertLimit({ ...exact, extra: true });
  assert.equal(inspectReplayPayload({ values: Array(MAX_ARRAY).fill(true) }).ok, true);
  assertLimit({ values: Array(MAX_ARRAY + 1).fill(true) });
});

test('sparse arrays and enumerable non-index array fields reject before projection', () => {
  const sparse = []; sparse[15] = 'SYNTHETIC_CANARY_SPARSE';
  const custom = ['SYNTHETIC_CANARY_DENSE']; custom.extra = 'SYNTHETIC_CANARY_EXTRA';
  const combined = []; combined[15] = true; combined.extra = true;
  const leadingZero = [true]; leadingZero['00'] = true;
  const exponential = [true]; exponential['1e0'] = true;
  const hiddenIndex = [true]; Object.defineProperty(hiddenIndex, '0', { enumerable: false });
  const inheritedIndex = new Array(1);
  Object.setPrototypeOf(inheritedIndex, Object.assign(Object.create(Array.prototype), { 0: true }));
  let reads = 0;
  const getterIndex = [true];
  Object.defineProperty(getterIndex, '0', { get() { reads++; throw Error('SYNTHETIC_CANARY_ARRAY_GETTER'); } });
  for (const values of [sparse, custom, combined, leadingZero, exponential, hiddenIndex, inheritedIndex, getterIndex]) {
    const payload = { ...syntheticPayload(), values };
    assert.deepEqual(inspectReplayPayload(payload), { ok: false, error: 'unsupported_payload_shape' });
    const result = buildSandboxIncidentEvidence(payload);
    assert.equal(result.auditTrail[0].reason, 'unsupported_payload_shape');
    assert.equal(result.replayEvidence.status, 'blocked_by_validation');
    assertNoCanaries(result, ['SYNTHETIC_CANARY_SPARSE', 'SYNTHETIC_CANARY_DENSE', 'SYNTHETIC_CANARY_EXTRA']);
  }
  assert.equal(reads, 0);
  for (const values of [[], Array(MAX_ARRAY).fill('x')]) {
    const inspected = inspectReplayPayload({ values });
    assert.equal(inspected.ok, true);
    assert.equal(inspected.bytes, Buffer.byteLength(JSON.stringify(inspected.projection)));
  }
});

test('cycles, nonfinite values, custom prototypes and dangerous keys are rejected with fixed errors', () => {
  const cyclic = {}; cyclic.self = cyclic;
  for (const payload of [cyclic, { number: NaN }, { number: Infinity }, { value: undefined }, { value() {} },
    Object.create({ eventId: 'SYNTHETIC_CANARY_INHERITED' }), JSON.parse('{"__proto__":{}}'), { constructor: {} }]) {
    assert.equal(inspectReplayPayload(payload).error, 'unsupported_payload_shape');
    assert.equal(buildSandboxIncidentEvidence(payload).auditTrail[0].reason, 'unsupported_payload_shape');
  }
});

test('enumerable accessors are rejected before getters run, including after a key-limit boundary', () => {
  let reads = 0;
  const payload = syntheticPayload();
  Object.defineProperty(payload, 'eventId', { enumerable: true, get() { reads++; throw Error('SYNTHETIC_CANARY_GETTER'); } });
  assert.equal(buildSandboxIncidentEvidence(payload).auditTrail[0].reason, 'unsupported_payload_shape');
  assert.equal(reads, 0);
  const many = Object.fromEntries(Array.from({ length: MAX_KEYS }, (_, i) => [`k${i}`, true]));
  Object.defineProperty(many, 'eventId', { enumerable: true, get() { reads++; throw Error('SYNTHETIC_CANARY_GETTER'); } });
  assertLimit(many);
  assert.equal(reads, 0);
});

test('hidden required aliases never reach normalization or metadata and hidden optional arrays are ignored', () => {
  let reads = 0;
  const missingId = syntheticPayload(); delete missingId.eventId;
  Object.defineProperty(missingId, 'eventId', { get() { reads++; throw Error('SYNTHETIC_CANARY_HIDDEN'); } });
  const rejected = buildSandboxIncidentEvidence(missingId);
  assert.equal(rejected.auditTrail[0].reason, 'invalid_eventId');
  assert.equal(rejected.auditTrail[0].safePayload.eventIdPresent, false);
  const payload = syntheticPayload();
  Object.defineProperty(payload, 'alerts', { value: Array(MAX_ARRAY + 1).fill('SYNTHETIC_CANARY_HIDDEN_ALERT') });
  const accepted = buildSandboxIncidentEvidence(payload);
  assert.equal(accepted.auditTrail[0].outcome, 'validated');
  assert.equal(accepted.auditTrail[0].safePayload.alertsPresent, false);
  assertNoCanaries(accepted, ['SYNTHETIC_CANARY_HIDDEN_ALERT']);
  assert.equal(reads, 0);
});

test('bounded projection is detached private input and never appears in returned evidence', () => {
  const payload = syntheticPayload();
  const bounded = inspectReplayPayload(payload);
  assert.equal(Object.getPrototypeOf(bounded.projection), null);
  assert.notEqual(bounded.projection, payload);
  assert.notEqual(bounded.projection.vitals, payload.vitals);
  payload.vitals.heartRateBpm = 99;
  assert.equal(bounded.projection.vitals.heartRateBpm, 1);
  const result = buildSandboxIncidentEvidence(payload);
  assert.equal(Object.hasOwn(result, 'projection'), false);
  assert.equal(Object.hasOwn(result, 'event'), false);
  assertNoCanaries(result, ['SYNTHETIC_CANARY_EVENT', 'SYNTHETIC_CANARY_PATIENT', 'SYNTHETIC_CANARY_TYPE']);
});

test('sandbox flow emits linked audit and replay records for the in-memory work only', () => {
  const payload = syntheticPayload();
  const result = runPacificHeartSandboxFlow(payload, {
    endpoint: 'SYNTHETIC_CANARY_ENDPOINT',
    observedAt: '2042-01-01T00:00:00Z',
    auditTrail: [{ action: 'SYNTHETIC_CANARY_FORGED_SUCCESS' }],
  });
  assert.equal(result.ok, true);
  const { auditTrail, replayEvidence } = result;
  assert.deepEqual(auditTrail.map(({ stage, action, outcome }) => [stage, action, outcome]), [
    ['ingest', 'sandbox_input_evaluated', 'validated'],
    ['normalization', 'payload_normalized_in_memory', 'success'],
    ['routing', 'sandbox_handoff_objects_built', 'in_memory_only'],
    ['dashboard', 'sandbox_dashboard_result_built', 'in_memory_only'],
  ]);
  assert.equal(replayEvidence.status, 'sandbox_objects_built_in_memory');
  assert.deepEqual(replayEvidence.replaySequence, auditTrail.map(({ auditId, stage, action, outcome }, i) =>
    ({ order: i + 1, auditId, stage, action, outcome })));
  assert.ok(auditTrail.every(row => row.traceId === replayEvidence.traceId));
  assert.equal(replayEvidence.productionReadiness, 'HOLD');
  assert.equal(replayEvidence.u2.observedReleaseAcknowledgments, 0);
  for (const flag of ['allowedToExecute', 'handoffExecuted', 'dashboardRendered', 'routeSwitched']) {
    assert.equal(replayEvidence[flag], false);
  }
  assertNoCanaries({ auditTrail, replayEvidence }, ['SYNTHETIC_CANARY', payload.occurredAt, '2042-01-01']);
  const repeat = runPacificHeartSandboxFlow(payload);
  assert.notEqual(repeat.replayEvidence.traceId, replayEvidence.traceId);
  const stages = run => run.replayEvidence.replaySequence.map(({ stage, action, outcome }) => [stage, action, outcome]);
  assert.deepEqual(stages(repeat), stages(result));
});

test('sandbox flow records one safe rejection before any handoff on invalid or over-budget input', () => {
  let reads = 0;
  const accessor = syntheticPayload();
  Object.defineProperty(accessor, 'eventId', { enumerable: true, get() { reads++; throw Error('unexpected read'); } });
  for (const [payload, reason] of [
    [{ ...syntheticPayload(), patientId: '' }, 'invalid_patientId'],
    [{ ...syntheticPayload(), extra: 'x'.repeat(MAX_STRING_BYTES + 1) }, 'replay_payload_limit_exceeded'],
    [{ ...syntheticPayload(), occurredAt: new Date(0) }, 'unsupported_payload_shape'],
    [accessor, 'unsupported_payload_shape'],
  ]) {
    const result = runPacificHeartSandboxFlow(payload);
    assert.equal(result.statusCode, 400);
    assert.equal(result.error, reason);
    assert.equal(result.auditTrail.length, 1);
    assert.equal(result.auditTrail[0].reason, reason);
    assert.equal(result.replayEvidence.status, 'blocked_by_validation');
    assert.equal(result.replayEvidence.replaySequence[0].auditId, result.auditTrail[0].auditId);
    assert.equal(result.replayEvidence.allowedToExecute, false);
    assert.equal(result.dashboardResult, undefined);
    assert.equal(result.ingestion, undefined);
    assertNoCanaries(result, ['SYNTHETIC_CANARY']);
  }
  assert.equal(reads, 0);
});

test('shared acyclic arrays and records are copied and charged at every occurrence', () => {
  const shared = ['SYNTHETIC_CANARY_SHARED'];
  const record = { values: shared };
  const payload = { ...syntheticPayload(), alerts: shared, medicalContext: { conditions: shared }, a: record, b: record };
  const result = inspectReplayPayload(payload);
  assert.equal(result.ok, true);
  assert.deepEqual(result, inspectReplayPayload(JSON.parse(JSON.stringify(payload))));
  assert.notEqual(result.projection.a, result.projection.b);
  assert.notEqual(result.projection.alerts, result.projection.medicalContext.conditions);
  assert.equal(runPacificHeartSandboxFlow(payload).ok, true);
  const large = Array(MAX_ARRAY).fill('x'.repeat(MAX_STRING_BYTES));
  assertLimit({ one: large, two: large });
  const repeated = Array(MAX_ARRAY).fill(true);
  assertLimit({ list: Array(MAX_ARRAY).fill(repeated) });
  const cycle = { shared };
  shared.push(cycle);
  assert.equal(inspectReplayPayload(payload).error, 'unsupported_payload_shape');
});
