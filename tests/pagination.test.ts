import type { QueryDataSourceResponse } from '@notionhq/client';
import { describe, expect, it, vi } from 'vitest';

import type { NotionGateway } from '../src/notion/client.js';
import { queryAllPages } from '../src/notion/pagination.js';
import { notionPage } from './fixtures/notion.js';

describe('queryAllPages', () => {
  it('follows cursors and returns all rows up to the limit', async () => {
    const firstPage = response([notionPage()], true, 'next-page');
    const secondPage = response(
      [notionPage({ id: 'page-2' }), notionPage({ id: 'page-3' })],
      false,
      null,
    );
    const queryDataSource = vi
      .fn<NotionGateway['queryDataSource']>()
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);
    const notion = {
      retrieveDataSource: vi.fn<NotionGateway['retrieveDataSource']>(),
      queryDataSource,
      retrievePage: vi.fn<NotionGateway['retrievePage']>(),
      retrievePageMarkdown: vi.fn<NotionGateway['retrievePageMarkdown']>(),
      createTaskPage: vi.fn<NotionGateway['createTaskPage']>(),
      updateTaskPage: vi.fn<NotionGateway['updateTaskPage']>(),
    };

    const pages = await queryAllPages(notion, 'data-source', {}, 2);

    expect(pages.map(({ id }) => id)).toEqual(['page-1', 'page-2']);
    expect(queryDataSource).toHaveBeenNthCalledWith(
      2,
      'data-source',
      expect.objectContaining({ start_cursor: 'next-page', page_size: 1 }),
    );
  });
});

function response(
  results: QueryDataSourceResponse['results'],
  hasMore: boolean,
  nextCursor: string | null,
): QueryDataSourceResponse {
  return {
    object: 'list',
    type: 'page_or_data_source',
    page_or_data_source: {},
    results,
    has_more: hasMore,
    next_cursor: nextCursor,
  };
}
