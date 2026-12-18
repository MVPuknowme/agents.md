import assert from 'node:assert/strict';
import { requiredRoutes } from '../api/runtime.js';

const origin = 'http://127.0.0.1:3000';
async function request(path, options = {}) {
  const response = await fetch(origin + path, {
    redirect: 'error', signal: AbortSignal.timeout(5000), ...options,
  });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  return response;
}

const html = await request('/', { headers: { accept: 'text/html' } });
assert.match(html.headers.get('content-type'), /^text\/html/);
assert.match(html.headers.get('vary'), /accept\b/i);
assert.match(await html.text(), /<title[^>]*>AGENTS\.md<\/title>/);

for (const path of [...requiredRoutes, '/interface', '/api/rates/base', '/api/pay/quote?amount=36.5']) {
  const response = await request(path);
  const body = await response.json();
  if (path === '/api/stripe/device-link') {
    assert.equal(body.activation, false);
    assert.equal(body.liveCharge, false);
    continue;
  }
  assert.equal(body.route, path.split('?')[0]);
  assert.equal(body.guardrails.advisoryOnly, true);
  assert.equal(body.guardrails.operatorApprovalRequired, true);
  assert.equal(body.trainingConfig.pricingDecision, 'HOLD');
  if (path === '/health.json') {
    assert.equal(body.status, 'ok');
    assert.match(response.headers.get('cache-control'), /max-age=30\b/);
    assert.ok(body.readinessGates.some(g => g.gate === 'aws_mirror_health' && g.status === 'pending_external_proof'));
  }
  if (path.includes('quote?')) {
    assert.equal(body.liveCharge, false);
    assert.equal(body.quote.amount, Number(path.split('=')[1]));
    assert.match(response.headers.get('cache-control'), /no-store/);
  }
}
const web3 = await (await request('/api/web3/chains/health')).json();
assert.equal(web3.guardrails.serverSigning, false);
assert.equal(web3.guardrails.automaticTransfers, false);
assert.equal((await (await request('/api/intake')).json()).privateKeysAccepted, false);
assert.equal((await (await request('/api/ai/preflight')).json()).transactionSigning, false);
assert.equal((await (await request('/api/interface')).json()).operatorApprovalRequired, true);
const drill = await (await request('/api/ai/auto-drill-resource-selector', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ intent: 'request_compute', candidates: ['aws_lambda'] }),
})).json();
assert.equal(drill.executionGuardrail.allowedToExecute, false);
console.log('Local origin passed the HTML, JSON, health, quote, selector and advisory checks.');
