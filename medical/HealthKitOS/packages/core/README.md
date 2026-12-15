# @healthkitos/core

Shared foundational utilities for the HealthKitOS ecosystem.

## Overview

HealthKitOS Core provides deterministic pseudorandom number
generation, synthetic identifier generation and calendar
utilities for healthcare software development and testing.

It serves as the foundational package for HealthKitOS,
including the MedMock synthetic healthcare data generator.

The package provides reusable, domain-independent utilities
without introducing medical terminology, clinical generation
rules or healthcare-specific data models.

All random generation is deterministic and operates without
external services, network access or implicit dependencies
on the current system time.

## Features

### Random Number Generation

- Deterministic pseudorandom number generation
- Mulberry32 algorithm
- Unsigned 32-bit seeds
- Unsigned 32-bit integer generation
- Floating-point number generation
- Unbiased integer range mapping
- Inclusive integer range boundaries
- Random array selection
- Probability-based boolean generation
- Reproducible sequences
- Resettable random generator state

### Synthetic Identifiers

- Deterministic UUID version 4 generation
- Configurable identifier prefixes
- Configurable hexadecimal suffix lengths
- Automatic uppercase identifier normalization
- Reproducible synthetic identifiers

### Calendar Utilities

- Strict calendar date validation
- Deterministic random date generation
- Deterministic random UTC timestamp generation
- Configurable date ranges
- Age-based birth date generation
- Calendar day arithmetic
- Epoch day conversion
- Calendar age calculation
- Calendar year subtraction
- Leap-year handling
- UTC timestamp validation and conversion
- Explicit calendar boundaries
- Timezone-independent calendar operations

### Developer Features

- TypeScript support
- ECMAScript module support
- Zero runtime dependencies
- Offline operation
- Language-independent algorithm specifications
- Shared deterministic reference test vectors
- Automated unit and boundary tests

## Development Setup

### Requirements

- Node.js 22 or newer
- pnpm

HealthKitOS Core is currently a private workspace package.

It is not yet published to the public npm registry.

From the HealthKitOS repository root:

```sh
pnpm install
pnpm build
pnpm test
```

Run the complete workspace verification pipeline:

```sh
pnpm check
```

Additional development commands:

```sh
pnpm lint
pnpm typecheck
pnpm format
pnpm format:check
```

Core has no runtime dependencies.

## Quick Start

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

console.log(random.nextUint32());
console.log(random.next());
console.log(random.integer(18, 100));
console.log(random.pick(['A', 'B', 'C']));
console.log(random.boolean(0.75));

console.log(random.uuid());
console.log(random.identifier('PAT'));

console.log(random.birthDate(18, 65, '2026-01-01'));

random.reset();
```

The seed determines the initial internal random generator
state.

Repeating the same sequence of method calls with the same
seed produces the same results within a compatible
implementation version.

### Running Directly from the Repository

After building the workspace, the compiled package can
be imported directly from the repository root.

```sh
node --input-type=module -e "import { RandomGenerator } from './packages/core/dist/index.js'; const random = new RandomGenerator(42); console.log(random.nextUint32()); console.log(random.identifier('PAT'));"
```

This example does not require the package to be published
to a package registry.

## Public API Reference

### RandomGenerator

The public `RandomGenerator` class provides deterministic
random generation and synthetic identifier utilities.

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);
```

| Method                                     | Return type | Description                                                          |
| ------------------------------------------ | ----------- | -------------------------------------------------------------------- |
| `nextUint32()`                             | `number`    | Generate an unsigned 32-bit integer                                  |
| `next()`                                   | `number`    | Generate a floating-point number in the interval [0, 1)              |
| `integer(min, max)`                        | `number`    | Generate an integer within an inclusive range                        |
| `pick<T>(items)`                           | `T`         | Select an element from a non-empty array                             |
| `boolean(probability?)`                    | `boolean`   | Generate a boolean using a specified probability                     |
| `uuid()`                                   | `string`    | Generate a deterministic version 4 UUID                              |
| `identifier(prefix, length?)`              | `string`    | Generate a prefixed hexadecimal identifier                           |
| `date(start, end)`                         | `string`    | Generate a calendar date within an inclusive range                   |
| `dateTime(start, end)`                     | `string`    | Generate a UTC timestamp within an inclusive range                   |
| `birthDate(minAge, maxAge, referenceDate)` | `string`    | Generate a birth date using an explicit age range and reference date |
| `reset()`                                  | `void`      | Restore the initial random generator state                           |

### Calendar Functions

Calendar utilities are exported independently of
`RandomGenerator`.

```typescript
import {
  MILLISECONDS_PER_DAY,
  isValidDate,
  toEpochDay,
  fromEpochDay,
  addDays,
  daysBetween,
  ageInYears,
  subtractYears,
  toUtcTimestamp,
} from '@healthkitos/core';
```

| Export                                 | Return type or value | Description                                                |
| -------------------------------------- | -------------------- | ---------------------------------------------------------- |
| `MILLISECONDS_PER_DAY`                 | `86400000`           | Number of milliseconds in a UTC calendar day               |
| `isValidDate(value)`                   | `boolean`            | Validate a calendar date                                   |
| `toEpochDay(value)`                    | `number`             | Convert a calendar date to an epoch day                    |
| `fromEpochDay(day)`                    | `string`             | Convert an epoch day to a calendar date                    |
| `addDays(value, days)`                 | `string`             | Add or subtract calendar days                              |
| `daysBetween(start, end)`              | `number`             | Calculate the signed difference between two calendar dates |
| `ageInYears(birthDate, referenceDate)` | `number`             | Calculate age in completed calendar years                  |
| `subtractYears(value, years)`          | `string`             | Subtract calendar years with leap-day adjustment           |
| `toUtcTimestamp(value)`                | `number`             | Validate and convert a UTC timestamp to epoch milliseconds |

