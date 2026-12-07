import { describe, expect, it } from 'vitest';

import { MedMock } from '../src/index.js';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    locale: 'en',
    referenceDate: '2026-01-01',
  });
}

describe('MedMock contact generation', () => {
  it('generates synthetic contact information', () => {
    const contact = createMock().contact();

    expect(contact.synthetic).toBe(true);
    expect(contact.email.synthetic).toBe(true);
    expect(contact.phone.synthetic).toBe(true);
  });

  it('uses a reserved invalid email domain', () => {
    const contact = createMock().contact();

    expect(contact.email.value).toMatch(/^user-[0-9a-f]{12}@healthkitos\.invalid$/);
  });

  it('generates non-dialable phone placeholders', () => {
    const contact = createMock().contact();

    expect(contact.phone.value).toMatch(/^TEST-PHONE-\d{6}$/);
  });

  it('assigns the correct contact systems and uses', () => {
    const contact = createMock().contact();

    expect(contact.email.system).toBe('email');
    expect(contact.email.use).toBe('home');
    expect(contact.phone.system).toBe('phone');
    expect(contact.phone.use).toBe('mobile');
  });

  it('generates reproducible contact sequences', () => {
    const first = createMock();
    const second = createMock();

    for (let i = 0; i < 100; i++) {
      expect(first.contact()).toEqual(second.contact());
    }
  });

  it('restores contact generation after reset', () => {
    const mock = createMock();
    const first = mock.contact();

    mock.contact();
    mock.reset();

    expect(mock.contact()).toEqual(first);
  });

  it('omits contact information by default', () => {
    const patient = createMock().patient();

    expect(patient).not.toHaveProperty('contact');
  });

  it('includes contact information when requested', () => {
    const patient = createMock().patient({
      includeContact: true,
    });

    expect(patient.contact).toBeDefined();
    expect(patient.contact?.synthetic).toBe(true);
  });

  it('supports addresses and contact information together', () => {
    const patient = createMock().patient({
      includeAddress: true,
      includeContact: true,
    });

    expect(patient.address).toBeDefined();
    expect(patient.contact).toBeDefined();
  });

  it('supports contact information throughout a batch', () => {
    const patients = createMock().patients(100, {
      includeContact: true,
    });

    for (const patient of patients) {
      expect(patient.contact).toBeDefined();
      expect(patient.contact?.synthetic).toBe(true);
    }
  });

  it('preserves randomness when contact generation is disabled', () => {
    const first = createMock();
    const second = createMock();

    expect(
      first.patients(100, {
        includeContact: false,
      }),
    ).toEqual(second.patients(100));
  });

  it('rejects invalid contact options without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    expect(() =>
      first.patient({
        includeContact: 'true' as unknown as boolean,
      }),
    ).toThrow(TypeError);

    expect(first.patient()).toEqual(second.patient());
  });
});
