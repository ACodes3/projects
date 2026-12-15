import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalProfile, Locale } from '@healthkitos/medmock';
import { FHIR_CODE_SYSTEMS, mapVitalMeasurement, toFhirQuantity } from '../src/index.js';

describe('FHIR terminology integration with real MedMock generation', () => {
  it('preserves clinical values and source records across both locales and all profiles', () => {
    const locales: readonly Locale[] = ['en', 'sl'];
    const profiles: readonly ClinicalProfile[] = [
      'general',
      'healthy',
      'chronic-care',
      'acute-care',
    ];
    let measurementCount = 0;
    let resultCount = 0;
    let medicationCount = 0;

    for (const locale of locales) {
      for (const profile of profiles) {
        const mock = new MedMock({ seed: 42, locale, referenceDate: '2026-12-09' });
        const record = mock.clinicalPatient({ profile });
        assert.equal(validateClinicalPatient(record).valid, true);
        const before = JSON.stringify(record);

        for (const observation of record.observations) {
          const mapped = mapVitalMeasurement(observation);
          assert.equal(mapped.valueQuantity.value, observation.value);
          assert.equal(mapped.valueQuantity.unit, observation.unit);
          assert.equal(mapped.code.coding[1]?.code, observation.code);
          assert.equal(mapped.code.text, observation.display);
          assert.equal(mapped.valueQuantity.system, FHIR_CODE_SYSTEMS.ucum);
          measurementCount += 1;
        }

        for (const panel of record.laboratoryPanels) {
          for (const result of panel.results) {
            for (const value of [result.value, result.reference.low, result.reference.high]) {
              const quantity = toFhirQuantity(value, result.unit);
              assert.equal(quantity.value, value);
              assert.equal(quantity.unit, result.unit);
              assert.equal(quantity.system, FHIR_CODE_SYSTEMS.ucum);
            }
            resultCount += 1;
          }
        }

        for (const medication of record.medications) {
          const quantity = toFhirQuantity(medication.dose.amount, medication.dose.unit);
          assert.equal(quantity.value, medication.dose.amount);
          assert.equal(quantity.unit, medication.dose.unit);
          assert.equal(
            quantity.system,
            medication.dose.unit === 'puff' ? undefined : FHIR_CODE_SYSTEMS.ucum,
          );
          medicationCount += 1;
        }

        assert.equal(JSON.stringify(record), before);
      }
    }

    assert.ok(measurementCount > 0);
    assert.ok(resultCount > 0);
    assert.ok(medicationCount > 0);
  });

  it('reproduces terminology mapping results after generator reset', () => {
    const mock = new MedMock({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' });
    const first = mock.clinicalPatient().observations.map(mapVitalMeasurement);
    mock.reset();
    const second = mock.clinicalPatient().observations.map(mapVitalMeasurement);
    assert.ok(first.length > 0);
    assert.deepEqual(first, second);
  });
});
