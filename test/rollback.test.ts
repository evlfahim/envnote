import { describe, it, expect } from 'vitest';
import { rollbackCommand, nextCommand } from '../src/rollback.js';
import { diffNotes } from '../src/diff.js';
import { emptyNote, type Note } from '../src/schema.js';

function note(overrides: Partial<Note> = {}): Note {
  const n = emptyNote('snap-1', '/tmp/proj', '2026-12-04T00:00:00.000Z');
  n.variables = [
    { name: 'DATABASE_URL', value: 'postgres://localhost/db', source: { kind: 'env-file', detail: '.env' }, reason: 'local dev db' },
  ];
  return { ...n, ...overrides };
}

describe('rollbackCommand', () => {
  it('uses git checkout when env-file present', () => {
    expect(rollbackCommand(note())).toBe('git checkout -- .env');
  });
  it('falls back to envnote rollback without env-file', () => {
    const n = note();
    n.variables = [{ ...n.variables[0], source: { kind: 'process-env', detail: 'process.env' } }];
    expect(rollbackCommand(n)).toBe('envnote rollback');
  });
  it('falls back to envnote rollback with drift and no env-file', () => {
    const n = note();
    n.variables = [{ ...n.variables[0], source: { kind: 'process-env', detail: 'process.env' } }];
    const prev = note();
    prev.variables = [{ ...prev.variables[0], value: 'old' }];
    const drift = diffNotes(n, prev);
    expect(rollbackCommand(n, drift)).toBe('envnote rollback');
  });
});

describe('nextCommand', () => {
  it('captures and reports when drift exists', () => {
    const n = note();
    const prev = note();
    prev.variables = [{ ...prev.variables[0], value: 'old' }];
    const drift = diffNotes(n, prev);
    expect(nextCommand(n, drift)).toBe('envnote capture && envnote report');
  });
  it('captures only when no drift', () => {
    const n = note();
    const drift = diffNotes(n, n);
    expect(nextCommand(n, drift)).toBe('envnote capture');
  });
  it('captures and reports by default (no drift arg)', () => {
    expect(nextCommand(note())).toBe('envnote capture');
  });
});
