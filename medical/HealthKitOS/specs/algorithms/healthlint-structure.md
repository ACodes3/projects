# HealthLint structural validation rules

Version: 1.0.0. Phase 4.5. Runtime package version: 0.0.1.

## 1. Scope and public API

Structural validation checks the JSON record and selected container types used by the
existing Phase 4.3 input adapters. It operates on their immutable prepared input,
not on regenerated healthcare data. It does not repair malformed input, infer
clinical facts, evaluate medical appropriateness, or perform official FHIR validation.
No external dependency, network, clock, file I/O or persistence is introduced.

```typescript
import { createHealthLint, HealthLint, HEALTHLINT_STRUCTURAL_RULES } from '@healthkitos/healthlint';

const standard = createHealthLint();
const structural = new HealthLint(HEALTHLINT_STRUCTURAL_RULES);
const report = standard.analyze([{ id: 'A' }, null]);
// report.issues[0]?.ruleId === 'structure.record-object'
// report.issues[0]?.path === '/1'
```

`createHealthLint(additionalRules?: readonly HealthLintRule[]): HealthLint`
registers the current built-in catalog, then custom rules in their supplied order.
The structural catalog is the frozen `readonly HealthLintRule[]`
`HEALTHLINT_STRUCTURAL_RULES`; individual definitions and format arrays are frozen.
A duplicate ID is rejected by the existing engine. The original constructor remains
an empty registry by default; `new HealthLint(rules)` registers only the supplied
rules. Explicit catalog selection is supported without changing existing custom-rule
behavior. Additional rules are trusted synchronous code, not sandboxed.

## 2. Stable catalog and diagnostic policy

| Rule ID                         | Applicable resolved formats | Default severity |
| ------------------------------- | --------------------------- | ---------------- |
| `structure.record-object`       | generic, medmock, fhir-r4   | error            |
| `structure.medmock-collections` | medmock                     | error            |
| `structure.medmock-fields`      | medmock                     | error            |
| `structure.fhir-resource-type`  | fhir-r4                     | error            |
| `structure.fhir-containers`     | fhir-r4                     | error            |
| `structure.fhir-bundle`         | fhir-r4                     | error            |

All rules use category `structure` and run in the table order. Each rule traverses
source arrays in their original order and known object fields in the documented
fixed order. Reports preserve the engine's existing rule/finding order, with no
sorting or deduplication pass. Stable rule IDs and paths are the diagnostic
contract; message wording is not a machine-readable identifier.

Paths refer to the original prepared JSON root, including wrapper metadata that
may not appear in the extracted record view. A finding includes `recordIndex`
when its path is equal to, or descended from, a prepared record path; the nearest
such ancestor is used. Wrapper-level findings do not receive an index for an
unrelated extracted resource. NDJSON and CSV locations remain those established
by the input adapter. The report does not include physical text-line numbers;
those are available on the prepared record view.

Expected and actual evidence is opt-in through `includeEvidence`. For these rules,
evidence contains only structural descriptions (`object`, `array`, `null`, `missing`,
`string`, `number`, `boolean`, `nonblank string`, etc.), never the original values.
No record IDs or raw resource-type values are copied into built-in diagnostic
messages. This does not constitute anonymization of arbitrary inputs or custom rules.

All rules support `enabled` and `severity` configuration using their stable IDs.
This phase defines no rule-specific options; the generic rule options object is not
interpreted by the structural catalog. Disabled rules can intentionally suppress
findings; completeness and validity remain those defined by the engine, not a
statement that every possible structural or clinical condition was checked.

## 3. Generic record shape

`structure.record-object` checks that each prepared record is a non-null JSON
object, rather than a scalar or an array. Root scalar inputs are rejected by the
adapter before rule execution. Generic object fields, nested arrays, null values,
empty strings and arbitrary keys are not intrinsically malformed. Empty generic
arrays and empty objects pass this structural check; later completeness rules
may impose context-specific requirements. CSV continues to use generic format,
retaining cell strings without semantic mapping.