Calendar utilities do not consume random values or
modify random generator state.

## Random Number Generation

### Mulberry32 Algorithm

The generator uses the Mulberry32 algorithm with unsigned
32-bit seeds and deterministic 32-bit arithmetic.

The implementation is designed to support reproducible
generation across compatible HealthKitOS implementations.

The same seed and sequence of method calls produce the
same output.

Mulberry32 is a non-cryptographic pseudorandom number
generator.

It is suitable for synthetic data generation, reproducible
tests and deterministic simulations within its limitations.

### Constructor

```typescript
const random = new RandomGenerator(42);
```

Constructor signature:

```typescript
constructor(seed: number)
```

Supported seeds are integers within the unsigned
32-bit range.

| Property            | Value        |
| ------------------- | ------------ |
| Minimum seed        | `0`          |
| Maximum seed        | `4294967295` |
| Seed type           | Integer      |
| Default seed        | None         |
| Internal state size | 32 bits      |

Invalid seeds throw a `RangeError`.

Invalid seed examples include:

- Negative numbers
- Fractional numbers
- Numbers greater than 4,294,967,295
- `NaN`
- `Infinity`
- `-Infinity`

A seed must be supplied explicitly.

The generator does not automatically obtain a seed from
the current system time or operating system randomness.

### Unsigned 32-Bit Integers

```typescript
const random = new RandomGenerator(42);

const value = random.nextUint32();

console.log(value);
```

Method signature:

```typescript
nextUint32(): number
```

The returned integer is within the inclusive range
from 0 to 4,294,967,295.

Each call advances the internal random generator state.

This method provides the underlying random values used
by the higher-level generation methods.

### Floating-Point Numbers

```typescript
const random = new RandomGenerator(42);

const value = random.next();

console.log(value);
```

Method signature:

```typescript
next(): number
```

The returned number is greater than or equal to zero
and strictly less than one.

The value is calculated from an unsigned 32-bit random
integer:

```text
value = nextUint32() / 4294967296
```

The method does not return one.

Each call advances the internal random generator state.

### Integer Range Generation

```typescript
const random = new RandomGenerator(42);

const age = random.integer(18, 100);
const count = random.integer(0, 10);
const offset = random.integer(-10, 10);

console.log(age);
console.log(count);
console.log(offset);
```

Method signature:

```typescript
integer(min: number, max: number): number
```

Both boundaries are inclusive.

The method supports positive numbers, negative numbers
and ranges containing zero.

Requirements:

- Both boundaries must be safe integers.
- The minimum must not exceed the maximum.
- The range must contain no more than 4,294,967,296
  possible integer values.

Invalid ranges throw a `RangeError`.

The maximum permitted number of possible values is
calculated using:

```text
range = max - min + 1
```

The method uses rejection sampling to avoid modulo bias
when mapping unsigned 32-bit random values into the
requested integer range.

Rejection sampling may consume multiple underlying
random values during a single call.

Equal minimum and maximum values are supported.

```typescript
const value = random.integer(42, 42);

console.log(value);

// 42
```

Even a single-value integer range advances the random
generator state.

### Random Array Selection

```typescript
const random = new RandomGenerator(42);

const selected = random.pick(['outpatient', 'inpatient', 'emergency']);

console.log(selected);
```

Method signature:

```typescript
pick<T>(items: readonly T[]): T
```

The method selects an array element using deterministic
integer range generation.

Supported array element types include strings, numbers,
objects and other TypeScript values.

The original array is not modified.

Every array index has the same selection opportunity
under the implemented integer range mapping.

Repeated values in an array therefore increase the
selection opportunity of those values.

An empty array throws a `RangeError`.

#### Selecting Objects

```typescript
const random = new RandomGenerator(42);

const records = [
  { code: 'A', display: 'First record' },
  { code: 'B', display: 'Second record' },
  { code: 'C', display: 'Third record' },
];

const selected = random.pick(records);

console.log(selected.code);
console.log(selected.display);
```

The selected element is returned directly.

Objects are not cloned.

### Probability-Based Boolean Generation

```typescript
const random = new RandomGenerator(42);

const defaultProbability = random.boolean();
const customProbability = random.boolean(0.75);

console.log(defaultProbability);
console.log(customProbability);
```

Method signature:

```typescript
boolean(probability = 0.5): boolean
```

| Probability | Behavior                                |
| ----------- | --------------------------------------- |
| `0`         | Always returns `false`                  |
| `0.25`      | Approximately 25% probability of `true` |
| `0.5`       | Approximately 50% probability of `true` |
| `0.75`      | Approximately 75% probability of `true` |
| `1`         | Always returns `true`                   |

The probability must be a finite number between
zero and one, inclusive.

Invalid probabilities throw a `RangeError`.

The returned boolean is calculated using:

```text
next() < probability
```

Every valid call advances the random generator state,
including calls with probabilities of zero and one.

The probability parameter describes the generation
threshold. It does not guarantee an exact distribution
within a finite sequence of generated values.

### Resetting Generator State

```typescript
const random = new RandomGenerator(42);

const first = random.nextUint32();

random.reset();

const repeated = random.nextUint32();

console.log(first === repeated);

// true
```

Method signature:

```typescript
reset(): void
```

Resetting restores the internal state to the original
constructor seed.

Resetting does not change the seed.

All subsequent random generation reproduces the original
sequence when the same method calls and arguments are used.

### Independent Generator Instances

```typescript
const first = new RandomGenerator(42);
const second = new RandomGenerator(42);

console.log(first.nextUint32() === second.nextUint32());

// true
```

Each instance maintains its own internal state.

Advancing or resetting one instance does not change
the state of another instance.

Instances initialized with the same seed produce the
same sequence when used identically.

They do not automatically produce independent or globally
unique identifiers.

## Synthetic Identifiers

Core provides deterministic identifier generation for
synthetic healthcare records and reproducible software
tests.

