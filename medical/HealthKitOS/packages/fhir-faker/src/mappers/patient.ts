import { ageInYears } from '@healthkitos/core';
import { ADMINISTRATIVE_GENDERS } from '@healthkitos/medmock';
import type { Patient } from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createSyntheticMeta,
} from '../references/index.js';
import type { FhirPatient } from '../types/patient.js';

export function mapPatient(source: Patient): FhirPatient {
  if (
    source.synthetic !== true ||
    !/^PAT-[0-9A-F]{12}$/.test(source.id) ||
    typeof source.givenName !== 'string' ||
    source.givenName.trim().length === 0 ||
    typeof source.familyName !== 'string' ||
    source.familyName.trim().length === 0 ||
    typeof source.active !== 'boolean' ||
    !ADMINISTRATIVE_GENDERS.includes(source.administrativeGender) ||
    ageInYears(source.birthDate, source.referenceDate) !== source.age
  ) {
    throw new RangeError('Invalid synthetic patient.');
  }
  const identity = createFhirIdentity('Patient', source.id);
  const resource: FhirPatient = {
    ...identity,
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    active: source.active,
    name: [{ family: source.familyName, given: [source.givenName] }],
    gender: source.administrativeGender,
    birthDate: source.birthDate,
  };
  if (source.address !== undefined) {
    const address = source.address;
    if (address.synthetic !== true) {
      throw new RangeError('Expected a synthetic address.');
    }
    resource.address = [
      {
        line: [...address.line],
        city: address.city,
        postalCode: address.postalCode,
        country: address.countryCode,
      },
    ];
  }
  if (source.contact !== undefined) {
    const { email, phone } = source.contact;
    if (source.contact.synthetic !== true || email.synthetic !== true || phone.synthetic !== true) {
      throw new RangeError('Expected synthetic contact information.');
    }
    resource.telecom = [email, phone].map(({ system, value, use }) => ({ system, value, use }));
  }
  return resource;
}
