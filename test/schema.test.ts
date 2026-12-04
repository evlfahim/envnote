import { describe, it, expect } from 'vitest';
import { isNote, emptyNote, assertNote, type Note } from '../src/schema.js';

describe('schema', () => {
  it('validates a well-formed note', () => {
    const note: Note = {
      version: 1,
      snapshotId: 'snap-1',
      capturedAt: new Date().toISOString(),
      cwd: '/tmp',
      variables: [{ name: 'A', value: '1', source: { kind: 'env-file', detail: '.env' }, reason: 'why' }],
      flags: [{ name: 'port', value: '8080', source: { kind: 'flag', detail: '--port' }, reason: '' }],
    };
    expect(isNote(note)).toBe(true);
    expect(() => assertNote(note)).not.toThrow();
  });

  it('rejects malformed notes', () => {
    expect(isNote(null)).toBe(false);
    expect(isNote({ version: 2 })).toBe(false);
    expect(isNote(emptyNote('s', '/tmp'))).toBe(true);
    const bad = emptyNote('s', '/tmp');
    (bad.variables as unknown[]).push({ name: 1 });
    expect(isNote(bad)).toBe(false);
  });
});
