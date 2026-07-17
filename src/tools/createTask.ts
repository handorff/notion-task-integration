import type { CreatePageParameters } from '@notionhq/client';
import { z } from 'zod';

import type { NotionGateway } from '../notion/client.js';
import { normalizeTask, requireTaskPage } from '../notion/tasks.js';
import {
  taskAreas,
  taskPriorities,
  taskStatuses,
  type Task,
} from '../types/task.js';
import { dateOnlySchema } from '../utils/dates.js';

export const createTaskInputSchema = z
  .object({
    task: z.string().trim().min(1, 'task is required'),
    status: z.enum(taskStatuses).default('Inbox'),
    priority: z.enum(taskPriorities).optional(),
    area: z.enum(taskAreas).optional(),
    due: dateOnlySchema('due').optional(),
    notes: z.string().optional(),
  })
  .strict();

export type CreateTaskInput = z.input<typeof createTaskInputSchema>;
type PageProperties = NonNullable<CreatePageParameters['properties']>;

export async function createTask(
  notion: NotionGateway,
  dataSourceId: string,
  input: CreateTaskInput,
): Promise<Task> {
  const parsed = createTaskInputSchema.parse(input);
  const response = await notion.createTaskPage(
    dataSourceId,
    buildCreateTaskProperties(parsed),
  );
  return normalizeTask(requireTaskPage(response, dataSourceId));
}

export function buildCreateTaskProperties(
  input: z.output<typeof createTaskInputSchema>,
): PageProperties {
  return {
    Task: { title: [text(input.task)] },
    Status: { select: { name: input.status } },
    ...(input.priority === undefined
      ? {}
      : { Priority: { select: { name: input.priority } } }),
    ...(input.area === undefined
      ? {}
      : { Area: { select: { name: input.area } } }),
    ...(input.due === undefined ? {} : { Due: { date: { start: input.due } } }),
    ...(input.notes === undefined
      ? {}
      : {
          Notes: { rich_text: input.notes === '' ? [] : [text(input.notes)] },
        }),
  };
}

function text(content: string) {
  return { type: 'text' as const, text: { content } };
}
