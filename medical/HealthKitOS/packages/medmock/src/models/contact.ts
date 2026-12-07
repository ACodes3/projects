export type ContactSystem = 'email' | 'phone';

export type ContactUse = 'home' | 'work' | 'mobile';

export interface ContactPoint {
  system: ContactSystem;
  value: string;
  use: ContactUse;
  synthetic: true;
}

export interface Contact {
  email: ContactPoint;
  phone: ContactPoint;
  synthetic: true;
}
