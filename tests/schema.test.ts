import { describe, expect, it } from 'vitest';

import { validateTaskSchema } from '../src/notion/schema.js';

const options = (names: string[]) => names.map((name) => ({ name }));

function validProperties(): Record<string, unknown> {
  return {
    Task: { type: 'title', title: {} },
    Status: {
      type: 'select',
      select: {
        options: options([
          'Inbox',
          'Next',
          'In Progress',
          'Waiting',
          'Someday',
          'Done',
        ]),
      },
    },
    Priority: {
      type: 'select',
      select: { options: options(['High', 'Medium', 'Low']) },
    },
    Due: { type: 'date', date: {} },
    Area: {
      type: 'select',
      select: { options: options(['Work', 'Personal', 'Home', 'Errands']) },
    },
    Notes: { type: 'rich_text', rich_text: {} },
    'Blocked by': { type: 'relation', relation: {} },
    Blocking: { type: 'relation', relation: {} },
  };
}

describe('validateTaskSchema', () => {
  it('accepts the expected Task Tracker schema', () => {
    expect(() => validateTaskSchema(validProperties())).not.toThrow();
  });

  it('reports missing properties by name and expected type', () => {
    const properties = validProperties();
    delete properties['Status'];

    expect(() => validateTaskSchema(properties)).toThrow(
      'Expected a select property named Status.',
    );
  });

  it('reports incompatible property types', () => {
    const properties = validProperties();
    properties['Due'] = { type: 'rich_text', rich_text: {} };

    expect(() => validateTaskSchema(properties)).toThrow(
      'Expected Due to have type date, but found rich_text.',
    );
  });

  it('reports missing enum options', () => {
    const properties = validProperties();
    properties['Priority'] = {
      type: 'select',
      select: { options: options(['Medium', 'Low']) },
    };

    expect(() => validateTaskSchema(properties)).toThrow(
      'Priority is missing expected option(s): High.',
    );
  });
});
