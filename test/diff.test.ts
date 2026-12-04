import { describe, expect, it } from 'vitest';
import { diffNotes, hasDrift } from '../src/index.js';
import type { Note } from '../src/index.js';

function note(overrides: Partial<Note> = {}): Note {
  return {
    version: 1,
    snapshotId: 'snap-1',
    capturedAt: '2026-12-04T00:00:00.000Z',
    cwd: '/tmp/x',
    variables: [],
    flags: [],
    ...overrides,
  };
}

const v = (name: string, value: string) => ({
  name, value, source: { kind: 'process-env' as const, detail: 'process.env' }, reason: '',
});
const f = (name: string, value: string) => ({
  name, value, source: { kind: 'flag' as const, detail: name }, reason: '',
});

describe('diffNotes', () => {
  it('reports no drift for identical notes', () => {
    const n = note({ variables: [v('A', '1')], flags: [f('port', '8080')] });
    const r = diffNotes(n, n);
    expect(r.added).toHaveLength(0);
    expect(r.removed).toHaveLength(0);
    expect(r.changed).toHaveLength(0);
    expect(hasDrift(r)).toBe(false);
  });

  it('classifies added, removed, changed variables and flags', () => {
    const prev = note({
      variables: [v('KEEP', '1'), v('CHANGED', 'old'), v('GONE', 'x')],
      flags: [f('port', '8080'), f('debug', 'true')],
    });
    const curr = note({
      snapshotId: 'snap-2',
      variables: [v('KEEP', '1'), v('CHANGED', 'new'), v('NEW', 'y')],
      flags: [f('port', '9090'), f('debug', 'true'), f('verbose', 'true')],
    });
    const r = diffNotes(curr, prev);
    expect(r.snapshotId).toBe('snap-2');
    expect(r.added.map(c => c.name).sort()).toEqual(['NEW', 'verbose']);
    expect(r.removed.map(c => c.name)).toEqual(['GONE']);
    expect(r.changed.map(c => c.name).sort()).toEqual(['CHANGED', 'port']);
    const ch = r.changed.find(c => c.name === 'CHANGED')!;
    expect(ch.before).toBe('old');
    expect(ch.after).toBe('new');
    expect(ch.entryType).toBe('variable');
    expect(hasDrift(r)).toBe(true);
  });

  it('marks entryType correctly for flags', () => {
    const prev = note({ flags: [f('port', '1')] });
    const curr = note({ flags: [f('port', '2')] });
    const r = diffNotes(curr, prev);
    expect(r.changed[0].entryType).toBe('flag');
  });

  it('throws on invalid notes', () => {
    expect(() => diffNotes({} as Note, note())).toThrow();
  });
});
