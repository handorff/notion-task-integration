import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { QueryDataSourceResponse } from '@notionhq/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { NotionGateway } from '../src/notion/client.js';
import { createServer } from '../src/server.js';
import { testDataSourceId } from './fixtures/constants.js';
import { notionPage } from './fixtures/notion.js';

const openServers: { close(): Promise<void> }[] = [];

afterEach(async () => {
  await Promise.all(
    openServers.splice(0).map((connection) => connection.close()),
  );
});

describe('MCP server', () => {
  it('registers all task tools and invokes query_tasks', async () => {
    const queryDataSource = vi
      .fn<NotionGateway['queryDataSource']>()
      .mockResolvedValue(queryResponse());
    const notion: NotionGateway = {
      retrieveDataSource: vi.fn<NotionGateway['retrieveDataSource']>(),
      queryDataSource,
      retrievePage: vi
        .fn<NotionGateway['retrievePage']>()
        .mockResolvedValue(notionPage()),
      retrievePageMarkdown: vi
        .fn<NotionGateway['retrievePageMarkdown']>()
        .mockResolvedValue({
          object: 'page_markdown',
          id: 'page-1',
          markdown: 'Page details',
          truncated: false,
          unknown_block_ids: [],
        }),
      createTaskPage: vi
        .fn<NotionGateway['createTaskPage']>()
        .mockResolvedValue(notionPage()),
      updateTaskPage: vi
        .fn<NotionGateway['updateTaskPage']>()
        .mockResolvedValue(notionPage()),
    };
    const log = vi.fn();
    const server = createServer(notion, dataSourceId, log);
    const client = new Client({ name: 'test-client', version: '1.0.0' });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    openServers.push(server, client);
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    const tools = await client.listTools();
    expect(tools.tools.map(({ name }) => name)).toEqual([
      'query_tasks',
      'get_task',
      'create_task',
      'update_task',
      'daily_task_briefing',
    ]);
    expect(tools.tools[0]?.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
    });

    const result = await client.callTool({
      name: 'query_tasks',
      arguments: { statuses: ['Inbox', 'Next'], limit: 5 },
    });
    expect(result.structuredContent).toMatchObject({ count: 1 });
    expect(queryDataSource).toHaveBeenCalledWith(
      dataSourceId,
      expect.objectContaining({ page_size: 5, result_type: 'page' }),
    );
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: 'query_tasks',
        success: true,
        resultCount: 1,
      }),
    );

    const getResult = await client.callTool({
      name: 'get_task',
      arguments: { task_id: 'page-1' },
    });
    expect(getResult.structuredContent).toMatchObject({
      id: 'page-1',
      content: 'Page details',
    });

    const createResult = await client.callTool({
      name: 'create_task',
      arguments: { task: 'Create from MCP' },
    });
    expect(createResult.structuredContent).toMatchObject({ id: 'page-1' });

    const updateResult = await client.callTool({
      name: 'update_task',
      arguments: { task_id: 'page-1', status: 'Done' },
    });
    expect(updateResult.structuredContent).toMatchObject({ id: 'page-1' });

    const briefingResult = await client.callTool({
      name: 'daily_task_briefing',
      arguments: { date: '2026-01-10' },
    });
    expect(briefingResult.structuredContent).toMatchObject({
      date: '2026-01-10',
      summary: { dueTodayCount: 1 },
    });
  });
});

function queryResponse(): QueryDataSourceResponse {
  return {
    object: 'list',
    type: 'page_or_data_source',
    page_or_data_source: {},
    results: [notionPage()],
    has_more: false,
    next_cursor: null,
  };
}

const dataSourceId = testDataSourceId;
