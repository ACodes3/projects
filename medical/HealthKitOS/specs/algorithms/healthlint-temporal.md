# HealthLint temporal validation

Contract version: 1.0.0. Phase 4.9. Runtime package version: 0.0.1.

## Scope and registration

`HEALTHLINT_TEMPORAL_RULES` is a frozen seven-rule catalog, registered after the
six structural, five completeness, six identity and seven reference rules by
`createHealthLint(additionalRules?)`. Additional rules still follow the built-ins.
`new HealthLint()` is unchanged and starts with an empty registry.

All rules use category `temporal`, default severity `error`, the existing enabled
and severity overrides, and the same frozen prepared input and rule execution
contract as earlier milestones. Findings preserve RFC 6901 paths and include the
nearest prepared record's index, where applicable. Evidence is opt-in and consists
of generic defect descriptions, not the original values. No clock, randomness,
network, new runtime dependencies, source mutation, automatic repair, scoring or
clinical decision support is introduced.

## Primitive grammar and ordering

| Kind       | Accepted precision                                                         |
| ---------- | -------------------------------------------------------------------------- |
| `day`      | `YYYY-MM-DD`                                                               |
| `date`     | `YYYY`, `YYYY-MM`, `YYYY-MM-DD`                                            |
| `dateTime` | Any `date` precision, or `YYYY-MM-DDThh:mm:ss[.fraction]Z` / signed offset |
| `instant`  | Complete timestamp with explicit timezone                                  |
| `utc`      | MedMock only: `YYYY-MM-DDThh:mm:ss.sssZ`, exactly three digits             |

Years are 0001–9999, Gregorian leap years and real month/day lengths are checked.
Whitespace, coerced numbers, invalid calendar components, hour 24, invalid minute
or second, missing timestamp offset, offsets beyond ±14:00, and offsets with
invalid minutes are rejected. FHIR-compatible timestamp fractions may have one or
more digits; the integer-second and decimal-fraction components are compared
separately so arbitrary supplied fractional precision is preserved. Offset
normalization uses integer seconds. MedMock timestamps reject offsets other than
`Z` and reject seconds 60. FHIR timestamps accept second 60 lexically; no leap
second table is maintained, and chronology checks involving such values are
skipped rather than using an inaccurate normalized ordering.

Calendar-only values denote intervals: start inclusive, end exclusive, extending
to the next day, month or year as applicable. Exact timestamps denote points.
An ordering issue is emitted only if the earliest possible start exceeds the
latest possible end (or equals its exclusive boundary). Equal exact endpoints,
same-day dates, overlapping partial intervals and missing endpoints are permitted.
Calendar-only values and exact timestamps are not ordered against one another:
calendar values have no timezone, and no default timezone is inferred. Invalid
values are excluded from comparisons; null and absent values are skipped and
remain the responsibility of other applicable rules. Empty strings are invalid
supplied temporal values. These choices favor avoiding unsupported findings over
claiming every possible chronology defect can be identified.

## Rules and options

### `temporal.generic-fields`

Generic inputs only. Optional `options.fields` is an array of objects containing
exactly `field` (nonblank literal top-level field name) and `kind` (`day`, `date`,
`dateTime`, `instant`). Duplicate fields and unknown options are rejected.
An absent/empty array makes this rule perform no value checks. CSV strings remain
strings. Record order is preserved within each field contract. Missing/null values
are skipped. A supplied value that does not match the grammar produces one finding
at the field's path. No nested path expression, coercion or implicit schema is used.

### `temporal.generic-order`

Generic inputs only. Optional `options.pairs` is an array of objects containing
exactly `start` and `end`, distinct nonblank literal top-level field names. An
absent/empty array makes this rule perform no ordering checks. Both values are
parsed as `dateTime`; invalid or missing values are skipped. The rule reports at
the end field for a definite reversal. Configure `temporal.generic-fields`
separately to check syntax and required precision. Unknown or invalid rule
options fail that rule atomically through the existing execution engine.

### `temporal.medmock-values`

MedMock inputs only. Walk the original root, including clinical datasets and
scenarios. Check supplied known date fields: `birthDate`, `referenceDate`,
`startDate`, `endDate`, `onsetDate`, `recordedDate`, `resolvedDate`, `authoredDate`,
`reviewDate`, `effectiveDate`, `smokingStartedDate`, `smokingStoppedDate`, `date`.
Use `day` grammar. Check `measuredAt`, `collectedAt`, `reportedAt`, `performedAt`,
`administeredAt`, `authoredAt` with canonical `utc` grammar, matching MedMock's
clinical source timestamp contract. No rule-specific options.

### `temporal.medmock-order`

