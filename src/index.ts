import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import dotenv from 'dotenv';

import { loadConfig } from './config.js';
import { OfficialNotionGateway } from './notion/client.js';
import { fetchAndValidateSchema } from './notion/schema.js';
import { createServer } from './server.js';
import { errorMessage } from './utils/errors.js';
import { writeLog } from './utils/logging.js';

async function main(): Promise<void> {
  dotenv.config({ quiet: true });
  const config = loadConfig();
  const notion = new OfficialNotionGateway(config.notionPat);

  await fetchAndValidateSchema(notion, config.notionTaskDataSourceId);
  writeLog({
    event: 'schema_validation_succeeded',
    dataSourceId: config.notionTaskDataSourceId,
  });

  const server = createServer(notion, config.notionTaskDataSourceId);
  await server.connect(new StdioServerTransport());
  writeLog({
    event: 'mcp_server_started',
    transport: 'stdio',
    dataSourceId: config.notionTaskDataSourceId,
  });
}

main().catch((error: unknown) => {
  writeLog({ event: 'startup_failed', message: errorMessage(error) });
  process.exitCode = 1;
});
