import type { PageObjectResponse } from '@notionhq/client';

import { testDataSourceId } from './constants.js';

export function notionPage(
  overrides: Record<string, unknown> = {},
): PageObjectResponse {
  return {
    object: 'page',
    id: 'page-1',
    created_time: '2026-01-01T12:00:00.000Z',
    last_edited_time: '2026-01-02T12:00:00.000Z',
    created_by: { object: 'user', id: 'user-1' },
    last_edited_by: { object: 'user', id: 'user-1' },
    cover: null,
    icon: null,
    parent: {
      type: 'data_source_id',
      data_source_id: testDataSourceId,
      database_id: 'database-1',
    },
    archived: false,
    is_archived: false,
    in_trash: false,
    is_locked: false,
    properties: {
      Task: {
        id: 'title',
        type: 'title',
        title: [richText('Write tests')],
      },
      Status: {
        id: 'status',
        type: 'select',
        select: { id: 'status-1', name: 'Next', color: 'blue' },
      },
      Priority: {
        id: 'priority',
        type: 'select',
        select: { id: 'priority-1', name: 'High', color: 'red' },
      },
      Area: {
        id: 'area',
        type: 'select',
        select: { id: 'area-1', name: 'Work', color: 'blue' },
      },
      Due: {
        id: 'due',
        type: 'date',
        date: { start: '2026-01-10', end: null, time_zone: null },
      },
      Notes: {
        id: 'notes',
        type: 'rich_text',
        rich_text: [richText('First '), richText('note')],
      },
      'Blocked by': {
        id: 'blocked-by',
        type: 'relation',
        relation: [{ id: 'page-2' }],
        has_more: false,
      },
      Blocking: {
        id: 'blocking',
        type: 'relation',
        relation: [{ id: 'page-3' }],
        has_more: false,
      },
    },
    url: 'https://www.notion.so/page-1',
    public_url: null,
    ...overrides,
  } as PageObjectResponse;
}

function richText(plainText: string) {
  return {
    type: 'text' as const,
    text: { content: plainText, link: null },
    annotations: {
      bold: false,
      italic: false,
      strikethrough: false,
      underline: false,
      code: false,
      color: 'default' as const,
    },
    plain_text: plainText,
    href: null,
  };
}
