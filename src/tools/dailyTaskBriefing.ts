import { z } from 'zod';

import type { NotionGateway } from '../notion/client.js';
import { queryAllPages } from '../notion/pagination.js';
import { normalizeTask } from '../notion/tasks.js';
import type { Task } from '../types/task.js';
import {
  addDays,
  dateOnlySchema,
  dueDateInDefaultTimeZone,
  todayInDefaultTimeZone,
} from '../utils/dates.js';

export const dailyTaskBriefingInputSchema = z
  .object({
    date: dateOnlySchema('date').optional(),
    include_waiting: z.boolean().default(true),
    include_inbox: z.boolean().default(true),
    upcoming_days: z.number().int().min(0).max(365).default(7),
  })
  .strict();

export type DailyTaskBriefingInput = z.input<
  typeof dailyTaskBriefingInputSchema
>;

export interface DailyTaskBriefing {
  date: string;
  dueToday: Task[];
  overdue: Task[];
  highPriorityActive: Task[];
  inbox: Task[];
  waiting: Task[];
  upcoming: Task[];
  summary: {
    dueTodayCount: number;
    overdueCount: number;
    highPriorityCount: number;
    inboxCount: number;
  };
}

export async function dailyTaskBriefing(
  notion: NotionGateway,
  dataSourceId: string,
  input: DailyTaskBriefingInput,
): Promise<DailyTaskBriefing> {
  const parsed = dailyTaskBriefingInputSchema.parse(input);
  const date = parsed.date ?? todayInDefaultTimeZone();
  const upcomingThrough = addDays(date, parsed.upcoming_days);
  const pages = await queryAllPages(
    notion,
    dataSourceId,
    {
      filter: {
        property: 'Status',
        select: { does_not_equal: 'Done' },
      },
      sorts: [{ timestamp: 'created_time', direction: 'ascending' }],
      result_type: 'page',
    },
    Number.MAX_SAFE_INTEGER,
  );
  const tasks = pages.map(normalizeTask);
  const dueDate = new Map(
    tasks.map((task) => [task.id, dueDateInDefaultTimeZone(task.due)]),
  );
  const isDueToday = (task: Task) => dueDate.get(task.id) === date;
  const isOverdue = (task: Task) => {
    const due = dueDate.get(task.id);
    return due !== null && due !== undefined && due < date;
  };
  const includeActive = (task: Task) =>
    task.status !== 'Someday' || isDueToday(task) || isOverdue(task);

  const dueToday = tasks.filter(isDueToday).sort(byPriorityThenCreated);
  const overdue = tasks.filter(isOverdue).sort(byDueDate(dueDate));
  const highPriorityActive = tasks
    .filter((task) => task.priority === 'High' && includeActive(task))
    .sort(byDueDate(dueDate));
  const inbox = parsed.include_inbox
    ? tasks.filter((task) => task.status === 'Inbox').sort(byCreated)
    : [];
  const waiting = parsed.include_waiting
    ? tasks.filter((task) => task.status === 'Waiting').sort(byCreated)
    : [];
  const upcoming = tasks
    .filter((task) => {
      const due = dueDate.get(task.id);
      return (
        task.status !== 'Someday' &&
        due !== null &&
        due !== undefined &&
        due > date &&
        due <= upcomingThrough
      );
    })
    .sort(byDueDate(dueDate));

  return {
    date,
    dueToday,
    overdue,
    highPriorityActive,
    inbox,
    waiting,
    upcoming,
    summary: {
      dueTodayCount: dueToday.length,
      overdueCount: overdue.length,
      highPriorityCount: highPriorityActive.length,
      inboxCount: inbox.length,
    },
  };
}

const priorityRank: Record<string, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function byPriorityThenCreated(left: Task, right: Task): number {
  const priorityDifference =
    (priorityRank[left.priority ?? ''] ?? 3) -
    (priorityRank[right.priority ?? ''] ?? 3);
  return priorityDifference || byCreated(left, right);
}

function byCreated(left: Task, right: Task): number {
  return (
    left.createdTime.localeCompare(right.createdTime) ||
    left.id.localeCompare(right.id)
  );
}

function byDueDate(
  dueDates: ReadonlyMap<string, string | null>,
): (left: Task, right: Task) => number {
  return (left, right) => {
    const leftDue = dueDates.get(left.id) ?? '9999-12-31';
    const rightDue = dueDates.get(right.id) ?? '9999-12-31';
    return leftDue.localeCompare(rightDue) || byCreated(left, right);
  };
}
