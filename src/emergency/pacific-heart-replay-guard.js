const MAX_STRUCTURAL_BYTES = 16384;
const MAX_DEPTH = 8;
const MAX_NODES = 256;
const MAX_KEYS = 32;
const MAX_ARRAY = 16;
const MAX_STRING_BYTES = 512;

function inspectReplayPayload(payload) {
  // Only an ancestor reference is a cycle. Revisit shared siblings so each
  // copy contributes to the same depth, node and byte budgets as parsed JSON.
  const ancestors = new WeakSet();
  let nodes = 0;
  let bytes = 0;
  const fail = error => ({ ok: false, error });
  const budget = () => bytes <= MAX_STRUCTURAL_BYTES;
  function visit(value, depth) {
    if (depth > MAX_DEPTH || ++nodes > MAX_NODES) return fail('replay_payload_limit_exceeded');
    if (value === null) { bytes += 4; return budget() ? { ok: true, value } : fail('replay_payload_limit_exceeded'); }
    if (typeof value === 'string') {
      if (value.length > MAX_STRING_BYTES || Buffer.byteLength(value) > MAX_STRING_BYTES) return fail('replay_payload_limit_exceeded');
      bytes += Buffer.byteLength(JSON.stringify(value));
      return budget() ? { ok: true, value } : fail('replay_payload_limit_exceeded');
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return fail('unsupported_payload_shape');
      bytes += String(value).length;
      return budget() ? { ok: true, value } : fail('replay_payload_limit_exceeded');
    }
    if (typeof value === 'boolean') { bytes += value ? 4 : 5; return budget() ? { ok: true, value } : fail('replay_payload_limit_exceeded'); }
    if (typeof value !== 'object' || ancestors.has(value)) return fail('unsupported_payload_shape');
    const array = Array.isArray(value);
    const prototype = Object.getPrototypeOf(value);
    if ((!array && prototype !== Object.prototype && prototype !== null) ||
        (array && prototype !== Array.prototype)) return fail('unsupported_payload_shape');
    if (array && value.length > MAX_ARRAY) return fail('replay_payload_limit_exceeded');
    // JSON arrays must be dense own data: holes would stringify as unvisited
    // nulls, while non-index properties would be counted but not serialized.
    if (array) {
      for (let index = 0; index < value.length; index++) {
        const field = Object.getOwnPropertyDescriptor(value, String(index));
        if (!field || !field.enumerable || !Object.hasOwn(field, 'value')) return fail('unsupported_payload_shape');
      }
    }
    ancestors.add(value);
    // Only this bounded projection reaches the original normalizer. Hidden
    // properties/accessors and input prototypes are never passed through.
    const projection = array ? [] : Object.create(null);
    bytes += 2;
    let keys = 0;
    for (const key in value) {
      if (!Object.hasOwn(value, key)) continue;
      if (key.length > MAX_STRING_BYTES || Buffer.byteLength(key) > MAX_STRING_BYTES) return fail('replay_payload_limit_exceeded');
      if (array && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length)) return fail('unsupported_payload_shape');
      if (++keys > (array ? MAX_ARRAY : MAX_KEYS)) return fail('replay_payload_limit_exceeded');
      const field = Object.getOwnPropertyDescriptor(value, key);
      if (!field || !Object.hasOwn(field, 'value') || ['__proto__', 'prototype', 'constructor'].includes(key)) return fail('unsupported_payload_shape');
      bytes += (array ? 0 : Buffer.byteLength(JSON.stringify(key)) + 1) + (keys > 1 ? 1 : 0);
      if (!budget()) return fail('replay_payload_limit_exceeded');
      const result = visit(field.value, depth + 1);
      if (!result.ok) return result;
      projection[key] = result.value;
    }
    ancestors.delete(value);
    return budget() ? { ok: true, value: projection } : fail('replay_payload_limit_exceeded');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Buffer.isBuffer(payload)) return fail('payload_must_be_object');
  const result = visit(payload, 0);
  // The projection is sensitive input for private in-process validation. It is
  // not audit output and must never be copied into evidence or logs.
  return result.ok ? { ok: true, nodes, bytes, projection: result.value } : result;
}

module.exports = { MAX_STRUCTURAL_BYTES, MAX_DEPTH, MAX_NODES, MAX_KEYS, MAX_ARRAY, MAX_STRING_BYTES, inspectReplayPayload };
