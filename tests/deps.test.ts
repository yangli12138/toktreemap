import { describe, expect, it } from 'vitest';
import {
  expandDependencies,
  extractImportSpecifiers,
  resolveSpecifier,
} from '../src/core/deps.js';

describe('dependency graph resolver', () => {
  it('extracts and resolves TS/JS NodeNext, relative, and alias imports', () => {
    const code = `
import { helper } from './utils/helper.js';
import { Button } from '@/components/Button';
export * from './types.js';
const pkg = require('node:fs');
`;
    const specs = extractImportSpecifiers('src/index.ts', code);
    expect(specs).toContain('./utils/helper.js');
    expect(specs).toContain('@/components/Button');
    expect(specs).toContain('./types.js');

    const allFiles = new Set([
      'src/index.ts',
      'src/utils/helper.ts',
      'src/components/Button.tsx',
      'src/types.ts',
    ]);

    expect(resolveSpecifier('src/index.ts', './utils/helper.js', allFiles)).toBe(
      'src/utils/helper.ts',
    );
    expect(resolveSpecifier('src/index.ts', '@/components/Button', allFiles)).toBe(
      'src/components/Button.tsx',
    );
    expect(resolveSpecifier('src/index.ts', 'node:fs', allFiles)).toBeNull();
  });

  it('resolves Python relative imports and Rust crate paths', () => {
    const pyFiles = new Set(['app/main.py', 'app/services/auth.py', 'app/models/__init__.py']);
    const pySpecs = extractImportSpecifiers(
      'app/main.py',
      'from .services.auth import verify\nimport app.models',
    );
    expect(resolveSpecifier('app/main.py', pySpecs[0], pyFiles)).toBe('app/services/auth.py');
    expect(resolveSpecifier('app/main.py', pySpecs[1], pyFiles)).toBe('app/models/__init__.py');

    const rsFiles = new Set(['src/main.rs', 'src/engine/parser.rs']);
    const rsSpecs = extractImportSpecifiers('src/main.rs', 'use crate::engine::parser::parse;');
    expect(resolveSpecifier('src/main.rs', rsSpecs[0], rsFiles)).toBe('src/engine/parser.rs');
  });

  it('expands dependency neighborhoods across hops', () => {
    const graph = new Map([
      ['a.ts', { imports: ['b.ts'], importedBy: [] }],
      ['b.ts', { imports: ['c.ts'], importedBy: ['a.ts'] }],
      ['c.ts', { imports: ['d.ts'], importedBy: ['b.ts'] }],
      ['d.ts', { imports: [], importedBy: ['c.ts'] }],
    ]);

    const oneHop = expandDependencies(['b.ts'], graph, { depth: 1, direction: 'both' });
    expect(new Set(oneHop)).toEqual(new Set(['a.ts', 'b.ts', 'c.ts']));

    const twoHopsOut = expandDependencies(['a.ts'], graph, { depth: 2, direction: 'imports' });
    expect(new Set(twoHopsOut)).toEqual(new Set(['a.ts', 'b.ts', 'c.ts']));
  });
});
