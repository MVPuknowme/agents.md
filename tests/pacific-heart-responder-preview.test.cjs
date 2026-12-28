const test = require('node:test');
const assert = require('node:assert/strict');
const { buildResponderPreview, ALERT_CATEGORIES } = require('../src/emergency/pacific-heart-responder-preview');
const { validatePacificHeartPayload, buildDashboardResult, sandboxPayload } = require('../src/emergency/pacific-heart-ingest');
const { MAX_ARRAY, MAX_STRING_BYTES } = require('../src/emergency/pacific-heart-replay-guard');
const { validModel, renderResponderPreview } = require('../tools/pacific-heart-responder-preview/render');
const { buildPreviewDocument } = require('../tools/pacific-heart-responder-preview/build-preview.cjs');

// Invented local values only. These fixtures are not clinical records.
function payload() {
  return { eventId: 'SYNTHETIC_CANARY_EVENT', patientId: 'SYNTHETIC_CANARY_PATIENT',
    eventType: 'cardiac_alert', occurredAt: '2040-01-02T03:04:05.000Z',
    vitals: { heartRateBpm: 1, bloodPressureSystolic: 2, bloodPressureDiastolic: 3 } };
}
function noCanaries(value, values) {
  const encoded = JSON.stringify(value);
  for (const canary of values) assert.equal(encoded.includes(canary), false);
}
function assertHeld(model) {
  assert.equal(model.sourceIdentity, 'not_verified');
  assert.equal(model.operatorReview, 'required_not_performed');
  assert.equal(model.consentReview, 'required_not_performed');
  assert.equal(model.execution, 'not_performed');
  assert.equal(model.productionReadiness, 'HOLD');
  assert.equal(model.allowedToExecute, false);
  assert.deepEqual(model.u2, { requiredIndependentParties: 2, observedReleaseAcknowledgments: 0 });
  assert.equal(Object.hasOwn(model, 'sourceValidated'), false);
  assert.equal(Object.hasOwn(model, 'deidentified'), false);
  assert.equal(validModel(model), true);
}

test('preview schema validation stays separate from source identity, review and execution', () => {
  const model = buildResponderPreview(payload());
  assert.equal(model.status, 'validated_model');
  assert.equal(model.schemaValidation, 'passed');
  assert.deepEqual(model.context, { eventCategory: 'cardiac_alert', priority: 'high', alertCategories: [], vitalContext: 'required_numeric_schema_passed_values_omitted' });
  assertHeld(model);
  assert.equal(Object.isFrozen(model.context), true);
  assert.throws(() => model.context.alertCategories.push('SYNTHETIC_CANARY_INJECTION'), TypeError);
});

test('all freeform values, unknown keys and nested alert objects are omitted from preview output', () => {
  const input = payload();
  input.eventType = 'SYNTHETIC_CANARY_TYPE';
  input.alerts = ['SYNTHETIC_CANARY_ALERT', { fullChart: 'SYNTHETIC_CANARY_NESTED_RECORD' }, 'cardiac_alert'];
  input.location = { lat: 12.34567, lng: 23.45678, label: 'SYNTHETIC_CANARY_LOCATION' };
  input.medicalContext = { conditions: ['SYNTHETIC_CANARY_CONDITION'], allergies: ['SYNTHETIC_CANARY_ALLERGY'], medications: ['SYNTHETIC_CANARY_MEDICATION'] };
  input.consent = { mode: 'SYNTHETIC_CANARY_CONSENT' };
  input.SYNTHETIC_CANARY_UNKNOWN_KEY = 'SYNTHETIC_CANARY_UNKNOWN_VALUE';
  input.vitals.SYNTHETIC_CANARY_VITAL_KEY = 'SYNTHETIC_CANARY_VITAL_VALUE';
  input.sourceValidated = true; input.PHISafe = true;
  const model = buildResponderPreview(input);
  assert.equal(model.schemaValidation, 'passed');
  assert.equal(model.context.eventCategory, 'other_event_type_omitted');
  assert.deepEqual(model.context.alertCategories, ['cardiac_alert']);
  const canaries = JSON.stringify(input).match(/SYNTHETIC_CANARY_[A-Z_]+/g);
  noCanaries(model, [...canaries, input.occurredAt, '12.34567', '23.45678']);
  assertHeld(model);
});

