(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ResponderPreview = factory();
})(globalThis, function () {
  const eventLabels = Object.freeze({
    cardiac_alert: 'Cardiac alert category',
    diabetic_crisis: 'Diabetic crisis category',
    other_event_type_omitted: 'Unrecognized event type omitted',
  });
  const alertLabels = Object.freeze({
    cardiac_alert: 'Cardiac alert', diabetic_crisis: 'Diabetic crisis',
    tachycardia_detected: 'Tachycardia category',
    hypertension_stage_2: 'Hypertension category',
    hypoglycemia_detected: 'Hypoglycemia category',
  });
  function fields(value, names) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return false;
    const keys = Object.keys(value);
    return keys.length === names.length && names.every(name => {
      const descriptor = Object.getOwnPropertyDescriptor(value, name);
      return descriptor && descriptor.enumerable && Object.hasOwn(descriptor, 'value');
    });
  }
  function validModel(model) {
    const names = ['schema', 'status', 'schemaValidation', 'sourceIdentity', 'intendedUse',
      'operatorReview', 'consentReview', 'execution', 'productionReadiness',
      'allowedToExecute', 'u2', 'omissionPolicy', 'context'];
    if (!fields(model, names) || model.schema !== 'skygrid.responder-preview.v1' ||
        model.sourceIdentity !== 'not_verified' || model.intendedUse !== 'synthetic_local_review_only' ||
        model.operatorReview !== 'required_not_performed' || model.consentReview !== 'required_not_performed' ||
        model.execution !== 'not_performed' || model.productionReadiness !== 'HOLD' || model.allowedToExecute !== false ||
        model.omissionPolicy !== 'identifiers_input_times_coordinates_numeric_values_free_text_and_unknown_keys_omitted' ||
        !fields(model.u2, ['requiredIndependentParties', 'observedReleaseAcknowledgments']) ||
        model.u2.requiredIndependentParties !== 2 || model.u2.observedReleaseAcknowledgments !== 0) return false;
    if (model.status === 'rejected_model') return model.schemaValidation === 'rejected' && model.context === null;
    if (model.status !== 'validated_model' || model.schemaValidation !== 'passed' ||
        !fields(model.context, ['eventCategory', 'priority', 'alertCategories', 'vitalContext'])) return false;
    const context = model.context;
    if (typeof context.eventCategory !== 'string' || !Object.hasOwn(eventLabels, context.eventCategory) || !['high', 'routine'].includes(context.priority) ||
        context.vitalContext !== 'required_numeric_schema_passed_values_omitted' ||
        !Array.isArray(context.alertCategories) || Object.getPrototypeOf(context.alertCategories) !== Array.prototype ||
        context.alertCategories.length > Object.keys(alertLabels).length ||
        Object.keys(context.alertCategories).length !== context.alertCategories.length) return false;
    const seen = new Set();
    for (let index = 0; index < context.alertCategories.length; index++) {
      const field = Object.getOwnPropertyDescriptor(context.alertCategories, String(index));
      if (!field || !field.enumerable || !Object.hasOwn(field, 'value') || typeof field.value !== 'string' || !Object.hasOwn(alertLabels, field.value)) return false;
      if (seen.has(field.value)) return false;
      seen.add(field.value);
    }
    return true;
  }
  function renderResponderPreview(container, model) {
    // Clear first so malformed or rejected data can never leave an older
    // accepted preview visible. No HTML parsing sink receives model content.
    container.replaceChildren();
    const doc = container.ownerDocument;
    function text(tag, content) {
      const element = doc.createElement(tag);
      element.textContent = content;
      container.appendChild(element);
    }
    let valid = false;
    try { valid = validModel(model); } catch { valid = false; }
    if (!valid || model.status !== 'validated_model') {
      text('p', 'Preview blocked. Input or model validation did not pass.');
      text('p', 'HOLD. Source identity and review authority are not verified.');
      return false;
    }
    text('h2', 'Validated synthetic-use model');
    text('p', eventLabels[model.context.eventCategory]);
    text('p', model.context.priority === 'high' ? 'High priority in the existing sandbox model' : 'Routine priority in the existing sandbox model');
    text('p', 'Required numeric vital schema passed. Values are omitted.');
    text('h3', 'Allowed alert categories');
    if (model.context.alertCategories.length === 0) text('p', 'No recognized alert categories supplied.');
    else for (let index = 0; index < model.context.alertCategories.length; index++) text('p', alertLabels[model.context.alertCategories[index]]);
    text('p', 'Schema validation passed. Source identity is not verified.');
    text('p', 'Operator and consent review are required and have not been performed.');
    text('p', 'HOLD. No routing, handoff, dispatch or operational dashboard execution was performed.');
    text('p', 'Release acknowledgments: 0 of 2. No execution control is provided.');
    text('p', 'Identifiers, input times, coordinates, numeric values, free text and unknown fields are omitted. This is not certified deidentification.');
    return true;
  }
  return Object.freeze({ validModel, renderResponderPreview });
});
