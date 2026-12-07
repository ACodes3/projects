import type { Address } from './address.js';
import type { Contact } from './contact.js';

export const ADMINISTRATIVE_GENDERS = ['male', 'female', 'other', 'unknown'] as const;

export type AdministrativeGender = (typeof ADMINISTRATIVE_GENDERS)[number];

export interface Patient {
  id: string;
  givenName: string;
  familyName: string;
  birthDate: string;
  age: number;
  administrativeGender: AdministrativeGender;
  referenceDate: string;
  active: boolean;
  address?: Address;
  contact?: Contact;
  synthetic: true;
}

export interface PatientOptions {
  minAge?: number;
  maxAge?: number;
  administrativeGender?: AdministrativeGender;
  active?: boolean;
  includeAddress?: boolean;
  includeContact?: boolean;
}
