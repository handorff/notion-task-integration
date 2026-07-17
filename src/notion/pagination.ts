import type { PageObjectResponse } from '@notionhq/client';

import {
  fullPages,
  type DataSourceQuery,
  type NotionGateway,
} from './client.js';

const notionMaximumPageSize = 100;

export async function queryAllPages(
  notion: NotionGateway,
  dataSourceId: string,
  query: DataSourceQuery,
  limit: number,
): Promise<PageObjectResponse[]> {
  const pages: PageObjectResponse[] = [];
  let cursor: string | undefined;

  do {
    const response = await notion.queryDataSource(dataSourceId, {
      ...query,
      page_size: Math.min(notionMaximumPageSize, limit - pages.length),
      ...(cursor === undefined ? {} : { start_cursor: cursor }),
    });
    pages.push(...fullPages(response).slice(0, limit - pages.length));
    cursor = response.has_more
      ? (response.next_cursor ?? undefined)
      : undefined;
  } while (cursor !== undefined && pages.length < limit);

  return pages;
}
