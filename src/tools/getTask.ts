import { z } from 'zod';

import type { NotionGateway } from '../notion/client.js';
import { normalizeTask, requireTaskPage } from '../notion/tasks.js';
import type { TaskDetails } from '../types/task.js';

export const getTaskInputSchema = z
  .object({
    task_id: z.string().trim().min(1, 'task_id is required'),
  })
  .strict();

export type GetTaskInput = z.input<typeof getTaskInputSchema>;

export async function getTask(
  notion: NotionGateway,
  dataSourceId: string,
  input: GetTaskInput,
): Promise<TaskDetails> {
  const { task_id: taskId } = getTaskInputSchema.parse(input);
  const page = requireTaskPage(await notion.retrievePage(taskId), dataSourceId);
  const content = await notion.retrievePageMarkdown(taskId);

  return {
    ...normalizeTask(page),
    content: content.markdown,
    contentTruncated: content.truncated,
  };
}