### UUID Generation

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

const uuid = random.uuid();

console.log(uuid);
```

Method signature:

```typescript
uuid(): string
```

The generated UUID uses the conventional version 4
UUID structure:

```text
xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
```

The version field is set to `4`.

The variant field uses one of the hexadecimal
characters `8`, `9`, `a` or `b`.

UUID generation consumes four unsigned 32-bit random
values and adjusts the version and variant bits.

The generated identifier is deterministic.

It must not be interpreted as a cryptographically
secure random UUID.

### Prefixed Identifiers

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

const patientId = random.identifier('PAT');
const encounterId = random.identifier('ENC', 16);
const observationId = random.identifier('OBS');

console.log(patientId);
console.log(encounterId);
console.log(observationId);
```

Method signature:

```typescript
identifier(prefix: string, length = 12): string
```

Identifier structure:

```text
PREFIX-HEXADECIMAL
```

Illustrative identifier formats:

```text
PAT-A1B2C3D4E5F6
ENC-A1B2C3D4E5F60789
OBS-123456789ABC
```

These examples illustrate the identifier format rather
than the exact output of a particular seed.

### Identifier Configuration

| Parameter | Type     | Default  | Requirements                   |
| --------- | -------- | -------- | ------------------------------ |
| `prefix`  | `string` | Required | Between 1 and 16 ASCII letters |
| `length`  | `number` | `12`     | Integer between 1 and 64       |

The prefix is automatically converted to uppercase.

The suffix consists exclusively of uppercase hexadecimal
characters:

```text
0123456789ABCDEF
```

The `length` parameter controls the hexadecimal suffix
length rather than the total identifier length.

Invalid prefixes and suffix lengths throw a `RangeError`.

### Identifier Prefix Normalization

```typescript
const random = new RandomGenerator(42);

const identifier = random.identifier('patient', 16);

console.log(identifier.startsWith('PATIENT-'));

// true
```

Prefixes cannot contain digits, spaces, punctuation
or non-ASCII characters.

### Healthcare Identifier Usage

Core does not assign clinical meaning to identifier
prefixes.

Higher-level packages choose prefixes appropriate to
their own record models.

MedMock uses the shared identifier generator for
synthetic patients and associated healthcare records.

The core identifier generator does not maintain a
registry of previously generated identifiers.

### Identifier Limitations

- Identifiers are deterministic.
- Identifiers are not cryptographically secure.
- Identifier collisions are possible.
- Identical seeds and call sequences reproduce identifiers.
- Global uniqueness is not guaranteed.
- Batch uniqueness must be enforced by the calling package.
- Generated identifiers must not be used as real patient
  identifiers.

MedMock implements additional identifier uniqueness
checks within its own generated datasets and clinical
records.

Those checks are not part of the core identifier
generation methods.

## Date Utilities

Core provides deterministic random date generation and
independent calendar functions.

All calendar operations use UTC to avoid differences
caused by local timezones and daylight saving time.

```typescript
import { RandomGenerator, addDays, daysBetween, ageInYears, isValidDate } from '@healthkitos/core';

const random = new RandomGenerator(42);

const birthday = random.birthDate(18, 65, '2026-01-01');

const admission = random.date('2025-01-01', '2025-12-31');

const discharge = addDays(admission, 5);

const hospitalStay = daysBetween(admission, discharge);

const age = ageInYears(birthday, '2026-01-01');

console.log(isValidDate(birthday));
console.log(hospitalStay);
console.log(age);
```

Date generation is deterministic and uses UTC.

Birth date generation requires an explicit reference
date.

The library never implicitly uses the current system
time.

## Calendar Date Format

Calendar dates use the following format:

```text
YYYY-MM-DD
```

Supported calendar boundaries:

| Boundary     | Date         |
| ------------ | ------------ |
| Minimum date | `0001-01-01` |
| Maximum date | `9999-12-31` |

The calendar uses Gregorian date rules.

Dates must include four year digits, two month digits
and two day digits.

Year zero is not supported.

Calendar date strings do not contain a time component
or timezone offset.

### Valid Calendar Dates

```text
0001-01-01
2024-02-29
2026-01-01
2026-12-31
9999-12-31
```

### Invalid Calendar Dates

```text
0000-01-01
2026-02-29
2026-02-30
2026-04-31
2026-13-01
2026-00-01
2026-01-00
2026-1-1
26-01-01
```

Invalid calendar dates are not automatically normalized.

## Calendar Date Validation

```typescript
import { isValidDate } from '@healthkitos/core';

console.log(isValidDate('2026-01-01'));
console.log(isValidDate('2024-02-29'));
console.log(isValidDate('2026-02-29'));
console.log(isValidDate('2026-04-31'));
```

Expected output:

```text
true
true
false
false
```

Function signature:

```typescript
isValidDate(value: string): boolean
```

The validator checks:

- Required date string format
- Supported calendar year range
- Valid month and day combinations
- Leap-year validity
- Exact calendar date round-trip consistency

The function returns `false` for invalid date strings.

It does not modify the supplied date.

## Epoch Day Conversion

An epoch day represents an integer number of calendar
days relative to:

```text
1970-01-01
```

Dates preceding the Unix epoch have negative epoch day
values.

Dates following the Unix epoch have positive values.

### Milliseconds per Day

```typescript
import { MILLISECONDS_PER_DAY } from '@healthkitos/core';

console.log(MILLISECONDS_PER_DAY);

// 86400000
```

The constant represents 24 hours expressed in
milliseconds.

Calendar operations use UTC days rather than local
timezone-dependent day durations.

### Calendar Date to Epoch Day

```typescript
import { toEpochDay } from '@healthkitos/core';

console.log(toEpochDay('1970-01-01'));
console.log(toEpochDay('1970-01-02'));
console.log(toEpochDay('1969-12-31'));
```

