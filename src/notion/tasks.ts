import type { PageObjectResponse } from '@notionhq/client';

import {
  taskAreas,
  taskPriorities,
  taskStatuses,
  type Task,
} from '../types/task.js';
import { AppError } from '../utils/errors.js';

export function requireTaskPage(
  page: { object: string; id: string },
  dataSourceId: string,
): PageObjectResponse {
  if (!('properties' in page) || !('parent' in page)) {
    throw taskNotFound();
  }

  const fullPage = page as PageObjectResponse;
  if (
    fullPage.parent.type !== 'data_source_id' ||
    fullPage.parent.data_source_id !== dataSourceId
  ) {
    throw taskNotFound();
  }

  return fullPage;
}

export function normalizeTask(page: PageObjectResponse): Task {
  const task = page.properties['Task'];
  const status = page.properties['Status'];
  const priority = page.properties['Priority'];
  const area = page.properties['Area'];
  const due = page.properties['Due'];
  const notes = page.properties['Notes'];
  const blockedBy = page.properties['Blocked by'];
  const blocking = page.properties['Blocking'];

  return {
    id: page.id,
    url: page.url,
    task:
      task?.type === 'title'
        ? task.title.map((item) => item.plain_text).join('')
        : '',
    status:
      status?.type === 'select'
        ? allowedValue(status.select?.name, taskStatuses)
        : null,
    priority:
      priority?.type === 'select'
        ? allowedValue(priority.select?.name, taskPriorities)
        : null,
    area:
      area?.type === 'select'
        ? allowedValue(area.select?.name, taskAreas)
        : null,
    due: due?.type === 'date' ? (due.date?.start ?? null) : null,
    notes:
      notes?.type === 'rich_text'
        ? notes.rich_text.map((item) => item.plain_text).join('')
        : '',
    blockedBy:
      blockedBy?.type === 'relation'
        ? blockedBy.relation.map(({ id }) => ({ id }))
        : [],
    blocking:
      blocking?.type === 'relation'
        ? blocking.relation.map(({ id }) => ({ id }))
        : [],
    createdTime: page.created_time,
    lastEditedTime: page.last_edited_time,
  };
}

function allowedValue<const T extends readonly string[]>(
  value: string | undefined,
  allowed: T,
): T[number] | null {
  return value !== undefined && allowed.includes(value) ? value : null;
}

function taskNotFound(): AppError {
  return new AppError(
    'TASK_NOT_FOUND',
    'No task was found with the supplied page ID.',
  );
}
