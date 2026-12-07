export type CountryCode = 'GB' | 'SI';

export interface Address {
  line: string[];
  city: string;
  postalCode: string;
  country: string;
  countryCode: CountryCode;
  synthetic: true;
}
