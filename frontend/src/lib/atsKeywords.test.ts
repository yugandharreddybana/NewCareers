import { describe, expect, it } from 'vitest';
import { buildAtsKeywords, partitionAtsKeywords } from './atsKeywords';

describe('atsKeywords', () => {
  it('builds keywords from tech stack', () => {
    const keys = buildAtsKeywords({ techStack: ['React', 'TypeScript'], targetRoles: [] });
    expect(keys).toContain('React');
    expect(keys).toContain('TypeScript');
  });

  it('partitions matched vs unmatched', () => {
    const { matched, unmatched } = partitionAtsKeywords(
      'We use React and Node for our platform.',
      ['React', 'TypeScript', 'GraphQL'],
    );
    expect(matched).toEqual(['React']);
    expect(unmatched).toContain('TypeScript');
    expect(unmatched).toContain('GraphQL');
  });
});
