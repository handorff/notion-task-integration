import dotenv from 'dotenv';
import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config.js';
import { OfficialNotionGateway } from '../src/notion/client.js';
import { fetchAndValidateSchema } from '../src/notion/schema.js';
import { queryTasks } from '../src/tools/queryTasks.js';

dotenv.config({ quiet: true });

describe.skipIf(process.env['RUN_NOTION_INTEGRATION_TESTS'] !== 'true')(
  'Notion Task Tracker integration',
  () => {
    it('validates the configured schema and queries at most five tasks', async () => {
      const config = loadConfig();
      const notion = new OfficialNotionGateway(config.notionPat);

      await expect(
        fetchAndValidateSchema(notion, config.notionTaskDataSourceId),
      ).resolves.toBeUndefined();
      const tasks = await queryTasks(notion, config.notionTaskDataSourceId, {
        limit: 5,
      });

      expect(tasks.length).toBeLessThanOrEqual(5);
    });
  },
);
