const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runPacificHeartSyntheticReview } = require('../../src/emergency/pacific-heart-synthetic-review');

function buildPreviewDocument() {
  // There is intentionally no external input, URL, upload or patient-file path.
  // These literal controls simulate a local review only. Actual source,
  // consent/operator authority and release remain unverified and HOLD.
  const review = runPacificHeartSyntheticReview({
    consent: 'simulate_consent', operatorReview: 'simulate_review', emergencyOverride: 'not_requested',
  });
  if (!review.preview) throw new Error('fixed_synthetic_preview_withheld');
  const model = review.preview;
  const encoded = JSON.stringify(model).replace(/[<>&\u2028\u2029]/g, character =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
  const renderer = readFileSync(join(__dirname, 'render.js'), 'utf8');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-local-preview'; style-src 'nonce-local-preview'; connect-src 'none'; img-src 'none'; font-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'">
<title>SKYGRID Protocol offline responder preview</title>
<style nonce="local-preview">body{font:18px/1.6 system-ui,sans-serif;background:#101923;color:#eaf2f7;margin:0}main{max-width:820px;margin:3rem auto;padding:1.5rem}h1,h2,h3{line-height:1.2}button{font:inherit;padding:.6rem 1rem;margin:.4rem .4rem .4rem 0;cursor:pointer}#readiness{color:#ffd28b;font-weight:700}#preview-root{border:1px solid #597183;border-radius:.5rem;padding:1.4rem;margin-top:1rem}small{color:#c6d5df}button:focus-visible{outline:3px solid #8fd5ff;outline-offset:3px}</style>
</head><body><main><small>SKYGRID Protocol (skygrid-protocol.net) | Offline synthetic review</small>
<h1>Responder context preview</h1><p id="readiness">HOLD. Review only. Execution disabled.</p>
<p>This local document uses a checked-in synthetic sandbox fixture. It has no patient input, send, storage, telemetry or device controls.</p>
<button id="show-preview" type="button">Show validated synthetic model</button><button id="clear-preview" type="button">Clear preview</button>
<section id="preview-root" aria-live="polite"><p>Synthetic preview not shown. HOLD.</p></section>
<p>Schema checks do not authenticate an incident or establish consent. No production medical guidance or dispatch authority is provided.</p>
</main><script id="preview-model" type="application/json">${encoded}</script>
<script nonce="local-preview">${renderer}
const model = JSON.parse(document.getElementById('preview-model').textContent);
const previewRoot = document.getElementById('preview-root');
document.getElementById('show-preview').addEventListener('click', () => ResponderPreview.renderResponderPreview(previewRoot, model));
document.getElementById('clear-preview').addEventListener('click', () => {
  previewRoot.replaceChildren();
  const message = document.createElement('p');
  message.textContent = 'Synthetic preview cleared. HOLD.';
  previewRoot.appendChild(message);
});
</script></body></html>\n`;
}

if (require.main === module) process.stdout.write(buildPreviewDocument());
module.exports = { buildPreviewDocument };
