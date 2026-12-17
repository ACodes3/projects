import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import {
  FhirIdentityRegistry,
  mapPatient,
  mapEncounter,
  mapCondition,
  mapAllergyIntolerance,
  mapMedicationRequest,
  getUcumCode,
} from '../src/index.js';

describe('Clinical MedicationRequest integration', () => {
  it('preserves actual treatment instructions and resolves references across profiles and locales', () => {
    const frequencies = new Set<string>();
    const units = new Set<string>();
    let medications = 0;
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (let seed = 1; seed <= 20; seed += 1) {
          const source = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          assert.equal(validateClinicalPatient(source).valid, true);
          const before = JSON.stringify(source);
          const patient = mapPatient(source.patient);
          const encounters = source.encounters.map((entry) => mapEncounter(entry, source.patient));
          const conditions = source.conditions.map((entry) => mapCondition(entry, source.patient));
          const allergies = source.allergies.map((entry) =>
            mapAllergyIntolerance(entry, source.patient),
          );
          const requests = source.medications.map((entry) =>
            mapMedicationRequest(entry, source.patient),
          );
          const registry = new FhirIdentityRegistry();
          for (const resource of [
            patient,
            ...encounters,
            ...conditions,
            ...allergies,
            ...requests,
          ]) {
            registry.register(resource.resourceType, resource.id, [resource.id]);
          }
          for (const [index, medication] of source.medications.entries()) {
            const mapped = requests[index]!;
            const dosage = mapped.dosageInstruction?.[0];
            assert.ok(dosage);
            assert.equal(mapped.id, medication.id);
            assert.equal(mapped.status, medication.status);
            assert.equal(mapped.authoredOn, medication.authoredDate);
            assert.equal(mapped.medicationCodeableConcept.coding[0]?.code, medication.code);
            assert.equal(mapped.reasonCode?.[0]?.text, medication.indication);
            assert.equal(dosage.route.text, medication.dose.route);
            assert.equal(dosage.doseAndRate[0]?.doseQuantity.value, medication.dose.amount);
            assert.equal(dosage.doseAndRate[0]?.doseQuantity.unit, medication.dose.unit);
            assert.equal(
              dosage.doseAndRate[0]?.doseQuantity.code,
              getUcumCode(medication.dose.unit),
            );
            assert.equal(dosage.asNeededBoolean, medication.dose.frequency === 'as-needed');
            assert.equal(
              dosage.timing?.repeat.frequency,
              medication.dose.frequency === 'as-needed'
                ? undefined
                : medication.dose.frequency === 'once-daily'
                  ? 1
                  : 2,
            );
            assert.equal(
              dosage.timing?.repeat.boundsDuration?.value,
              medication.intendedDurationDays ?? undefined,
            );
            assert.equal(
              dosage.maxDosePerPeriod.numerator.value,
              medication.dose.amount * medication.dose.maxAdministrationsPerDay,
            );
            assert.ok(dosage.text.includes(medication.dose.formulation));
            assert.ok(dosage.text.includes(medication.dose.administration));
            if (medication.reviewDate !== null)
              assert.ok(mapped.note?.some((note) => note.text.includes(medication.reviewDate!)));
            if (medication.endDate !== undefined)
              assert.ok(mapped.note?.some((note) => note.text.includes(medication.endDate!)));
            for (const mode of ['relative', 'absolute'] as const) {
              const request = mapMedicationRequest(medication, source.patient, mode);
              assert.equal(registry.resolve(request.subject.reference)?.id, patient.id);
              assert.equal(
                registry.resolve(request.encounter!.reference)?.id,
                medication.encounterId,
              );
              assert.equal(
                registry.resolve(request.reasonReference![0]!.reference)?.id,
                medication.conditionId,
              );
            }
            for (const allergy of source.allergies) {
              assert.ok(!allergy.excludedMedicationCodes.some((code) => code === medication.code));
            }
            medications += 1;
            frequencies.add(medication.dose.frequency);
            units.add(medication.dose.unit);
          }
          assert.deepEqual(
            requests,
            source.medications.map((entry) => mapMedicationRequest(entry, source.patient)),
          );
          assert.equal(JSON.stringify(source), before);
        }
      }
    }
    assert.ok(medications > 0);
    assert.deepEqual([...frequencies].sort(), ['as-needed', 'once-daily', 'twice-daily']);
    assert.deepEqual([...units].sort(), ['mg', 'microgram', 'puff']);
  }, 30000);
});
