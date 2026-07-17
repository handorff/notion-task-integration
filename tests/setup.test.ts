import { describe, expect, it } from 'vitest';

describe('project setup', () => {
  it('uses a supported Node.js runtime', () => {
    expect(Number(process.versions.node.split('.')[0])).toBeGreaterThanOrEqual(
      20,
    );
  });
});