For a root Bundle, entry shapes belong to `structure.fhir-bundle` rather than the
record-object rule, because entries may legitimately describe a request or
response without a resource. For a root MedMock wrapper, malformed extracted
record objects belong to `structure.record-object`; the collection rule reports
container shape errors and malformed children of wrappers inside top-level arrays
when those children are not separately extracted records. This ownership avoids
duplicate object-shape diagnostics for the same path. Disabling an owning rule
suppresses its check; another rule does not recreate the finding.

## 4. MedMock structural rules

These checks apply only to the resolved `medmock` format. Automatic detection is
unchanged: a missing synthetic marker or missing shape marker may prevent
classification, and the caller can explicitly select `format: 'medmock'`.
The rules do not change the prepared record count or reclassify the source.

### Wrapper collections

A top-level object or a member object of a top-level array with its own
`records` field is treated as a clinical-dataset wrapper. Otherwise, an own
`patients` field identifies a scenario wrapper. This precedence matches input
preparation. The clinical dataset requires an array at `records`; each element
must be an object. The scenario requires the six documented arrays in this order:
`patients`, `encounters`, `conditions`, `allergies`, `medications`, `observations`.
Each element must be an object. Missing or non-array collections are findings at
the collection path, even if preparation extracted zero records. Empty arrays are
allowed. Wrapper metadata is retained and other fields are not rejected.

### Patient and clinical container field types

A clinical dataset element is a clinical record position regardless of its field
markers. A standalone object is treated as clinical when it has any of `patient`,
`ruleVersion`, `physicalProfile`, `clinicalNotes`, or `timeline`; otherwise any of
`givenName`, `familyName`, `birthDate` identifies a patient-shaped record. A standalone
patient-linked record with `patientId` is recognized but not checked for identity
or detailed clinical semantics. An explicit MedMock object with no supported
marker is reported as an unrecognized structure. Scenario rows use their declared
collection role, so an empty patient object is not mistaken for another wrapper.

The `synthetic` field, when supplied, must be boolean on wrapper objects, standalone
records, scenario rows, clinical dataset elements and their patient objects. This
is a type check, not a requirement for `true` or proof of synthetic provenance.

Patient checks, only when fields exist:

- `givenName`, `familyName`, `birthDate`, `referenceDate`, `administrativeGender`: strings.
- `age`: number; `active`: boolean. No age bounds, date parsing or gender vocabulary checks.
- `address`, `contact`: objects. Within address, `line` is an array of strings.
  Within contact, `email` and `phone` are objects when supplied.

Clinical records require an object at `patient`, which receives the patient checks.
The supplied `ruleVersion` and `profile` fields must be strings. Present clinical
collections must be arrays of objects, in order: `conditions`, `allergies`,
`medications`, `encounters`, `observations`, `laboratoryPanels`, `procedures`,
`immunizations`, `clinicalNotes`. Within each laboratory panel, present `results`
must be an array of objects. Remaining supplied object containers are checked in
order: `physicalProfile`, `familyHistory`, `socialHistory`, `timeline`.
Within physical profile, supplied `baseline` must be an object and `snapshots`
an array of objects; within family history, supplied `entries` an array of objects;
within timeline, supplied `events` an array of objects. Invalid parent containers
are diagnosed without traversing nonexistent or invalid child objects.

The structural layer does not require the presence of all clinical arrays, patient
demographics or scalar values, and does not check every MedMock entity field.
Empty clinical event arrays and nullable history values are not automatically
invalid. Identity, completeness, date chronology, clinical constraints and the
full MedMock integration validator are later phases.

## 5. FHIR structural rules

FHIR checks apply to resolved `fhir-r4` data only. The traversal visits a root
resource or each object member of a top-level resource array. At each resource,
visit its own `contained` object-array elements, then, if it is a Bundle, the
object resource of each own `entry` element. Nested Bundles and contained resources
retain full original paths. Arbitrary nested objects or extension payloads are
not recursively interpreted as resource positions. Malformed child objects are
reported by their container owner; traversal proceeds only into objects.

### Resource marker and common complex fields

Each resource position requires a nonblank string `resourceType`. Missing, blank,
null or non-string values are reported. This phase does not enforce the official
R4 resource-name enumeration or infer a release from the marker. When present,
`meta` and `text` must be objects, and `contained`, `extension` and
`modifierExtension` must be arrays of objects. Empty arrays are accepted by this
limited shape check. There is no full datatype, extension, narrative, terminology,
profile, cardinality, identifier or reference validation.

