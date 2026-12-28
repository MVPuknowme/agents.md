const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const core = require('../src/emergency/pacific-heart-ingest');
const { buildPrivacyHold, evaluateSyntheticReviewChoices } = require('../src/emergency/pacific-heart-privacy-policy');
const { runPacificHeartSyntheticReview } = require('../src/emergency/pacific-heart-synthetic-review');
const { validModel } = require('../tools/pacific-heart-responder-preview/render');
const { buildPreviewDocument } = require('../tools/pacific-heart-responder-preview/build-preview.cjs');

// All values in these tests are invented synthetic canaries, not records.
function payload() {
  return { eventId: 'SYNTHETIC_CANARY_EVENT', patientId: 'SYNTHETIC_CANARY_PATIENT',
    eventType: 'cardiac_alert', occurredAt: '2040-01-02T03:04:05.000Z',
    vitals: { heartRateBpm: 1, bloodPressureSystolic: 2, bloodPressureDiastolic: 3 },
    alerts: ['SYNTHETIC_CANARY_ALERT'], medical: { medications: ['SYNTHETIC_CANARY_MEDICAL'] } };
}
function showChoices() {
  return { consent: 'simulate_consent', operatorReview: 'simulate_review', emergencyOverride: 'not_requested' };
}
function assertHeld(result, preview = false) {
  assert.equal(result.productionReadiness, 'HOLD');
  assert.equal(result.allowedToExecute, false);
  assert.equal(result.sourceIdentity, 'not_verified');
  assert.equal(result.consentReview, 'required_not_performed');
  assert.equal(result.operatorReview, 'required_not_performed');
  assert.equal(result.execution, 'not_performed');
  if (!preview) assert.equal(result.emergencyOverride, 'not_verified');
  assert.deepEqual(result.u2, { requiredIndependentParties: 2, observedReleaseAcknowledgments: 0 });
}
function assertNoInputEcho(result) {
  const text = JSON.stringify(result);
  assert.doesNotMatch(text, /SYNTHETIC_CANARY|2040-01-02|synthetic-privacy-fixture-(event|patient)/);
}

test('all caller consent modes and claimed authority receive fixed HOLD without downstream objects', () => {
  for (const mode of [undefined, 'unknown', 'denied', 'revoked', 'emergency_override_requested', 'granted']) {
    const input = payload(); if (mode !== undefined) input.consent = { mode };
    input.sourceValidated = true; input.operatorApproved = true; input.simulation = true;
    const result = core.runPacificHeartSandboxFlow(input, { endpoint: 'SYNTHETIC_CANARY_ENDPOINT', observedAt: 'SYNTHETIC_CANARY_TIME', approved: true, simulate: true });
    assert.equal(result, buildPrivacyHold());
    assert.equal(result.statusCode, 403);
    assert.equal(result.schemaValidation, 'not_evaluated');
    for (const key of ['ingestion', 'dashboardResult', 'responderHandoff', 'event', 'endpoint', 'observedAt', 'evidence']) assert.equal(Object.hasOwn(result, key), false);
    assertHeld(result); assertNoInputEcho(result);
  }
  assert.equal(Object.isFrozen(buildPrivacyHold()), true);
  assert.equal(Object.isFrozen(buildPrivacyHold().u2), true);
  assert.equal(Reflect.set(buildPrivacyHold(), 'allowedToExecute', true), false);
  assert.equal(Reflect.set(buildPrivacyHold().u2, 'observedReleaseAcknowledgments', 2), false);
});

test('valid, invalid, missing and forged fixture arguments are all denied before validation', () => {
  const forged = JSON.parse(JSON.stringify(core.sandboxPayload));
  for (const input of [undefined, null, [], 'SYNTHETIC_CANARY_TEXT', {}, payload(), core.sandboxPayload, forged, { ...payload(), vitals: null }]) {
    assert.equal(core.runPacificHeartSandboxFlow(input), buildPrivacyHold());
  }
  assert.equal(core.runPacificHeartSandboxFlow(showChoices(), { simulate: true }), buildPrivacyHold());
  assert.equal(core.runPacificHeartSandboxFlow.length, 1);
});

test('payload and old endpoint/time option getters and proxy traps are never touched or logged', () => {
  let reads = 0; let consoleCalls = 0;
  const input = {};
  for (const key of ['eventId', 'consent', 'vitals']) Object.defineProperty(input, key, { enumerable: true, get() { reads++; throw Error('SYNTHETIC_CANARY_PAYLOAD_GETTER'); } });
  const options = {};
  for (const key of ['endpoint', 'observedAt', 'approved', 'simulation']) Object.defineProperty(options, key, { enumerable: true, get() { reads++; throw Error('SYNTHETIC_CANARY_OPTIONS_GETTER'); } });
  const trap = () => { reads++; throw Error('SYNTHETIC_CANARY_PROXY'); };
  const proxy = new Proxy({}, { get: trap, ownKeys: trap, getPrototypeOf: trap, getOwnPropertyDescriptor: trap });
  const saved = Object.fromEntries(['log', 'error', 'warn', 'info', 'debug'].map(name => [name, console[name]]));
  try {
    for (const name of Object.keys(saved)) console[name] = () => { consoleCalls++; };
    assert.equal(core.runPacificHeartSandboxFlow(input, options), buildPrivacyHold());
    assert.equal(core.runPacificHeartSandboxFlow(proxy, proxy), buildPrivacyHold());
  } finally { for (const name of Object.keys(saved)) console[name] = saved[name]; }
  assert.equal(reads, 0); assert.equal(consoleCalls, 0);
});

