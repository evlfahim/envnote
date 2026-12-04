import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnvFile, parseFlags, captureNote } from '../src/capture.js';
import { isNote } from '../src/schema.js';

describe('parseEnvFile', () => {
  it('parses basic entries and comments', () => {
    const content = `# Database config\nDATABASE_URL=postgres://x\n\n# Server\nPORT=8080\n`;
    const entries = parseEnvFile(content);
    expect(entries).toEqual([
      { name: 'DATABASE_URL', value: 'postgres://x', reason: 'Database config' },
      { name: 'PORT', value: '8080', reason: 'Server' },
    ]);
  });
  it('handles quoted values and inline comments', () => {
    const entries = parseEnvFile('A="hello world"\nB=plain # comment\nC=\'single\'\n');
    expect(entries.find(e => e.name === 'A')?.value).toBe('hello world');
    expect(entries.find(e => e.name === 'B')?.value).toBe('plain');
    expect(entries.find(e => e.name === 'C')?.value).toBe('single');
  });
  it('supports export prefix', () => {
    expect(parseEnvFile('export FOO=bar\n')[0]).toMatchObject({ name: 'FOO', value: 'bar' });
  });
});

describe('parseFlags', () => {
  it('parses boolean, =value and space-value flags', () => {
    expect(parseFlags(['--verbose', '--port=8080', '--host', 'localhost'])).toEqual([
      { name: 'verbose', value: 'true' },
      { name: 'port', value: '8080' },
      { name: 'host', value: 'localhost' },
    ]);
  });
  it('stops at --', () => {
    expect(parseFlags(['--a', '--', '--b'])).toEqual([{ name: 'a', value: 'true' }]);
  });
});

describe('captureNote', () => {
  it('captures env file + process env + flags into a valid note', () => {
    const dir = mkdtempSync(join(tmpdir(), 'envnote-'));
    try {
      writeFileSync(join(dir, '.env'), '# reason\nAPP_KEY=abc\n');
      const note = captureNote({
        cwd: dir,
        processEnv: { APP_KEY: 'from-env', EXTRA: 'x', PATH: '/usr/bin' },
        argv: ['--debug'],
        snapshotId: 'test',
        capturedAt: '2026-01-01T00:00:00.000Z',
      });
      expect(isNote(note)).toBe(true);
      expect(note.snapshotId).toBe('test');
      const appKey = note.variables.find(v => v.name === 'APP_KEY');
      expect(appKey?.value).toBe('abc'); // env-file wins
      expect(appKey?.source.kind).toBe('env-file');
      expect(appKey?.reason).toBe('reason');
      expect(note.variables.find(v => v.name === 'EXTRA')?.source.kind).toBe('process-env');
      expect(note.variables.find(v => v.name === 'PATH')).toBeUndefined();
      expect(note.flags).toEqual([{ name: 'debug', value: 'true', source: { kind: 'flag', detail: '--debug' }, reason: '' }]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('handles missing .env file gracefully', () => {
    const dir = mkdtempSync(join(tmpdir(), 'envnote-'));
    try {
      const note = captureNote({ cwd: dir, processEnv: {}, argv: [] });
      expect(note.variables).toEqual([]);
      expect(note.flags).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
