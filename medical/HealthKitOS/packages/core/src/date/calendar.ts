export const MILLISECONDS_PER_DAY = 86_400_000;

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return false;
  }

  const timestamp = Date.parse(`${value}T00:00:00.000Z`);

  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function toEpochDay(value: string): number {
  if (!isValidDate(value)) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }

  return Date.parse(`${value}T00:00:00.000Z`) / MILLISECONDS_PER_DAY;
}

export function fromEpochDay(day: number): string {
  if (!Number.isSafeInteger(day) || day < -719162 || day > 2932896) {
    throw new RangeError('Invalid epoch day.');
  }

  return new Date(day * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(value: string, days: number): string {
  if (!Number.isSafeInteger(days)) {
    throw new RangeError('Days must be a safe integer.');
  }

  return fromEpochDay(toEpochDay(value) + days);
}

export function daysBetween(start: string, end: string): number {
  return toEpochDay(end) - toEpochDay(start);
}

export function ageInYears(birthDate: string, referenceDate: string): number {
  if (toEpochDay(birthDate) > toEpochDay(referenceDate)) {
    throw new RangeError('Birth date cannot be after the reference date.');
  }

  const birthYear = Number(birthDate.slice(0, 4));
  const referenceYear = Number(referenceDate.slice(0, 4));

  let age = referenceYear - birthYear;

  if (referenceDate.slice(5) < birthDate.slice(5)) {
    age--;
  }

  return age;
}

export function subtractYears(value: string, years: number): string {
  toEpochDay(value);

  if (!Number.isSafeInteger(years) || years < 0) {
    throw new RangeError('Years must be a non-negative integer.');
  }

  const year = Number(value.slice(0, 4)) - years;

  if (year < 1) {
    throw new RangeError('Resulting year is out of range.');
  }

  const formattedYear = String(year).padStart(4, '0');

  const candidate = `${formattedYear}${value.slice(4)}`;

  if (isValidDate(candidate)) {
    return candidate;
  }

  return `${formattedYear}-02-28`;
}

export function toUtcTimestamp(value: string): number {
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
    !isValidDate(value.slice(0, 10))
  ) {
    throw new RangeError('Invalid UTC timestamp.');
  }

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== value) {
    throw new RangeError('Invalid UTC timestamp.');
  }

  return timestamp;
}
