# HealthLint clinical consistency rules

Contract version: 1.0.0. Phase 4.10. Package version: 0.0.1.

## Scope

These rules compare supplied healthcare data for internal consistency. They are
not clinical decision support, diagnosis, medical advice, dose safety checks,
medical certification, terminology validation or a complete HL7 FHIR validator.
The MedMock arithmetic below reproduces the synthetic fixture contract; it must
not be applied as a universal medical formula to arbitrary real laboratory data.
No dependencies, external data, network requests, system clock or source changes
are required. The source of the modeled formulas is the existing MedMock
`clinical/rules.ts` and `clinical/validate.ts`; age arithmetic follows the existing
Core calendar implementation. No reverse package dependency is introduced.

## Registration and diagnostics

`HEALTHLINT_CLINICAL_RULES` is a frozen seven-rule catalog in the following
registration order. Each rule has category `clinical`, default severity `error`,
and only the designated semantic format. The standard factory registers the
prior 31 rules, the seven clinical rules, and then additional custom rules.
`new HealthLint()` remains empty. No clinical semantics are inferred for generic
inputs, including CSV; specialized input uses the existing format detection or
explicit format override. The clinical catalog has no rule-specific options;
nonempty options cause isolated rule failure through the existing engine.

All findings use RFC 6901 pointers into the prepared root. An available closest
ancestor prepared-record path supplies `recordIndex`. Messages and optional
`expected`/`actual` evidence describe the defect, not original clinical values,
patient IDs or names. Rule order and finding order are deterministic. No
input mutation, inferred missing data, repair, score calculation or automatic
medical interpretation is performed. Evidence omission is not anonymization.

## Applicable records

Inspect root objects or root array members. For MedMock dataset wrappers visit
`records` in source order. Within each record visit the record itself, its
`patient` and `socialHistory` objects, scenario `patients`, `medications`,
physical-profile baseline and snapshots, laboratory panels and their results.
Pressure and vital comparisons use the `observations` collection on the record
or scenario. Unrelated arbitrary nested objects are not recursively interpreted
as clinical entities. Missing/malformed containers or nonnumeric operands do
not throw. Structural, completeness, identity, reference, temporal and future
terminology rules remain responsible for their own concerns.

For FHIR visit root resources, contained resources, nested Bundle entry
resources and response outcomes. Do not scan unrelated arbitrary extension
objects for resource-like fields. The rules target recognized resource type
names; they do not depend on generated-resource identity restrictions.

## Rule definitions

### clinical.medmock-demographics

For recognized patient-like objects with numeric `age`, require a nonnegative
safe integer. The nested clinical patient also has the existing MedMock
clinical-model maximum of 120 years; do not impose that ceiling on independent
MedMock patient fixtures. Given two valid full Gregorian dates and birth not
after reference, subtract birth year from reference year and subtract one if the
reference month/day precedes the birth month/day. This preserves the Core leap
day convention, including a February 29 birth in a non-leap year. Compare to
the stored age; report `/age`. The analysis `referenceDate` override does not
change the meaning of the patient's stored age. Missing/invalid dates and
reversed dates are not used in age calculation.

### clinical.medmock-physical

For supplied numeric `heightCm`, `weightKg` and `bmi`, check positivity and
BMI consistency where both positive source measurements exist. Use the existing
MedMock one-decimal rounding convention: `round(weightKg / (heightCm / 100)^2)`.
All modeled rounding in this specification uses
`Math.round((value + Number.EPSILON) * 10^precision) / 10^precision`.
Compare the baseline's positive height, weight and BMI to a unique snapshot
with the same valid date; report disagreements on the baseline fields.

Group supplied observations by the tuple of nonblank patient ID, encounter ID,
measurement-set ID and measured timestamp, never across separate records.
Compare `HK-OBS-002` systolic and `HK-OBS-003` diastolic, both in `mmHg`, only
when both are unique and positive. Report systolic `/value` when it does not
exceed diastolic. Match `HK-OBS-007` kg, `HK-OBS-008` cm and `HK-CVIT-001`
kg/m² to a unique dated snapshot if all group effective dates agree and the
profile patient ID matches. Report mismatching positive measurements; when
no matching snapshot is available, check BMI from the same group's unique
positive height and weight instead. No comparison across different patients,
encounters, sets or timestamps. Ambiguous duplicate operands and missing
operands are not selected arbitrarily. No mandatory group completeness or
physiological reference ranges are introduced.

### clinical.medmock-laboratory

For a supplied numeric result and numeric reference interval in the same unit,
require `low < high`. Otherwise report `/reference/high` and do not interpret
that interval. Compare the supplied interpretation to `low` below the lower
endpoint, `high` above the upper endpoint and `within-range` otherwise, including
both endpoints. Report `/interpretation` for a mismatch. Do not substitute
normal ranges, unit conversions or demographic-specific clinical ranges.

For recognized MedMock panel codes with unique supplied numeric results in the
original modeled units, check the following source generation equations. Only
positive independent operands are used. Missing/duplicate/noncomparable
operands skip the affected calculation. Report the supplied derived result's
`/value`; do not invent missing derived analytes or silently recalculate them.

