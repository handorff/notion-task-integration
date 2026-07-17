import type { UpdatePageParameters } from '@notionhq/client';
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

export const updateTaskInputShape = {
  task_id: z.string().trim().min(1, 'task_id is required'),
  task: z.string().trim().min(1, 'task must not be empty').optional(),
  status: z.enum(taskStatuses).optional(),
  priority: z.enum(taskPriorities).nullable().optional(),
  area: z.enum(taskAreas).nullable().optional(),
  due: dateOnlySchema('due').nullable().optional(),
  notes: z.string().nullable().optional(),
};

export const updateTaskInputSchema = z
  .object(updateTaskInputShape)
  .strict()
  .superRefine((input, context) => {
    const hasChange = [
      input.task,
      input.status,
      input.priority,
      input.area,
      input.due,
      input.notes,
    ].some((value) => value !== undefined);

    if (!hasChange) {
      context.addIssue({
        code: 'custom',
        message: 'At least one task change is required',
      });
    }
  });

export type UpdateTaskInput = z.input<typeof updateTaskInputSchema>;
type PageProperties = NonNullable<UpdatePageParameters['properties']>;

export async function updateTask(
  notion: NotionGateway,
  dataSourceId: string,
  input: UpdateTaskInput,
): Promise<Task> {
  const parsed = updateTaskInputSchema.parse(input);
  requireTaskPage(await notion.retrievePage(parsed.task_id), dataSourceId);
  const response = await notion.updateTaskPage(
    parsed.task_id,
    buildUpdateTaskProperties(parsed),
  );
  return normalizeTask(requireTaskPage(response, dataSourceId));
}

export function buildUpdateTaskProperties(
  input: z.output<typeof updateTaskInputSchema>,
): PageProperties {
  return {
    ...(input.task === undefined
      ? {}
      : { Task: { title: [text(input.task)] } }),
    ...(input.status === undefined
      ? {}
      : { Status: { select: { name: input.status } } }),
    ...(input.priority === undefined
      ? {}
      : {
          Priority: {
            select: input.priority === null ? null : { name: input.priority },
          },
        }),
    ...(input.area === undefined
      ? {}
      : {
          Area: { select: input.area === null ? null : { name: input.area } },
        }),
    ...(input.due === undefined
      ? {}
      : { Due: { date: input.due === null ? null : { start: input.due } } }),
    ...(input.notes === undefined
      ? {}
      : {
          Notes: {
            rich_text:
              input.notes === null || input.notes === ''
                ? []
                : [text(input.notes)],
          },
        }),
  };
}

function text(content: string) {
  return { type: 'text' as const, text: { content } };
}