Expected output:

```text
0
1
-1
```

Function signature:

```typescript
toEpochDay(value: string): number
```

Invalid calendar dates throw a `RangeError`.

### Epoch Day to Calendar Date

```typescript
import { fromEpochDay } from '@healthkitos/core';

console.log(fromEpochDay(0));
console.log(fromEpochDay(1));
console.log(fromEpochDay(-1));
```

Expected output:

```text
1970-01-01
1970-01-02
1969-12-31
```

Function signature:

```typescript
fromEpochDay(day: number): string
```

Supported epoch day boundaries:

| Boundary | Epoch day | Calendar date |
| -------- | --------- | ------------- |
| Minimum  | `-719162` | `0001-01-01`  |
| Maximum  | `2932896` | `9999-12-31`  |

The input must be a safe integer within the supported
range.

Invalid values throw a `RangeError`.

### Round-Trip Conversion

```typescript
import { toEpochDay, fromEpochDay } from '@healthkitos/core';

const original = '2026-12-09';

const epochDay = toEpochDay(original);
const restored = fromEpochDay(epochDay);

console.log(original === restored);

// true
```

Calendar conversion preserves supported calendar dates
without introducing local timezone offsets.

## Calendar Day Arithmetic

### Adding Days

```typescript
import { addDays } from '@healthkitos/core';

const admission = '2026-01-28';
const discharge = addDays(admission, 5);

console.log(discharge);

// 2026-02-02
```

Function signature:

```typescript
addDays(value: string, days: number): string
```

The function supports positive, negative and zero
day offsets.

The offset must be a safe integer.

Invalid calendar dates, invalid offsets and results
outside the supported calendar range throw a
`RangeError`.

### Subtracting Days

```typescript
import { addDays } from '@healthkitos/core';

console.log(addDays('2026-01-01', -1));

// 2025-12-31
```

Negative offsets move backward through the calendar.

### Leap-Year Arithmetic

```typescript
import { addDays } from '@healthkitos/core';

console.log(addDays('2024-02-28', 1));
console.log(addDays('2026-02-28', 1));
```

Expected output:

```text
2024-02-29
2026-03-01
```

Calendar arithmetic respects valid Gregorian month
lengths and leap years.

### Calculating Days Between Dates

```typescript
import { daysBetween } from '@healthkitos/core';

const admission = '2026-01-10';
const discharge = '2026-01-15';

console.log(daysBetween(admission, discharge));

// 5
```

Function signature:

```typescript
daysBetween(start: string, end: string): number
```

The function returns the signed difference between
the two calendar dates.

| Relationship       | Result           |
| ------------------ | ---------------- |
| End follows start  | Positive integer |
| End equals start   | Zero             |
| End precedes start | Negative integer |

```typescript
console.log(daysBetween('2026-01-15', '2026-01-10'));

// -5
```

The result represents elapsed calendar days, not the
number of dates in an inclusive date range.

Both dates must be valid.

Invalid dates throw a `RangeError`.

## Calendar Year Arithmetic

### Subtracting Years

```typescript
import { subtractYears } from '@healthkitos/core';

const date = subtractYears('2026-12-09', 10);

console.log(date);

// 2016-12-09
```

Function signature:

```typescript
subtractYears(value: string, years: number): string
```

The year count must be a non-negative safe integer.

The function preserves the month and day where possible.

A zero-year subtraction returns the original date.

Invalid dates, negative year counts, fractional year
counts and results preceding year one throw a
`RangeError`.

### Leap-Day Adjustment

When subtracting years from February 29 produces a
non-leap year, the result is adjusted to February 28.

```typescript
import { subtractYears } from '@healthkitos/core';

console.log(subtractYears('2024-02-29', 1));
console.log(subtractYears('2024-02-29', 4));
```

Expected output:

```text
2023-02-28
2020-02-29
```

This behavior provides a deterministic calendar
year subtraction policy.

It is distinct from the completed-year age calculation
policy described below.

## Age Calculation

```typescript
import { ageInYears } from '@healthkitos/core';

const age = ageInYears('1956-08-05', '2026-12-09');

console.log(age);

// 70
```

Function signature:

```typescript
ageInYears(
  birthDate: string,
  referenceDate: string
): number
```

Age is calculated in completed calendar years.

The reference date must be greater than or equal
to the birth date.

The implementation calculates the year difference
and subtracts one when the reference month and day
precede the birth month and day.

### Birthday Boundaries

```typescript
import { ageInYears } from '@healthkitos/core';

console.log(ageInYears('2000-06-15', '2026-06-14'));

console.log(ageInYears('2000-06-15', '2026-06-15'));
```

Expected output:

```text
25
26
```

### Leap-Day Birthdays

For a birth date of February 29, the completed-year
age calculation treats March 1 as the point at which
the next completed year is reached in a non-leap year.

```typescript
import { ageInYears } from '@healthkitos/core';

console.log(ageInYears('2000-02-29', '2026-02-28'));

console.log(ageInYears('2000-02-29', '2026-03-01'));
```

Expected output:

```text
25
26
```

This is the implemented calendar comparison policy.

It is not intended to establish legal age eligibility
in every jurisdiction.

### Invalid Age Calculations

A `RangeError` is thrown when:

- The birth date is invalid.
- The reference date is invalid.
- The birth date follows the reference date.

Age calculation does not use the current system date.

The caller must supply the reference date explicitly.

## Random Date Generation

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

const date = random.date('2025-01-01', '2025-12-31');

console.log(date);
```

Method signature:

```typescript
date(start: string, end: string): string
```

Both date boundaries are inclusive.

The generator converts the boundaries to epoch days,
selects an integer within the resulting range and
converts the selected epoch day back to a calendar date.

The returned value uses the `YYYY-MM-DD` format.

### Equal Date Boundaries

```typescript
const date = random.date('2026-12-09', '2026-12-09');

