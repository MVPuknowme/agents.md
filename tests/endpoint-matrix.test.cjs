const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const { buildEndpointMatrixArtifact } = require('../src/aps/endpoint-matrix.ts');

test('buildEndpointMatrixArtifact creates stable sorted output', () => {
  const artifact = buildEndpointMatrixArtifact([
    { endpoint: '/b', method: 'get', expectedStatus: 200, cachePolicy: 'swr', proofTag: 'z' },
    { endpoint: '/a', method: 'post', expectedStatus: 201, cachePolicy: 'none', proofTag: 'a' },
  ]);

  assert.deepEqual(artifact.rows.map((r) => `${r.endpoint}:${r.method}`), ['/a:POST', '/b:GET']);
  assert.equal(artifact.summary.totalEndpoints, 2);
  assert.equal(artifact.summary.byCachePolicy.none, 1);
});

test('endpoint matrix script generates json artifact', (t) => {
  const outputDirectory = mkdtempSync(join(tmpdir(), 'agents-endpoint-matrix-'));
  t.after(() => rmSync(outputDirectory, { recursive: true, force: true }));
  const outputPath = join(outputDirectory, 'endpoint-matrix.json');
  execFileSync(process.execPath, ['scripts/generate-endpoint-matrix.mjs'], {
    stdio: 'pipe',
    env: { ...process.env, ENDPOINT_MATRIX_OUTPUT: outputPath },
  });
  const artifact = JSON.parse(readFileSync(outputPath, 'utf8'));
  assert.equal(artifact.schemaVersion, '1.0');
  assert.equal(artifact.generatedBy, 'skygrid-auto-drill');
  assert.ok(Array.isArray(artifact.rows));
});
