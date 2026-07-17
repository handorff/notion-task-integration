import type {
  PageObjectResponse,
  QueryDataSourceResponse,
} from '@notionhq/client';
import { describe, expect, it, vi } from 'vitest';

import type { NotionGateway } from '../src/notion/client.js';
import { dailyTaskBriefing } from '../src/tools/dailyTaskBriefing.js';
import { testDataSourceId } from './fixtures/constants.js';
import { notionPage } from './fixtures/notion.js';

describe('dailyTaskBriefing', () => {
  it('groups and sorts active tasks with the specified section semantics', async () => {
    const pages = [
      taskPage('overdue-old', 'Next', 'Low', '2026-07-10'),
      taskPage('overdue-new', 'Someday', 'High', '2026-07-16'),
      taskPage('today-low', 'Next', 'Low', '2026-07-17'),
      taskPage('today-high', 'Someday', 'High', '2026-07-17'),
      taskPage('upcoming-later', 'Waiting', 'Medium', '2026-07-23'),
      taskPage('upcoming-sooner', 'Inbox', 'High', '2026-07-18'),
      taskPage('someday-upcoming', 'Someday', 'High', '2026-07-19'),
      taskPage('no-due-inbox', 'Inbox', null, null),
    ];
    const notion = gatewayWithPages(pages);

    const result = await dailyTaskBriefing(notion, dataSourceId, {
      date: '2026-07-17',
      upcoming_days: 7,
    });

    expect(ids(result.dueToday)).toEqual(['today-high', 'today-low']);
    expect(ids(result.overdue)).toEqual(['overdue-old', 'overdue-new']);
    expect(ids(result.highPriorityActive)).toEqual([
      'overdue-new',
      'today-high',
      'upcoming-sooner',
    ]);
    expect(ids(result.inbox)).toEqual(['no-due-inbox', 'upcoming-sooner']);
    expect(ids(result.waiting)).toEqual(['upcoming-later']);
    expect(ids(result.upcoming)).toEqual(['upcoming-sooner', 'upcoming-later']);
    expect(result.summary).toEqual({
      dueTodayCount: 2,
      overdueCount: 2,
      highPriorityCount: 3,
      inboxCount: 2,
    });
  });

  it('respects inbox and waiting exclusions', async () => {
    const notion = gatewayWithPages([
      taskPage('inbox', 'Inbox', null, null),
      taskPage('waiting', 'Waiting', null, null),
    ]);

    const result = await dailyTaskBriefing(notion, dataSourceId, {
      date: '2026-07-17',
      include_inbox: false,
      include_waiting: false,
    });

    expect(result.inbox).toEqual([]);
    expect(result.waiting).toEqual([]);
    expect(result.summary.inboxCount).toBe(0);
  });
});

function ids(tasks: { id: string }[]): string[] {
  return tasks.map(({ id }) => id);
}

function taskPage(
  id: string,
  status: string,
  priority: string | null,
  due: string | null,
): PageObjectResponse {
  const page = notionPage({ id });
  page.properties['Status'] = {
    id: 'status',
    type: 'select',
    select: { id: `status-${id}`, name: status, color: 'default' },
  };
  page.properties['Priority'] = {
    id: 'priority',
    type: 'select',
    select:
      priority === null
        ? null
        : { id: `priority-${id}`, name: priority, color: 'default' },
  };
  page.properties['Due'] = {
    id: 'due',
    type: 'date',
    date: due === null ? null : { start: due, end: null, time_zone: null },
  };
  return page;
}

function gatewayWithPages(pages: PageObjectResponse[]): NotionGateway {
  const response: QueryDataSourceResponse = {
    object: 'list',
    type: 'page_or_data_source',
    page_or_data_source: {},
    results: pages,
    has_more: false,
    next_cursor: null,
  };
  return {
    retrieveDataSource: vi.fn(),
    queryDataSource: vi.fn().mockResolvedValue(response),
    retrievePage: vi.fn(),
    retrievePageMarkdown: vi.fn(),
    createTaskPage: vi.fn(),
    updateTaskPage: vi.fn(),
  };
}

const dataSourceId = testDataSourceId;
