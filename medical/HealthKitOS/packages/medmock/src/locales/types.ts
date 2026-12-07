import type { CountryCode } from '../models/address.js';

export type Locale = 'en' | 'sl';

export interface AddressDataset {
  readonly streetNames: readonly string[];
  readonly cities: readonly string[];
  readonly postalCode: string;
  readonly country: string;
  readonly countryCode: CountryCode;
  readonly houseNumberPosition: 'before' | 'after';
}

export interface LocaleDataset {
  readonly givenNames: readonly string[];
  readonly familyNames: readonly string[];
  readonly address: AddressDataset;
}