| Panel    | Derived value              | Source equation and precision                           |
| -------- | -------------------------- | ------------------------------------------------------- |
| `cbc`    | hematocrit (%)             | rbc (10^12/L) × mcv (fL) / 10; 1 decimal                |
| `cbc`    | hemoglobin (g/dL)          | calculated hematocrit × mchc (g/dL) / 100; 1 decimal    |
| `cbc`    | mch (pg)                   | calculated hemoglobin × 10 / rbc; 1 decimal             |
| `lipids` | total-cholesterol (mmol/L) | hdl + ldl + triglycerides / 2.2, all mmol/L; 2 decimals |
| `iron`   | transferrin-saturation (%) | serum-iron / tibc × 100, both µmol/L; integer           |

CBC dependencies use the rounded calculated intermediates, not corrupted
supplied derived values. Nonfinite computed results are not used in findings.
These equations describe how the source generator constructs its synthetic
fixtures, not how laboratories should measure or report real results.

### clinical.medmock-dosage

For a supplied modeled `dose` object, require positive numeric `amount` and
positive safe-integer `maxAdministrationsPerDay`. For `twice-daily`, the maximum
must be at least two; `once-daily` requires at least one, and `as-needed` still
requires a positive modeled maximum. Supplied numeric `intendedDurationDays`
must be a positive safe integer. Null durations remain permitted. No dose
range, patient-specific regimen selection, allergy exclusion, interaction
assessment, treatment efficacy or dosing advice is implemented by this rule.

### clinical.medmock-social-history

For supplied status and intensity, require current intensity zero for `never`
and `former`, positive for `current`; if both numeric intensities are supplied
for current smokers, require their equality. Never smokers cannot have a valid
start or stop date; current smokers cannot have a valid stop date. An explicit
null start conflicts with current/former status, and explicit null stop
conflicts with former status. Missing fields are left to completeness rules.
For valid ordered source dates, compute exposure years as elapsed Gregorian
calendar days divided by 365.2425, ending at the supplied stop date or recorded
date. A supplied null start means zero modeled exposure. Compare supplied
`smokingYears` to one-decimal rounding of exposure years. If a nonnegative
numeric historical intensity is supplied, compare supplied `packYears` to
one-decimal rounding of the unrounded years times intensity divided by 20.
Do not infer missing historical intensity from current consumption or rounded
smoking duration; this preserves legacy optional fields. Report the specific
inconsistent field, not original exposure amounts. These are modeled data
checks, not a medical assessment of smoking risk.

### clinical.fhir-observation

Check selected R4 Observation and individual component value-choice and absence
constraints. Recognized choices are Quantity, CodeableConcept, string, boolean,
integer, Range, Ratio, SampledData, time, dateTime and Period. Treat a non-null
choice property as present; count recognized primitive extension-only fields as
present, without counting the same primitive choice twice. Report the second
choice in the fixed listed order for multiple supplied choices. Zero and false
are supplied values. A supplied `dataAbsentReason` object is inconsistent with a
supplied value on the same Observation or component. Different components are
independent. No absence is inferred merely from missing value; no profile
constraints, value-type validation or other Observation invariants are claimed.

### clinical.fhir-condition

Selected R4 `con-4` and `con-5` checks. A supplied abatement choice (dateTime,
Age, Period, Range or string, including primitive extension-only dateTime/string)
requires a clinicalStatus coding with system
`http://terminology.hl7.org/CodeSystem/condition-clinical` and code `inactive`,
`resolved` or `remission`. A supplied clinicalStatus object must not coexist with
verificationStatus coding from
`http://terminology.hl7.org/CodeSystem/condition-ver-status` with code
`entered-in-error`. Both violations point to `/clinicalStatus`; separate
violations may share a path. No inference from display text, other terminology
systems, or diagnosis narrative. The best-practice problem-list status guideline
and full resource/profile validation are not implemented by this rule.

## Verification

Clinical-only unit and smoke cases exercise positive and negative age/BMI,
same-set and snapshot relationships, lab endpoints and derived values, dose
constraints, smoking exposure, selected FHIR invariants, nested paths, malformed
containers, independent fixtures, missing/ambiguous inputs, evidence, disabling,
severity and failure isolation. The complete prior smoke script runs against the
expanded factory, including generated patients and FHIR resources in relative
and absolute reference modes. The clinical smoke mutates cloned generated data
and checks exact diagnostic IDs and paths, deterministic output and unchanged
source data. Actual local acceptance still requires `pnpm check` and the separate
Phase 4.10 smoke script from the HealthKitOS root.

## References

- [FHIR R4 Observation](https://hl7.org/fhir/R4/observation.html)
- [FHIR R4 Condition](https://hl7.org/fhir/R4/condition.html)
- Existing HealthKitOS Core calendar and MedMock clinical models and validators.

### Observation reference interval ordering (Phase 4.13.2)

`clinical.fhir-observation` checks referenceRange entries on Observations and
components when both bounds have finite numeric values and comparable units.
Bounds with identical coded system and code, or identical uncoded unit displays
(including absent displays), are compared without conversion. Bounds with
comparators, missing operands or different units are not compared. A lower bound
above the upper bound produces an error at the lower value; equal bounds are
permitted. This is not a clinical reference interval appropriateness check.
