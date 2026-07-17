import type { QueryDataSourceParameters } from '@notionhq/client';
import { z } from 'zod';

import type { NotionGateway } from '../notion/client.js';
import { queryAllPages } from '../notion/pagination.js';
import { normalizeTask } from '../notion/tasks.js';
import {
  taskAreas,
  taskPriorities,
  taskStatuses,
  type Task,
} from '../types/task.js';
import { dateOnlySchema } from '../utils/dates.js';

export const queryTasksInputSchema = z
  .object({
    statuses: z.array(z.enum(taskStatuses)).min(1).optional(),
    priorities: z.array(z.enum(taskPriorities)).min(1).optional(),
    areas: z.array(z.enum(taskAreas)).min(1).optional(),
    due_on: dateOnlySchema('due_on').optional(),
    due_on_or_before: dateOnlySchema('due_on_or_before').optional(),
    due_on_or_after: dateOnlySchema('due_on_or_after').optional(),
    overdue_as_of: dateOnlySchema('overdue_as_of').optional(),
    has_due_date: z.boolean().optional(),
    search_text: z.string().trim().min(1).optional(),
    include_done: z.boolean().default(false),
    sort_by: z.enum(['due', 'priority', 'created', 'status']).optional(),
    sort_direction: z.enum(['ascending', 'descending']).default('ascending'),
    limit: z.number().int().min(1).max(1000).default(50),
  })
  .strict();

export type QueryTasksInput = z.input<typeof queryTasksInputSchema>;
export type ParsedQueryTasksInput = z.output<typeof queryTasksInputSchema>;
type QueryFilter = NonNullable<QueryDataSourceParameters['filter']>;
type QuerySorts = NonNullable<QueryDataSourceParameters['sorts']>;
type PropertyFilter = Exclude<QueryFilter, { or: unknown } | { and: unknown }>;
type CompoundFilterItem = PropertyFilter | { or: PropertyFilter[] };

export async function queryTasks(
  notion: NotionGateway,
  dataSourceId: string,
  input: QueryTasksInput,
): Promise<Task[]> {
  const parsed = queryTasksInputSchema.parse(input);
  const filter = buildQueryTasksFilter(parsed);
  const pages = await queryAllPages(
    notion,
    dataSourceId,
    {
      ...(filter === undefined ? {} : { filter }),
      sorts: buildQueryTasksSorts(parsed),
      result_type: 'page',
    },
    parsed.limit,
  );

  return pages.map(normalizeTask);
}

export function buildQueryTasksFilter(
  input: ParsedQueryTasksInput,
): QueryFilter | undefined {
  const filters: CompoundFilterItem[] = [];

  addOrFilter(
    filters,
    input.statuses?.map<PropertyFilter>((status) => ({
      property: 'Status',
      select: { equals: status },
    })),
  );
  addOrFilter(
    filters,
    input.priorities?.map<PropertyFilter>((priority) => ({
      property: 'Priority',
      select: { equals: priority },
    })),
  );
  addOrFilter(
    filters,
    input.areas?.map<PropertyFilter>((area) => ({
      property: 'Area',
      select: { equals: area },
    })),
  );

  if (input.due_on !== undefined) {
    filters.push({ property: 'Due', date: { equals: input.due_on } });
  }
  if (input.due_on_or_before !== undefined) {
    filters.push({
      property: 'Due',
      date: { on_or_before: input.due_on_or_before },
    });
  }
  if (input.due_on_or_after !== undefined) {
    filters.push({
      property: 'Due',
      date: { on_or_after: input.due_on_or_after },
    });
  }
  if (input.overdue_as_of !== undefined) {
    filters.push({
      property: 'Due',
      date: { before: input.overdue_as_of },
    });
  }
  if (input.has_due_date !== undefined) {
    filters.push({
      property: 'Due',
      date: input.has_due_date ? { is_not_empty: true } : { is_empty: true },
    });
  }
  if (input.search_text !== undefined) {
    filters.push({
      property: 'Task',
      title: { contains: input.search_text },
    });
  }
  if (!input.include_done || input.overdue_as_of !== undefined) {
    filters.push({
      property: 'Status',
      select: { does_not_equal: 'Done' },
    });
  }

  if (filters.length === 0) {
    return undefined;
  }
  const onlyFilter = filters[0];
  return filters.length === 1 && onlyFilter !== undefined
    ? onlyFilter
    : { and: filters };
}

export function buildQueryTasksSorts(
  input: Pick<ParsedQueryTasksInput, 'sort_by' | 'sort_direction'>,
): QuerySorts {
  const primary =
    input.sort_by === 'created'
      ? { timestamp: 'created_time' as const, direction: input.sort_direction }
      : input.sort_by === undefined
        ? undefined
        : {
            property: {
              due: 'Due',
              priority: 'Priority',
              status: 'Status',
            }[input.sort_by],
            direction: input.sort_direction,
          };

  if (primary?.timestamp === 'created_time') {
    return [primary];
  }

  return [
    ...(primary === undefined ? [] : [primary]),
    { timestamp: 'created_time', direction: 'ascending' },
  ];
}

function addOrFilter(
  target: CompoundFilterItem[],
  values: PropertyFilter[] | undefined,
): void {
  if (values === undefined || values.length === 0) {
    return;
  }
  const onlyValue = values[0];
  target.push(
    values.length === 1 && onlyValue !== undefined ? onlyValue : { or: values },
  );
}
