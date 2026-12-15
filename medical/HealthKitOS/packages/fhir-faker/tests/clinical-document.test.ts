import { assert, describe, it } from 'vitest';
import { Buffer } from 'node:buffer';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalProfile, GeneratedClinicalPatientRecord } from '@healthkitos/medmock';
import {
  FhirIdentityRegistry,
  FHIR_SYNTHETIC_BASE,
  mapPatient,
  mapEncounter,
  mapCondition,
  mapMedicationRequest,
  mapClinicalObservations,
  mapClinicalLaboratories,
  mapClinicalInterventions,
  mapClinicalDocuments,
} from '../src/index.js';
import type { FhirReferenceMode } from '../src/index.js';

function verify(source: GeneratedClinicalPatientRecord, mode: FhirReferenceMode): number {
  const vitals = mapClinicalObservations(source, mode);
  const labs = mapClinicalLaboratories(source, mode);
  const interventions = mapClinicalInterventions(source, mode);
  const documents = mapClinicalDocuments(source, mode);
  const all = [
    mapPatient(source.patient),
    ...source.encounters.map((entry) => mapEncounter(entry, source.patient, mode)),
    ...source.conditions.map((entry) => mapCondition(entry, source.patient, mode)),
    ...source.medications.map((entry) => mapMedicationRequest(entry, source.patient, mode)),
    ...vitals.resources,
    ...labs.resources,
    ...interventions.resources,
    ...documents.resources,
  ];
  const registry = new FhirIdentityRegistry();
  for (const resource of all) registry.register(resource.resourceType, resource.id);
  const prefix = mode === 'absolute' ? `${FHIR_SYNTHETIC_BASE}/` : '';
  assert.equal(documents.resources.length, source.clinicalNotes.length);
  assert.equal(documents.registry.size, documents.resources.length);
  let references = 0;
  source.clinicalNotes.forEach((note, index) => {
    const document = documents.resources[index];
    assert.ok(document);
    assert.equal(document.id, note.id);
    const expected = [
      ...note.conditionIds.map((id) => `${prefix}Condition/${id}`),
      ...note.medicationIds.map((id) => `${prefix}MedicationRequest/${id}`),
      ...note.observationIds.map(
        (id) => vitals.registry.referenceForSource(id, 'Observation', mode).reference,
      ),
      ...note.laboratoryPanelIds.map(
        (id) => labs.registry.referenceForSource(id, 'DiagnosticReport', mode).reference,
      ),
      ...note.procedureIds.map((id) => `${prefix}Procedure/${id}`),
      ...note.immunizationIds.map((id) => `${prefix}Immunization/${id}`),
    ];
    assert.deepEqual(document.context.related?.map((link) => link.reference) ?? [], [
      ...new Set(expected),
    ]);
    for (const link of [
      document.subject,
      ...document.context.encounter,
      ...(document.context.related ?? []),
    ]) {
      const target = registry.resolve(link.reference);
      assert.ok(target);
      assert.equal(target.resourceType, link.type);
      references++;
    }
    assert.equal(
      documents.registry.referenceForSource(note.id, 'DocumentReference', mode).reference,
      `${prefix}DocumentReference/${note.id}`,
    );
    const attachment = document.content[1]?.attachment;
    assert.ok(attachment);
    const bytes = Buffer.from(attachment.data, 'base64');
    assert.equal(bytes.length, attachment.size);
    assert.deepEqual(JSON.parse(bytes.toString('utf8')).note, note);
  });
  assert.deepEqual(mapClinicalDocuments(source, mode).resources, documents.resources);
  return references;
}

describe('Clinical document integration', () => {
  it('preserves every SOAP note and resolves every related resource across profiles and locales', () => {
    const profiles: ClinicalProfile[] = ['general', 'healthy', 'chronic-care', 'acute-care'];
    let documents = 0;
    let references = 0;
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of profiles) {
        for (let seed = 1; seed <= 20; seed++) {
          const source = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          assert.equal(validateClinicalPatient(source).valid, true);
          const before = JSON.stringify(source);
          references += verify(source, 'relative');
          references += verify(source, 'absolute');
          assert.equal(JSON.stringify(source), before);
          documents += source.clinicalNotes.length;
        }
      }
    }
    assert.equal(documents, 1474);
    assert.ok(references > documents * 2);
  }, 60000);
});
