# HealthKitOS FHIR R4 family and social history mapping

Version 1.0.0 — Phase 3.10. Target FHIR R4 (4.0.1). Synthetic test data only.

## Source contract and scope

Reuse MedMock `ClinicalFamilyHistory`, `FamilyHistoryEntry`, `ClinicalSocialHistory`,
`GeneratedSocialHistory` and `ClinicalPatientRecord`. Convert existing records rather than
sampling family members or lifestyle values. The previous generator and clinical validator
remain unchanged. The mapper performs local validation; full source validation is available
through `validateClinicalPatient` in MedMock. No full clinical or FHIR conformance claim is made.

```ts
mapFamilyHistory(source, patient, mode?)
mapSocialHistory(source, patient, mode?)
mapClinicalHistory(source, mode?)
```

The first two return `{ resources, registry, coverage }`; the combined mapper returns
`{ resources, registry, familyHistory, socialHistory }`. Coverage contains `sourceId`,
`recordedDate` and `resourceCount`. Registries contain only resources emitted by the respective
history mapper. Patient references require the separately generated Patient resource. Reference
mode defaults to relative and supports the existing synthetic absolute base.

## FamilyMemberHistory

One source entry maps to one `FamilyMemberHistory`. A source entry has a relationship label,
condition code, display and onset age, but no relative ID, name, sex, current age, birth date,
death information, or unique kinship instance. Do not infer identity or merge entries merely
because they share a relationship label. Separate resources may describe the same relative;
their count is a count of reported entries, not a count of people.

| Source                            | Destination                                                  |
| --------------------------------- | ------------------------------------------------------------ |
| History ID and entry position     | `id = deriveFhirId('family', history.id, String(index + 1))` |
| Derived logical ID                | Business `identifier`                                        |
| Synthetic marker                  | Shared synthetic `meta.tag`                                  |
| Patient ID                        | `patient`                                                    |
| Recorded date                     | `date` (date-only)                                           |
| Relationship label                | `relationship.text`                                          |
| Condition code and display        | `condition[0].code` (HealthKitOS condition system)           |
| Positive completed-year onset age | `condition[0].onsetAge`, UCUM `a`                            |
| Zero completed-year onset age     | `condition[0].onsetString = '0 completed years'`             |

The R4 Age datatype has a positive-value constraint; zero source age is a completed-year age
and is not necessarily the birth instant. Preserve it as text rather than outputting invalid
Age or inventing a birth date. `status` is `partial` because an individual complete history
cannot be established; a note explicitly identifies the source-entry granularity and limitation.
All five source relationship labels are supported: mother, father, sibling, maternal-grandparent
and paternal-grandparent. The mapper validates displays against the 12-condition MedMock
catalog. The generator currently selects family conditions from eight of those codes. Family
history is not a diagnosis of the patient, a genetic diagnosis, proof of inheritance, or a
risk prediction. No patient's Condition is invented or linked as the relative's condition.

A family history containing no entries emits zero FamilyMemberHistory resources. Its coverage
still identifies the recorded source history. This does not mean negative family history,
no health problems, or an unknown named relative. No placeholder person is created.

## Social-history Observations

The mapper emits one Observation for each known source field. `status` is `final` as a synthetic
record conversion convention, not a claim of clinical verification. The category is `social-history`
in `http://terminology.hl7.org/CodeSystem/observation-category`. The observation codes below use
`https://github.com/ACodes3/HealthKitOS/CodeSystem/social-history`. Smoking and living-arrangement
coded values use the same local namespace with their exact source value codes. No LOINC or
SNOMED CT equivalence is asserted. The patient's `subject` and date-only `effectiveDateTime`
are shared by all fields. The effective date is the source recorded date, not the smoking
start or cessation date. Each resource has one value choice only.

