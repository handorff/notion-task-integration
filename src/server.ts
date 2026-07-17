import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z, ZodError } from 'zod';

import type { NotionGateway } from './notion/client.js';
import { createTask, createTaskInputSchema } from './tools/createTask.js';
import {
  dailyTaskBriefing,
  dailyTaskBriefingInputSchema,
} from './tools/dailyTaskBriefing.js';
import { getTask, getTaskInputSchema } from './tools/getTask.js';
import { queryTasks, queryTasksInputSchema } from './tools/queryTasks.js';
import {
  updateTask,
  updateTaskInputShape,
  updateTaskInputSchema,
} from './tools/updateTask.js';
import { taskAreas, taskPriorities, taskStatuses } from './types/task.js';
import { AppError } from './utils/errors.js';
import { writeLog, type LogWriter } from './utils/logging.js';

const taskOutputSchema = z.object({
  id: z.string(),
  url: z.string(),
  task: z.string(),
  status: z.enum(taskStatuses).nullable(),
  priority: z.enum(taskPriorities).nullable(),
  area: z.enum(taskAreas).nullable(),
  due: z.string().nullable(),
  notes: z.string(),
  blockedBy: z.array(z.object({ id: z.string() })),
  blocking: z.array(z.object({ id: z.string() })),
  createdTime: z.string(),
  lastEditedTime: z.string(),
});

const queryTasksOutputSchema = z.object({
  tasks: z.array(taskOutputSchema),
  count: z.number().int().nonnegative(),
});

const taskDetailsOutputSchema = taskOutputSchema.extend({
  content: z.string(),
  contentTruncated: z.boolean(),
});

const dailyTaskBriefingOutputSchema = z.object({
  date: z.string(),
  dueToday: z.array(taskOutputSchema),
  overdue: z.array(taskOutputSchema),
  highPriorityActive: z.array(taskOutputSchema),
  inbox: z.array(taskOutputSchema),
  waiting: z.array(taskOutputSchema),
  upcoming: z.array(taskOutputSchema),
  summary: z.object({
    dueTodayCount: z.number().int().nonnegative(),
    overdueCount: z.number().int().nonnegative(),
    highPriorityCount: z.number().int().nonnegative(),
    inboxCount: z.number().int().nonnegative(),
  }),
});

