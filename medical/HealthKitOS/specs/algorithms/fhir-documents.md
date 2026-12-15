# FHIR R4 clinical documents

**Mapping version:** 1.0.0  
**FHIR release:** R4 (4.0.1)  
**Scope:** Existing MedMock SOAP clinical notes, converted deterministically to `DocumentReference`.

## Source and public contract

`mapClinicalNote(note, source, mode = 'relative')` converts an individual `ClinicalNote` using the
patient, encounter, condition, medication, vital observation, physical profile, laboratory,
procedure and immunization context from a MedMock clinical record. The selected note may be a
standalone partial note: all listed source references must be valid, but the note does not have
to list every event in the encounter.

`mapClinicalDocuments(source, mode = 'relative')` converts the complete `clinicalNotes` array in
source order and returns `{ resources, registry }`. This complete-record API expects one note per
encounter, consistent with MedMock's modeled clinical record. Encounter-local references to vital
observations, laboratory panels, procedures and immunizations must cover the encounter's source
records exactly. Duplicate note identities, duplicate encounter notes and missing notes are rejected.

Both APIs support relative and absolute reference modes. The registry from the complete-record API
contains DocumentReference identities and original note IDs only. The caller must assemble the
referenced Patient, Encounter, Condition, MedicationRequest, Observation, DiagnosticReport,
Procedure and Immunization resources using existing converters. Full dataset assembly and general
FHIR validation are separate stages.

## Mapping table

| Source                                          | R4 destination / policy                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `id`                                            | `DocumentReference.id`, HealthKitOS business `identifier`               |
| `synthetic`                                     | Existing synthetic resource tag                                         |
| Note version                                    | `status: current` (one current representation, no supersession history) |
| SOAP note type                                  | `type.text: SOAP clinical note`                                         |
| `patientId`                                     | `subject`                                                               |
| `encounterId`                                   | `context.encounter[0]`                                                  |
| `authoredAt`                                    | `content.attachment.creation` on both renditions                        |
| `authorRole`                                    | `description` and both attachment renditions                            |
| `subjective`, `objective`, `assessment`, `plan` | Both attachment renditions, preserving exact source text                |
| `conditionIds`                                  | `context.related` references to Condition                               |
| `medicationIds`                                 | `context.related` references to MedicationRequest                       |
| `observationIds`                                | Existing clinical Observation registry targets                          |
| `laboratoryPanelIds`                            | Existing clinical laboratory registry targets of type DiagnosticReport  |
| `procedureIds`                                  | `context.related` references to Procedure                               |
| `immunizationIds`                               | `context.related` references to Immunization                            |

## Attachments

Each resource has two equivalent document renditions, rather than two independent notes:

1. `text/plain; charset=utf-8`, a human-readable SOAP document with synthetic marker, source
   note/patient/encounter IDs, authored timestamp, author role, four ordered SOAP sections and
   the original six reference lists.
2. `application/json`, a lossless structured representation with `version: "1.0.0"` and `note`
   containing all fields in the current `ClinicalNote` contract, including original reference IDs.
   The JSON representation is a HealthKitOS document attachment, not itself a FHIR resource.

Each attachment has `data` (standard padded base64 of the UTF-8 bytes), `size` (decoded byte
count), `contentType`, `title` and `creation`. There is no external URL, network dependency or
additional Binary resource. The implementation uses standard ECMAScript encoding operations, not
Node-only runtime APIs or DOM types. JSON field order is fixed. Exact SOAP characters, Unicode,
line breaks, spacing and original IDs are preserved. The source is not mutated. The mapper does
not trim or rewrite valid note content; invalid Unicode that cannot be UTF-8 encoded is rejected.

Base64 is a transport encoding, not encryption. No cryptographic signature or authenticity claim
is made. Attachment hashes are optional and omitted. `DocumentReference.date` is not set because
there is no independently modeled reference-index creation time. `docStatus` is omitted because
the source does not establish a draft/signature/attestation lifecycle. The author role is not a
unique clinician identity: no Practitioner, PractitionerRole, Organization, custodian, authenticator,
attestation, certificate, or invented author reference is generated. A clinical document attachment
is not an R4 document Bundle or a Composition; those workflows are separate milestones.

## Reference and identity policy

Original source note IDs are valid logical IDs and are preserved, not rehashed. The context is
indexed once for the complete-record converter. The existing vital and laboratory mappers create
the source-to-target alias registries, so no alternate blood pressure or laboratory ID algorithm is
introduced. A single-note call prepares its context independently. Other source reference targets
retain their existing direct resource IDs; their full resource validation belongs to their own
mappers and the later assembled dataset validator.

Related links are emitted in this deterministic source-field order: conditions, medications,
observations, laboratory panels, procedures, immunizations. Input list order is preserved within
each field. After mapping, duplicate target references are collapsed in first-occurrence order.
For example, separate systolic and diastolic measurements map to one blood pressure Observation.
Both original source IDs remain in both attachment renditions. A laboratory source panel links to
its DiagnosticReport, not to an arbitrary analyte or Specimen. Empty related lists are omitted.

Patient and encounter ownership, synthetic markers, duplicate source identities, note ID and
role, nonblank SOAP sections, valid UTC timestamps, encounter date bounds and reference availability
are checked. Encounter-local vital, lab, procedure and immunization records must belong to the
same encounter. Conditions and medications may originate from earlier encounters, but must be
recorded/authored by the note's date. Vital measurement, lab report release, procedure performance
and vaccine administration timestamps must not exceed the authored timestamp. In particular,
a specimen collected earlier does not make an unreleased laboratory report available. Missing or
incorrectly typed targets and duplicate input reference IDs are rejected. This is a narrow source
conversion contract, not comprehensive validation of all clinical record content. Use MedMock's
`validateClinicalPatient` for source validation and the later FHIR validator for conformance checks.

## Verification

- 16 document unit tests and one clinical integration test with an explicit 60-second timeout.
- Both reference modes and exact structured SOAP round-trips across the standard 160-patient
  population (seeds 1–20, `en`/`sl`, all four clinical profiles).
- Additional smoke fixtures for ages 0, 4, 11 and 70 in both locales, including long clinical histories.
- Lossless text/JSON, Unicode, byte counts, both author roles, encounter coverage, duplicate source
  rejection, wrong encounter and future record rejection, report-release chronology, and source
  immutability.
- No new dependencies or changes to Core, MedMock, earlier mapping contracts or global test settings.

## Normative references

- [FHIR R4 DocumentReference](https://hl7.org/fhir/R4/documentreference.html)
- [FHIR R4 DocumentReference definitions](https://hl7.org/fhir/R4/documentreference-definitions.html)
- [FHIR R4 Attachment](https://hl7.org/fhir/R4/datatypes.html#Attachment)

HealthKitOS generates synthetic fixtures for software testing. No claim of official HL7 profile,
terminology or clinical conformance is made by this mapping specification.
