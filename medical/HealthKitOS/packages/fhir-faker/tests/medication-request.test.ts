import { assert, describe, it } from 'vitest';
import { MedMock, MEDICATION_STATUSES } from '@healthkitos/medmock';
import { FhirFaker, FHIR_SYNTHETIC_BASE, mapMedicationRequest } from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;

function fixture() {
  const mock = new MedMock(options);
  return { mock, patient: mock.patient() };
}

function clinicalFixture() {
  const source = new MedMock(options).clinicalPatient();
  return { source, medication: source.medications[0]! };
}

describe('MedicationRequest mapping', () => {
  it('preserves every basic status and does not invent a prescription dose', () => {
    const { mock, patient } = fixture();
    for (const status of MEDICATION_STATUSES) {
      const source = mock.medication(patient, { status });
      const mapped = mapMedicationRequest(source, patient);
      assert.equal(mapped.id, source.id);
      assert.equal(mapped.identifier[0]?.value, source.id);
      assert.equal(mapped.status, status);
      assert.equal(mapped.intent, 'order');
      assert.equal(mapped.medicationCodeableConcept.coding[0]?.code, source.code);
      assert.equal(mapped.subject.reference, `Patient/${patient.id}`);
      assert.equal(mapped.authoredOn, source.authoredDate);
      assert.equal(Object.hasOwn(mapped, 'dosageInstruction'), false);
      assert.equal(Object.hasOwn(mapped, 'dispenseRequest'), false);
      assert.equal(Object.hasOwn(mapped, 'requester'), false);
      assert.equal(
        mapped.note?.some((note) => note.text.includes(source.endDate ?? 'never-present')) ?? false,
        source.endDate !== undefined,
      );
    }
  });

  it('preserves encounter and condition references in absolute mode', () => {
    const { mock, patient } = fixture();
    const encounter = mock.encounter(patient, { status: 'finished' });
    const condition = mock.condition(patient, { encounter });
    const source = mock.medication(patient, { encounter, condition });
    const mapped = mapMedicationRequest(source, patient, 'absolute');
    assert.equal(mapped.subject.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${patient.id}`);
    assert.equal(mapped.encounter?.reference, `${FHIR_SYNTHETIC_BASE}/Encounter/${encounter.id}`);
    assert.equal(
      mapped.reasonReference?.[0]?.reference,
      `${FHIR_SYNTHETIC_BASE}/Condition/${condition.id}`,
    );
  });

  it('rejects invalid patient ownership, status chronology and dates', () => {
    const { mock, patient } = fixture();
    const source = mock.medication(patient, { status: 'active' });
    assert.throws(
      () => mapMedicationRequest({ ...source, patientId: 'PAT-000000000000' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapMedicationRequest({ ...source, authoredDate: '2026-02-30' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapMedicationRequest({ ...source, authoredDate: '2027-01-01' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapMedicationRequest({ ...source, status: 'completed' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapMedicationRequest({ ...source, endDate: source.authoredDate }, patient),
      RangeError,
    );
    assert.throws(
      () => mapMedicationRequest({ ...source, encounterId: 'bad' }, patient),
      RangeError,
    );
  });

  it('preserves scheduled clinical dosage, original instruction and daily maximum', () => {
    const { source, medication } = clinicalFixture();
    const mapped = mapMedicationRequest(medication, source.patient);
    const dose = mapped.dosageInstruction?.[0];
    assert.ok(dose);
    assert.equal(dose.doseAndRate[0]?.doseQuantity.value, medication.dose.amount);
    assert.equal(dose.doseAndRate[0]?.doseQuantity.unit, medication.dose.unit);
    assert.equal(dose.route.text, medication.dose.route);
    assert.ok(dose.text.includes(medication.dose.administration));
    assert.ok(dose.text.includes(medication.dose.formulation));
    assert.equal(
      dose.maxDosePerPeriod.numerator.value,
      medication.dose.amount * medication.dose.maxAdministrationsPerDay,
    );
    assert.equal(dose.maxDosePerPeriod.denominator.code, 'd');
    assert.equal(dose.timing?.repeat.frequency, 1);
    assert.equal(dose.asNeededBoolean, false);
    assert.equal(mapped.reasonCode?.[0]?.text, medication.indication);
  });

  it('preserves PRN dosing without inventing fixed administration times', () => {
    const source = new MedMock({ ...options, seed: 3 }).clinicalPatient();
    const medication = source.medications.find((entry) => entry.dose.unit === 'puff')!;
    assert.ok(medication);
    const dosage = mapMedicationRequest(medication, source.patient).dosageInstruction?.[0];
    assert.ok(dosage);
    assert.equal(dosage.asNeededBoolean, true);
    assert.equal(dosage.timing, undefined);
    assert.equal(dosage.doseAndRate[0]?.doseQuantity.code, undefined);
    assert.equal(
      dosage.maxDosePerPeriod.numerator.value,
      medication.dose.amount * medication.dose.maxAdministrationsPerDay,
    );
  });

  it('rejects invalid modeled dosage and review dates', () => {
    const { source, medication } = clinicalFixture();
    assert.throws(
      () =>
        mapMedicationRequest(
          { ...medication, dose: { ...medication.dose, amount: 0 } },
          source.patient,
        ),
      RangeError,
    );
    assert.throws(
      () =>
        mapMedicationRequest(
          { ...medication, dose: { ...medication.dose, amount: NaN } },
          source.patient,
        ),
      RangeError,
    );
    assert.throws(
      () =>
        mapMedicationRequest(
          { ...medication, dose: { ...medication.dose, maxAdministrationsPerDay: 0 } },
          source.patient,
        ),
      RangeError,
    );
    assert.throws(
      () => mapMedicationRequest({ ...medication, intendedDurationDays: -1 }, source.patient),
      RangeError,
    );
    assert.throws(
      () =>
        mapMedicationRequest(
          { ...medication, reviewDate: medication.authoredDate },
          source.patient,
        ),
      RangeError,
    );
  });
});

describe('FhirFaker medication fixtures', () => {
  it('generates linked independent medication requests and resets deterministically', () => {
    const faker = new FhirFaker(options);
    function generate() {
      const patient = faker.patient();
      const encounter = faker.encounter(patient, { status: 'finished' });
      const condition = faker.condition(patient, { encounter });
      const medication = faker.medicationRequest(patient, {
        encounter,
        condition,
        code: 'HK-MED-001',
      });
      assert.equal(medication.encounter?.reference, `Encounter/${encounter.id}`);
      assert.equal(medication.reasonReference?.[0]?.reference, `Condition/${condition.id}`);
      return [patient, encounter, condition, medication];
    }
    const first = generate();
    faker.reset();
    assert.deepEqual(generate(), first);
  });

  it('honors all known active allergy exclusions even when the explicit list is empty', () => {
    const faker = new FhirFaker(options);
    const patient = faker.patient();
    const allergy = faker.allergyIntolerance(patient, {
      code: 'HK-ALG-001',
      clinicalStatus: 'active',
    });
    assert.throws(() => faker.medicationRequest(patient, { code: 'HK-MED-004' }), RangeError);
    assert.throws(
      () => faker.medicationRequest(patient, { code: 'HK-MED-004', allergies: [] }),
      RangeError,
    );
    assert.throws(
      () => faker.medicationRequest(patient, { code: 'HK-MED-004', allergies: [allergy] }),
      RangeError,
    );
    assert.equal(
      faker.medicationRequest(patient, { code: 'HK-MED-001' }).medicationCodeableConcept.coding[0]
        ?.code,
      'HK-MED-001',
    );
  });

  it('rejects foreign encounter, condition and allergy identities', () => {
    const faker = new FhirFaker(options);
    const first = faker.patient();
    const second = faker.patient();
    const encounter = faker.encounter(first, { status: 'finished' });
    const condition = faker.condition(first, { encounter });
    const allergy = faker.allergyIntolerance(first);
    assert.throws(() => faker.medicationRequest(second, { encounter }), RangeError);
    assert.throws(() => faker.medicationRequest(second, { condition }), RangeError);
    assert.throws(() => faker.medicationRequest(second, { allergies: [allergy] }), RangeError);
    faker.reset();
    assert.throws(() => faker.medicationRequest(first), RangeError);
  });

  it('clears known allergies on reset and does not apply allergies from a different patient', () => {
    const faker = new FhirFaker(options);
    const first = faker.patient();
    faker.allergyIntolerance(first, { code: 'HK-ALG-001', clinicalStatus: 'active' });
    const second = faker.patient();
    assert.equal(
      faker.medicationRequest(second, { code: 'HK-MED-004' }).medicationCodeableConcept.coding[0]
        ?.code,
      'HK-MED-004',
    );
    faker.reset();
    const repeated = faker.patient();
    assert.equal(
      faker.medicationRequest(repeated, { code: 'HK-MED-004' }).medicationCodeableConcept.coding[0]
        ?.code,
      'HK-MED-004',
    );
  });
});
