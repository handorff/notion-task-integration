import type { NotionGateway } from './client.js';
import { AppError } from '../utils/errors.js';

const expectedProperties = {
  Task: { type: 'title' },
  Status: {
    type: 'select',
    options: ['Inbox', 'Next', 'In Progress', 'Waiting', 'Someday', 'Done'],
  },
  Priority: { type: 'select', options: ['High', 'Medium', 'Low'] },
  Due: { type: 'date' },
  Area: { type: 'select', options: ['Work', 'Personal', 'Home', 'Errands'] },
  Notes: { type: 'rich_text' },
  'Blocked by': { type: 'relation' },
  Blocking: { type: 'relation' },
} as const;

type PropertyMap = Record<string, unknown>;

export async function fetchAndValidateSchema(
  notion: NotionGateway,
  dataSourceId: string,
): Promise<void> {
  const dataSource = await notion.retrieveDataSource(dataSourceId);
  if (!('properties' in dataSource)) {
    throw schemaError('Notion returned an incomplete data-source schema.');
  }
  validateTaskSchema(dataSource.properties);
}

export function validateTaskSchema(properties: PropertyMap): void {
  for (const [name, expectation] of Object.entries(expectedProperties)) {
    const property = asRecord(properties[name]);
    if (property === undefined) {
      throw schemaError(
        `Expected a ${expectation.type} property named ${name}.`,
      );
    }

    if (property['type'] !== expectation.type) {
      throw schemaError(
        `Expected ${name} to have type ${expectation.type}, but found ${String(property['type'])}.`,
      );
    }

    if ('options' in expectation) {
      const typeConfiguration = asRecord(property[expectation.type]);
      const options = Array.isArray(typeConfiguration?.['options'])
        ? typeConfiguration['options']
        : [];
      const optionNames = new Set(
        options
          .map((option) => asRecord(option)?.['name'])
          .filter((value): value is string => typeof value === 'string'),
      );
      const missing = expectation.options.filter(
        (option) => !optionNames.has(option),
      );

      if (missing.length > 0) {
        throw schemaError(
          `${name} is missing expected option(s): ${missing.join(', ')}.`,
        );
      }
    }
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

function schemaError(message: string): AppError {
  return new AppError('SCHEMA_MISMATCH', message);
}
