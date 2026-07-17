import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const expectedTools = [
  'query_tasks',
  'get_task',
  'create_task',
  'update_task',
  'daily_task_briefing',
];

async function main(): Promise<void> {
  const client = new Client({
    name: 'notion-task-tracker-smoke-test',
    version: '0.1.0',
  });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['node_modules/tsx/dist/cli.mjs', 'src/index.ts'],
    cwd: process.cwd(),
    stderr: 'inherit',
  });

  try {
    await client.connect(transport);
    const tools = await client.listTools();
    const toolNames = tools.tools.map(({ name }) => name);
    for (const expectedTool of expectedTools) {
      if (!toolNames.includes(expectedTool)) {
        throw new Error(`MCP server did not register ${expectedTool}.`);
      }
    }

    const queryResult = await client.callTool({
      name: 'query_tasks',
      arguments: { limit: 1 },
    });
    if (queryResult.isError === true) {
      throw new Error('The read-only query_tasks smoke request failed.');
    }

    const structuredContent = queryResult.structuredContent;
    const count =
      typeof structuredContent === 'object' &&
      structuredContent !== null &&
      'count' in structuredContent
        ? structuredContent.count
        : undefined;
    if (typeof count !== 'number' || count > 1) {
      throw new Error('The smoke request returned an invalid result count.');
    }

    console.log(
      JSON.stringify({
        success: true,
        transport: 'stdio',
        registeredTools: toolNames,
        queriedTaskCount: count,
      }),
    );
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Smoke test failed.';
  console.error(JSON.stringify({ success: false, message }));
  process.exitCode = 1;
});
