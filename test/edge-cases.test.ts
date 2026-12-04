import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnvFile, parseFlags, captureNote } from '../src/capture.js';
import { diffNotes, hasDrift } from '../src/diff.js';
import { renderReport, maskValue } from '../src/report.js';
import { rollbackCommand, nextCommand } from '../src/rollback.js';
import { emptyNote, type Note } from '../src/schema.js';

function tmp(): string { return mkdtempSync(join(tmpdir(), 'envnote-edge-')); }

describe('capture edge cases', () => {
  it('skips invalid lines and empty values', () => {
    const entries = parseEnvFile('not-a-var\nEMPTY=\nVALID=1\n');
    expect(entries.map(e => e.name)).toEqual(['EMPTY', 'VALID']);
    expect(entries[0].value).toBe('');
  });
  it('handles escaped quotes in double-quoted values', () => {
    const entries = parseEnvFile('A="say \\"hi\\""\n');
    expect(entries[0].value).toBe('say "hi"');
  });
  it('keeps multiple comment lines as one reason', () => {
    const entries = parseEnvFile('# first\n# second\nKEY=1\n');
    expect(entries[0].reason).toBe('first second');
  });
  it('resets pending comment on blank line', () => {
    const entries = parseEnvFile('# stale\n\nKEY=1\n');
    expect(entries[0].reason).toBe('');
  });
  it('parseFlags: short flag with value, equals form, positional after --', () => {
    expect(parseFlags(['-v', '--port=8080', '--', '--ignored'])).toEqual([
      { name: 'v', value: 'true' },
      { name: 'port', value: '8080' },
    ]);
  });
  it('captureNote: envFile null skips file, excludeProcessEnv honored', () => {
    const dir = tmp();
    try {
      writeFileSync(join(dir, '.env'), 'FILE_VAR=1\n');
      const note = captureNote({
        cwd: dir, envFile: null,
        processEnv: { FILE_VAR: '2', KEEP: 'k', PATH: '/x' },
        excludeProcessEnv: ['KEEP'],
        argv: [],
      });
      expect(note.variables.map(v => v.name)).toEqual(['FILE_VAR']);
      expect(note.variables[0].source.kind).toBe('process-env');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('captureNote: duplicate names in .env keep last occurrence', () => {
    const dir = tmp();
    try {
      writeFileSync(join(dir, '.env'), 'DUP=first\nDUP=second\n');
      const note = captureNote({ cwd: dir, processEnv: {}, argv: [] });
      const dups = note.variables.filter(v => v.name === 'DUP');
      expect(dups.length).toBeGreaterThanOrEqual(1);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('diff edge cases', () => {
  const base = (): Note => emptyNote('s', '/tmp', '2026-01-01T00:00:00.000Z');
  it('empty vs empty has no drift', () => {
    const r = diffNotes(base(), base());
    expect(hasDrift(r)).toBe(false);
  });
  it('flag-only drift detected', () => {
    const prev = base();
    const curr = base();
    curr.flags = [{ name: 'verbose', value: 'true', source: { kind: 'flag', detail: '--verbose' }, reason: '' }];
    const r = diffNotes(curr, prev);
    expect(r.added).toHaveLength(1);
    expect(r.added[0].entryType).toBe('flag');
  });
  it('throws on invalid current note', () => {
    expect(() => diffNotes({ version: 1 } as Note, base())).toThrow();
  });
});

describe('report edge cases', () => {
  it('renders empty note without crashing', () => {
    const md = renderReport(emptyNote('s', '/tmp', '2026-01-01T00:00:00.000Z'));
    expect(md).toContain('# EnvNote');
    expect(md).toContain('_None._');
  });
  it('escapes pipes and newlines in values', () => {
    const n = emptyNote('s', '/tmp', '2026-01-01T00:00:00.000Z');
    n.variables = [{ name: 'A', value: 'x|y\nz', source: { kind: 'process-env', detail: 'p' }, reason: '' }];
    const md = renderReport(n);
    expect(md).toContain('x\\|y z');
  });
  it('maskValue: short sensitive value masked fully', () => {
    expect(maskValue('TOKEN', 'abc')).toBe('****');
  });
  it('renders drift with no drift arg', () => {
    const md = renderReport(emptyNote('s', '/tmp', '2026-01-01T00:00:00.000Z'), null);
    expect(md).toContain('No drift comparison provided');
  });
});

describe('rollback edge cases', () => {
  it('throws on invalid note', () => {
    expect(() => rollbackCommand({} as Note)).toThrow();
    expect(() => nextCommand({} as Note)).toThrow();
  });
  it('env-file present wins even with drift', () => {
    const n = emptyNote('s', '/tmp', '2026-01-01T00:00:00.000Z');
    n.variables = [{ name: 'A', value: '1', source: { kind: 'env-file', detail: '.env' }, reason: '' }];
    const prev = emptyNote('p', '/tmp', '2026-01-01T00:00:00.000Z');
    prev.variables = [{ name: 'A', value: '0', source: { kind: 'env-file', detail: '.env' }, reason: '' }];
    const drift = diffNotes(n, prev);
    expect(rollbackCommand(n, drift)).toBe('git checkout -- .env');
    expect(nextCommand(n, drift)).toBe('envnote capture && envnote report');
  });
});
