import { describe, expect, it } from 'vitest';

import { MedMock, SUPPORTED_LOCALES } from '../src/index.js';

import type { Locale } from '../src/index.js';

import en from '../src/locales/en.json';
import sl from '../src/locales/sl.json';

describe('MedMock localization', () => {
  it('exposes supported locales', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'sl']);
  });

  it('uses English as the default locale', () => {
    const first = new MedMock({
      seed: 42,
      referenceDate: '2026-01-01',
    });

    const second = new MedMock({
      seed: 42,
      locale: 'en',
      referenceDate: '2026-01-01',
    });

    expect(first.patients(100)).toEqual(second.patients(100));
  });

  it('generates English names from the English dataset', () => {
    const mock = new MedMock({
      seed: 42,
      locale: 'en',
      referenceDate: '2026-01-01',
    });

    for (const patient of mock.patients(100)) {
      expect(en.givenNames).toContain(patient.givenName);
      expect(en.familyNames).toContain(patient.familyName);
    }
  });

  it('generates Slovenian names from the Slovenian dataset', () => {
    const mock = new MedMock({
      seed: 42,
      locale: 'sl',
      referenceDate: '2026-01-01',
    });

    for (const patient of mock.patients(100)) {
      expect(sl.givenNames).toContain(patient.givenName);
      expect(sl.familyNames).toContain(patient.familyName);
    }
  });

  it('generates reproducible localized datasets', () => {
    const first = new MedMock({
      seed: 42,
      locale: 'sl',
      referenceDate: '2026-01-01',
    });

    const second = new MedMock({
      seed: 42,
      locale: 'sl',
      referenceDate: '2026-01-01',
    });

    expect(first.patients(100)).toEqual(second.patients(100));

    first.reset();
    second.reset();

    expect(first.patient()).toEqual(second.patient());
  });

  it('rejects unsupported locales', () => {
    expect(
      () =>
        new MedMock({
          seed: 42,
          locale: 'unsupported' as Locale,
          referenceDate: '2026-01-01',
        }),
    ).toThrow(RangeError);
  });
});
