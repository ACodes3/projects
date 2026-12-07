# Deterministic Date Generation

## Specification

- Version: 1.0.0
- Calendar: Proleptic Gregorian
- Timezone: UTC
- Supported years: 0001 through 9999
- Random generator: Mulberry32

## Date Representation

Calendar dates use:

    YYYY-MM-DD

Timestamps use:

    YYYY-MM-DDTHH:mm:ss.SSSZ

Invalid calendar dates must be rejected.
Year zero is not supported.
Leap seconds are not supported.

## Epoch Days

An epoch day represents the number of calendar days
relative to 1970-01-01.

One day contains 86400000 milliseconds.

Reference values:

    1970-01-01 = 0
    1969-12-31 = -1
    1970-01-02 = 1

## Random Dates

1. Validate both input dates.
2. Convert both dates to epoch days.
3. Reject reversed ranges.
4. Generate an unbiased integer within the inclusive range.
5. Convert the result back to a calendar date.

## Random Timestamps

1. Validate both canonical UTC timestamps.
2. Convert them to epoch milliseconds.
3. Reject reversed ranges.
4. Calculate range = max - min + 1.
5. Generate a 53-bit integer using two uint32 outputs:

       high = nextUint32() AND 0x1FFFFF
       low = nextUint32()
       value = high * 4294967296 + low

6. Calculate:

       limit = 2^53 - (2^53 MOD range)

7. Reject values greater than or equal to limit
   and repeat the random draw.
8. Return min + (value MOD range) as a UTC timestamp.

## Age Calculation

Age is expressed as completed calendar years.

February 29 birthdays advance in age on March 1
during non-leap years.

This is a deterministic project convention,
not a universal legal or clinical definition.

## Subtracting Calendar Years

Subtract the requested number of years while
preserving the month and day.

Clamp February 29 to February 28 when necessary.

Reject operations outside the supported years.

## Birth Date Generation

An explicit reference date is required.

Both ages must be non-negative safe integers.
The minimum age must not exceed the maximum age.

Validate the reference date before generating data.

Calculate:

    maximumPossibleAge = referenceYear - 1

Reject the requested range if:

    minAge > maximumPossibleAge

If maxAge is greater than or equal to
maximumPossibleAge, set:

    earliest = 0001-01-01

Otherwise, calculate:

    earliest = subtractYears(reference, maxAge + 1)
    earliest = addDays(earliest, 1)

Calculate:

    latest = subtractYears(reference, minAge)

Generate a random calendar date between earliest
and latest, inclusive.

Birth date ranges are restricted to the supported
calendar. No random values are consumed when
input validation fails.

## Reproducibility

Implementations must not implicitly use the
current system time or local timezone.

Equivalent seeds and method calls must produce
equivalent results across supported languages.

## Intended Use

These utilities are intended for software testing
and synthetic healthcare data generation.