MedMock inputs only. Compare the following date fields where both are supplied
and valid: birth/reference, start/end, onset/recorded, recorded/resolved,
authored/end, smoking start/stop, smoking start/recorded, smoking stop/recorded.
Compare `collectedAt` and `reportedAt` as UTC instants. Medication review must
strictly follow the authored day. A valid `measuredAt` UTC date portion must
match its supplied valid `effectiveDate`. Timeline events in objects with
`startDate`, `endDate`, `events` are compared against those endpoints and the
preceding extracted object event. Same-day events are permitted; no within-day
order is inferred. No rule-specific options.

### `temporal.medmock-bounds`

MedMock clinical wrapper objects with `patient` and `ruleVersion`, including
individual histories and clinical datasets. Known valid event dates and UTC
calendar days must lie within the inclusive birth and reference day bounds.
Explicit `HealthLintOptions.referenceDate` overrides only the upper bound for
this clinical-history rule; it does not mutate the source or change other rules.
An explicit cutoff before birth produces a finding at the patient birth date.
An absent/invalid bound or reversed source birth/reference dates prevents the
history-bound comparison. Ordinary partial scenario/independent fixtures do not
inherit the closed clinical-history boundary policy (planned future encounters
may be legitimate).

Within each clinical wrapper, uniquely identified encounters supply date bounds
for linked condition recording, medication authorship, vital measurement,
laboratory collection/release, procedure, immunization and note authorship.
Missing or ambiguous target IDs are not independently reported by this rule.
A clinical note referencing uniquely identified conditions, medications,
observations, laboratory panels, procedures or immunizations may not reference
information recorded/authored/measured/released/performed/administered later than
its authorship. Compare dates for date-only values and UTC instants for timestamps;
for laboratories use the report release time, not the collection time. Findings
are at the applicable event field or the exact note reference array member.
Other clinical, identity and reference invariants remain separate. No
rule-specific options.

### `temporal.fhir-values`

FHIR R4-like inputs only. Walk the original JSON tree, including nested Bundles,
contained resources and extensions. Check selected common names, not an exhaustive
schema-derived datatype map. `birthDate` and `valueDate` use `date` grammar.
`lastUpdated`, `timestamp`, `issued`, `lastModified`, `valueInstant`,
`effectiveInstant`, `DocumentReference.date`, `Appointment.start/end`,
`AppointmentResponse.start/end`, `AuditEvent.recorded` and `Provenance.recorded`
use `instant` grammar. `onsetDateTime`, `abatementDateTime`, `effectiveDateTime`,
`performedDateTime`, `occurrenceDateTime`, `deceasedDateTime`, `collectedDateTime`,
`valueDateTime`, `recordedDate`, `authoredOn`, `creation`, `lastOccurrence`,
`Composition.date`, `FamilyMemberHistory.date` and `Immunization.recorded` use
`dateTime` grammar. Start/end of recognized Period objects below also use
`dateTime`. No arbitrary string scanning, interpretation of narrative, or
required primitive checking is performed. Extension-only values are permitted.
No rule-specific options.

### `temporal.fhir-periods`

FHIR R4-like inputs only. Recognize object-valued `period`, `effectivePeriod`,
`onsetPeriod`, `abatementPeriod`, `performedPeriod`, `occurrencePeriod`,
`collectedPeriod`, `valuePeriod`, `validityPeriod` and `boundsPeriod` anywhere in
the walked tree. For each recognized object compare its valid supplied `start`
and `end` using the conservative ordering policy above. Findings target `end`.
Malformed Period containers and missing elements remain other rules' concern.
No rule-specific options.

## Verification and limitations

The unit suite covers dates across century/year boundaries, partial precision,
invalid timestamps, offsets, exact fractional comparison, missing/nullable fields,
open/reversed Periods, nested paths, clinical history bounds, linked encounters,
report availability, timelines, configuration, severity overrides, disabled rules,
determinism, and evidence/source immutability. The separate Phase 4.9 smoke script
retains the preceding generated-data, structural, completeness, identity and
reference checks and adds explicit temporal defect and boundary cases.

The FHIR rules are intentionally selected-name, JSON-based checks, not a complete
schema/profile validator. They do not validate every R4 temporal primitive,
`Timing` recurrence, age/duration conversion, relative time descriptions, all
cross-resource chronology, leap-second placement, time-zone database rules,
clinical plausibility or official FHIR conformance. The MedMock rules do not
replace its complete source validator. Clinical and terminology validation,
scoring and full integration remain subsequent milestones.

Reference: HL7 FHIR R4 (4.0.1), Datatypes and Period:
https://hl7.org/fhir/R4/datatypes.html
