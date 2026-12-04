import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emptyNote, type Note } from '../src/schema.js';
import {
  listSnapshots,
  loadLatestSnapshot,
  loadSnapshot,
  saveSnapshot,
  snapshotFileName,
  snapshotsDir,
} from '../src/snapshot.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'envnote-snap-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function makeNote(id: string, capturedAt: string): Note {
  const n = emptyNote(id, dir, capturedAt);
  n.variables.push({ name: 'A', value: '1', source: { kind: 'process-env', detail: 'process.env' }, reason: '' });
  return n;
}

describe('snapshot storage', () => {
  it('saves and loads a snapshot', () => {
    const note = makeNote('2026-12-04T00:00:00.000Z', '2026-12-04T00:00:00.000Z');
    const path = saveSnapshot(note, dir);
    expect(existsSync(path)).toBe(true);
    const loaded = loadSnapshot(dir, note.snapshotId);
    expect(loaded).toEqual(note);
  });

  it('returns null for missing snapshot', () => {
    expect(loadSnapshot(dir, 'nope')).toBeNull();
  });

  it('lists snapshots sorted by capturedAt', () => {
    saveSnapshot(makeNote('b', '2026-12-04T00:02:00.000Z'), dir);
    saveSnapshot(makeNote('a', '2026-12-04T00:01:00.000Z'), dir);
    saveSnapshot(makeNote('c', '2026-12-04T00:03:00.000Z'), dir);
    const all = listSnapshots(dir);
    expect(all.map((n) => n.snapshotId)).toEqual(['a', 'b', 'c']);
  });

  it('loadLatestSnapshot returns the most recent', () => {
    saveSnapshot(makeNote('a', '2026-12-04T00:01:00.000Z'), dir);
    saveSnapshot(makeNote('b', '2026-12-04T00:02:00.000Z'), dir);
    expect(loadLatestSnapshot(dir)?.snapshotId).toBe('b');
  });

  it('loadLatestSnapshot returns null when empty', () => {
    expect(loadLatestSnapshot(dir)).toBeNull();
  });

  it('sanitizes snapshot ids for filenames', () => {
    expect(snapshotFileName('2026-12-04T00:00:00.000Z')).toBe('2026-12-04T00_00_00.000Z.json');
  });

  it('skips invalid files in listing', () => {
    saveSnapshot(makeNote('a', '2026-12-04T00:01:00.000Z'), dir);
    const d = snapshotsDir(dir);
    writeFileSync(join(d, 'broken.json'), '{not json', 'utf8');
    writeFileSync(join(d, 'bad-schema.json'), '{"version":2}', 'utf8');
    const all = listSnapshots(dir);
    expect(all.map((n) => n.snapshotId)).toEqual(['a']);
  });

  it('throws on invalid JSON when loading a specific snapshot', () => {
    const d = snapshotsDir(dir);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'bad.json'), '{nope', 'utf8');
    expect(() => loadSnapshot(dir, 'bad')).toThrow();
  });

  it('round-trips flags too', () => {
    const note = makeNote('x', '2026-12-04T00:00:00.000Z');
    note.flags.push({ name: 'port', value: '3000', source: { kind: 'flag', detail: '--port' }, reason: '' });
    saveSnapshot(note, dir);
    const loaded = loadSnapshot(dir, 'x');
    expect(loaded?.flags).toHaveLength(1);
    expect(readFileSync(snapshotsDir(dir) + '/x.json', 'utf8')).toContain('"port"');
  });
});
