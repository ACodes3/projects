import { describe, expect, it } from 'vitest';

import { MedMock } from '../src/index.js';
import type { Locale } from '../src/index.js';

function createMock(locale: Locale = 'en', seed = 42): MedMock {
  return new MedMock({
    seed,
    locale,
    referenceDate: '2026-01-01',
  });
}

describe('MedMock address generation', () => {
  it('generates a synthetic address', () => {
    const address = createMock().address();

    expect(address.line).toHaveLength(1);
    expect(address.city.length).toBeGreaterThan(0);
    expect(address.postalCode).toBe('TEST-0000');
    expect(address.synthetic).toBe(true);
  });

  it('generates English locale addresses', () => {
    const address = createMock('en').address();

    expect(address.country).toBe('United Kingdom');
    expect(address.countryCode).toBe('GB');
    expect(address.line[0]).toMatch(/^\d+ /);
  });

  it('generates Slovenian locale addresses', () => {
    const address = createMock('sl').address();

    expect(address.country).toBe('Slovenija');
    expect(address.countryCode).toBe('SI');
    expect(address.line[0]).toMatch(/ \d+$/);
  });

  it('generates reproducible address sequences', () => {
    const first = createMock();
    const second = createMock();

    for (let i = 0; i < 100; i++) {
      expect(first.address()).toEqual(second.address());
    }
  });

  it('restores address generation after reset', () => {
    const mock = createMock();
    const first = mock.address();

    mock.address();
    mock.reset();

    expect(mock.address()).toEqual(first);
  });

  it('omits patient addresses by default', () => {
    const patient = createMock().patient();

    expect(patient).not.toHaveProperty('address');
  });

  it('includes an address when requested', () => {
    const patient = createMock().patient({
      includeAddress: true,
    });

    expect(patient.address).toBeDefined();
    expect(patient.address?.synthetic).toBe(true);
    expect(patient.address?.countryCode).toBe('GB');
  });

  it('supports localized patient addresses', () => {
    const patient = createMock('sl').patient({
      includeAddress: true,
    });

    expect(patient.address?.countryCode).toBe('SI');
  });

  it('supports addresses throughout a patient batch', () => {
    const patients = createMock().patients(100, {
      includeAddress: true,
    });

    for (const patient of patients) {
      expect(patient.address).toBeDefined();
      expect(patient.address?.synthetic).toBe(true);
    }
  });

  it('preserves randomness when addresses are disabled', () => {
    const first = createMock();
    const second = createMock();

    expect(
      first.patients(100, {
        includeAddress: false,
      }),
    ).toEqual(second.patients(100));
  });

  it('rejects invalid address options without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    expect(() =>
      first.patient({
        includeAddress: 'true' as unknown as boolean,
      }),
    ).toThrow(TypeError);

    expect(first.patient()).toEqual(second.patient());
  });

  it('uses non-deliverable placeholder postal codes', () => {
    for (const locale of ['en', 'sl'] as const) {
      const mock = createMock(locale);

      for (let i = 0; i < 100; i++) {
        expect(mock.address().postalCode).toBe('TEST-0000');
      }
    }
  });
});
