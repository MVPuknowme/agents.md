const { inspectReplayPayload } = require('./pacific-heart-replay-guard');
const { validatePacificHeartPayload, buildDashboardResult } = require('./pacific-heart-ingest');

const PREVIEW_SCHEMA = 'skygrid.responder-preview.v1';
const EVENT_CATEGORIES = Object.freeze(['cardiac_alert', 'diabetic_crisis']);
const ALERT_CATEGORIES = Object.freeze([
  'cardiac_alert', 'diabetic_crisis', 'tachycardia_detected',
  'hypertension_stage_2', 'hypoglycemia_detected',
]);

function buildResponderPreview(payload) {
  const bounded = inspectReplayPayload(payload);
  const validation = bounded.ok ? validatePacificHeartPayload(bounded.projection) : { ok: false };
  let context = null;
  if (validation.ok) {
    const event = validation.event;
    // Use the unchanged sandbox priority policy, without returning its raw
    // headline, event, medical context or handoff objects.
    const priority = buildDashboardResult(event).priority;
    context = Object.freeze({
      eventCategory: EVENT_CATEGORIES.includes(event.eventType) ? event.eventType : 'other_event_type_omitted',
      priority,
      alertCategories: Object.freeze(ALERT_CATEGORIES.filter(category => event.alerts.includes(category))),
      vitalContext: 'required_numeric_schema_passed_values_omitted',
    });
  }
  return Object.freeze({
    schema: PREVIEW_SCHEMA,
    status: validation.ok ? 'validated_model' : 'rejected_model',
    schemaValidation: validation.ok ? 'passed' : 'rejected',
    sourceIdentity: 'not_verified',
    intendedUse: 'synthetic_local_review_only',
    operatorReview: 'required_not_performed',
    consentReview: 'required_not_performed',
    execution: 'not_performed',
    productionReadiness: 'HOLD',
    allowedToExecute: false,
    u2: Object.freeze({ requiredIndependentParties: 2, observedReleaseAcknowledgments: 0 }),
    omissionPolicy: 'identifiers_input_times_coordinates_numeric_values_free_text_and_unknown_keys_omitted',
    context,
  });
}

module.exports = { PREVIEW_SCHEMA, EVENT_CATEGORIES, ALERT_CATEGORIES, buildResponderPreview };