export function createServer(
  notion: NotionGateway,
  dataSourceId: string,
  logger: LogWriter = writeLog,
): McpServer {
  const server = new McpServer({
    name: 'notion-task-tracker',
    version: '0.1.0',
  });

  server.registerTool(
    'query_tasks',
    {
      title: 'Query Notion tasks',
      description:
        'Query the configured Notion Task Tracker using exact property filters and sorts.',
      inputSchema: queryTasksInputSchema.shape,
      outputSchema: queryTasksOutputSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input, context) => {
      const startedAt = performance.now();
      try {
        const tasks = await queryTasks(notion, dataSourceId, input);
        const output = { tasks, count: tasks.length };
        logger({
          event: 'tool_request',
          tool: 'query_tasks',
          requestId: context.requestId,
          durationMs: Math.round(performance.now() - startedAt),
          success: true,
          resultCount: tasks.length,
        });
        return {
          content: [{ type: 'text', text: JSON.stringify(output) }],
          structuredContent: output,
        };
      } catch (error) {
        const publicError = toPublicError(error);
        logger({
          event: 'tool_request',
          tool: 'query_tasks',
          requestId: context.requestId,
          durationMs: Math.round(performance.now() - startedAt),
          success: false,
          errorCode: publicError.code,
        });
        return {
          content: [{ type: 'text', text: JSON.stringify(publicError) }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    'get_task',
    {
      title: 'Get a Notion task',
      description:
        'Retrieve one task from the configured Task Tracker, including its page content.',
      inputSchema: getTaskInputSchema.shape,
      outputSchema: taskDetailsOutputSchema.shape,
      annotations: readOnlyAnnotations,
    },
    async (input, context) => {
      const startedAt = performance.now();
      try {
        const task = await getTask(notion, dataSourceId, input);
        logger(successLog('get_task', context.requestId, startedAt, 1));
        return {
          content: [{ type: 'text', text: JSON.stringify(task) }],
          structuredContent: { ...task },
        };
      } catch (error) {
        return toolFailure(
          'get_task',
          context.requestId,
          startedAt,
          error,
          logger,
        );
      }
    },
  );

  server.registerTool(
    'create_task',
    {
      title: 'Create a Notion task',
      description: 'Create a task in the configured Notion Task Tracker.',
      inputSchema: createTaskInputSchema.shape,
      outputSchema: taskOutputSchema.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (input, context) => {
      const startedAt = performance.now();
      try {
        const task = await createTask(notion, dataSourceId, input);
        logger(successLog('create_task', context.requestId, startedAt, 1));
        return {
          content: [{ type: 'text', text: JSON.stringify(task) }],
          structuredContent: { ...task },
        };
      } catch (error) {
        return toolFailure(
          'create_task',
          context.requestId,
          startedAt,
          error,
          logger,
        );
      }
    },
  );

  server.registerTool(
    'update_task',
    {
      title: 'Update a Notion task',
      description:
        'Update selected properties of a task in the configured Notion Task Tracker.',
      inputSchema: updateTaskInputShape,
      outputSchema: taskOutputSchema.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input, context) => {
      const startedAt = performance.now();
      try {
        const validated = updateTaskInputSchema.parse(input);
        const task = await updateTask(notion, dataSourceId, validated);
        logger(successLog('update_task', context.requestId, startedAt, 1));
        return {
          content: [{ type: 'text', text: JSON.stringify(task) }],
          structuredContent: { ...task },
        };
      } catch (error) {
        return toolFailure(
          'update_task',
          context.requestId,
          startedAt,
          error,
          logger,
        );
      }
    },
  );

  server.registerTool(
    'daily_task_briefing',
    {
      title: 'Daily task briefing',
      description:
        'Group active Task Tracker work into due, overdue, priority, inbox, waiting, and upcoming sections.',
      inputSchema: dailyTaskBriefingInputSchema.shape,
      outputSchema: dailyTaskBriefingOutputSchema.shape,
      annotations: readOnlyAnnotations,
    },
    async (input, context) => {
      const startedAt = performance.now();
      try {
        const briefing = await dailyTaskBriefing(notion, dataSourceId, input);
        const resultCount =
          briefing.dueToday.length +
          briefing.overdue.length +
          briefing.highPriorityActive.length +
          briefing.inbox.length +
          briefing.waiting.length +
          briefing.upcoming.length;
        logger(
          successLog(
            'daily_task_briefing',
            context.requestId,
            startedAt,
            resultCount,
          ),
        );
        return {
          content: [{ type: 'text', text: JSON.stringify(briefing) }],
          structuredContent: { ...briefing },
        };
      } catch (error) {
        return toolFailure(
          'daily_task_briefing',
          context.requestId,
          startedAt,
          error,
          logger,
        );
      }
    },
  );

  return server;
}

const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

function successLog(
  tool: string,
  requestId: string | number,
  startedAt: number,
  resultCount: number,
) {
  return {
    event: 'tool_request',
    tool,
    requestId,
    durationMs: Math.round(performance.now() - startedAt),
    success: true,
    resultCount,
  };
}

function toolFailure(
  tool: string,
  requestId: string | number,
  startedAt: number,
  error: unknown,
  logger: LogWriter,
) {
  const publicError = toPublicError(error);
  logger({
    event: 'tool_request',
    tool,
    requestId,
    durationMs: Math.round(performance.now() - startedAt),
    success: false,
    errorCode: publicError.code,
  });
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(publicError) }],
    isError: true,
  };
}

function toPublicError(error: unknown): { code: string; message: string } {
  if (error instanceof ZodError) {
    return {
      code: 'INVALID_INPUT',
      message: error.issues[0]?.message ?? 'The tool input is invalid.',
    };
  }
  if (error instanceof AppError) {
    return { code: error.code, message: error.message };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected internal error occurred.',
  };
}
