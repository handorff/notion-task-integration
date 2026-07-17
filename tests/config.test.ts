import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config.js';
import { AppError } from '../src/utils/errors.js';
import { testDataSourceId } from './fixtures/constants.js';

const validEnvironment = {
  NOTION_PAT: 'secret-token',
  NOTION_TASK_DATA_SOURCE_ID: testDataSourceId,
};

describe('loadConfig', () => {
  it('loads required values and applies optional defaults', () => {
    expect(loadConfig(validEnvironment)).toEqual({
      notionPat: 'secret-token',
      notionTaskDataSourceId: testDataSourceId,
      port: 3000,
      logLevel: 'info',
    });
  });

  it('fails clearly when required values are missing', () => {
    expect(() => loadConfig({})).toThrow(/NOTION_PAT is required/);
  });

  it('does not expose an invalid token in its error', () => {
    const token = 'must-not-appear';

    try {
      loadConfig({
        NOTION_PAT: token,
        NOTION_TASK_DATA_SOURCE_ID: 'not-a-uuid',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as Error).message).not.toContain(token);
    }
  });
});
