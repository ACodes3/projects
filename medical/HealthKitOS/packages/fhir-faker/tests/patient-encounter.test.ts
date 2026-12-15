import { assert, describe, it } from 'vitest';
import {
  MedMock,
  ADMINISTRATIVE_GENDERS,
  ENCOUNTER_TYPES,
  ENCOUNTER_STATUSES,
} from '@healthkitos/medmock';
import {
  FhirFaker,
  FhirIdentityRegistry,
  createFhirFullUrl,
  createSyntheticMeta,
  FHIR_ENCOUNTER_CLASS_SYSTEM,
  HEALTHKITOS_IDENTIFIER_SYSTEM,
  mapPatient,
  mapEncounter,
} from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
const patientOptions = { includeAddress: true, includeContact: true } as const;

function fixture() {
  const mock = new MedMock(options);
  const patient = mock.patient(patientOptions);
  return { mock, patient };
}

describe('FHIR Patient mapping', () => {
  it('preserves actual demographics and identifiers', () => {
    const { patient } = fixture();
    const result = mapPatient(patient);
    assert.equal(result.resourceType, 'Patient');
    assert.equal(result.id, patient.id);
    assert.deepEqual(result.identifier, [
      { system: HEALTHKITOS_IDENTIFIER_SYSTEM, value: patient.id },
    ]);
    assert.deepEqual(result.name, [{ given: [patient.givenName], family: patient.familyName }]);
    assert.equal(result.gender, patient.administrativeGender);
    assert.equal(result.active, patient.active);
    assert.equal(result.birthDate, patient.birthDate);
    assert.deepEqual(result.meta, createSyntheticMeta());
    assert.equal(Object.hasOwn(result, 'age'), false);
    assert.equal(Object.hasOwn(result, 'referenceDate'), false);
    assert.equal(Object.hasOwn(result, 'synthetic'), false);
  });

  it('maps synthetic addresses and telecom without inventing fields', () => {
    const { patient } = fixture();
    if (patient.address === undefined || patient.contact === undefined) {
      throw new Error('Missing fixture address or contact.');
    }
    const result = mapPatient(patient);
    assert.deepEqual(result.address, [
      {
        line: patient.address.line,
        city: patient.address.city,
        postalCode: patient.address.postalCode,
        country: patient.address.countryCode,
      },
    ]);
    assert.deepEqual(
      result.telecom,
      [patient.contact.email, patient.contact.phone].map(({ system, value, use }) => ({
        system,
        value,
        use,
      })),
    );
    assert.notEqual(result.address?.[0]?.line, patient.address.line);
  });

  it('omits absent optional fields', () => {
    const result = mapPatient(new MedMock(options).patient());
    assert.equal(Object.hasOwn(result, 'address'), false);
    assert.equal(Object.hasOwn(result, 'telecom'), false);
  });

  it('supports all four administrative genders and inactive records', () => {
    for (const administrativeGender of ADMINISTRATIVE_GENDERS) {
      const source = new MedMock(options).patient({ administrativeGender, active: false });
      const result = mapPatient(source);
      assert.equal(result.gender, administrativeGender);
      assert.equal(result.active, false);
    }
  });

  it('rejects inconsistent age, invalid birth dates and source identities', () => {
    const { patient } = fixture();
    assert.throws(() => mapPatient({ ...patient, age: patient.age + 1 }), RangeError);
    assert.throws(() => mapPatient({ ...patient, birthDate: '2026-02-30' }), RangeError);
    assert.throws(() => mapPatient({ ...patient, id: 'bad_id' }), RangeError);
  });
});

