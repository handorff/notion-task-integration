import { describe, expect, it } from 'vitest';

import { normalizeTask } from '../src/notion/tasks.js';
import { notionPage } from './fixtures/notion.js';

describe('normalizeTask', () => {
  it('normalizes Task Tracker properties and relation IDs', () => {
    expect(normalizeTask(notionPage())).toEqual({
      id: 'page-1',
      url: 'https://www.notion.so/page-1',
      task: 'Write tests',
      status: 'Next',
      priority: 'High',
      area: 'Work',
      due: '2026-01-10',
      notes: 'First note',
      blockedBy: [{ id: 'page-2' }],
      blocking: [{ id: 'page-3' }],
      createdTime: '2026-01-01T12:00:00.000Z',
      lastEditedTime: '2026-01-02T12:00:00.000Z',
    });
  });

  it('uses safe empty values for missing optional properties', () => {
    const page = notionPage({ properties: {} });

    expect(normalizeTask(page)).toMatchObject({
      task: '',
      status: null,
      priority: null,
      area: null,
      due: null,
      notes: '',
      blockedBy: [],
      blocking: [],
    });
  });
});