### Bundle entry shape

For an object whose `resourceType` is exactly `Bundle`, check the supplied `type`
for a nonblank string, then `link` and `entry` for arrays of objects when supplied.
An omitted or empty entry collection is allowed. Each entry must be an object and
must contain at least one own field among `resource`, `request`, `response`.
When supplied, each of `resource`, `request`, `response`, and `search` must be an
object; `link` must be an array of objects; `fullUrl` must be a nonblank string.
The resource is also traversed by the resource-type and common-container rules.
Request-only or response-only entries are not rejected for lacking a body.

The rule does not enforce Bundle type enumerations, required metadata by Bundle
type, HTTP method and URL constraints, request-response consistency, closed
reference graphs, search totals, document composition requirements or official
FHIR conformance. The existing FHIR Faker generated-subset validator remains
unchanged; its tighter rules must not be applied indiscriminately to external
FHIR-like data. A structurally accepted unfamiliar resource type or Bundle
workflow does not establish that it is legal R4 content.

## 6. Input errors, validity and verification

Parsing failures, duplicate JSON keys, unsupported JSON values, unsupported
root shapes, invalid input options and ambiguous automatic format detection retain
the existing `HealthLintInputError` boundary; the factory does not translate
these exceptions into structural reports. Explicit `format: 'generic'` deliberately
bypasses specialized rules. Empty data is not itself a completeness failure here.
The engine's `complete`, `valid`, skipped/failed rule accounting, severity overrides,
evidence handling and custom rule failure isolation are unchanged. Score is `null`
and metrics are `{}` by default; optional scoring is defined in `healthlint-scoring.md`.

Verification: 44 new unit tests cover registration, valid/invalid record shapes,
source pointers, wrapper traversal, empty collections, request/response-only
entries, type-only evidence, rule configuration, deterministic output, immutability
and preserved parser and custom-rule behavior. The separate functional smoke script
uses actual compiled MedMock and FHIR Faker generators, both locales, all four
clinical profiles, both reference modes, all five supported generated Bundle
workflows, JSON/NDJSON exports and intentional malformed copies. Representative
external-shaped fixtures test boundary behavior separately. Run `pnpm check` and
the Phase 4.5 smoke script from the existing HealthKitOS project root.

### Selected R4 field constraints (Phase 4.13.2)

`structure.fhir-containers` also checks supplied status values for Encounter,
MedicationRequest, Observation, DiagnosticReport, Specimen, Procedure,
Immunization, FamilyMemberHistory, DocumentReference and Composition against
resource-specific R4 value sets. Missing statuses and unmodeled resource types
are not newly rejected by this rule.

Immunization protocolApplied positive integer dose and series dose values must
be integers from 1 through 2147483647 when supplied. String dose choices remain
permitted. DocumentReference content attachment data must have base64 alphabet,
length and padding syntax after removal of ASCII whitespace. URL-only attachments
remain permitted. This does not verify decoded content, byte counts or hashes.

Supplied resource narratives and nested Composition section narratives are
checked for a div envelope with the XHTML namespace (default or prefixed), and
supplied narrative status values are checked against the R4 value set. This is a
limited lexical envelope check, not XML parsing, full XHTML validation or a
sanitizer. Findings point to the affected field without echoing attachment data.

### Selected Bundle workflow constraints (Phase 4.13.4)

Supplied request methods must use the R4 HTTP verb set (GET, HEAD, POST, PUT,
DELETE, PATCH). Supplied request URLs must be nonblank strings without whitespace
or fragments. For ordinary relative POST and PUT targets with a resource body,
POST must target the resource type and PUT must target its type and logical ID
(if supplied). Absolute, root-relative, conditional and operation URLs are not
subject to this identity comparison. This is not a general URI parser or a full
FHIR REST interaction validator. Mixed methods and request-only entries remain
supported.

Supplied Bundle totals must be unsigned integers in the R4 range and are allowed
on searchset and history Bundles. A searchset total cannot be below the number
of entries explicitly marked as matches. Includes, outcomes and entries without
search mode do not contribute to this lower bound. Pagination and absent totals
remain supported. Supplied document identifier objects and their system/value
JSON types are checked here; presence is checked by completeness.