console.log(date);

// 2026-12-09
```

Equal start and end dates are supported.

The call still consumes random generator state.

### Invalid Date Ranges

A `RangeError` is thrown when:

- The start date is invalid.
- The end date is invalid.
- The start date follows the end date.

Date generation does not automatically restrict dates
to historical dates.

The caller determines the allowed date range.

## Birth Date Generation

```typescript
import { RandomGenerator, ageInYears } from '@healthkitos/core';

const random = new RandomGenerator(42);

const referenceDate = '2026-12-09';

const birthDate = random.birthDate(18, 65, referenceDate);

const age = ageInYears(birthDate, referenceDate);

console.log({
  birthDate,
  age,
  referenceDate,
});
```

Method signature:

```typescript
birthDate(
  minAge: number,
  maxAge: number,
  referenceDate: string
): string
```

| Parameter       | Type     | Description                              |
| --------------- | -------- | ---------------------------------------- |
| `minAge`        | `number` | Minimum requested age in completed years |
| `maxAge`        | `number` | Maximum requested age in completed years |
| `referenceDate` | `string` | Explicit valid calendar reference date   |

All parameters are required.

The generator calculates an eligible calendar date
interval using calendar year subtraction.

It then selects a birth date within that interval
using deterministic random date generation.

The interval is bounded by the supported calendar.

### Adult Birth Dates

```typescript
const birthDate = random.birthDate(18, 65, '2026-01-01');
```

### Pediatric Birth Dates

```typescript
const birthDate = random.birthDate(0, 17, '2026-01-01');
```

### Elderly Birth Dates

```typescript
const birthDate = random.birthDate(65, 100, '2026-01-01');
```

### Fixed-Age Birth Dates

```typescript
const birthDate = random.birthDate(30, 30, '2026-01-01');
```

Equal minimum and maximum ages are supported.

The generator selects from the corresponding calculated
birth date interval rather than returning a single fixed
birth date.

### Calendar Boundary Handling

The earliest supported birth date is:

```text
0001-01-01
```

When the requested maximum age extends beyond the
supported calendar, the earliest generation boundary
is limited to this date.

A requested minimum age exceeding the reference year's
maximum possible calendar age is rejected.

### Invalid Birth Date Configuration

A `RangeError` is thrown when:

- The minimum age is negative.
- Either age boundary is not a safe integer.
- The maximum age is less than the minimum age.
- The reference date is invalid.
- The requested minimum age exceeds the supported
  calendar range.

### Birth Date Generation Limitations

Birth date selection uses calendar year subtraction
and uniform date selection within the calculated interval.

It does not model real population birth rates or age
distributions.

Calendar year subtraction and completed-year age
calculation use distinct leap-day policies.

Applications requiring strict age eligibility at
leap-day boundaries should verify the generated age
using `ageInYears()`.

The core package does not enforce healthcare-specific
patient age limits.

MedMock applies additional age constraints through its
own patient and clinical generation options.

## UTC Timestamp Utilities

Core supports strict UTC timestamps with millisecond
precision.

The supported timestamp format is:

```text
YYYY-MM-DDTHH:mm:ss.sssZ
```

Example:

```text
2026-12-09T08:30:00.000Z
```

The timestamp must contain:

- A valid supported calendar date
- Two-digit hours
- Two-digit minutes
- Two-digit seconds
- Three-digit milliseconds
- An explicit uppercase UTC `Z` suffix

Timezone offsets and timestamps without millisecond
precision are not accepted.

### UTC Timestamp Conversion

```typescript
import { toUtcTimestamp } from '@healthkitos/core';

const timestamp = toUtcTimestamp('1970-01-01T00:00:00.000Z');

console.log(timestamp);

// 0
```

Function signature:

```typescript
toUtcTimestamp(value: string): number
```

The returned number represents milliseconds relative
to the Unix epoch.

Timestamps preceding the Unix epoch produce negative
values.

The function validates the timestamp using strict
format checking, calendar validation and exact ISO
timestamp round-trip comparison.

### Supported Timestamp Boundaries

| Boundary | Timestamp                  |
| -------- | -------------------------- |
| Minimum  | `0001-01-01T00:00:00.000Z` |
| Maximum  | `9999-12-31T23:59:59.999Z` |

### Invalid UTC Timestamps

Examples of unsupported timestamp strings:

```text
2026-12-09T08:30:00Z
2026-12-09T08:30:00.000+01:00
2026-12-09T08:30:00.000
2026-12-09 08:30:00.000Z
2026-02-30T08:30:00.000Z
2026-12-09T25:00:00.000Z
2026-12-09T08:60:00.000Z
```

Invalid timestamps throw a `RangeError`.

Leap seconds are not supported.

### Converting Back to ISO Format

```typescript
import { toUtcTimestamp } from '@healthkitos/core';

const original = '2026-12-09T08:30:00.000Z';

const timestamp = toUtcTimestamp(original);

const restored = new Date(timestamp).toISOString();

console.log(original === restored);

// true
```

The conversion back to ISO format uses the standard
JavaScript `Date` implementation.

Core does not expose a separate timestamp-to-string
conversion function.

## Random UTC Timestamp Generation

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

const timestamp = random.dateTime('2026-12-09T08:00:00.000Z', '2026-12-09T18:00:00.000Z');

console.log(timestamp);
```

Method signature:

```typescript
dateTime(start: string, end: string): string
```

The method generates a deterministic UTC timestamp
within an inclusive millisecond range.

The returned timestamp uses the following format:

```text
YYYY-MM-DDTHH:mm:ss.sssZ
```

The implementation combines underlying unsigned
32-bit random values into a 53-bit integer and
uses rejection sampling to map that value into
the requested millisecond interval.

This supports timestamp ranges exceeding the
32-bit range used by the ordinary integer generator.

### Equal Timestamp Boundaries

