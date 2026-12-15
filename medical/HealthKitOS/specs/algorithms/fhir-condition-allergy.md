# FHIR R4 Condition and AllergyIntolerance mapping

Version 1.0.0. Target: FHIR R4 (4.0.1).

## Source contract

Map existing MedMock Condition or ClinicalCondition and Allergy or ClinicalAllergy records.
The patient is supplied separately. Mapping is deterministic and does not change inputs or consume
randomness. Validate patient ownership, synthetic markers, source ID format, supported status and
calendar chronology. The onset must be on or after birth, recorded date must be on or after onset
and on or before the reference date. Resolution is required only for resolved records and must
fall between recorded date and reference date, inclusive. These are MedMock source rules, not
universal FHIR restrictions. Full catalog validation and encounter existence/ownership checks for
converted clinical datasets remain the responsibility of MedMock validation and dataset assembly.

## Condition

Preserve ID and business identifier, synthetic meta.tag, subject, internal diagnosis coding and
display. Use the HL7 condition-clinical system with the original active, inactive or resolved code.
Use onsetDateTime, recordedDate and (when present) abatementDateTime without adding a time of day.
When an encounter ID is supplied, construct a reference to that ID. Do not invent verificationStatus
or category. For ClinicalCondition, preserve severity as text, symptoms as text-only evidence codes,
and modeled course and phenotype in a note. These text values are not standardized clinical codes.

## AllergyIntolerance

Preserve ID, business identifier, synthetic meta.tag, patient reference, internal allergen code and
display, allergy/intolerance type, category, criticality and clinical status using the HL7
allergyintolerance-clinical system. Preserve onsetDateTime and recordedDate. For resolved records,
retain the exact source resolution date in note.text as `Modeled resolution date: YYYY-MM-DD.`;
R4 has no dedicated resolution-date element on AllergyIntolerance. This is narrative rather than
a structured interoperable resolution date. Do not use lastOccurrence as a substitute.

For ClinicalAllergy with nonempty reactions, emit one modeled reaction group with text-only
manifestation concepts in source order and the modeled mild/moderate/severe severity. The source
lists modeled manifestations, not separately timestamped exposures: do not infer reaction onset,
exposure route, verification status, recorder, or a separate event for each symptom. Ordinary fixture
Allergy records do not generate reaction elements. Medication/vaccine exclusion codes remain in the
original clinical record; they are not emitted as standardized contraindications or used for clinical
advice. This mapping is not a lossless round trip of the complete clinical source.

## Fixture generation

FhirFaker.condition(patient, options) and FhirFaker.allergyIntolerance(patient, options) delegate to
existing MedMock fixture methods. The condition option encounter is a FHIR Encounter previously
generated for that patient by the same generator, and is translated to its stored MedMock source.
Patient and encounter lookup uses local IDs in the current generator state. A reset clears both maps
and identity registration. The same seed and call sequence reproduce the same results. No new RNG
algorithm or external dependencies are introduced. Fixture output is not a coordinated medical history.

## References and validation scope

Both mappers accept relative (default) or synthetic absolute reference mode. Condition resources
resolve existing clinical encounter reasonReference targets when assembled alongside the corresponding
Patient and Encounter resources. The mappers construct references, not a complete dataset validator.
No FHIR profile conformance or official validator execution is claimed.

References:

- https://hl7.org/fhir/R4/condition.html
- https://hl7.org/fhir/R4/condition-definitions.html
- https://hl7.org/fhir/R4/allergyintolerance.html
- https://hl7.org/fhir/R4/allergyintolerance-definitions.html
