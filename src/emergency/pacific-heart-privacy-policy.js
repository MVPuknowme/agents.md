const RELEASE = Object.freeze({ requiredIndependentParties: 2, observedReleaseAcknowledgments: 0 });
const PRIVACY_HOLD = Object.freeze({
  ok: false,
  statusCode: 403,
  error: 'privacy_authority_not_configured',
  schemaValidation: 'not_evaluated',
  sourceIdentity: 'not_verified',
  consentReview: 'required_not_performed',
  operatorReview: 'required_not_performed',
  emergencyOverride: 'not_verified',
  execution: 'not_performed',
  productionReadiness: 'HOLD',
  allowedToExecute: false,
  u2: RELEASE,
});

function buildPrivacyHold() {
  return PRIVACY_HOLD;
}

const CHOICES = Object.freeze({
  consent: Object.freeze(['not_recorded', 'declined', 'revoked', 'simulate_consent']),
  operatorReview: Object.freeze(['not_reviewed', 'simulate_review']),
  emergencyOverride: Object.freeze(['not_requested', 'requested']),
});
const withhold = reason => Object.freeze({ showFixedSyntheticContext: false, reason });

function evaluateSyntheticReviewChoices(choices) {
  // Local controls describe a simulation, never authenticated consent or an
  // emergency exception. Only three enumerable own primitive fields are read.
  if (arguments.length !== 1) return withhold('invalid_local_choices');
  try {
    if (!choices || typeof choices !== 'object' || Array.isArray(choices) ||
        ![null, Object.prototype].includes(Object.getPrototypeOf(choices))) return withhold('invalid_local_choices');
    const names = Reflect.ownKeys(choices);
    if (names.length !== 3 || names.some(name => typeof name !== 'string' || !Object.hasOwn(CHOICES, name))) return withhold('invalid_local_choices');
    const selected = Object.create(null);
    for (const name of Object.keys(CHOICES)) {
      const field = Object.getOwnPropertyDescriptor(choices, name);
      if (!field || !field.enumerable || !Object.hasOwn(field, 'value') || typeof field.value !== 'string' ||
          field.value.length > 32 || !CHOICES[name].includes(field.value)) return withhold('invalid_local_choices');
      selected[name] = field.value;
    }
    if (selected.emergencyOverride === 'requested') return withhold('emergency_override_authority_not_configured');
    if (selected.consent !== 'simulate_consent') return withhold('consent_not_simulated');
    if (selected.operatorReview !== 'simulate_review') return withhold('operator_review_not_simulated');
    return Object.freeze({ showFixedSyntheticContext: true, reason: 'fixed_fixture_simulation_only' });
  } catch {
    return withhold('invalid_local_choices');
  }
}

module.exports = { buildPrivacyHold, evaluateSyntheticReviewChoices };
