import type { RandomGenerator } from '@healthkitos/core';

import type { Contact } from '../models/contact.js';

export function generateContact(random: RandomGenerator): Contact {
  const emailId = random.identifier('USER').toLowerCase();

  const phoneId = random.integer(0, 999999).toString().padStart(6, '0');

  return {
    email: {
      system: 'email',
      value: `${emailId}@healthkitos.invalid`,
      use: 'home',
      synthetic: true,
    },
    phone: {
      system: 'phone',
      value: `TEST-PHONE-${phoneId}`,
      use: 'mobile',
      synthetic: true,
    },
    synthetic: true,
  };
}
