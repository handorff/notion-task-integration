import { afterEach, describe, expect, it, vi } from 'vitest';

import { queryTasksInputSchema } from '../src/tools/queryTasks.js';
import {
  dueDateInDefaultTimeZone,
  todayInDefaultTimeZone,
} from '../src/utils/dates.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('query task date validation', () => {
  it('accepts valid date-only values', () => {
    expect(queryTasksInputSchema.parse({ due_on: '2024-02-29' }).due_on).toBe(
      '2024-02-29',
    );
  });

  it.each(['2026-2-01', '2026-02-30', '2026-01-01T12:00:00Z'])(
    'rejects invalid date value %s',
    (date) => {
      expect(() => queryTasksInputSchema.parse({ due_on: date })).toThrow(
        'due_on must use YYYY-MM-DD format',
      );
    },
  );
});

describe('America/New_York date behavior', () => {
  it('calculates today independently of the server timezone', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-18T02:00:00.000Z'));

    expect(todayInDefaultTimeZone()).toBe('2026-07-17');
  });

  it('converts datetime due values to their New York calendar date', () => {
    expect(dueDateInDefaultTimeZone('2026-07-18T01:00:00.000Z')).toBe(
      '2026-07-17',
    );
    expect(dueDateInDefaultTimeZone('2026-07-18')).toBe('2026-07-18');
  });
});
