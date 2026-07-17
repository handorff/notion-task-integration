import { describe, expect, it, vi } from 'vitest';

import type { NotionGateway } from '../src/notion/client.js';
import { getTask } from '../src/tools/getTask.js';
import { testDataSourceId } from './fixtures/constants.js';
import { notionPage } from './fixtures/notion.js';

describe('getTask', () => {
  it('returns normalized properties and page content', async () => {
    const notion = gateway({
      retrievePage: vi.fn().mockResolvedValue(notionPage()),
      retrievePageMarkdown: vi.fn().mockResolvedValue({
        object: 'page_markdown',
        id: 'page-1',
        markdown: '# Details\n\nBody text',
        truncated: false,
        unknown_block_ids: [],
      }),
    });

    await expect(
      getTask(notion, dataSourceId, { task_id: 'page-1' }),
    ).resolves.toMatchObject({
      id: 'page-1',
      task: 'Write tests',
      content: '# Details\n\nBody text',
      contentTruncated: false,
    });
  });

  it('rejects pages outside the configured data source', async () => {
    const retrievePageMarkdown = vi.fn();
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
      retrievePageMarkdown,
    });

    await expect(
      getTask(notion, dataSourceId, { task_id: 'page-1' }),
    ).rejects.toMatchObject({
      code: 'TASK_NOT_FOUND',
      message: 'No task was found with the supplied page ID.',
    });
    expect(retrievePageMarkdown).not.toHaveBeenCalled();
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