| Source field                 | Local Observation code          | Value choice                                 |
| ---------------------------- | ------------------------------- | -------------------------------------------- |
| `smokingStatus`              | `smoking-status`                | `valueCodeableConcept`                       |
| `cigarettesPerDay`           | `cigarettes-per-day`            | `valueQuantity`, cigarettes/day              |
| `historicalCigarettesPerDay` | `historical-cigarettes-per-day` | `valueQuantity`, cigarettes/day              |
| `smokingYears`               | `smoking-years`                 | `valueQuantity`, years, UCUM `a`             |
| `packYears`                  | `pack-years`                    | `valueQuantity`, pack-years                  |
| `smokingStartedDate`         | `smoking-started-date`          | `valueDateTime` (date-only)                  |
| `smokingStoppedDate`         | `smoking-stopped-date`          | `valueDateTime` (date-only)                  |
| `alcoholUnitsPerWeek`        | `alcohol-units-per-week`        | `valueQuantity`, alcohol units/week          |
| `activityMinutesPerWeek`     | `activity-minutes-per-week`     | `valueQuantity`, minutes/week, UCUM `min/wk` |
| `occupation`                 | `occupation`                    | `valueString`                                |
| `livingArrangement`          | `living-arrangement`            | `valueCodeableConcept`                       |

No standardized alcohol unit or conversion to grams of alcohol is assumed. The local quantity
labels for cigarettes/day and pack-years are not assigned a UCUM code. Values are preserved,
not rounded or recalculated during mapping. No clinical interpretation, reference interval,
encounter, performer, or invented exposure assessment is emitted. Optional generated source
fields `historicalCigarettesPerDay` and `packYears` are mapped if present, independently.
Older source records may omit either or both; do not infer them from rounded duration. Null
start and stop dates do not produce observations. Known zero exposures produce explicit zero
quantities. Generated never/current/former smoker histories have 9/10/11 social observations.
Legacy records may have fewer. The source distinguishes current from historical cigarette
intensity; former smokers retain historical exposure even though current intensity is zero.

## Identity and coverage

Each social logical ID is `deriveFhirId('social', history.id, fieldCode)`. Each family logical ID
is derived from its source history ID and one-based entry ordinal. The family ordinal is stable
for the same ordered source history, not a cross-revision person ID. Reordering source entries
changes their ordinal association. Both resource classes use derived business identifiers,
synthetic tags, and the shared identity registry. Each target is registered with two aliases:
the original history ID and the derived resource ID. Query `registry.targets(sourceId)` for a
one-to-many mapping; `referenceForSource(derivedId, resourceType, mode)` for a single target.
Ambiguous lookups are rejected by the existing registry. Empty family history has zero targets
and explicit coverage. Do not invent a reference to a nonexistent resource. Clinical assembly
will need to retain coverage separately from its resource list.

## Input validation

Validate the source patient and synthetic flag, the history ID prefix, patient ownership,
valid recorded date between birth and reference date, known relationship and condition display,
and an integral family onset age between 0 and 120. Repeated family entries are preserved rather
than deduplicated because the source has no individual relative ID. Do not compare a relative's
onset age to the patient's age.

Social validation mirrors the modeled source value bounds and pediatric restrictions, including
finite nonnegative quantities, integral cigarette and activity counts, valid occupation and
living arrangement, and smoking status. Never smokers have zero exposure and null dates.
Current smokers have positive current intensity and no cessation date; former smokers have zero
current intensity and a cessation date. Historical intensity, when present, must agree with
current smoking or be positive for former smokers. Chronology respects the modeled adult start
age and recorded date. Exposure duration uses elapsed days divided by 365.2425, rounded to one
decimal by the source algorithm. When adequate source inputs exist, pack-years must equal the
same rounding of unrounded duration multiplied by historical cigarettes per day divided by 20.
When historical intensity is absent for a former smoker, preserve a supplied finite nonnegative
pack-years value without inventing the missing intensity or claiming the exposure was validated
against that absent value. Pediatric smoking and alcohol restrictions are synthetic MedMock
model rules, not clinical or public-health advice.

## Verification

Unit tests exercise all value choices, identity aliases, source preservation, zero ages,
empty histories, optional exposure values, never/current/former smoking and invalid input.
Clinical integration exercises both locales, all four profiles, seeds 1–20 and additional
ages 0, 4, 11 and 70 in each locale, with a test-specific 60-second timeout. The smoke script
also assembles previous resource types and resolves all resource references in both modes.
The complete workspace quality gate remains `pnpm check`. No new package dependency is required.

## References

- HL7 FHIR R4 FamilyMemberHistory: https://hl7.org/fhir/R4/familymemberhistory.html
- HL7 FHIR R4 Observation: https://hl7.org/fhir/R4/observation.html
- HL7 FHIR R4 Datatypes (Age): https://hl7.org/fhir/R4/datatypes.html#Age
- HL7 observation category system: https://terminology.hl7.org/CodeSystem-observation-category.html
- UCUM specification: https://ucum.org/ucum
