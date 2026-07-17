import { z } from 'zod';

import { AppError } from './utils/errors.js';

const configSchema = z.object({
  NOTION_PAT: z
    .string({ error: 'NOTION_PAT is required' })
    .trim()
    .min(1, 'NOTION_PAT is required'),
  NOTION_TASK_DATA_SOURCE_ID: z
    .string({ error: 'NOTION_TASK_DATA_SOURCE_ID is required' })
    .trim()
    .pipe(z.uuid({ error: 'NOTION_TASK_DATA_SOURCE_ID must be a UUID' })),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  MCP_AUTH_TOKEN: z.string().trim().min(1).optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export interface AppConfig {
  notionPat: string;
  notionTaskDataSourceId: string;
  port: number;
  mcpAuthToken?: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export function loadConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const parsed = configSchema.safeParse(environment);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => issue.message)
      .join('; ');
    throw new AppError(
      'INVALID_CONFIG',
      `Invalid environment configuration: ${details}`,
    );
  }

  return {
    notionPat: parsed.data.NOTION_PAT,
    notionTaskDataSourceId: parsed.data.NOTION_TASK_DATA_SOURCE_ID,
    port: parsed.data.PORT,
    ...(parsed.data.MCP_AUTH_TOKEN === undefined
      ? {}
      : { mcpAuthToken: parsed.data.MCP_AUTH_TOKEN }),
    logLevel: parsed.data.LOG_LEVEL,
  };
}
