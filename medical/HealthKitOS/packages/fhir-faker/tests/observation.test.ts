import { assert, describe, it } from 'vitest';
import { MedMock } from '@healthkitos/medmock';
import {
  FhirFaker,
  FHIR_CODE_SYSTEMS,
  FHIR_SYNTHETIC_BASE,
  deriveFhirId,
  mapObservation,
  mapBloodPressure,
  mapClinicalObservations,
} from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
function clinical() {
  return new MedMock(options).clinicalPatient();
}
function pair() {
  const record = clinical();
  const systolic = record.observations.find((v) => v.code === 'HK-OBS-002');
  const diastolic = record.observations.find((v) => v.code === 'HK-OBS-003');
  assert.ok(systolic && diastolic);
  return { record, systolic, diastolic };
}

describe('FHIR Observation mapping', () => {
  it('preserves independent vital-sign codes, values, statuses and date precision', () => {
    const mock = new MedMock(options);
    const patient = mock.patient();
    const codes = [
      'HK-OBS-001',
      'HK-OBS-004',
      'HK-OBS-005',
      'HK-OBS-006',
      'HK-OBS-007',
      'HK-OBS-008',
    ];
    const loinc = ['8867-4', '8310-5', '2708-6', '9279-1', '29463-7', '8302-2'];
    for (const [index, code] of codes.entries()) {
      for (const status of ['preliminary', 'final', 'amended'] as const) {
        const source = mock.observation(patient, { code, status });
        const result = mapObservation(source, patient);
        assert.equal(result.id, source.id);
        assert.equal(result.status, status);
        assert.equal(result.code.coding[0]?.code, loinc[index]);
        assert.equal(result.code.coding[1]?.code, code);
        assert.equal(result.valueQuantity?.value, source.value);
        assert.equal(result.valueQuantity?.system, FHIR_CODE_SYSTEMS.ucum);
        assert.equal(result.effectiveDateTime, source.effectiveDate);
      }
    }
  });
  it('preserves generic laboratory codes without inventing a specimen or method', () => {
    const mock = new MedMock(options);
    const patient = mock.patient();
    const source = mock.observation(patient, { code: 'HK-OBS-009' });
    const result = mapObservation(source, patient);
    assert.equal(result.category[0]?.coding[0]?.code, 'laboratory');
    assert.equal(result.code.coding.length, 1);
    assert.equal(result.code.coding[0]?.code, source.code);
    assert.equal(result.valueQuantity?.code, 'mmol/L');
    assert.equal(Object.hasOwn(result, 'specimen'), false);
    assert.equal(Object.hasOwn(result, 'method'), false);
  });
  it('maps independent pressure readings to a panel with an unknown missing component', () => {
    const mock = new MedMock(options);
    const patient = mock.patient();
    for (const code of ['HK-OBS-002', 'HK-OBS-003']) {
      const source = mock.observation(patient, { code });
      const result = mapObservation(source, patient);
      assert.equal(result.id, source.id);
      assert.equal(result.code.coding[0]?.code, '85354-9');
      assert.equal(result.valueQuantity, undefined);
      assert.equal(result.component?.length, 2);
      assert.deepEqual(
        result.component?.map((v) => v.code.coding[0]?.code),
        ['8480-6', '8462-4'],
      );
      assert.equal(
        result.component?.find((v) => v.valueQuantity !== undefined)?.valueQuantity?.value,
        source.value,
      );
      assert.equal(
        result.component?.find((v) => v.dataAbsentReason !== undefined)?.dataAbsentReason?.coding[0]
          ?.code,
        'unknown',
      );
    }
  });
  it('merges clinical pressure pairs with both source IDs and a stable derived identity', () => {
    const { record, systolic, diastolic } = pair();
    const result = mapBloodPressure(systolic, diastolic, record.patient, 'absolute');
    assert.equal(result.id, deriveFhirId('bp', systolic.measurementSetId));
    assert.deepEqual(
      result.identifier.map((v) => v.value),
      [systolic.id, diastolic.id],
    );
    assert.deepEqual(
      result.component?.map((v) => v.valueQuantity?.value),
      [systolic.value, diastolic.value],
    );
    assert.equal(result.valueQuantity, undefined);
    assert.equal(result.effectiveDateTime, systolic.measuredAt);
    assert.equal(
      result.encounter?.reference,
      `${FHIR_SYNTHETIC_BASE}/Encounter/${systolic.encounterId}`,
    );
    assert.equal(result.subject.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${record.patient.id}`);
    assert.throws(() => mapObservation(systolic, record.patient), RangeError);
  });
  it('rejects mismatched, duplicate, reversed and incorrectly ordered pressure pairs', () => {
    const { record, systolic, diastolic } = pair();
    const map = (a: typeof systolic, b: typeof diastolic) => mapBloodPressure(a, b, record.patient);
    assert.throws(() => map(diastolic, systolic), RangeError);
    assert.throws(() => map(systolic, { ...diastolic, id: systolic.id }), RangeError);
    assert.throws(
      () => map(systolic, { ...diastolic, measurementSetId: 'VSET-000000000001' }),
      RangeError,
    );
    assert.throws(
      () => map(systolic, { ...diastolic, encounterId: 'ENC-000000000001' }),
      RangeError,
    );
    assert.throws(
      () => map(systolic, { ...diastolic, measuredAt: diastolic.measuredAt.replace('08:', '09:') }),
      RangeError,
    );
    assert.throws(() => map(systolic, { ...diastolic, value: systolic.value }), RangeError);
    assert.throws(() => map(systolic, { ...diastolic, status: 'amended' }), RangeError);
  });
  it('rejects malformed source dates, timestamps, units, ownership and values', () => {
    const { record, systolic, diastolic } = pair();
    const map = (source: typeof diastolic) => mapBloodPressure(systolic, source, record.patient);
    assert.throws(() => map({ ...diastolic, patientId: 'PAT-000000000001' }), RangeError);
    assert.throws(() => map({ ...diastolic, unit: 'kg' }), RangeError);
    assert.throws(() => map({ ...diastolic, value: NaN }), RangeError);
    assert.throws(() => map({ ...diastolic, value: -1 }), RangeError);
    const mock = new MedMock(options);
    const patient = mock.patient();
    const source = mock.observation(patient, { code: 'HK-OBS-001' });
    assert.throws(
      () => mapObservation({ ...source, effectiveDate: '2026-02-30' }, patient),
      RangeError,
    );
    assert.throws(
      () => mapObservation({ ...source, effectiveDate: '2026-12-10' }, patient),
      RangeError,
    );
    assert.throws(() => mapObservation({ ...source, category: 'laboratory' }, patient), RangeError);
    const bad = {
      ...systolic,
      code: 'HK-OBS-001' as const,
      unit: 'bpm',
      measuredAt: `${systolic.effectiveDate}T25:00:00.000Z`,
    };
    assert.throws(() => mapObservation(bad, record.patient), RangeError);
  });
  it('rejects missing pressure components, duplicate source IDs and incomplete sets', () => {
    const record = clinical();
    assert.throws(
      () => mapClinicalObservations({ ...record, observations: record.observations.slice(1) }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalObservations({
          ...record,
          observations: record.observations.filter((v) => v.code !== 'HK-OBS-003'),
        }),
      RangeError,
    );
    const first = record.observations[0];
    assert.ok(first);
    assert.throws(
      () => mapClinicalObservations({ ...record, observations: [...record.observations, first] }),
      RangeError,
    );
    assert.throws(() => mapClinicalObservations({ ...record, encounters: [] }), RangeError);
    assert.throws(
      () =>
        mapClinicalObservations({
          ...record,
          encounters: [...record.encounters, ...record.encounters],
        }),
      RangeError,
    );
  });
  it('reuses measured height, weight and BMI and rejects inconsistent snapshots', () => {
    const record = clinical();
    const { resources, registry } = mapClinicalObservations(record);
    assert.equal(
      resources.length,
      record.observations.length -
        record.observations.filter((v) => v.code === 'HK-OBS-002').length,
    );
    assert.equal(
      registry.targets(record.physicalProfile.id).length,
      record.physicalProfile.snapshots.length * 3,
    );
    const broken = structuredClone(record);
    const snapshot = broken.physicalProfile.snapshots[0];
    assert.ok(snapshot);
    snapshot.weightKg += 1;
    assert.throws(() => mapClinicalObservations(broken), RangeError);
    assert.throws(
      () =>
        mapClinicalObservations({
          ...record,
          physicalProfile: { ...record.physicalProfile, snapshots: [] },
        }),
      RangeError,
    );
  });
});

describe('FhirFaker Observation generation', () => {
  it('generates independent observations with patient and encounter ownership', () => {
    const faker = new FhirFaker(options);
    const patient = faker.patient();
    const encounter = faker.encounter(patient, { status: 'finished' });
    const result = faker.observation(patient, { encounter, code: 'HK-OBS-001', value: 80 });
    assert.equal(result.valueQuantity?.value, 80);
    assert.equal(result.encounter?.reference, `Encounter/${encounter.id}`);
    assert.equal(result.subject.reference, `Patient/${patient.id}`);
    assert.throws(() => faker.observation(faker.patient(), { encounter }), RangeError);
    assert.throws(
      () => faker.observation(patient, { encounter: { ...encounter, id: 'ENC-000000000001' } }),
      RangeError,
    );
  });
  it('repeats exact observations after reset and rejects old unregistered patients', () => {
    const faker = new FhirFaker(options);
    function generate() {
      const patient = faker.patient();
      const encounter = faker.encounter(patient);
      return { patient, encounter, observation: faker.observation(patient, { encounter }) };
    }
    const first = generate();
    faker.reset();
    assert.throws(() => faker.observation(first.patient), RangeError);
    assert.deepEqual(generate(), first);
  });
});
