# Shared Reference Validation

Version: 1.0.0

The medical generators share internal reference checks. These checks do not consume randomness or mutate input records. They are separate from dataset validation and JSON Schema validation.

## Patient references

A reference must be a non-null object with `synthetic: true`, an identifier matching `PAT-` followed by 12 uppercase hexadecimal characters, and a valid birth date. The generator reference date must also be valid. Birth must not follow the reference date. Return both dates as integer UTC epoch days.

## Encounter references

A reference must be a non-null object with `synthetic: true`, an identifier matching `ENC-` followed by 12 uppercase hexadecimal characters, and the supplied patient's identifier. Only `finished` and `in-progress` encounters may be linked to medical records.

The earliest day is the encounter start. For finished encounters the latest day is the required end date. For in-progress encounters the end date must be absent and the latest day is the generator reference date. Require birth <= earliest <= latest <= reference date, using valid Gregorian calendar dates.

## Errors and scope

Invalid references raise `RangeError` before random generation. Valid generation preserves existing record formats and draw order. These checks do not establish clinical accuracy, medication safety or regulatory compliance.
