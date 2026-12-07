# Synthetic Contact Generation

## Specification

- Version: 1.0.0
- Encoding: UTF-8
- Random generator: Mulberry32

## Contact Model

Each generated contact contains:

- email: ContactPoint
- phone: ContactPoint
- synthetic: true

Each ContactPoint contains:

- system: email or phone
- value: generated contact value
- use: contact usage classification
- synthetic: true

## Email Generation

1. Generate a prefixed identifier using USER.
2. Use the default identifier suffix length of 12.
3. Convert the identifier to lowercase.
4. Append @healthkitos.invalid.

Example:

    user-ca0da341e193@healthkitos.invalid

The system is email.
The use is home.

## Phone Generation

1. Generate an integer between 0 and 999999,
   inclusive.
2. Convert the integer to a decimal string.
3. Pad the string to six digits with leading zeros.
4. Prefix the result with TEST-PHONE-.

Example:

    TEST-PHONE-123456

The system is phone.
The use is mobile.

## Generation Order

Generate the email before the phone.

The order of random operations is significant
for deterministic generation.

## Patient Integration

Contact information is optional.

The includeContact option defaults to false.

Contact generation occurs after demographic
generation and optional address generation.

No additional random values are consumed when
contact generation is disabled.

## Localization

Contact placeholders are currently identical
in format across supported locales.

## Privacy and Safety

Email addresses use the reserved invalid domain.

Phone values are non-dialable placeholders.

Contact details are not derived from patient names
or real contact records.

Generated contact information must not be used
for actual communication.

## Limitations

Contact uniqueness is not guaranteed.

Phone placeholders are not E.164 compliant.

These contact values are intended for software
testing, not successful delivery or real-world
contact validation.

## Compatibility

Future HealthKitOS implementations must preserve
the generation order and formatting rules.
