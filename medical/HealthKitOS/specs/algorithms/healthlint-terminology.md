# HealthLint terminology and measurement validation

Contract version: 1.0.0. Phase 4.11. FHIR target: R4 (4.0.1).

## Scope and registration

`HEALTHLINT_TERMINOLOGY_RULES` is a frozen array of eight frozen rule definitions,
registered after the existing clinical catalog. The standard `createHealthLint()`
factory registers 46 built-in rules and then any explicitly supplied custom rules.
`new HealthLint()` is unchanged. The category is `terminology`; default severity is
`error` for each rule. Individual enabling, severity overrides and optional evidence
follow the existing rule engine contracts.

| Rule                               | Format  |
| ---------------------------------- | ------- |
| `terminology.generic-values`       | generic |
| `terminology.medmock-codes`        | medmock |
| `terminology.medmock-measurements` | medmock |
| `terminology.medmock-laboratory`   | medmock |
| `terminology.fhir-coding`          | fhir-r4 |
| `terminology.fhir-concepts`        | fhir-r4 |
| `terminology.fhir-quantities`      | fhir-r4 |
| `terminology.fhir-measurements`    | fhir-r4 |

The rules check supplied terminology and measurement relationships, not medical
appropriateness, official terminology membership, profile conformance or clinical
accuracy. They do not change numeric values, repair records, translate codes,
calculate scores, contact terminology servers or load external data at runtime.

## Offline catalog provenance

`packages/healthlint/src/rules/terminology-catalog.ts` is an independent snapshot
of the project-owned catalogs already present at the Phase 4.10 baseline:

- MedMock independent `conditions.json`, `allergies.json`, `medications.json`,
  `observations.json` in `packages/medmock/src/datasets`.
- MedMock `datasets/clinical-rules.ts`: `CONDITION_RULES`, `ALLERGY_RULES`,
  `MEDICATION_DISPLAYS`, `VITAL_DEFINITIONS`, `PROCEDURE_RULES`, `VACCINE_RULES`,
  `LAB_ANALYTES`, `LAB_PANELS`. Clinical entries are merged with the independent
  dictionaries; overlapping display strings agree in this snapshot. Only the
  code, display, unit, panel membership and specimen information needed for
  validation is copied. Clinical numeric ranges and treatment regimens are not.
- FHIR Faker `src/terminology/mappings.json` version 1.0.0: nine existing vital
  LOINC mappings, blood-pressure panel code and 22 source-unit mappings.
- FHIR Faker local system identifiers from `src/terminology/systems.ts`, social
  observation labels from `src/terminology/history.ts`, and MedMock's finite
  smoking, living-arrangement, encounter-reason and specimen model values.

This snapshot is not a distributed LOINC, SNOMED CT, ICD-10, RxNorm or UCUM
terminology database. The retained mapping versions describe the project data,
not a complete release of those external terminologies. Future generator changes
must be reconciled explicitly with this snapshot. HealthLint does not add a
runtime or compile-time package dependency on either generator.

## Generic allowed values

The only rule-specific options are on `terminology.generic-values`. The optional
`fields` array contains `{ field: string, values: (string | number | boolean)[] }`
objects. The field is a nonblank literal own-property name, not a dotted path or
JSON Pointer expression. Allowed arrays are nonempty; duplicate values, duplicate
field definitions, malformed entries and unknown option keys are rejected as
rule-evaluation failures under the existing atomic rule-result contract. An
omitted or empty `fields` array performs no configured checks.

Each configured field is evaluated across prepared records in field-configuration
order, then record order. Missing and null values are skipped; zero, false and
empty strings can be explicitly allowed. Type-sensitive equality is used; CSV
cells are not converted. Objects and arrays cannot satisfy scalar allowlists.
Inherited names are ignored, including `toString`; actual own properties with
special names are handled normally. Paths use escaped JSON Pointer tokens. The
remaining seven rules accept only empty rule-specific options.

## MedMock checks

The rules inspect independent records, arrays, scenario collections, clinical
records and `records` wrappers. They traverse known collections rather than
inferring clinical meaning from arbitrary metadata. Explicit `format: 'medmock'`
is required when an independent record lacks an adapter detection marker.

- Conditions, allergies, medications, procedures and immunizations use the
  combined independent/clinical closed catalogs. Check a supplied code and,
  if known, a supplied display. Compare a supplied system identifier with the
  applicable kind. Standalone condition/allergy/medication/observation/procedure/
  immunization shapes can also be identified using their characteristic fields.
  Family-history entries compare condition code and condition display. Supplied
  clinical dosage units must belong to `mg`, `microgram`, `puff`; this is not a
  medication-specific dose appropriateness check.
- Observations compare supplied codes with the combined ten-code independent and
  clinical observation catalog (including `HK-OBS-009` for independent glucose
  and `HK-CVIT-001` for BMI). Known codes require the modeled display, source unit
  and category when those fields are supplied. This is the union catalog, not
  enforcement of every narrower generator-subtype contract.
- Laboratory panels check recognized codes and modeled specimen type. Each
  supplied analyte must belong to the recognized panel; when no recognized
  panel is available, check the global modeled analyte dictionary. Compare the
  analyte's supplied display, unit and reference-interval unit with the modeled
  definitions. All six panels and 34 analytes are included. This rule does not
  enforce a complete result roster, laboratory values or interpretation; those
  are separate completeness and clinical checks.

Missing/null values are left to completeness. A bad or unrecognized code is
reported before comparisons that require a known code. No fields are inferred or
rewritten.

