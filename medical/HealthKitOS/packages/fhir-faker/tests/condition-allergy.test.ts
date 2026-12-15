import { assert, describe, it } from 'vitest';
import {
  MedMock,
  CONDITION_STATUSES,
  ALLERGY_STATUSES,
  ALLERGY_CRITICALITIES,
} from '@healthkitos/medmock';
import {
  FhirFaker,
  mapCondition,
  mapAllergyIntolerance,
  FHIR_CONDITION_CLINICAL_SYSTEM,
  FHIR_ALLERGY_CLINICAL_SYSTEM,
  HEALTHKITOS_CODE_SYSTEMS,
  FHIR_SYNTHETIC_BASE,
} from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;

function fixture() {
  const mock = new MedMock(options);
  const patient = mock.patient();
  return { mock, patient };
}

describe('Condition and AllergyIntolerance mapping', () => {
  it('preserves condition codes, statuses and dates', () => {
    const { mock, patient } = fixture();
    for (const clinicalStatus of CONDITION_STATUSES) {
      const source = mock.condition(patient, { clinicalStatus });
      const mapped = mapCondition(source, patient);
      assert.equal(mapped.id, source.id);
      assert.equal(mapped.identifier[0]?.value, source.id);
      assert.deepEqual(mapped.clinicalStatus.coding, [
        { system: FHIR_CONDITION_CLINICAL_SYSTEM, code: clinicalStatus },
      ]);
      assert.deepEqual(mapped.code.coding, [
        {
          system: HEALTHKITOS_CODE_SYSTEMS['healthkitos-condition'],
          code: source.code,
          display: source.display,
        },
      ]);
      assert.equal(mapped.onsetDateTime, source.onsetDate);
      assert.equal(mapped.recordedDate, source.recordedDate);
      assert.equal(mapped.abatementDateTime, source.resolvedDate);
      assert.equal(Object.hasOwn(mapped, 'verificationStatus'), false);
      assert.equal(Object.hasOwn(mapped, 'severity'), false);
    }
  });

  it('preserves linked encounter and absolute references', () => {
    const { mock, patient } = fixture();
    const encounter = mock.encounter(patient, { status: 'finished' });
    const source = mock.condition(patient, { encounter });
    const mapped = mapCondition(source, patient, 'absolute');
    assert.equal(mapped.subject.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${patient.id}`);
    assert.equal(mapped.encounter?.reference, `${FHIR_SYNTHETIC_BASE}/Encounter/${encounter.id}`);
  });

  it('rejects invalid condition chronology and ownership', () => {
    const { mock, patient } = fixture();
    const source = mock.condition(patient);
    assert.throws(
      () => mapCondition({ ...source, patientId: 'PAT-000000000000' }, patient),
      RangeError,
    );
    assert.throws(() => mapCondition({ ...source, onsetDate: '2026-02-30' }, patient), RangeError);
    assert.throws(
      () => mapCondition({ ...source, recordedDate: '2027-01-01' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapCondition({ ...source, clinicalStatus: 'resolved' }, patient),
      RangeError,
    );
  });

  it('maps all allergy statuses and criticalities without inventing reactions', () => {
    const { mock, patient } = fixture();
    for (const clinicalStatus of ALLERGY_STATUSES) {
      for (const criticality of ALLERGY_CRITICALITIES) {
        const source = mock.allergy(patient, { clinicalStatus, criticality });
        const mapped = mapAllergyIntolerance(source, patient);
        assert.equal(mapped.id, source.id);
        assert.deepEqual(mapped.clinicalStatus.coding, [
          { system: FHIR_ALLERGY_CLINICAL_SYSTEM, code: clinicalStatus },
        ]);
        assert.equal(
          mapped.code.coding[0]?.system,
          HEALTHKITOS_CODE_SYSTEMS['healthkitos-allergy'],
        );
        assert.equal(mapped.code.coding[0]?.code, source.code);
        assert.equal(mapped.criticality, criticality);
        assert.equal(mapped.onsetDateTime, source.onsetDate);
        assert.equal(mapped.recordedDate, source.recordedDate);
        assert.equal(
          mapped.note?.[0]?.text,
          source.resolvedDate === undefined
            ? undefined
            : `Modeled resolution date: ${source.resolvedDate}.`,
        );
        assert.equal(Object.hasOwn(mapped, 'reaction'), false);
        assert.equal(Object.hasOwn(mapped, 'verificationStatus'), false);
      }
    }
  });

  it('preserves intolerance and food category', () => {
    const { mock, patient } = fixture();
    const source = mock.allergy(patient, { code: 'HK-ALG-006' });
    const mapped = mapAllergyIntolerance(source, patient, 'absolute');
    assert.equal(mapped.type, 'intolerance');
    assert.deepEqual(mapped.category, ['food']);
    assert.equal(mapped.patient.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${patient.id}`);
  });

  it('rejects invalid allergy chronology and ownership', () => {
    const { mock, patient } = fixture();
    const source = mock.allergy(patient, { clinicalStatus: 'active' });
    assert.throws(
      () => mapAllergyIntolerance({ ...source, patientId: 'PAT-000000000000' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapAllergyIntolerance({ ...source, resolvedDate: source.recordedDate }, patient),
      RangeError,
    );
    assert.throws(
      () => mapAllergyIntolerance({ ...source, onsetDate: '0001-01-01' }, patient),
      RangeError,
    );
  });
});

describe('FHIR Faker condition and allergy fixtures', () => {
  it('uses the existing MedMock sequence and preserves encounter linkage', () => {
    const faker = new FhirFaker(options);
    const patient = faker.patient();
    const encounter = faker.encounter(patient, { status: 'finished' });
    const condition = faker.condition(patient, { encounter });
    const allergy = faker.allergyIntolerance(patient);
    const mock = new MedMock(options);
    const sourcePatient = mock.patient();
    const sourceEncounter = mock.encounter(sourcePatient, { status: 'finished' });
    assert.deepEqual(
      condition,
      mapCondition(mock.condition(sourcePatient, { encounter: sourceEncounter }), sourcePatient),
    );
    assert.deepEqual(allergy, mapAllergyIntolerance(mock.allergy(sourcePatient), sourcePatient));
  });

  it('rejects encounters belonging to another patient before generation', () => {
    const faker = new FhirFaker(options);
    const first = faker.patient();
    const second = faker.patient();
    const encounter = faker.encounter(first, { status: 'finished' });
    assert.throws(() => faker.condition(second, { encounter }), RangeError);
    assert.throws(
      () => faker.condition(first, { encounter: { ...encounter, id: 'ENC-000000000000' } }),
      RangeError,
    );
  });

  it('clears stored references on reset and reproduces the same fixtures', () => {
    const faker = new FhirFaker(options);
    const patient = faker.patient();
    const encounter = faker.encounter(patient, { status: 'finished' });
    const condition = faker.condition(patient, { encounter });
    const allergy = faker.allergyIntolerance(patient);
    faker.reset();
    assert.throws(() => faker.condition(patient), RangeError);
    assert.throws(() => faker.allergyIntolerance(patient), RangeError);
    const repeated = faker.patient();
    assert.throws(() => faker.condition(repeated, { encounter }), RangeError);
    const repeatedEncounter = faker.encounter(repeated, { status: 'finished' });
    assert.deepEqual(faker.condition(repeated, { encounter: repeatedEncounter }), condition);
    assert.deepEqual(faker.allergyIntolerance(repeated), allergy);
  });
});
