# Offline responder preview

SKYGRID Protocol (skygrid-protocol.net) provides a local synthetic responder
preview for MVP-60. This is an integration snapshot based on the reviewed,
unmerged PR23 head `8ecc592eb457370935b6931056da49e1e691dd83`. Actual main was
separately verified at `fbdad4a98c7b0066b9a82444d7cf5b3ddf8f2ccc`. The snapshot is
not described as main, merged, deployed or operationally approved. PR20 is not
retargeted or published by this work.

The new preview module passes only the unchanged PR23 guard's bounded
projection to the current normalizer/validator. Rejections return a constant
rejected model with no input fallback. Accepted output contains only fixed
event/alert categories, the existing sandbox priority result and a statement
that required numeric schema checks passed. Unknown strings, nested alert
objects, arbitrary keys, patient/event identifiers, input times, coordinates,
numeric values and medical records are omitted. This is not certified
deidentification or a PHI-free guarantee. Direct existing clinical helpers are
unchanged and retain their existing input-valued return contracts.
Passing schema validation covers the required normalized event fields and the
reused input-shape budgets. Optional unknown values are omitted; the preview
does not claim that every incoming field was authenticated or clinically
validated.

Schema validation is distinct from source identity (`not_verified`), operator
review and consent review (`required_not_performed`), and actual execution
(`not_performed`). Readiness remains HOLD, execution is false and release
acknowledgments remain 0 of 2. A priority label reproduces the existing sandbox
policy; it is not a new triage policy or production medical instruction. No
handoff, queue, dispatch or operational dashboard action occurs.

Generate the standalone HTML from the checked-in synthetic sandbox fixture:

```sh
node tools/pacific-heart-responder-preview/build-preview.cjs > responder-preview.html
```

Open the resulting file locally. **Show validated synthetic model** displays
the reviewed categories through DOM `textContent` and `createElement`.
**Clear preview** removes the context while leaving HOLD visible. The document
does not accept patient input or provide send, release, approval, upload,
network, telemetry, persistent storage or device controls. Clearing DOM content
does not revoke an operational incident or erase saved copies of the local
document. Its CSP blocks connections and external resources. The packaged JSON
comes only from the fixture builder; the renderer also rejects malformed or
forged model states before displaying context. This is not a signature or
source-authentication boundary against someone editing their own local file.

The view's controls do not acknowledge release or perform operator/consent
review. A rendered preview is evidence only that validated synthetic model data
reaches this local view. The original complete responder-facing integration
acceptance remains open: there is no real patient/responder delivery,
authorization enforcement, consent decision, public medical endpoint or
deployment proof. All existing medical-route removals, normalizer, clinical
priority/handoff functions and PR23 audit behavior are preserved.

Run the local model/DOM regressions with:

```sh
node --test tests/pacific-heart-ingest.test.cjs tests/pacific-heart-responder-preview.test.cjs
```

The DOM test double checks safe text writes and state clearing; it is separate
from actual Chromium file rendering evidence. The existing CI native test glob
selects the new regression file. The reused budgets bound visited fields,
projection allocation and downstream normalization, not earlier parsing or
allocation or all engine enumeration work on enormous prebuilt objects. Only
JSON-like local synthetic input is within scope; hostile proxies or modified
global builtins are not a supported security membrane.