```typescript
const timestamp = random.dateTime('2026-12-09T08:00:00.000Z', '2026-12-09T08:00:00.000Z');

console.log(timestamp);

// 2026-12-09T08:00:00.000Z
```

Equal timestamp boundaries are supported.

The call still consumes random generator state.

### Invalid Timestamp Ranges

A `RangeError` is thrown when:

- The start timestamp is invalid.
- The end timestamp is invalid.
- The start timestamp follows the end timestamp.

The method does not use the current system time.

Both timestamp boundaries must be supplied explicitly.

## Healthcare Development Examples

Core utilities are domain-independent.

The following examples demonstrate their use in
healthcare software development and synthetic testing.

### Synthetic Patient Demographics

```typescript
import { RandomGenerator, ageInYears } from '@healthkitos/core';

const random = new RandomGenerator(42);

const referenceDate = '2026-12-09';

const birthDate = random.birthDate(18, 85, referenceDate);

const patient = {
  id: random.identifier('PAT'),
  birthDate,
  age: ageInYears(birthDate, referenceDate),
  referenceDate,
  synthetic: true,
};

console.log(patient);
```

This example demonstrates the foundational utilities.

It is not a complete MedMock patient model.

### Synthetic Encounter Chronology

```typescript
import { RandomGenerator, addDays, daysBetween } from '@healthkitos/core';

const random = new RandomGenerator(42);

const admissionDate = random.date('2026-01-01', '2026-11-30');

const dischargeDate = addDays(admissionDate, random.integer(1, 14));

const encounter = {
  id: random.identifier('ENC'),
  admissionDate,
  dischargeDate,
  durationDays: daysBetween(admissionDate, dischargeDate),
  synthetic: true,
};

console.log(encounter);
```

The generated interval demonstrates deterministic
calendar relationships.

The duration does not represent a medically modeled
hospital admission.

### Synthetic Measurement Timestamp

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

const observation = {
  id: random.identifier('OBS'),
  measuredAt: random.dateTime('2026-12-09T08:00:00.000Z', '2026-12-09T12:00:00.000Z'),
  synthetic: true,
};

console.log(observation);
```

This example demonstrates deterministic identifiers
and timestamps.

Clinical measurement values and medical relationships
are the responsibility of higher-level packages.

## Integration with MedMock

HealthKitOS Core provides the foundational deterministic
generation and calendar utilities used by MedMock.

| Core capability           | MedMock application                                            |
| ------------------------- | -------------------------------------------------------------- |
| Seeded random generation  | Reproducible patient and clinical record generation            |
| Integer range generation  | Selecting ages, quantities and modeled numeric values          |
| Array selection           | Selecting names, catalog entries and eligible generation rules |
| Boolean generation        | Modeled generation probabilities                               |
| Prefixed identifiers      | Synthetic healthcare record identifiers                        |
| Random dates              | Medical history and encounter date generation                  |
| Random timestamps         | Timestamped synthetic fixtures                                 |
| Birth date generation     | Patient demographics                                           |
| Calendar validation       | Structural and chronological consistency checks                |
| Epoch day conversion      | Clinical timeline planning                                     |
| Calendar day arithmetic   | Encounter scheduling and treatment intervals                   |
| Age calculation           | Age-dependent clinical generation                              |
| Calendar year subtraction | Historical date and age calculations                           |
| Generator reset           | Reproducible patient generation                                |

Core does not contain MedMock's medical condition
catalogs, medication regimens, allergy exclusion rules
or clinical record models.

Core does not generate complete healthcare records
through its public API.

Clinical generation is provided by the MedMock package.

### Generating Complete Clinical Records

```typescript
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const record = mock.clinicalPatient();

const validation = validateClinicalPatient(record);

console.log(record.patient);
console.log(validation);
```

MedMock coordinates the shared foundational utilities
with its own clinical generation rules.

For complete clinical generation documentation, see
the [MedMock README](../medmock/README.md).

## Reproducibility

Deterministic generation is a foundational design
requirement of HealthKitOS Core.

Equivalent random sequences require:

- Identical initial seeds
- Identical method call ordering
- Identical method arguments
- Identical array ordering
- Compatible random generation implementations
- Compatible algorithm specifications

### Reproducing Generated Sequences

```typescript
import { RandomGenerator } from '@healthkitos/core';

function generateSequence(seed: number) {
  const random = new RandomGenerator(seed);

  return {
    integer: random.integer(18, 100),
    probability: random.boolean(0.75),
    identifier: random.identifier('PAT'),
    uuid: random.uuid(),
    date: random.date('2026-01-01', '2026-12-31'),
  };
}

const first = generateSequence(42);
const second = generateSequence(42);

console.log(JSON.stringify(first) === JSON.stringify(second));

// true
```

### Reproducing Sequences After Reset

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

const first = {
  id: random.identifier('PAT'),
  age: random.integer(18, 85),
  active: random.boolean(),
};

random.reset();

const second = {
  id: random.identifier('PAT'),
  age: random.integer(18, 85),
  active: random.boolean(),
};

console.log(JSON.stringify(first) === JSON.stringify(second));

// true
```

### Random State Consumption

Each valid random generation method consumes values
from the same underlying generator state.

Changing the order of method calls changes subsequent
generated values.

Some methods consume a variable number of underlying
random values because rejection sampling is used.

The following operations may consume multiple
underlying random values:

- Integer range generation
- Array selection
- Prefixed identifier generation
- UUID generation
- Random date generation
- Random timestamp generation
- Birth date generation

Random state consumption is part of deterministic
generation behavior.

Changes to implementation algorithms or the number
of random draws may affect downstream generated records.

### Calendar Function Reproducibility

Independent calendar functions do not use random
generator state.

Given equivalent valid inputs, they produce equivalent
results independently of any `RandomGenerator` instance.

They do not depend on the machine's local timezone
or current calendar date.

## Error Handling