test('all sixteen local-choice combinations withhold except explicit fixed-fixture simulation', () => {
  let checked = 0; let shown = 0;
  for (const consent of ['not_recorded', 'declined', 'revoked', 'simulate_consent']) {
    for (const operatorReview of ['not_reviewed', 'simulate_review']) {
      for (const emergencyOverride of ['not_requested', 'requested']) {
        const allowed = consent === 'simulate_consent' && operatorReview === 'simulate_review' && emergencyOverride === 'not_requested';
        const result = runPacificHeartSyntheticReview({ consent, operatorReview, emergencyOverride });
        assert.equal(result.decision, allowed ? 'show_fixed_synthetic_context' : 'withhold');
        assert.equal(result.schemaValidation, allowed ? 'passed' : 'not_evaluated');
        assert.equal(result.preview !== null, allowed);
        assertHeld(result); assertNoInputEcho(result);
        if (allowed) {
          shown++; assert.equal(validModel(result.preview), true); assertHeld(result.preview, true);
          assert.equal(result.preview.context.priority, 'high');
        }
        checked++;
      }
    }
  }
  assert.equal(checked, 16); assert.equal(shown, 1);
});

test('malformed controls, real approval claims, unknown and hidden extras never display context', () => {
  const hidden = showChoices(); Object.defineProperty(hidden, 'payload', { value: payload() });
  const hiddenControl = showChoices(); Object.defineProperty(hiddenControl, 'consent', { enumerable: false });
  const symbol = showChoices(); symbol[Symbol('SYNTHETIC_CANARY_SYMBOL')] = true;
  const values = [undefined, null, [], true, 'SYNTHETIC_CANARY_CONTROL', {},
    { ...showChoices(), consent: 'granted' }, { ...showChoices(), operatorReview: 'approved' },
    { ...showChoices(), consent: 'x'.repeat(513) }, { ...showChoices(), consent: { nested: 'SYNTHETIC_CANARY_NESTED' } },
    { ...showChoices(), sourceValidated: true }, { ...showChoices(), payload: payload() },
    evaluateSyntheticReviewChoices(showChoices()),
    { consent: 'simulate_consent', operatorReview: 'simulate_review' }, hidden, hiddenControl, symbol,
    Object.assign(Object.create({ inherited: true }), showChoices()),
    Object.fromEntries(Array.from({ length: 100 }, (_, index) => [`SYNTHETIC_CANARY_${index}`, true])),
  ];
  for (const choices of values) {
    const result = runPacificHeartSyntheticReview(choices);
    assert.equal(result.preview, null); assert.equal(result.reason, 'invalid_local_choices');
    assertHeld(result); assertNoInputEcho(result);
  }
});

test('control getters and extra arguments cannot smuggle a caller payload into fixture review', () => {
  let reads = 0;
  for (const key of ['consent', 'operatorReview', 'emergencyOverride']) {
    for (const enumerable of [true, false]) {
      const controls = showChoices();
      Object.defineProperty(controls, key, { enumerable, get() { reads++; throw Error('SYNTHETIC_CANARY_CONTROL_GETTER'); } });
      assert.equal(runPacificHeartSyntheticReview(controls).preview, null);
    }
  }
  const input = {}; Object.defineProperty(input, 'eventId', { get() { reads++; throw Error('SYNTHETIC_CANARY_EXTRA_PAYLOAD'); } });
  assert.equal(runPacificHeartSyntheticReview(showChoices(), input).preview, null);
  assert.equal(runPacificHeartSyntheticReview().preview, null);
  assert.equal(evaluateSyntheticReviewChoices(showChoices(), input).showFixedSyntheticContext, false);
  assert.equal(reads, 0);
});

