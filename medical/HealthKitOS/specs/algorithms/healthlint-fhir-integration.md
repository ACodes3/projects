# HealthLint — FHIR Faker integration contract

## Scope

HealthLint validates selected offline FHIR R4 data quality constraints. FHIR
Faker validates its generated subset. Their validation results need not be
identical. Neither the integration suite nor the rule catalog is a comprehensive
FHIR R4 schema, terminology, REST or profile validator.

## Permanent regression matrix

The workspace test `packages/healthlint/tests/fhir-integration.test.ts` uses
seed 42 and reference date 2026-12-09. It covers English and Slovenian, general,
healthy, chronic-care and acute-care profiles, relative and absolute references,
and two-patient populations in both locales. It exercises twelve standalone
clinical resource types, collection, transaction POST and PUT, batch, searchset
and document Bundles, and the complete 25-code native invalid fixture catalog.

Valid generated graphs use closed reference validation; standalone resources,
grouped NDJSON and searchsets use open reference validation. The tests compare
entire reports for equivalent object, JSON and NDJSON representations, including
preserved Bundles and flattened entry streams against their corresponding array
baseline. A standalone resource and a one-record stream have different input
shapes. Every analysis checks deterministic reports, source/options immutability,
complete execution and the 46-rule catalog. Native fixture generation must be
deterministic, preserve the baseline and produce a native-invalid fixture.

## Compatibility decisions

The discovery matrix identified 20 representation differences and 14 native
fixture differences. Phases 4.13.1–4.13.4 addressed all 20 representation
and nine selected validation differences. The following five fixture outcomes
are deliberately retained and asserted individually by the integration tests.

| Native defect              | HealthLint fixture validity | Disposition                                                                                                                                      |
| -------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `missing-id`               | Invalid                     | The generated closed graph is rejected indirectly. Logical ID presence is context-dependent; idless standalone create resources remain accepted. |
| `unknown-field`            | Valid                       | Full schema-aware unknown-property validation is outside the current rule scope.                                                                 |
| `missing-patient-name`     | Valid                       | Patient.name is optional in base R4; synthetic generation requirements are not general R4 requirements.                                          |
| `invalid-observation-code` | Valid                       | Offline selected terminology mappings do not establish that arbitrary external codes are invalid.                                                |
| `invalid-quantity`         | Valid                       | Display units and coded units are distinct; the selected offline quantity checks do not enforce the generator's entire unit catalog.             |

For the other 20 native defect types, a related error-level diagnostic and an
invalid HealthLint report are required. The nine newly addressed types also
assert their specific rule IDs. Related paths are compared against the native
mutation and expected diagnostic paths, allowing ancestor/descendant locations.
All invalid fixtures retain JSON report parity; the six Bundle defect types
also retain preserved NDJSON parity.

The external boundary tests explicitly require zero findings for idless create,
partial birth dates, external codes, an unmodeled CarePlan, contained references
and an unnamed Patient. Acceptance means no finding within the selected rules,
not proof of full R4 conformance.

## Performance and verification

Run the workspace quality gate and the separate integration and cumulative
smoke scripts sequentially. For a repeatable local timing sample, run the same
compiled cumulative regression three times on the same machine, without other
concurrent test processes, and record each elapsed time and the median. Compare
only equivalent workloads and environments. These are observational timings,
not a hard CI performance threshold; machine load, Node version and warm-up
can affect results. No production optimization is introduced by this phase.
