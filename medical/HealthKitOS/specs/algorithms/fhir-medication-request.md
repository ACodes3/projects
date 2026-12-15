# FHIR R4 MedicationRequest mapping

## Scope

Targets HL7 FHIR 4.0.1 MedicationRequest and Dosage. MedMock Medication records are interpreted
as synthetic orders (`intent: order`); the source does not establish actual dispensing or
administration. The mapper is a deterministic conversion with no random or clock inputs.
`FhirMedicationRequest` and `FhirDosage` describe only the emitted subset. The existing
identity, reference and terminology contracts remain unchanged.

## Resource fields

| Source                    | Target                                                  |
| ------------------------- | ------------------------------------------------------- |
| id                        | id and original business identifier                     |
| synthetic                 | meta.tag                                                |
| status                    | status (active, completed, stopped, cancelled, on-hold) |
| code, codeSystem, display | medicationCodeableConcept (local coding)                |
| patientId                 | subject reference to Patient                            |
| authoredDate              | authoredOn, with date-only precision                    |
| encounterId               | encounter reference when present                        |
| conditionId               | reasonReference to Condition when present               |
| indication                | reasonCode.text for clinical medication records         |
| endDate                   | note, when present                                      |
| reviewDate                | note, when non-null                                     |

No medication end-date property is invented. The modeled end date is not a dispensing authorization
period. The review date describes an existing modeled review, not a future appointment.

## Dosage

For clinical medication records, one Dosage entry is generated. Basic medication records have no
modeled dose and omit dosageInstruction.

- `doseAndRate[0].doseQuantity`: unchanged amount and unit from MedMock, using the existing UCUM
  mapping when available. `mg` and `microgram` are coded (`mg`, `ug`). `puff` retains text only.
- `route.text`: original route (oral or inhalation); no unverified route terminology code is added.
- `text`: original quantity, frequency, formulation and administration text. Minimum intervals
  described in the source administration text remain text; the mapper does not parse free text.
- `asNeededBoolean`: true only for as-needed regimens. Scheduled regimens use false.
- `timing.repeat.frequency`, `period`, `periodUnit`: once-daily maps to 1 per 1 d; twice-daily to
  2 per 1 d. As-needed regimens omit the frequency and period, not a scheduled daily frequency.
- `timing.repeat.boundsDuration`: non-null intendedDurationDays is preserved as a duration in UCUM
  days, including for PRN regimens. This is the intended course length, not an actual administration
  duration or an actual end date. If there is no frequency or duration, omit timing entirely.
- `maxDosePerPeriod`: amount multiplied by maxAdministrationsPerDay in the numerator, with a
  denominator of one UCUM day. This preserves the modeled upper quantity limit, not a recommended
  or independently verified dose. The exact source unit is retained.

No requester, pharmacy, dispense quantity, refills, administration events, RxNorm/SNOMED concepts
or other missing clinical facts are fabricated.

## Validation and relationship semantics

`mapMedicationRequest(source, patient, mode?)` validates the synthetic source patient, ownership,
source ID forms, supported statuses, date precision and authored/end chronology. Completed and
stopped records require endDate; other supported statuses omit it. Clinical dosage checks positive
finite quantity, supported unit and route, modeled frequency, positive integer daily maximum and
intended duration, and nonempty original text. A non-null review date must be after authoredOn and
not after the patient's reference date. References preserve the requested relative or synthetic
absolute mode. The individual mapper does not have the full resource graph or clinical context;
callers converting full clinical records should first run MedMock validateClinicalPatient, then
resolve relationships against actual resources. It is not a standalone clinical validator.

`FhirFaker.medicationRequest(patient, options?)` uses the existing seeded MedMock generator. A
supplied encounter, condition or allergy must resolve to a stored source record of this patient
in the current generator state. The original stored records are used to prevent mutation of the
returned FHIR objects from altering the source exclusion rules. All known allergies for this
patient are supplied to MedMock regardless of an optional explicit subset; MedMock excludes its
catalogued medications for active allergies. Foreign patient allergies are not applied. Reset
clears the stored patients, encounters, conditions, allergies and identity registry and resets the
MedMock random sequence. This protects future fixture generation based on currently known allergy
fixtures; it does not revalidate earlier generated medication requests or coordinate independent
fixtures into a real clinical history.

## References

- https://hl7.org/fhir/R4/medicationrequest.html
- https://hl7.org/fhir/R4/dosage.html
- https://hl7.org/fhir/R4/datatypes.html#Timing

Synthetic test data only. Neither this conversion nor its automated tests certify clinical safety
or comprehensive FHIR conformance.