test('current normalizer aliases and fixed alert categories are reused without raw array copying', () => {
  const input = { event: { id: 'SYNTHETIC_CANARY_ALIAS_EVENT', type: 'diabetic_crisis',
    vitals: { hr: '1', bp_systolic: '2', bp_diastolic: '3' },
    alerts: [' hypoglycemia_detected ', 'hypoglycemia_detected', 'SYNTHETIC_CANARY_UNKNOWN', { nested: true }] },
  patient: { id: 'SYNTHETIC_CANARY_ALIAS_PATIENT' }, receivedAt: '2040-01-02T03:04:05.000Z' };
  const model = buildResponderPreview(input);
  assert.equal(model.schemaValidation, 'passed');
  assert.equal(model.context.eventCategory, 'diabetic_crisis');
  assert.deepEqual(model.context.alertCategories, ['hypoglycemia_detected']);
  assert.equal(Object.isFrozen(ALERT_CATEGORIES), true);
  noCanaries(model, ['SYNTHETIC_CANARY_ALIAS_EVENT', 'SYNTHETIC_CANARY_ALIAS_PATIENT', 'SYNTHETIC_CANARY_UNKNOWN']);
});

test('preview preserves the existing sandbox priority result without adding medical instructions', () => {
  for (const [eventType, heartRateBpm, alerts] of [['routine_event', 1, []], ['routine_event', 140, []], ['cardiac_alert', 1, []], ['routine_event', 1, ['diabetic_crisis']]]) {
    const input = { ...payload(), eventType, vitals: { ...payload().vitals, heartRateBpm }, alerts };
    const validation = validatePacificHeartPayload(input);
    assert.equal(buildResponderPreview(input).context.priority, buildDashboardResult(validation.event).priority);
    assert.equal(Object.hasOwn(buildResponderPreview(input).context, 'preArrivalNotes'), false);
  }
});

test('identifier, type and time aliases cannot introduce freeform values into the model', () => {
  const vitals = payload().vitals;
  for (const input of [
    { event_id: 'SYNTHETIC_CANARY_EVENT_ALIAS', patient_id: 'SYNTHETIC_CANARY_PATIENT_ALIAS', event_type: 'SYNTHETIC_CANARY_TYPE_ALIAS', occurred_at: '2040-01-02T03:04:05.000Z', vitals },
    { event: { id: 'SYNTHETIC_CANARY_EVENT_ALIAS', type: 'SYNTHETIC_CANARY_TYPE_ALIAS', timestamp: '2040-01-02T03:04:05.000Z', vitals }, patient: { patientId: 'SYNTHETIC_CANARY_PATIENT_ALIAS' } },
    { event: { eventId: 'SYNTHETIC_CANARY_EVENT_ALIAS', eventType: 'SYNTHETIC_CANARY_TYPE_ALIAS', vitals }, patient: { id: 'SYNTHETIC_CANARY_PATIENT_ALIAS' }, receivedAt: '2040-01-02T03:04:05.000Z' },
  ]) {
    const model = buildResponderPreview(input);
    assert.equal(model.schemaValidation, 'passed');
    assert.equal(model.context.eventCategory, 'other_event_type_omitted');
    noCanaries(model, ['SYNTHETIC_CANARY_EVENT_ALIAS', 'SYNTHETIC_CANARY_PATIENT_ALIAS', 'SYNTHETIC_CANARY_TYPE_ALIAS', '2040-01-02T03:04:05.000Z']);
  }
});

test('shape, exhausted budget, sparse array and schema failures reject without raw fallback', () => {
  const sparse = []; sparse[15] = 'SYNTHETIC_CANARY_SPARSE';
  for (const input of [null, [], { ...payload(), patientId: '' }, { ...payload(), vitals: {} },
    { ...payload(), alerts: Array(MAX_ARRAY + 1).fill('SYNTHETIC_CANARY_LIMIT') },
    { ...payload(), eventId: 'x'.repeat(MAX_STRING_BYTES + 1) }, { ...payload(), alerts: sparse }]) {
    const model = buildResponderPreview(input);
    assert.equal(model.status, 'rejected_model');
    assert.equal(model.schemaValidation, 'rejected');
    assert.equal(model.context, null);
    assertHeld(model);
    noCanaries(model, ['SYNTHETIC_CANARY_SPARSE', 'SYNTHETIC_CANARY_LIMIT']);
  }
});

test('known-field getters remain unread and nonfinite numeric input fails closed', () => {
  let reads = 0;
  const input = payload();
  Object.defineProperty(input, 'eventId', { enumerable: true, get() { reads++; throw Error('SYNTHETIC_CANARY_GETTER'); } });
  assert.equal(buildResponderPreview(input).schemaValidation, 'rejected');
  assert.equal(reads, 0);
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.equal(buildResponderPreview({ ...payload(), vitals: { ...payload().vitals, heartRateBpm: value } }).context, null);
    assert.equal(buildResponderPreview({ ...payload(), location: { lat: value, lng: 2 } }).context, null);
  }
});

