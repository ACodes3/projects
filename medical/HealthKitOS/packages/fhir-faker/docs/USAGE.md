# Integration recipes and troubleshooting

## Workspace setup

Use Node.js 22 or newer and the repository's pinned pnpm version. Run `pnpm install` and
`pnpm build` from the repository root. Packages are private; do not install an assumed public npm
release. The following runnable example uses the compiled local entry point.

## Complete offline workflow

Save the example below as `fhir-example.mjs` in the workspace root, or run the documentation
smoke script. It uses synthetic data only.

```js
import assert from 'node:assert/strict';
import {
  FhirFaker,
  createBundle,
  validateFHIRDataset,
  validateFHIRBundle,
  createInvalidFHIRResource,
  exportFHIRJSON,
  exportFHIRNDJSON,
  exportFHIRNDJSONByType,
  FhirExportError,
} from './packages/fhir-faker/dist/index.js';

const faker = new FhirFaker({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' });
const result = faker.clinicalPatient({ profile: 'general' });
assert.equal(validateFHIRDataset(result.resources).valid, true);
const bundle = createBundle(result.resources, { id: 'B-doc-example', type: 'collection' });
assert.equal(validateFHIRBundle(bundle).valid, true);
assert.deepEqual(JSON.parse(exportFHIRJSON(bundle)), bundle);
assert.deepEqual(
  exportFHIRNDJSON(result.resources).trimEnd().split('\n').map(JSON.parse),
  result.resources,
);
const groups = exportFHIRNDJSONByType(result.resources);
assert.ok(groups.Patient.endsWith('\r\n'));
const negative = createInvalidFHIRResource(result.patient, 'invalid-birth-date');
assert.equal(negative.validation.valid, false);
assert.equal(negative.manifest.expected.code, 'INVALID_DATE');
assert.throws(() => exportFHIRJSON(negative.fixture), FhirExportError);
assert.deepEqual(
  JSON.parse(exportFHIRJSON(negative.fixture, { allowInvalid: true })),
  negative.fixture,
);
console.log('FHIR documentation example: PASS');
```

The grouped export returns strings keyed by resource type; callers choose paths and write UTF-8
files themselves. Use `bundleMode: 'entries'` only when intentionally dropping envelope metadata.
Keep the negative fixture manifest separate and label the output as invalid. Use the root package
specifier when importing from another workspace package; the relative `dist` import above is for
root-level execution only.

## Choosing the API

| Need                                     | Use                                                                                           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| UI unit tests with independent resources | `patient`, `encounter`, `condition`, `allergyIntolerance`, `medicationRequest`, `observation` |
| Full longitudinal chart                  | `clinicalPatient` with a profile and optional age/history settings                            |
| Multiple isolated charts                 | `clinicalPopulation` (0–1,000), or `convertClinicalPopulation` for existing sources           |
| Existing synthetic MedMock source        | `convertClinicalPatient` or individual `map*` helpers                                         |
| Portable closed resource graph           | Collection Bundle                                                                             |
| Simulated atomic writes                  | Transaction Bundle, PUT or POST                                                               |
| Independent writes                       | Batch Bundle with explicit `existingTargets` if needed                                        |
| Partial result page                      | Searchset Bundle with explicit self URL, optional total and search metadata                   |
| Clinical document fixture                | `createDocumentBundle` with explicit Composition and author                                   |
| Negative test                            | `createInvalidFHIRResource`, `createInvalidFHIRDataset`, `createInvalidFHIRBundle`            |
| File content                             | JSON, LF mixed NDJSON, or CRLF grouped NDJSON                                                 |

See the [package guide](../README.md) for the full mapper and Bundle examples, and the
[API inventory](API.md) for exact exported names and signatures.

## Troubleshooting

| Symptom                                | Action                                                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Cannot import package                  | Install workspace dependencies, then build all packages from the root.                                                                |
| Patient rejected by independent method | Generate it in the same FhirFaker instance after the last reset; clinical results use a separate graph.                               |
| Duplicate identities                   | Do not merge independent restarts of the same seed. Use one advancing generator or distinct source identities.                        |
| Unresolved reference                   | Supply the complete dataset; verify identity and reference type.                                                                      |
| Batch dependency error                 | Do not put interdependent writes in one batch; use a transaction or explicitly declare existing external targets.                     |
| Search target missing warning          | Expected for a partial page; check `report.valid` and inspect warnings separately.                                                    |
| Export error                           | Inspect `FhirExportError.report.issues`; pass resources, not the result wrapper.                                                      |
| Negative fixture cannot be created     | Choose an eligible target and scope with a valid baseline; never suppress the predicted diagnostic.                                   |
| Different reference-vector output      | Confirm source version, seed, locale, explicit date and call order. Do not regenerate snapshots to hide a regression.                 |
| Large runner exits early               | Use the documented 8192 MiB heap ceiling when available; inspect exit code and diagnostic output. A missing PASS marker is a failure. |

## Documentation verification

After building, run `node specs/acceptance/fhir-documentation.mjs` from the workspace root.
The gate checks the eight updated documentation files, local link targets, public runtime and
type-only export inventories, and executes the 20 FHIR Faker README examples, root quick start
and full workflow above. It uses Node's built-in TypeScript type stripping for the documented
TypeScript examples (Node.js 22.6 or newer; tested with Node.js 22.16.0). It does not replace
the workspace TypeScript checker or Prettier.

## Verification sequence

```powershell
pnpm check
if ($LASTEXITCODE -ne 0) { throw 'Quality gate failed.' }
node --max-old-space-size=8192 specs/acceptance/fhir-end-to-end.mjs
if ($LASTEXITCODE -ne 0) { throw 'Acceptance failed.' }
```

Require the runner's `FHIR end-to-end functional acceptance: PASS` marker as well as exit code 0.
Read the fresh `output/fhir-faker/phase-3.18/verification.json` report. The expected local baseline
with Phase 3.17 installed is 582 tests in 55 files; Phase 3.18 and Phase 3.19 add no Vitest tests.
The last explicitly confirmed local baseline in the supplied logs is 557 tests in 54 files (3.16).
The retained compiled implementation passed the Phase 3.18 runner. Local acceptance and merge
status must be confirmed from actual terminal output, not inferred from documentation.

For fixed vector maintenance, follow the [reference-vector specification](../../../specs/algorithms/fhir-reference-vectors.md).
Snapshot regeneration is a deliberate compatibility change. Official HL7 validation and live server
interoperability testing are separate from these offline checks.
