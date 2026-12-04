import { describe, it, expect } from 'vitest';
import { exportEnvFile, importEnvFile } from '../src/envfile.js';
import { emptyNote, type Note } from '../src/schema.js';

function note(vars: Note['variables']): Note {
  const n = emptyNote('snap', '/tmp/x', '2026-01-01T00:00:00.000Z');
  n.variables = vars;
  return n;
}

describe('exportEnvFile', () => {
  it('exports simple unquoted values', () => {
    const n = note([{ name: 'A', value: 'hello', source: { kind: 'env-file', detail: '.env' }, reason: '' }]);
    expect(exportEnvFile(n)).toBe('A=hello\n');
  });
  it('quotes values with spaces and special chars', () => {
    const n = note([{ name: 'A', value: 'a b=c', source: { kind: 'env-file', detail: '.env' }, reason: '' }]);
    expect(exportEnvFile(n)).toBe('A="a b=c"\n');
  });
  it('escapes embedded quotes and backslashes', () => {
    const n = note([{ name: 'A', value: 'say "hi" \\ end', source: { kind: 'env-file', detail: '.env' }, reason: '' }]);
    expect(exportEnvFile(n)).toBe('A="say \\"hi\\" \\\\ end"\n');
  });
  it('emits reason as preceding comment', () => {
    const n = note([{ name: 'A', value: '1', source: { kind: 'env-file', detail: '.env' }, reason: 'needed for db' }]);
    expect(exportEnvFile(n)).toBe('# needed for db\nA=1\n');
  });
  it('round-trips through importEnvFile', () => {
    const n = note([
      { name: 'A', value: 'x y', source: { kind: 'env-file', detail: '.env' }, reason: 'why a' },
      { name: 'B', value: 'plain', source: { kind: 'process-env', detail: 'process.env' }, reason: '' },
    ]);
    const imported = importEnvFile(exportEnvFile(n));
    expect(imported).toEqual([
      { name: 'A', value: 'x y', reason: 'why a' },
      { name: 'B', value: 'plain', reason: '' },
    ]);
  });
  it('returns empty string for empty note', () => {
    expect(exportEnvFile(note([]))).toBe('');
  });
  it('quotes empty value', () => {
    const n = note([{ name: 'A', value: '', source: { kind: 'env-file', detail: '.env' }, reason: '' }]);
    expect(exportEnvFile(n)).toBe('A=""\n');
  });
});

describe('importEnvFile', () => {
  it('parses comments and values', () => {
    expect(importEnvFile('# why\nA=1\nB=two\n')).toEqual([
      { name: 'A', value: '1', reason: 'why' },
      { name: 'B', value: 'two', reason: '' },
    ]);
  });
});
