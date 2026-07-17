import { describe, expect, it, vi } from 'vitest';

import { OfficialNotionGateway } from '../src/notion/client.js';
import { testDataSourceId } from './fixtures/constants.js';

const dataSourceResponse = {
  object: 'data_source',
  id: testDataSourceId,
  properties: {},
};

describe('OfficialNotionGateway', () => {
  it('sends authorization and Notion version headers', async () => {
    const mockFetch = vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json(dataSourceResponse)),
    );
    const notion = new OfficialNotionGateway('secret-token', {
      fetch: mockFetch,
    });

    await notion.retrieveDataSource(dataSourceResponse.id);

    const init = mockFetch.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('authorization')).toBe('Bearer secret-token');
    expect(headers.get('notion-version')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('retries a 429 response and then returns the successful response', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          {
            object: 'error',
            status: 429,
            code: 'rate_limited',
            message: 'Slow down.',
            request_id: 'request-1',
          },
          { status: 429, headers: { 'retry-after': '0' } },
        ),
      )
      .mockResolvedValueOnce(Response.json(dataSourceResponse));
    const notion = new OfficialNotionGateway('secret-token', {
      fetch: mockFetch,
      initialRetryDelayMs: 1,
      maxRetryDelayMs: 1,
    });

    await expect(
      notion.retrieveDataSource(dataSourceResponse.id),
    ).resolves.toMatchObject({ id: dataSourceResponse.id });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
