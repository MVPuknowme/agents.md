const { buildPrivacyHold, evaluateSyntheticReviewChoices } = require('./pacific-heart-privacy-policy');
const { buildResponderPreview } = require('./pacific-heart-responder-preview');

// This fixture is private, fixed, and never sourced from a caller or the
// mutable exported sandboxPayload. Only fixed categories/priority reach the
// preview; identifiers, input time and raw vital values are omitted.
const FIXTURE = Object.freeze({
  eventId: 'synthetic-privacy-fixture-event',
  patientId: 'synthetic-privacy-fixture-patient',
  eventType: 'cardiac_alert',
  occurredAt: '2040-01-02T03:04:05.000Z',
  vitals: Object.freeze({ heartRateBpm: 1, bloodPressureSystolic: 2, bloodPressureDiastolic: 3 }),
  alerts: Object.freeze(['tachycardia_detected', 'hypertension_stage_2']),
});

function runPacificHeartSyntheticReview(choices) {
  const decision = arguments.length === 1 ? evaluateSyntheticReviewChoices(choices) :
    { showFixedSyntheticContext: false, reason: 'invalid_local_choices' };
  let preview = null;
  if (decision.showFixedSyntheticContext) {
    const model = buildResponderPreview(FIXTURE);
    if (model.schemaValidation === 'passed') preview = model;
  }
  const hold = buildPrivacyHold();
  return Object.freeze({
    kind: 'fixed_synthetic_fixture_review',
    decision: preview ? 'show_fixed_synthetic_context' : 'withhold',
    reason: decision.showFixedSyntheticContext && !preview ? 'fixed_fixture_schema_rejected' : decision.reason,
    schemaValidation: preview ? 'passed' : 'not_evaluated',
    sourceIdentity: hold.sourceIdentity,
    consentReview: hold.consentReview,
    operatorReview: hold.operatorReview,
    emergencyOverride: hold.emergencyOverride,
    execution: hold.execution,
    productionReadiness: hold.productionReadiness,
    allowedToExecute: hold.allowedToExecute,
    u2: hold.u2,
    preview,
  });
}

module.exports = { runPacificHeartSyntheticReview };