Core uses `RangeError` for unsupported generation
parameters and invalid calendar conversions.

| Operation          | Example invalid input                        |
| ------------------ | -------------------------------------------- |
| Constructor        | Negative or non-integer seed                 |
| `integer()`        | Reversed boundaries or oversized range       |
| `pick()`           | Empty array                                  |
| `boolean()`        | Probability outside zero to one              |
| `identifier()`     | Invalid prefix or suffix length              |
| `date()`           | Invalid or reversed calendar boundaries      |
| `dateTime()`       | Invalid or reversed UTC timestamp boundaries |
| `birthDate()`      | Invalid age range or reference date          |
| `toEpochDay()`     | Invalid calendar date                        |
| `fromEpochDay()`   | Invalid or unsupported epoch day             |
| `addDays()`        | Non-integer offset or unsupported result     |
| `daysBetween()`    | Invalid calendar date                        |
| `ageInYears()`     | Birth date following the reference date      |
| `subtractYears()`  | Negative year count or unsupported result    |
| `toUtcTimestamp()` | Invalid UTC timestamp                        |

The `isValidDate()` function returns a boolean rather
than throwing a `RangeError` for invalid date strings.

### Handling Invalid Input

```typescript
import { RandomGenerator } from '@healthkitos/core';

const random = new RandomGenerator(42);

try {
  random.integer(100, 18);
} catch (error) {
  if (error instanceof RangeError) {
    console.error(error.message);
  } else {
    throw error;
  }
}
```

Applications remain responsible for validating external
input before supplying it to the core API.

The TypeScript method signatures describe the
supported input types.

## Language-Independent Specifications

HealthKitOS maintains shared algorithm specifications
to support consistent implementations across programming
languages.

The core implementation is documented in the following
repository files:

| Specification         | Repository path                   |
| --------------------- | --------------------------------- |
| Random generation     | `specs/algorithms/mulberry32.md`  |
| Identifier generation | `specs/algorithms/identifiers.md` |
| Calendar utilities    | `specs/algorithms/dates.md`       |

The specifications describe the algorithm behavior,
supported inputs and deterministic generation contracts.

Future HealthKitOS language implementations should
preserve compatible algorithm behavior, integer
arithmetic and random state consumption.

## Reference Test Vectors

Deterministic random generation reference vectors
are maintained in:

```text
specs/test-vectors/mulberry32.json
```

Reference test vectors establish reproducible random
generation behavior independently of application
specific healthcare models.

They are intended to support:

- Regression testing
- Algorithm compatibility testing
- Cross-language implementation verification
- Deterministic generation validation

Changes that affect reference sequences must be
documented and reflected in the relevant specifications
and reference vectors.

## Testing

Core provides automated tests covering random
generation, identifier generation and calendar
utilities.

### Test Files

```text
packages/core/tests/
  random.test.ts
  random-vectors.test.ts
  identifier.test.ts
  date.test.ts
  date-boundaries.test.ts
```

### Random Generation Tests

Random generation tests cover:

- Valid unsigned 32-bit seeds
- Invalid seed rejection
- Reproducible random sequences
- Unsigned integer generation
- Floating-point generation boundaries
- Inclusive integer range generation
- Invalid integer range rejection
- Array selection
- Empty array rejection
- Probability-based boolean generation
- Invalid probability rejection
- Generator state reset

### Reference Vector Tests

Reference vector tests compare generated values against
the shared Mulberry32 test vectors.

These tests protect the deterministic random generation
contract against unintended implementation changes.

### Identifier Tests

Identifier tests cover:

- Deterministic UUID generation
- UUID version and variant structure
- Deterministic prefixed identifier generation
- Prefix normalization
- Configurable hexadecimal suffix lengths
- Invalid prefix rejection
- Invalid identifier length rejection

### Calendar Tests

Calendar tests cover:

- Valid calendar dates
- Invalid calendar dates
- Leap-year handling
- Epoch day conversion
- Calendar day arithmetic
- Signed date differences
- Completed-year age calculation
- Calendar year subtraction
- Deterministic date generation
- Birth date generation
- UTC timestamp conversion
- Random UTC timestamp generation

### Calendar Boundary Tests

Calendar boundary tests exercise supported calendar
limits and related invalid input handling.

These include the earliest and latest supported dates,
epoch day boundaries and calendar operations that
would produce unsupported results.

### Running Core Tests

From the repository root:

```sh
pnpm exec vitest run packages/core/tests
```

Run the entire workspace test suite:

```sh
pnpm test
```

Run all quality checks:

```sh
pnpm check
```

The complete quality pipeline includes linting,
compilation, TypeScript checking, automated testing
and formatting verification.

## Package Structure

```text
packages/core/
  src/
    date/
      calendar.ts
      index.ts
    random/
      generator.ts
      index.ts
    index.ts
  tests/
    date-boundaries.test.ts
    date.test.ts
    identifier.test.ts
    random-vectors.test.ts
    random.test.ts
  package.json
  README.md
  tsconfig.json
```

### Public Entry Point

The public package entry point is maintained in:

```text
packages/core/src/index.ts
```

It exports the `RandomGenerator` class and public
calendar utilities.

The compiled package entry point is:

```text
packages/core/dist/index.js
```

Compiled TypeScript declarations are exposed through:

```text
packages/core/dist/index.d.ts
```

Applications should use the public package entry point
rather than importing internal implementation modules.

### Implementation Modules

| Module                    | Responsibility                                                          |
| ------------------------- | ----------------------------------------------------------------------- |
| `src/random/generator.ts` | Deterministic random generation, identifiers and random date generation |
| `src/random/index.ts`     | Random generator exports                                                |
| `src/date/calendar.ts`    | Calendar validation, conversions and arithmetic                         |
| `src/date/index.ts`       | Calendar utility exports                                                |
| `src/index.ts`            | Public package exports                                                  |

