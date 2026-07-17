import { describe, expect, it } from 'vitest';

import {
  buildQueryTasksFilter,
  buildQueryTasksSorts,
  queryTasksInputSchema,
} from '../src/tools/queryTasks.js';

const parse = (input: unknown) => queryTasksInputSchema.parse(input);

describe('buildQueryTasksFilter', () => {
  it('builds a single status filter and excludes Done by default', () => {
    expect(buildQueryTasksFilter(parse({ statuses: ['Inbox'] }))).toEqual({
      and: [
        { property: 'Status', select: { equals: 'Inbox' } },
        { property: 'Status', select: { does_not_equal: 'Done' } },
      ],
    });
  });

  it('combines multiple statuses with OR', () => {
    expect(
      buildQueryTasksFilter(
        parse({ statuses: ['Inbox', 'Next'], include_done: true }),
      ),
    ).toEqual({
      or: [
        { property: 'Status', select: { equals: 'Inbox' } },
        { property: 'Status', select: { equals: 'Next' } },
      ],
    });
  });

  it('combines status and date categories with AND', () => {
    expect(
      buildQueryTasksFilter(
        parse({
          statuses: ['Next'],
          due_on_or_before: '2026-01-15',
          include_done: true,
        }),
      ),
    ).toEqual({
      and: [
        { property: 'Status', select: { equals: 'Next' } },
        { property: 'Due', date: { on_or_before: '2026-01-15' } },
      ],
    });
  });

  it('builds an overdue filter that always excludes Done', () => {
    expect(
      buildQueryTasksFilter(
        parse({ overdue_as_of: '2026-01-15', include_done: true }),
      ),
    ).toEqual({
      and: [
        { property: 'Due', date: { before: '2026-01-15' } },
        { property: 'Status', select: { does_not_equal: 'Done' } },
      ],
    });
  });
});

describe('buildQueryTasksSorts', () => {
  it('adds a stable created-time secondary sort', () => {
    expect(
      buildQueryTasksSorts({ sort_by: 'due', sort_direction: 'descending' }),
    ).toEqual([
      { property: 'Due', direction: 'descending' },
      { timestamp: 'created_time', direction: 'ascending' },
    ]);
  });
});
