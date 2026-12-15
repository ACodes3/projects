# FHIR R4 Procedure and Immunization mapping

## Scope

Phase 3.9 converts existing synthetic MedMock `ClinicalProcedure` and `ClinicalImmunization`
records to R4 4.0.1. No random state is consumed, no new clinical intervention is generated,
and no source record is mutated. All 12 procedure codes and six vaccine codes are supported.
The clinical converter requires the patient, encounters, conditions, allergies, procedures and
immunizations from the source clinical record. It does not replace `validateClinicalPatient`.

## Procedure contract

| Source            | FHIR R4 target                                       |
| ----------------- | ---------------------------------------------------- |
| `id`              | `id`, project business `identifier`                  |
| `synthetic`       | project synthetic `meta.tag`                         |
| `status`          | `status` (`completed`)                               |
| `code`, `display` | local `code` concept and original display            |
| `category`        | `category.text`                                      |
| `patientId`       | `subject` Patient reference                          |
| `encounterId`     | `encounter` Encounter reference                      |
| `conditionIds`    | `reasonReference` Condition references when nonempty |
| `performedAt`     | `performedDateTime`                                  |
| `bodySite`        | `bodySite[0].text`                                   |
| `outcome`         | `outcome.text`                                       |
| `complications`   | `complication[].text`, omitted when empty            |
| `anesthesia`      | `note[0].text` (`Source anesthesia: {value}.`)       |

Procedure codes use `healthkitos-procedure` from the existing terminology namespace. The source
outcome is narrative, not a computed efficacy classification. No standard code mapping is
asserted for categories, sites, outcomes or complications. Empty complication arrays are omitted;
this does not assert a separately verified absence of complications. Anesthesia is not represented
as a fabricated drug exposure or additional event. No performer, used device, report or location
is invented. The aggregate vaccination Procedure in MedMock remains a separate source record.

## Immunization contract

| Source                                             | FHIR R4 target                                   |
| -------------------------------------------------- | ------------------------------------------------ |
| `id`                                               | `id`, project business `identifier`              |
| `synthetic`                                        | project synthetic `meta.tag`                     |
| `status`                                           | `status` (`completed`)                           |
| `code`, `display`                                  | local `vaccineCode` concept and original display |
| `patientId`                                        | `patient` Patient reference                      |
| `encounterId`                                      | `encounter` Encounter reference                  |
| `administeredAt`                                   | `occurrenceDateTime`                             |
| `route`                                            | `route.text`                                     |
| `site`                                             | `site.text`                                      |
| `doseNumber`                                       | `protocolApplied[0].doseNumberPositiveInt`       |
| `ageAtAdministration`, `ageMonthsAtAdministration` | `note[0].text` with both original completed ages |

Vaccine codes use `healthkitos-vaccine`. Dose numbers retain the modeled source value. Historical
series may start with a dose greater than one within the observed time window. Seasonal influenza
may restart dose numbering each season; a global increasing sequence is not assumed. No series
name, recommended total dose count, authority, target disease code, manufacturer, lot, expiration,
quantity, performer, recorded date, primary-source attribution or reaction is fabricated.
Age is not serialized into a nonexistent Immunization age field. The recorded administration
date and patient birth date provide computable age context.

## Validation and relationships

Individual mappers validate the synthetic patient, resource and encounter ID shapes, source
ownership, completed status, strict UTC timestamp and birth/reference-date bounds. The source
catalog descriptors are copied from the current MedMock catalog (not external clinical standards)
and checked against the input. Procedure minimum ages, category, display, body site, outcome,
anesthesia, complication text and distinct condition ID shapes are checked. Vaccine display,
route, modeled minimum age, recording start, site and positiveInt dose range are checked. The
completed-year calculation reuses Core; the completed-month calculation follows MedMock's
end-of-month clamping. These checks are consistency checks for synthetic source records, not
clinical eligibility rules for real patients. Source schedule validation remains in MedMock.

`mapClinicalInterventions` validates linked finished encounters, ownership and chronology;
procedure condition links must exist and have been recorded by the procedure date. Duplicated
resource identities and duplicate vaccine code/date/dose tuples are rejected. The converter
rejects vaccine administrations conflicting with the source allergy exclusion list from its
onset date. It does not compute new clinical contraindications or re-plan a vaccination schedule.
No external reference resolution occurs in an individual mapper; the combined clinical converter
checks the relevant source links. Empty intervention histories remain valid.

## Deterministic identity and references

`mapProcedure(source, patient, mode?)` and `mapImmunization(source, patient, mode?)` return one
resource each. `mapClinicalInterventions(record, mode?)` returns `{ resources, registry }` with
procedures in source order followed by immunizations in source order. The registry includes only
intervention identities. `registry.referenceForSource(id, 'Procedure', mode)` and the corresponding
`'Immunization'` call preserve note references. Patient, encounter and condition resources must
be included when assembling a complete dataset. Both relative and synthetic absolute references
reuse the common reference engine. The source vaccination procedure and immunization identities
are not collapsed or linked through unsupported fields.

## Verification

Unit tests exercise all retained fields, invalid fixtures, absolute references, empty histories,
month-end age calculation, multiple pediatric doses, repeated seasonal doses and partial adult
series. Integration covers seeds 1–20, English and Slovenian, all four profiles, plus age 0, 4,
11 and 70 records in both locales with extended histories. Both modes are verified. Nonempty
complications and source vaccine exclusion errors use deliberate synthetic fixtures, since the
current MedMock procedure catalog generates uncomplicated events and its vaccine exclusion lists
are empty. These fixtures test mapping behavior, not new clinical facts. Note source references
are checked without emitting DocumentReference resources.

Official conformance validation and full dataset generation are later phases. The resources are
a limited synthetic R4 subset, not an exhaustive clinical implementation.

## Reference specifications

- https://hl7.org/fhir/R4/procedure.html
- https://hl7.org/fhir/R4/immunization.html
- `packages/medmock/src/datasets/clinical-rules.ts` (local modeled descriptors)
- `packages/medmock/src/clinical/rules.ts` (calendar and synthetic exclusion conventions)
- `specs/algorithms/fhir-identities.md`