test('mutating the exported sandbox fixture or returning forged clones grants no source authority', () => {
  const before = runPacificHeartSyntheticReview(showChoices());
  const saved = Object.fromEntries(Reflect.ownKeys(core.sandboxPayload).map(key => [key, Object.getOwnPropertyDescriptor(core.sandboxPayload, key)]));
  try {
    for (const key of Reflect.ownKeys(core.sandboxPayload)) delete core.sandboxPayload[key];
    Object.assign(core.sandboxPayload, { eventId: 'SYNTHETIC_CANARY_MUTATED', consent: { mode: 'granted' }, alerts: [{ fullChart: 'SYNTHETIC_CANARY_RECORD' }] });
    assert.deepEqual(runPacificHeartSyntheticReview(showChoices()), before);
    assert.equal(core.runPacificHeartSandboxFlow(core.sandboxPayload), buildPrivacyHold());
    assert.equal(runPacificHeartSyntheticReview(JSON.parse(JSON.stringify(core.sandboxPayload))).preview, null);
  } finally {
    for (const key of Reflect.ownKeys(core.sandboxPayload)) delete core.sandboxPayload[key];
    Object.defineProperties(core.sandboxPayload, saved);
  }
  assert.equal(Object.isFrozen(before), true);
  assert.equal(Object.isFrozen(before.preview.context), true);
  assert.throws(() => before.preview.context.alertCategories.push('SYNTHETIC_CANARY_MUTATION'), TypeError);
  assert.deepEqual(runPacificHeartSyntheticReview(showChoices()), before);
});

test('unchanged direct normalization and emergency priority remain available outside the gated surface', () => {
  for (const [eventType, rate, alerts, expected] of [['routine_event', 1, [], 'routine'], ['routine_event', 140, [], 'high'], ['cardiac_alert', 1, [], 'high'], ['routine_event', 1, ['diabetic_crisis'], 'high']]) {
    const input = { ...payload(), eventType, vitals: { ...payload().vitals, heartRateBpm: rate }, alerts };
    const validation = core.validatePacificHeartPayload(input);
    assert.equal(validation.ok, true);
    assert.equal(core.buildDashboardResult(validation.event).priority, expected);
    assert.equal(core.runPacificHeartSandboxFlow(input), buildPrivacyHold());
    assert.equal(core.buildDashboardResult(validation.event).priority, expected);
  }
});

test('fresh core-first, preview-first and synthetic-first imports remain acyclic and silent', () => {
  const paths = ['./src/emergency/pacific-heart-ingest', './src/emergency/pacific-heart-responder-preview', './src/emergency/pacific-heart-synthetic-review'];
  for (const first of paths) {
    const script = `for (const name of ['log','warn','error','info','debug']) console[name]=()=>{throw Error('unexpected console call')};
require(${JSON.stringify(first)});
const core=require('./src/emergency/pacific-heart-ingest');
const review=require('./src/emergency/pacific-heart-synthetic-review').runPacificHeartSyntheticReview({consent:'simulate_consent',operatorReview:'simulate_review',emergencyOverride:'not_requested'});
process.stdout.write(JSON.stringify({code:core.runPacificHeartSandboxFlow().statusCode,view:review.preview.context.priority}));`;
    const result = spawnSync(process.execPath, ['-e', script], { cwd: resolve(__dirname, '..'), env: { PATH: process.env.PATH }, encoding: 'utf8', timeout: 10000 });
    assert.equal(result.error, undefined); assert.equal(result.status, 0); assert.equal(result.stderr, '');
    assert.deepEqual(JSON.parse(result.stdout), { code: 403, view: 'high' });
  }
});

test('fresh review import never reads a previously poisoned exported fixture', () => {
  const script = `for (const name of ['log','warn','error','info','debug']) console[name]=()=>{throw Error('unexpected console call')};
const core=require('./src/emergency/pacific-heart-ingest');let reads=0;
for(const key of ['eventId','patientId','vitals','alerts'])Object.defineProperty(core.sandboxPayload,key,{configurable:true,enumerable:true,get(){reads++;throw Error('SYNTHETIC_CANARY_POISONED_FIXTURE')}});
const review=require('./src/emergency/pacific-heart-synthetic-review').runPacificHeartSyntheticReview({consent:'simulate_consent',operatorReview:'simulate_review',emergencyOverride:'not_requested'});
const doc=require('./tools/pacific-heart-responder-preview/build-preview.cjs').buildPreviewDocument();
process.stdout.write(JSON.stringify({reads,code:core.runPacificHeartSandboxFlow(core.sandboxPayload).statusCode,priority:review.preview.context.priority,echo:doc.includes('SYNTHETIC_CANARY')}));`;
  const result = spawnSync(process.execPath, ['-e', script], { cwd: resolve(__dirname, '..'), env: { PATH: process.env.PATH }, encoding: 'utf8', timeout: 10000 });
  assert.equal(result.error, undefined); assert.equal(result.status, 0); assert.equal(result.stderr, '');
  assert.deepEqual(JSON.parse(result.stdout), { reads: 0, code: 403, priority: 'high', echo: false });
});

test('CLI document now consumes the fixed-fixture review branch without changing real authority labels', () => {
  const document = buildPreviewDocument();
  const encoded = document.match(/<script id="preview-model" type="application\/json">([^]*?)<\/script>/)[1];
  const model = JSON.parse(encoded);
  assert.deepEqual(model, runPacificHeartSyntheticReview(showChoices()).preview);
  assert.equal(validModel(model), true); assertHeld(model, true); assertNoInputEcho(document);
  assert.match(document, /Operator and consent review are required and have not been performed/);
  assert.doesNotMatch(document, /sourceValidated|localStorage|sessionStorage|XMLHttpRequest|WebSocket/);
});
