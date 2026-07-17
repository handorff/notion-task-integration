import { describe, expect, it, vi } from 'vitest';

import type { NotionGateway } from '../src/notion/client.js';
import {
  buildCreateTaskProperties,
  createTask,
  createTaskInputSchema,
} from '../src/tools/createTask.js';
import { testDataSourceId } from './fixtures/constants.js';
import { notionPage } from './fixtures/notion.js';

describe('createTask', () => {
  it('defaults status to Inbox and creates under the configured data source', async () => {
    const createTaskPage = vi
      .fn<NotionGateway['createTaskPage']>()
      .mockResolvedValue(notionPage());
    const notion = gateway({ createTaskPage });

    await expect(
      createTask(notion, dataSourceId, { task: ' New task ' }),
    ).resolves.toMatchObject({ id: 'page-1', task: 'Write tests' });
    expect(createTaskPage).toHaveBeenCalledWith(dataSourceId, {
      Task: { title: [{ type: 'text', text: { content: 'New task' } }] },
      Status: { select: { name: 'Inbox' } },
    });
  });

  it('builds all supported optional properties', () => {
    const parsed = createTaskInputSchema.parse({
      task: 'Plan release',
      status: 'In Progress',
      priority: 'High',
      area: 'Work',
      due: '2026-08-01',
      notes: 'Coordinate launch',
    });

    expect(buildCreateTaskProperties(parsed)).toEqual({
      Task: {
        title: [{ type: 'text', text: { content: 'Plan release' } }],
      },
      Status: { select: { name: 'In Progress' } },
      Priority: { select: { name: 'High' } },
      Area: { select: { name: 'Work' } },
      Due: { date: { start: '2026-08-01' } },
      Notes: {
        rich_text: [{ type: 'text', text: { content: 'Coordinate launch' } }],
      },
    });
  });

  it('rejects unsupported fields instead of discarding them', () => {
    expect(() =>
      createTaskInputSchema.parse({ task: 'Task', unsupported: true }),
    ).toThrow(/Unrecognized key/);
  });
});

const dataSourceId = testDataSourceId;

function gateway(overrides: Partial<NotionGateway> = {}): NotionGateway {
  return {
    retrieveDataSource: vi.fn(),
    queryDataSource: vi.fn(),
    retrievePage: vi.fn(),
    retrievePageMarkdown: vi.fn(),
    createTaskPage: vi.fn(),
    updateTaskPage: vi.fn(),
    ...overrides,
  };
}
