import { DateTime } from 'luxon';
import { z } from 'zod';

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
export const defaultTimeZone = 'America/New_York';

export function dateOnlySchema(fieldName: string) {
  return z.string().refine(isDateOnly, {
    message: `${fieldName} must use YYYY-MM-DD format`,
  });
}

export function isDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) {
    return false;
  }

  return DateTime.fromFormat(value, 'yyyy-MM-dd', {
    zone: 'UTC',
    locale: 'en-US',
  }).isValid;
}

export function todayInDefaultTimeZone(): string {
  const today = DateTime.now().setZone(defaultTimeZone).toISODate();
  if (today === null) {
    throw new Error('Unable to calculate today in the configured timezone.');
  }
  return today;
}

export function addDays(date: string, days: number): string {
  const result = DateTime.fromISO(date, { zone: defaultTimeZone })
    .plus({ days })
    .toISODate();
  if (result === null) {
    throw new Error('Unable to calculate the requested date range.');
  }
  return result;
}

export function dueDateInDefaultTimeZone(due: string | null): string | null {
  if (due === null) {
    return null;
  }
  if (isDateOnly(due)) {
    return due;
  }

  const result = DateTime.fromISO(due, { setZone: true })
    .setZone(defaultTimeZone)
    .toISODate();
  return result;
}