describe('FHIR Encounter mapping', () => {
  it('maps all encounter classes and statuses', () => {
    const classes = { outpatient: 'AMB', inpatient: 'IMP', emergency: 'EMER' } as const;
    for (const type of ENCOUNTER_TYPES) {
      for (const status of ENCOUNTER_STATUSES) {
        const { mock, patient } = fixture();
        const source = mock.encounter(patient, { type, status });
        const result = mapEncounter(source, patient);
        assert.equal(result.resourceType, 'Encounter');
        assert.equal(result.id, source.id);
        assert.equal(result.status, status);
        assert.deepEqual(result.class, {
          system: FHIR_ENCOUNTER_CLASS_SYSTEM,
          code: classes[type],
        });
        assert.deepEqual(result.identifier, [
          { system: HEALTHKITOS_IDENTIFIER_SYSTEM, value: source.id },
        ]);
        assert.deepEqual(result.meta, createSyntheticMeta());
        assert.deepEqual(
          result.period,
          source.endDate === undefined
            ? { start: source.startDate }
            : { start: source.startDate, end: source.endDate },
        );
        assert.equal(Object.hasOwn(result, 'reasonCode'), false);
        assert.equal(Object.hasOwn(result, 'reasonReference'), false);
      }
    }
  });

  it('creates resolvable relative and absolute patient references', () => {
    const { mock, patient } = fixture();
    const source = mock.encounter(patient);
    const registry = new FhirIdentityRegistry();
    const identity = registry.register('Patient', patient.id, [patient.id]);
    assert.deepEqual(mapEncounter(source, patient).subject, {
      reference: `Patient/${patient.id}`,
      type: 'Patient',
    });
    assert.equal(registry.resolve(mapEncounter(source, patient).subject.reference), identity);
    const absolute = mapEncounter(source, patient, 'absolute').subject;
    assert.equal(absolute.reference, createFhirFullUrl(identity));
    assert.equal(registry.resolve(absolute.reference), identity);
  });

  it('rejects incorrect patient ownership and invalid encounter identity', () => {
    const { mock, patient } = fixture();
    const source = mock.encounter(patient);
    const other = mock.patient();
    assert.throws(() => mapEncounter(source, other), RangeError);
    assert.throws(() => mapEncounter({ ...source, id: 'bad_id' }, patient), RangeError);
  });

  it('rejects invalid chronology and unsupported status date combinations', () => {
    const { mock, patient } = fixture();
    const source = mock.encounter(patient, { status: 'finished' });
    const { endDate: omitted, ...withoutEnd } = source;
    assert.ok(omitted !== undefined);
    assert.throws(() => mapEncounter(withoutEnd, patient), RangeError);
    assert.throws(() => mapEncounter({ ...source, startDate: '2026-02-30' }, patient), RangeError);
    assert.throws(() => mapEncounter({ ...source, endDate: '9999-12-31' }, patient), RangeError);
    assert.throws(() => mapEncounter({ ...source, status: 'in-progress' }, patient), RangeError);
    assert.throws(
      () =>
        mapEncounter(
          { ...withoutEnd, status: 'planned', startDate: patient.referenceDate },
          patient,
        ),
      RangeError,
    );
  });
});

describe('FHIR Faker fixture API', () => {
  it('uses the existing MedMock fixture sequence', () => {
    const faker = new FhirFaker(options);
    const mock = new MedMock(options);
    const source = mock.patient(patientOptions);
    const patient = faker.patient(patientOptions);
    assert.deepEqual(patient, mapPatient(source));
    const encounterOptions = { type: 'inpatient', status: 'finished' } as const;
    assert.deepEqual(
      faker.encounter(patient, encounterOptions),
      mapEncounter(mock.encounter(source, encounterOptions), source),
    );
  });

  it('reproduces output across instances and reset', () => {
    const generate = (faker: FhirFaker) => {
      const patient = faker.patient(patientOptions);
      return { patient, encounter: faker.encounter(patient) };
    };
    const first = new FhirFaker(options);
    const result = generate(first);
    assert.deepEqual(result, generate(new FhirFaker(options)));
    first.reset();
    assert.deepEqual(result, generate(first));
  });

  it('rejects unknown patients and clears identities on reset', () => {
    const faker = new FhirFaker(options);
    const other = new FhirFaker({ ...options, seed: 43 }).patient();
    assert.throws(() => faker.encounter(other), RangeError);
    const patient = faker.patient();
    assert.throws(() => faker.encounter({ ...patient, birthDate: '2000-01-01' }), RangeError);
    faker.reset();
    assert.throws(() => faker.encounter(patient), RangeError);
  });

  it('does not consume random state for unknown patient references', () => {
    const faker = new FhirFaker(options);
    const other = new FhirFaker({ ...options, seed: 43 }).patient();
    assert.throws(() => faker.encounter(other), RangeError);
    assert.deepEqual(faker.patient(), new FhirFaker(options).patient());
  });
});
