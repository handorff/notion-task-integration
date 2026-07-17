import { describe, expect, it, vi } from 'vitest';

import type { NotionGateway } from '../src/notion/client.js';
import {
  buildUpdateTaskProperties,
  updateTask,
  updateTaskInputSchema,
} from '../src/tools/updateTask.js';
import { testDataSourceId } from './fixtures/constants.js';
import { notionPage } from './fixtures/notion.js';

describe('updateTask', () => {
  it('updates only explicitly provided fields after ownership validation', async () => {
    const retrievePage = vi
      .fn<NotionGateway['retrievePage']>()
      .mockResolvedValue(notionPage());
    const updateTaskPage = vi
      .fn<NotionGateway['updateTaskPage']>()
      .mockResolvedValue(notionPage());
    const notion = gateway({ retrievePage, updateTaskPage });

    await updateTask(notion, dataSourceId, {
      task_id: 'page-1',
      status: 'Done',
    });

    expect(retrievePage).toHaveBeenCalledWith('page-1');
    expect(updateTaskPage).toHaveBeenCalledWith('page-1', {
      Status: { select: { name: 'Done' } },
    });
  });

  it('builds null clears for every nullable property', () => {
    const parsed = updateTaskInputSchema.parse({
      task_id: 'page-1',
      priority: null,
      area: null,
      due: null,
      notes: null,
    });

    expect(buildUpdateTaskProperties(parsed)).toEqual({
      Priority: { select: null },
      Area: { select: null },
      Due: { date: null },
      Notes: { rich_text: [] },
    });
  });

  it('rejects requests containing no changes', () => {
    expect(() => updateTaskInputSchema.parse({ task_id: 'page-1' })).toThrow(
      'At least one task change is required',
    );
  });

  it('does not update a page outside the configured data source', async () => {
    const updateTaskPage = vi.fn<NotionGateway['updateTaskPage']>();
    const notion = gateway({
      retrievePage: vi.fn().mockResolvedValue(
        notionPage({
          parent: {
            type: 'data_source_id',
            data_source_id: 'another-data-source',
            database_id: 'database-2',
          },
        }),
      ),
      updateTaskPage,
    });

    await expect(
      updateTask(notion, dataSourceId, {
        task_id: 'page-1',
        status: 'Done',
      }),
    ).rejects.toMatchObject({ code: 'TASK_NOT_FOUND' });
    expect(updateTaskPage).not.toHaveBeenCalled();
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
