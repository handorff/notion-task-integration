import {
  APIResponseError,
  Client,
  isNotionClientError,
  type GetDataSourceResponse,
  type GetPageResponse,
  type CreatePageParameters,
  type CreatePageResponse,
  type PageObjectResponse,
  type QueryDataSourceParameters,
  type QueryDataSourceResponse,
  type UpdatePageParameters,
  type UpdatePageResponse,
} from '@notionhq/client';

import { AppError } from '../utils/errors.js';

export type DataSourceQuery = Omit<QueryDataSourceParameters, 'data_source_id'>;
export type PageMarkdownResponse = Awaited<
  ReturnType<Client['pages']['retrieveMarkdown']>
>;

export interface NotionGateway {
  retrieveDataSource(dataSourceId: string): Promise<GetDataSourceResponse>;
  queryDataSource(
    dataSourceId: string,
    query: DataSourceQuery,
  ): Promise<QueryDataSourceResponse>;
  retrievePage(pageId: string): Promise<GetPageResponse>;
  retrievePageMarkdown(pageId: string): Promise<PageMarkdownResponse>;
  createTaskPage(
    dataSourceId: string,
    properties: NonNullable<CreatePageParameters['properties']>,
  ): Promise<CreatePageResponse>;
  updateTaskPage(
    pageId: string,
    properties: NonNullable<UpdatePageParameters['properties']>,
  ): Promise<UpdatePageResponse>;
}

export interface NotionClientOptions {
  maxRetries?: number;
  initialRetryDelayMs?: number;
  maxRetryDelayMs?: number;
  fetch?: typeof globalThis.fetch;
}

export class OfficialNotionGateway implements NotionGateway {
  private readonly client: Client;

  public constructor(token: string, options: NotionClientOptions = {}) {
    this.client = new Client({
      auth: token,
      notionVersion: Client.defaultNotionVersion,
      retry: {
        maxRetries: options.maxRetries ?? 3,
        initialRetryDelayMs: options.initialRetryDelayMs ?? 500,
        maxRetryDelayMs: options.maxRetryDelayMs ?? 10_000,
      },
      ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    });
  }

  public async retrieveDataSource(
    dataSourceId: string,
  ): Promise<GetDataSourceResponse> {
    try {
      return await this.client.dataSources.retrieve({
        data_source_id: dataSourceId,
      });
    } catch (error) {
      throw mapNotionError(error);
    }
  }

  public async queryDataSource(
    dataSourceId: string,
    query: DataSourceQuery,
  ): Promise<QueryDataSourceResponse> {
    try {
      return await this.client.dataSources.query({
        data_source_id: dataSourceId,
        ...query,
      });
    } catch (error) {
      throw mapNotionError(error);
    }
  }

  public async retrievePage(pageId: string): Promise<GetPageResponse> {
    try {
      return await this.client.pages.retrieve({ page_id: pageId });
    } catch (error) {
      throw mapNotionError(error, true);
    }
  }

  public async retrievePageMarkdown(
    pageId: string,
  ): Promise<PageMarkdownResponse> {
    try {
      return await this.client.pages.retrieveMarkdown({ page_id: pageId });
    } catch (error) {
      throw mapNotionError(error, true);
    }
  }

  public async createTaskPage(
    dataSourceId: string,
    properties: NonNullable<CreatePageParameters['properties']>,
  ): Promise<CreatePageResponse> {
    try {
      return await this.client.pages.create({
        parent: { type: 'data_source_id', data_source_id: dataSourceId },
        properties,
      });
    } catch (error) {
      throw mapNotionError(error);
    }
  }

  public async updateTaskPage(
    pageId: string,
    properties: NonNullable<UpdatePageParameters['properties']>,
  ): Promise<UpdatePageResponse> {
    try {
      return await this.client.pages.update({ page_id: pageId, properties });
    } catch (error) {
      throw mapNotionError(error, true);
    }
  }
}

export function fullPages(
  response: QueryDataSourceResponse,
): PageObjectResponse[] {
  return response.results.filter(
    (result): result is PageObjectResponse =>
      result.object === 'page' && 'properties' in result,
  );
}

function mapNotionError(error: unknown, taskLookup = false): AppError {
  if (error instanceof APIResponseError) {
    if (error.status === 401 || error.status === 403) {
      return new AppError(
        'NOTION_UNAUTHORIZED',
        'The Notion token was rejected or cannot access the Task Tracker.',
        { cause: error },
      );
    }

    if (error.status === 429) {
      return new AppError(
        'NOTION_RATE_LIMITED',
        'Notion rate-limited the request after retry attempts were exhausted.',
        { cause: error },
      );
    }

    if (error.status === 404 && taskLookup) {
      return new AppError(
        'TASK_NOT_FOUND',
        'No task was found with the supplied page ID.',
        { cause: error },
      );
    }

    return new AppError(
      'NOTION_API_ERROR',
      `Notion returned HTTP ${String(error.status)}.`,
      { cause: error },
    );
  }

  if (isNotionClientError(error)) {
    return new AppError(
      'NOTION_API_ERROR',
      'The Notion request could not be completed.',
      { cause: error },
    );
  }

  return new AppError('NOTION_API_ERROR', 'The Notion request failed.', {
    cause: error,
  });
}