function containerFixture() {
  const doc = { createElement(tag) { return new Element(tag); } };
  class Element {
    constructor(tag) { this.tag = tag; this.ownerDocument = doc; this.children = []; this.ownText = ''; }
    set textContent(value) { assert.equal(typeof value, 'string'); this.ownText = value; this.children = []; }
    get textContent() { return [this.ownText, ...this.children.map(child => child.textContent)].join('\n'); }
    set innerHTML(_) { throw Error('HTML parsing sink must not be used'); }
    appendChild(child) { this.children.push(child); }
    replaceChildren() { this.children = []; this.ownText = ''; }
  }
  return new Element('section');
}

test('DOM renderer uses fixed text, presents review boundaries and clears stale accepted content on rejection', () => {
  const root = containerFixture();
  assert.equal(renderResponderPreview(root, buildResponderPreview(payload())), true);
  assert.match(root.textContent, /Cardiac alert category/);
  assert.match(root.textContent, /Source identity is not verified/);
  assert.match(root.textContent, /consent review are required and have not been performed/);
  assert.match(root.textContent, /Release acknowledgments: 0 of 2/);
  assert.equal(renderResponderPreview(root, buildResponderPreview(null)), false);
  assert.doesNotMatch(root.textContent, /Cardiac alert category/);
  assert.match(root.textContent, /Preview blocked/);
});

test('renderer rejects forged readiness, nested alerts, extra fields and script canaries instead of displaying them', () => {
  const original = JSON.parse(JSON.stringify(buildResponderPreview(payload())));
  const variants = [
    { ...original, allowedToExecute: true }, { ...original, sourceIdentity: 'verified' },
    { ...original, consentReview: 'approved' }, { ...original, productionReadiness: 'PASS' },
    { ...original, extra: 'SYNTHETIC_CANARY_EXTRA' },
    { ...original, context: { ...original.context, eventCategory: '<img src=x onerror=SYNTHETIC_CANARY_SCRIPT>' } },
    { ...original, context: { ...original.context, alertCategories: [{ nested: 'SYNTHETIC_CANARY_NESTED' }] } },
  ];
  for (const model of variants) {
    const root = containerFixture();
    assert.equal(renderResponderPreview(root, model), false);
    assert.doesNotMatch(root.textContent, /SYNTHETIC_CANARY|<img|Cardiac alert category/);
  }
});

test('renderer model data accessors are rejected without executing getters', () => {
  const model = { ...buildResponderPreview(payload()) };
  let reads = 0;
  Object.defineProperty(model, 'context', { enumerable: true, get() { reads++; throw Error('SYNTHETIC_CANARY_GETTER'); } });
  assert.equal(renderResponderPreview(containerFixture(), model), false);
  assert.equal(reads, 0);
});

test('renderer array validation rejects holes, accessors and duplicates without invoking caller iterators', () => {
  const original = JSON.parse(JSON.stringify(buildResponderPreview(payload())));
  let reads = 0;
  const hole = new Array(1);
  const accessor = ['cardiac_alert'];
  Object.defineProperty(accessor, '0', { get() { reads++; throw Error('SYNTHETIC_CANARY_ARRAY_GETTER'); } });
  const custom = ['cardiac_alert']; custom.extra = 'cardiac_alert';
  for (const alertCategories of [hole, accessor, custom, ['cardiac_alert', 'cardiac_alert']]) {
    const model = { ...original, context: { ...original.context, alertCategories } };
    assert.equal(renderResponderPreview(containerFixture(), model), false);
  }
  const dataOnly = ['cardiac_alert'];
  Object.defineProperty(dataOnly, Symbol.iterator, { get() { reads++; throw Error('SYNTHETIC_CANARY_ITERATOR'); } });
  const model = { ...original, context: { ...original.context, alertCategories: dataOnly } };
  assert.equal(renderResponderPreview(containerFixture(), model), true);
  assert.equal(reads, 0);
});

test('standalone local view packages only the validated fixture model with no app network or storage API', () => {
  const document = buildPreviewDocument();
  const encoded = document.match(/<script id="preview-model" type="application\/json">([^]*?)<\/script>/)[1];
  const model = JSON.parse(encoded);
  assert.equal(validModel(model), true);
  assert.equal(model.schemaValidation, 'passed');
  for (const value of [sandboxPayload.eventId, sandboxPayload.patientId, sandboxPayload.occurredAt, String(sandboxPayload.location.lat), String(sandboxPayload.location.lng)]) assert.equal(document.includes(value), false);
  assert.match(document, /connect-src 'none'/);
  assert.match(document, /id="show-preview"/);
  assert.match(document, /id="clear-preview"/);
  assert.doesNotMatch(document, /\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|navigator\.|<form\b|<input\b|\bsrc=|\bhref=/);
});