## FHIR checks

The rules walk JSON objects and arrays, including nested Bundles, contained
resources and response outcomes. Field recognition is deliberately limited and
structural rather than based on a complete R4 schema.

### Coding and CodeableConcept

Coding items in `coding` arrays and selected direct Coding fields (`valueCoding`,
`codeCoding`, `class`, `tag`, `security`) check supplied system/version/display
as nonblank strings, code as a nonblank string with no leading, trailing or
repeated whitespace and only single internal spaces, and `userSelected` as a
boolean. Extension-only primitive representations and omitted optional values
are not automatically errors. A code in a supported HealthKitOS local system
must be in its corresponding closed dictionary. The supported local systems are
condition, allergy, medication, procedure, vaccine, observation, lab-analyte,
lab-panel, social-history, encounter-reason, specimen and resource-tag, under
`https://github.com/ACodes3/HealthKitOS/CodeSystem/`. Other systems, including
unrecognized project namespaces, are not treated as closed. External displays
are not compared with English project displays.

CodeableConcept checks a supplied `coding` array and object members; selected
concept locations also check supplied text as a nonblank string. A text-only
concept is permitted. If a concept contains exactly one recognized local vital
mapping and exactly one recognized LOINC vital code, a contradiction with the
existing source mapping is reported. Other external translations are not
assumed to be invalid. Duplicate coding entries, profile value-set binding and
terminology server expansion are outside this phase.

### Quantity

Selected quantities are recognized at `valueQuantity`, `doseQuantity`,
`rateQuantity`, `quantity`, `low`, `high`, `numerator`, `denominator`,
`boundsDuration`, `age`, `onsetAge`, `abatementAge`, `deceasedAge`, `valueAge`,
`valueDuration`, `valueDistance` and `valueCount` locations. Check a supplied
value as a number, supplied unit/system strings, code representation and
comparator (`<`, `<=`, `>=`, `>`). The R4 `qty-3` constraint requires a system
when a coded unit is supplied; a system primitive extension object is not
rejected solely for lacking the primitive value. This does not establish full
extension validity. Display-only quantities (for example `unit: 'puff'`) are
permitted. For the UCUM system, a source display alias whose retained mapping is
different from its supplied code is reported as a noncanonical representation.
Arbitrary unknown UCUM expressions are not declared invalid, and no UCUM
expression parser or unit conversion is implemented.

### Measurement compatibility

For Observation and its component-shaped objects, compare `valueQuantity.code`
only when the unit system is `http://unitsofmeasure.org`, and a recognized coded
measurement is supplied. The existing project-owned observation and lab-analyte
mappings define supported units. Local laboratory and independent glucose codes
use the retained canonical code; mapped vitals also accept the explicit
compatibility alternatives below. Alternative unit names are limited
compatibility checks, not assertions that every R4 vital-sign profile permits
every listed unit.

| LOINC          | Supported coded units               |
| -------------- | ----------------------------------- |
| 8867-4, 9279-1 | `/min`, `/s`, `Hz`                  |
| 8480-6, 8462-4 | `mm[Hg]`, `kPa`, `Pa`               |
| 8310-5         | `Cel`, `[degF]`, `K`                |
| 2708-6         | `%`, `1`                            |
| 29463-7        | `kg`, `g`, `[lb_av]`, `[oz_av]`     |
| 8302-2         | `cm`, `m`, `mm`, `[in_i]`, `[ft_i]` |
| 39156-5        | `kg/m2`, `g/cm2`                    |

For external LOINC-only vital codings, compare only recognized units from the
project mapping and this compatibility subset (plus `a`, `d`, `min/wk`, `mg/L`,
`L`, `mL`). An unfamiliar code is not automatically considered incompatible.
For supported project-owned measurement codes, the supported unit list is
closed. If a source alias is already identified by the quantity rule, skip the
measurement comparison to avoid duplicating that finding. No unit conversions
or reference range comparisons are performed. Unknown external codes, uncoded
units, non-UCUM systems and absent quantity values are not assigned a meaning.

## Diagnostics and determinism

Use original RFC 6901 JSON Pointer paths, with the closest applicable prepared
record index when available. Diagnostic order follows registration order and
source traversal; generic configured fields are evaluated in supplied order.
Optional evidence contains fixed descriptions rather than raw clinical codes,
patient identifiers or measurement values. Findings are not automatically
corrected. Inputs and configuration snapshots are unchanged. No clocks, random
numbers, network access or external runtime dependencies are introduced.

## Verification

The terminology test suite covers configuration and scalar identity, all mapped
vitals, laboratory panels and analytes, local code catalogs, external system
openness, primitive boundaries, quantity and unit checks, nested paths,
registration, deterministic execution, immutability and severity overrides.
The functional smoke script retains the previous cumulative checks and exercises
terminology checks on generated MedMock and FHIR records in both locales and
reference modes, with controlled code/unit defects. Run `pnpm check` and the
Phase 4.11 smoke script after targeted formatting. The project remains a synthetic
software testing toolkit, not a clinical validator or official HL7 certification.

## References

- https://hl7.org/fhir/R4/datatypes.html (Coding, CodeableConcept, Quantity, qty-3)
- https://hl7.org/fhir/R4/observation-vitalsigns.html (existing vital mapping source)
- https://hl7.org/fhir/R4/valueset-ucum-units.html (existing unit mapping source)
- [FHIR terminology mapping](../datasets/fhir-terminology.md)
