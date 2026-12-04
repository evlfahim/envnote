import { describe, it, expect } from 'vitest';
import { renderReport, maskValue, rollbackCommand, nextCommand } from '../src/report.js';
import { diffNotes } from '../src/diff.js';
import { emptyNote, type Note } from '../src/schema.js';

function note(overrides: Partial<Note> = {}): Note {
  const n = emptyNote('snap-1', '/tmp/proj', '2026-12-04T00:00:00.000Z');
  n.variables = [
    { name: 'DATABASE_URL', value: 'postgres://localhost/db', source: { kind: 'env-file', detail: '.env' }, reason: 'local dev db' },
    { name: 'API_KEY', value: 'supersecretvalue123', source: { kind: 'process-env', detail: 'process.env' }, reason: '' },
  ];
  n.flags = [{ name: 'port', value: '3000', source: { kind: 'flag', detail: '--port' }, reason: 'dev port' }];
  return { ...n, ...overrides };
}

describe('maskValue', () => {
  it('masks sensitive names', () => {
    expect(maskValue('API_KEY', 'supersecretvalue123')).toBe('su…23');
    expect(maskValue('PASSWORD', 'abc')).toBe('****');
  });
  it('leaves normal values alone', () => {
    expect(maskValue('DATABASE_URL', 'postgres://x')).toBe('postgres://x');
  });
});

describe('renderReport', () => {
  it('renders variables, flags, why, rollback and next', () => {
    const md = renderReport(note());
    expect(md).toContain('# EnvNote');
    expect(md).toContain('DATABASE_URL');
    expect(md).toContain('local dev db');
    expect(md).toContain('--port');
    expect(md).toContain('## Rollback');
    expect(md).toContain('## Next step');
    expect(md).toContain('su…23');
    expect(md).not.toContain('supersecretvalue123');
  });
  it('renders drift summary', () => {
    const prev = note();
    const cur = note();
    cur.variables = [cur.variables[0], { ...cur.variables[1], value: 'changed' }];
    const drift = diffNotes(cur, prev);
    const md = renderReport(cur, drift);
    expect(md).toContain('Drift detected');
    expect(md).toContain('API_KEY');
  });
  it('says no drift when clean', () => {
    const n = note();
    const md = renderReport(n, diffNotes(n, n));
    expect(md).toContain('No drift');
  });
});

describe('rollback/next', () => {
  it('rollback uses git checkout when env-file present', () => {
    expect(rollbackCommand(note())).toBe('git checkout -- .env');
  });
  it('next command captures and reports', () => {
    expect(nextCommand(note())).toContain('envnote capture');
  });
});
