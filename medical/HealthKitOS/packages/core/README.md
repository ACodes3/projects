# @healthkitos/core

Shared foundational utilities for the HealthKitOS ecosystem.

## Features

- Deterministic pseudorandom number generation
- Seeded generation
- Unbiased integer range mapping
- Random array selection
- Probability-based boolean generation
- Reproducible sequences
- Zero runtime dependencies

## Usage

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

random.next();
random.integer(18, 100);
random.pick(['A', 'B', 'C']);
random.boolean(0.75);

random.reset();
```

## Random Number Generation

The generator uses the Mulberry32 algorithm with
unsigned 32-bit seeds.

The same seed and sequence of method calls produce
the same output.

## Synthetic Identifiers

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

random.uuid();
random.identifier('PAT');
random.identifier('ENC', 16);
random.identifier('OBS');
```

Identifiers are deterministic and suitable for
synthetic healthcare records and reproducible tests.

Global uniqueness and cryptographic security
are not guaranteed.

## Date Utilities

```typescript
import { RandomGenerator, addDays, daysBetween, ageInYears, isValidDate } from '@healthkitos/core';

const random = new RandomGenerator(42);

const birthday = random.birthDate(18, 65, '2026-01-01');

const admission = random.date('2025-01-01', '2025-12-31');

const discharge = addDays(admission, 5);

const hospitalStay = daysBetween(admission, discharge);

const age = ageInYears(birthday, '2026-01-01');

isValidDate(birthday);
```

Date generation is deterministic and uses UTC.

Birth date generation requires an explicit
reference date. The library never implicitly
uses the current system time.

## Security

The random generator is not cryptographically secure.
Do not use it for authentication, encryption, security
tokens, or real patient identifiers.

## Status

Early development. Not yet published to npm.

## License

MIT
