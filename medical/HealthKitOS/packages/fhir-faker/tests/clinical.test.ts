import { assert, describe, it } from 'vitest';
import { MedMock } from '@healthkitos/medmock';
import {
  FhirFaker,
  FhirIdentityRegistry,
  convertClinicalPatient,
  convertClinicalPopulation,
  FHIR_SYNTHETIC_BASE,
  MAX_CLINICAL_POPULATION_SIZE,
  mapClinicalObservations,
  mapClinicalLaboratories,
  mapClinicalHistory,
  mapClinicalInterventions,
  mapClinicalDocuments,
} from '../src/index.js';
import type { FhirClinicalPatientResult, FhirReferenceMode } from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
const fixture = () => new MedMock(options).clinicalPatient();
const snapshot = (result: FhirClinicalPatientResult) => ({
  resources: result.resources,
  coverage: result.coverage,
  timeline: result.timeline,
  identities: result.registry.entries(),
  aliases: result.registry.sourceEntries(),
});

function freeze(value: unknown): void {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

describe('Clinical assembly and source coverage', () => {
  it('assembles all twelve resource types and every top-level source record', () => {
    const source = new MedMock({ ...options, seed: 2 }).clinicalPatient();
    const result = convertClinicalPatient(source);
    assert.equal(result.patient.id, source.patient.id);
    assert.equal(result.resources[0], result.patient);
    assert.equal(result.source, source);
    assert.equal(result.synthetic, true);
    assert.equal(result.registry.size, result.resources.length);
    assert.equal(new Set(result.resources.map((resource) => resource.resourceType)).size, 12);
    const expected = [
      source.patient,
      ...source.encounters,
      ...source.conditions,
      ...source.allergies,
      ...source.medications,
      ...source.observations,
      ...source.laboratoryPanels,
      ...source.procedures,
      ...source.immunizations,
      ...source.clinicalNotes,
      source.physicalProfile,
      source.familyHistory,
      source.socialHistory,
      source.timeline,
    ];
    assert.deepEqual(
      result.coverage.map((entry) => entry.sourceId),
      expected.map((entry) => entry.id),
    );
    assert.equal(
      result.coverage.filter((entry) => entry.disposition === 'timeline-metadata').length,
      1,
    );
    for (const entry of result.coverage) {
      assert.deepEqual(
        entry.targets.map((link) => result.registry.resolve(link.reference)),
        result.registry.targets(entry.sourceId),
      );
    }
  });

  it('preserves all local aliases rather than creating a resource-ID-only registry', () => {
    const source = fixture();
    const result = convertClinicalPatient(source);
    const groups = [
      mapClinicalObservations(source),
      mapClinicalLaboratories(source),
      mapClinicalHistory(source),
      mapClinicalInterventions(source),
      mapClinicalDocuments(source),
    ];
    for (const group of groups) {
      for (const [id, targets] of group.registry.sourceEntries())
        assert.deepEqual(result.registry.targets(id), targets);
    }
    const panel = source.laboratoryPanels[0];
    assert.ok(panel);
    assert.equal(result.registry.targets(panel.id).length, panel.results.length + 2);
    assert.equal(
      result.registry.referenceForSource(panel.id, 'DiagnosticReport').reference,
      `DiagnosticReport/${panel.id}`,
    );
    assert.throws(() => result.registry.referenceForSource(panel.id), RangeError);
  });

  it('preserves both pressure source IDs and all measurement set targets', () => {
    const source = fixture();
    const result = convertClinicalPatient(source);
    const systolic = source.observations.find((entry) => entry.code === 'HK-OBS-002');
    assert.ok(systolic);
    const diastolic = source.observations.find(
      (entry) =>
        entry.code === 'HK-OBS-003' && entry.measurementSetId === systolic.measurementSetId,
    );
    assert.ok(diastolic);
    assert.deepEqual(
      result.registry.referenceForSource(systolic.id),
      result.registry.referenceForSource(diastolic.id),
    );
    assert.equal(result.registry.targets(systolic.measurementSetId).length, 8);
  });

  it('preserves timeline ordering with event-specific physical and report targets', () => {
    const source = fixture();
    const result = convertClinicalPatient(source);
    assert.deepEqual(
      result.timeline.map((event) => ({
        date: event.date,
        kind: event.kind,
        recordId: event.recordId,
        ...(event.encounterId === undefined ? {} : { encounterId: event.encounterId }),
      })),
      source.timeline.events,
    );
    for (const event of result.timeline) {
      if (event.kind === 'physical-profile') {
        assert.equal(event.targets.length, 3);
        for (const link of event.targets) {
          const resource = result.resources.find(
            (entry) => `${entry.resourceType}/${entry.id}` === link.reference,
          );
          assert.ok(resource?.resourceType === 'Observation');
          assert.equal(resource.effectiveDateTime.slice(0, 10), event.date);
        }
      }
      if (event.kind === 'laboratory-panel' || event.kind === 'laboratory-reported') {
        assert.deepEqual(event.targets, [
          { type: 'DiagnosticReport', reference: `DiagnosticReport/${event.recordId}` },
        ]);
      }
    }
  });

  it('records an empty family history without inventing a target', () => {
    const source = fixture();
    source.familyHistory.entries = [];
    const result = convertClinicalPatient(source);
    assert.deepEqual(
      result.coverage.find((entry) => entry.sourceId === source.familyHistory.id),
      {
        collection: 'familyHistory',
        sourceId: source.familyHistory.id,
        targets: [],
        disposition: 'empty-family-history',
      },
    );
    assert.equal(
      result.resources.some((entry) => entry.resourceType === 'FamilyMemberHistory'),
      false,
    );
    assert.deepEqual(result.timeline.find((event) => event.kind === 'family-history')?.targets, []);
  });

  it('does not mutate even a deeply frozen source and repeats deterministically', () => {
    const source = fixture();
    const before = JSON.stringify(source);
    freeze(source);
    assert.deepEqual(
      snapshot(convertClinicalPatient(source)),
      snapshot(convertClinicalPatient(source)),
    );
    assert.equal(JSON.stringify(source), before);
  });

  it('supports both modes with stable identities', () => {
    const source = fixture();
    const relative = convertClinicalPatient(source);
    const absolute = convertClinicalPatient(source, { referenceMode: 'absolute' });
    assert.deepEqual(relative.registry.entries(), absolute.registry.entries());
    assert.deepEqual(relative.registry.sourceEntries(), absolute.registry.sourceEntries());
    for (const entry of absolute.coverage)
      for (const link of entry.targets)
        assert.ok(link.reference.startsWith(`${FHIR_SYNTHETIC_BASE}/`));
    assert.deepEqual(
      relative.coverage.map((entry) =>
        entry.targets.map((link) => relative.registry.resolve(link.reference)),
      ),
      absolute.coverage.map((entry) =>
        entry.targets.map((link) => absolute.registry.resolve(link.reference)),
      ),
    );
  });

  it('rejects invalid source ownership, missing records and unsupported modes', () => {
    const source = fixture();
    const encounter = source.encounters[0];
    assert.ok(encounter);
    assert.throws(
      () =>
        convertClinicalPatient({
          ...source,
          encounters: [
            { ...encounter, patientId: 'PAT-000000000000' },
            ...source.encounters.slice(1),
          ],
        }),
      RangeError,
    );
    assert.throws(() => convertClinicalPatient({ ...source, clinicalNotes: [] }), RangeError);
    assert.throws(
      () => convertClinicalPatient(source, { referenceMode: 'invalid' as FhirReferenceMode }),
      RangeError,
    );
  });

  it('exposes source-entry snapshots without exposing mutable registry internals', () => {
    const registry = new FhirIdentityRegistry();
    registry.register('Patient', 'p1', ['original']);
    registry.register('Observation', 'o1', ['original', 'other']);
    const entries = registry.sourceEntries();
    assert.deepEqual(entries, [
      ['original', registry.entries()],
      ['other', [registry.entries()[1]]],
    ]);
    const first = entries[0];
    assert.ok(first);
    const mutableSnapshot = first[1] as unknown[];
    mutableSnapshot.pop();
    assert.equal(registry.targets('original').length, 2);
  });
});

describe('Clinical population and factory APIs', () => {
  it('generates the same source as MedMock with the same seed and options', () => {
    const faker = new FhirFaker(options);
    const source = new MedMock(options).clinicalPatient({
      profile: 'healthy',
      minAge: 4,
      maxAge: 4,
    });
    const result = faker.clinicalPatient({
      profile: 'healthy',
      minAge: 4,
      maxAge: 4,
      referenceMode: 'absolute',
    });
    assert.deepEqual(result.source, source);
    assert.deepEqual(
      snapshot(result),
      snapshot(convertClinicalPatient(source, { referenceMode: 'absolute' })),
    );
  });

  it('generates an ordered population from the same advancing seed stream', () => {
    const faker = new FhirFaker(options);
    const mock = new MedMock(options);
    const expected = Array.from({ length: 4 }, () =>
      mock.clinicalPatient({ profile: 'chronic-care' }),
    );
    const population = faker.clinicalPopulation(4, { profile: 'chronic-care' });
    assert.deepEqual(
      population.patients.map((entry) => entry.source),
      expected,
    );
    assert.deepEqual(
      population.resources,
      population.patients.flatMap((entry) => entry.resources),
    );
    assert.equal(population.registry.size, population.resources.length);
    for (const patient of population.patients)
      for (const [id, targets] of patient.registry.sourceEntries())
        assert.deepEqual(population.registry.targets(id), targets);
  });

  it('resets the full generation stream including clinical and fixture calls', () => {
    const faker = new FhirFaker(options);
    const first = faker.patient();
    const population = faker.clinicalPopulation(2, { referenceMode: 'absolute' });
    const last = faker.patient();
    faker.reset();
    assert.deepEqual(faker.patient(), first);
    const repeated = faker.clinicalPopulation(2, { referenceMode: 'absolute' });
    assert.deepEqual(repeated.patients.map(snapshot), population.patients.map(snapshot));
    assert.deepEqual(faker.patient(), last);
  });

  it('converts an existing population and rejects duplicate source records', () => {
    const mock = new MedMock(options);
    const sources = [mock.clinicalPatient(), mock.clinicalPatient()];
    const converted = convertClinicalPopulation(sources, { referenceMode: 'absolute' });
    assert.equal(converted.patients.length, 2);
    assert.equal(converted.registry.size, converted.resources.length);
    const first = sources[0];
    assert.ok(first);
    assert.throws(() => convertClinicalPopulation([first, first]), RangeError);
    assert.throws(
      () =>
        convertClinicalPopulation([
          first,
          new MedMock({ ...options, locale: 'en' }).clinicalPatient(),
        ]),
      RangeError,
    );
  });

  it('accepts empty populations without consuming randomness and rejects invalid sizes', () => {
    const faker = new FhirFaker(options);
    assert.equal(faker.clinicalPopulation(0).registry.size, 0);
    assert.deepEqual(convertClinicalPopulation([]).resources, []);
    for (const count of [-1, 0.5, Infinity, NaN, MAX_CLINICAL_POPULATION_SIZE + 1])
      assert.throws(() => faker.clinicalPopulation(count), RangeError);
    assert.throws(
      () => faker.clinicalPopulation(0, { referenceMode: 'invalid' as FhirReferenceMode }),
      RangeError,
    );
    assert.deepEqual(faker.clinicalPatient().source, fixture());
  });

  it('keeps clinical graph registries separate from independent fixture ownership', () => {
    const faker = new FhirFaker(options);
    const result = faker.clinicalPatient();
    assert.throws(() => faker.encounter(result.patient), RangeError);
    const independent = faker.patient();
    assert.ok(faker.encounter(independent));
    assert.equal(result.registry.targets(independent.id).length, 0);
  });
});