## Runtime Characteristics

HealthKitOS Core is designed as a lightweight
foundational package.

- No runtime dependencies
- No external API requests
- No network access
- No filesystem access
- No environment variable configuration
- No implicit system time dependency
- No operating system random number dependency
- No background processes
- No external healthcare datasets
- No healthcare-specific clinical rules

Random generator instances maintain only their own
initial seed and current internal random state.

The package uses standard JavaScript numeric, string,
array and date operations.

## Compatibility

The current package is implemented in TypeScript
and distributed through ECMAScript modules.

| Property                          | Value               |
| --------------------------------- | ------------------- |
| Package name                      | `@healthkitos/core` |
| Version                           | `0.0.1`             |
| Module system                     | ECMAScript modules  |
| Minimum supported Node.js version | `22`                |
| Runtime dependencies              | None                |
| Workspace visibility              | Private             |
| Package side effects              | None declared       |

The package provides TypeScript declaration files
through its compiled public entry point.

A separate CommonJS entry point is not currently
provided.

Additional language implementations remain part of
the wider HealthKitOS roadmap.

## Known Limitations

Core intentionally provides a limited collection of
foundational utilities.

The current implementation has the following
limitations:

- Mulberry32 is not a cryptographically secure random
  number generator.
- Random generator state is limited to 32 bits.
- Identical seeds and generation sequences reproduce
  identical results.
- Different seeds do not guarantee globally unique
  generated identifiers.
- Identifier generation does not automatically detect
  or prevent collisions.
- UUID generation is deterministic rather than
  cryptographically random.
- Integer ranges cannot contain more than
  4,294,967,296 possible values.
- Calendar dates are limited to years 0001 through 9999.
- Calendar operations use Gregorian calendar rules.
- Year zero and negative calendar years are not
  supported.
- Calendar date operations use UTC rather than local
  timezone-aware calendar arithmetic.
- UTC timestamp parsing requires the exact supported
  format.
- Arbitrary timezone offsets are not supported by
  `toUtcTimestamp()`.
- Leap seconds are not supported.
- Calendar year subtraction and completed-year age
  calculation use distinct leap-day policies.
- Birth date generation uses uniform selection over
  a calculated calendar interval rather than
  demographic population statistics.
- Core does not provide medically validated patient
  age eligibility rules.
- Core does not generate complete healthcare records.
- Core does not perform clinical or medical
  validation.

Higher-level HealthKitOS packages implement additional
domain-specific generation, validation and uniqueness
constraints.

## Roadmap

### Random Generation

- [x] Deterministic seeded random generator
- [x] Mulberry32 implementation
- [x] Unsigned 32-bit integer generation
- [x] Floating-point generation
- [x] Unbiased integer range mapping
- [x] Random array selection
- [x] Probability-based boolean generation
- [x] Resettable generator state
- [x] Deterministic reference test vectors

### Identifier Generation

- [x] Deterministic UUID generation
- [x] Prefixed hexadecimal identifiers
- [x] Configurable identifier suffix lengths
- [x] Prefix validation and normalization
- [x] Identifier generation specifications
- [x] Identifier generation tests

### Calendar Utilities

- [x] Strict calendar date validation
- [x] Epoch day conversion
- [x] Calendar day arithmetic
- [x] Signed date differences
- [x] Completed-year age calculation
- [x] Calendar year subtraction
- [x] Leap-year handling
- [x] Random calendar date generation
- [x] Age-based birth date generation
- [x] Strict UTC timestamp conversion
- [x] Random UTC timestamp generation
- [x] Calendar boundary validation
- [x] Calendar utility specifications
- [x] Calendar boundary tests

### HealthKitOS Integration

- [x] Shared TypeScript workspace package
- [x] MedMock fixture generation integration
- [x] MedMock scenario generation integration
- [x] MedMock longitudinal clinical generation integration
- [x] Shared calendar consistency utilities
- [x] Shared deterministic generation contracts
- [x] FHIR Faker integration on the feature branch (merge pending)
- [ ] HealthLint integration
- [ ] Additional programming language implementations
- [ ] First public npm release

The [FHIR Faker package](../fhir-faker/README.md) consumes Core utilities directly and through
MedMock. Core does not depend on either higher-level package.

## Security

The random generator is not cryptographically secure.

Do not use it for:

- Authentication
- Encryption
- Password generation
- Cryptographic keys
- Security tokens
- Session identifiers
- Password reset tokens
- Access credentials
- Real patient identifiers
- Security-sensitive randomness

The generated UUIDs and prefixed identifiers are
intended for synthetic records and reproducible
software tests.

They do not provide cryptographic unpredictability
or guaranteed global uniqueness.

Applications requiring security-sensitive randomness
must use appropriate cryptographically secure random
generation facilities.

## Privacy

Core does not require access to personal information,
real patient records or external healthcare services.

All random generation operates locally using explicitly
provided seeds and method arguments.

The package does not transmit generated values to
external services.

Core itself does not store generated values in files,
databases or external systems.

Applications remain responsible for appropriate
handling, storage and protection of any real data
supplied to or processed alongside these utilities.

## Disclaimer

HealthKitOS Core is intended for software development,
testing and deterministic synthetic data generation.

The package provides foundational mathematical,
identifier and calendar utilities.

It does not provide medical advice, clinical
decision-making, clinical validation or regulatory
certification.

Generated identifiers and dates must not be treated
as verified real-world patient information.

Healthcare-specific correctness and application-level
validation remain the responsibility of higher-level
packages and their consuming applications.

## Status

The initial foundational utility implementation is
complete within its current development scope.

HealthKitOS Core provides deterministic random
generation, synthetic identifier generation and
calendar utilities used by MedMock.

The package remains in early development at version
`0.0.1`.

It is a private HealthKitOS workspace package and
has not yet been published to the public npm registry.

## License

MIT
