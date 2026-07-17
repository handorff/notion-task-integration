# Notion Task Tracker MCP Server

A narrowly scoped TypeScript MCP server for querying and maintaining one Notion Task Tracker with exact database filters. It validates the live schema at startup and exposes structured tools for querying, retrieving, creating, updating, and briefing tasks.

## Prerequisites

- Node.js 20 or newer
- A Notion internal integration token (personal access token)
- The Task Tracker shared with that integration
- The Task Tracker data-source ID

Create an internal integration from Notion's **My integrations** page, give it read and update-content capabilities, and copy its internal integration secret. In Notion, open the Task Tracker, choose **Connections**, and connect only that integration. This project uses that secret as its PAT.

### Find the data-source ID

The database ID visible in a Notion URL is not always the data-source ID required by the current API. Copy the database ID from the Task Tracker URL, then retrieve the database and use the matching entry from its `data_sources` array:

```bash
curl --request GET "https://api.notion.com/v1/databases/YOUR_DATABASE_ID" \
  --header "Authorization: Bearer $NOTION_PAT" \
  --header "Notion-Version: 2025-09-03"
```

Store the returned data-source `id` in `NOTION_TASK_DATA_SOURCE_ID`. The server confirms that it is accessible and has the expected properties every time it starts.

## Setup

```bash
npm install
cp .env.example .env
```

Set the two required values in `.env`:

```dotenv
NOTION_PAT=your_secret_token
NOTION_TASK_DATA_SOURCE_ID=
```

Then start the stdio server:

```bash
npm run dev
```

Startup validates the live Task Tracker schema before accepting MCP requests. Structured startup logs are written to stderr so stdout remains reserved for MCP messages.

## MCP client configuration

Configure a local MCP client to run this project from its absolute path. For a client that accepts a JSON server configuration:

```json
{
  "mcpServers": {
    "notion-task-tracker": {
      "command": "node",
      "args": ["node_modules/tsx/dist/cli.mjs", "src/index.ts"],
      "cwd": "/absolute/path/to/notion-task-integration"
    }
  }
}
```

This launches the server process directly so package-manager output cannot interfere with MCP protocol messages on stdout. For a production-style local configuration, run `npm run build` and use `"args": ["dist/index.js"]` instead.

### `query_tasks`

Queries use exact Notion filters, cursor pagination, a default limit of 50, and exclude `Done` by default.

```json
{
  "statuses": ["Inbox", "Next"],
  "sort_by": "due",
  "sort_direction": "ascending",
  "limit": 50
}
```

Other supported fields are `priorities`, `areas`, `due_on`, `due_on_or_before`, `due_on_or_after`, `overdue_as_of`, `has_due_date`, `search_text`, and `include_done`. All input dates use `YYYY-MM-DD`.

### `get_task`

Returns normalized task properties, relation IDs, and page content when present.

```json
{ "task_id": "notion-page-id" }
```

### `create_task`

Creates a task with an `Inbox` status by default.

```json
{
  "task": "Prepare launch checklist",
  "priority": "High",
  "area": "Work",
  "due": "2026-08-01",
  "notes": "Coordinate with the release team."
}
```

### `update_task`

Updates only explicitly supplied properties. Use `null` to clear priority, area, due, or notes. For example, mark a task done:

```json
{ "task_id": "notion-page-id", "status": "Done" }
```

Or clear its due date:

```json
{ "task_id": "notion-page-id", "due": null }
```

### `daily_task_briefing`

Returns structured due-today, overdue, high-priority, Inbox, Waiting, and upcoming sections. Its default date is today in `America/New_York`.

```json
{
  "include_waiting": true,
  "include_inbox": true,
  "upcoming_days": 7
}
```

## Development checks

```bash
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
```

An optional read-only live check validates the schema and queries no more than five tasks:

```bash
npm run test:integration
```

It requires a configured `.env`; normal unit tests never require a real token.

For an end-to-end check that starts the real stdio server, lists all tools, and queries no more than one task:

```bash
npm run smoke
```

The integration and smoke checks are read-only. They never invoke `create_task` or `update_task`.

## Security

The token is loaded only from the environment and is never accepted as a tool argument, returned in tool results, or intentionally logged. `.env` is ignored by Git. The server is restricted to `NOTION_TASK_DATA_SOURCE_ID` and exposes no generic Notion proxy.

A Notion internal integration token can carry broad access. Share only the required Task Tracker with the integration. To rotate it, replace the integration secret in Notion and update `.env`; to revoke it, delete or disable the integration in Notion's integration settings and remove the local token.

## Current limitations

- Stdio transport only; `PORT` and `MCP_AUTH_TOKEN` are reserved for a future HTTP transport.
- No relation editing, page-body editing, OAuth, or multi-workspace support.
- Relation IDs exposed by the page response are normalized, but relation pagination is not yet expanded.

## Future remote deployment

The Notion gateway and task business logic do not depend on MCP transport classes, so a remote transport can reuse them without rewriting the connector. A future HTTP deployment should add MCP Streamable HTTP transport, require `MCP_AUTH_TOKEN` or stronger authentication, terminate TLS at a trusted proxy, keep the PAT in a secret manager, apply request and rate limits, and run the same startup schema validation. OAuth and multi-workspace routing remain separate future features.
