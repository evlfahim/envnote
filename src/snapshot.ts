/**
 * Snapshot storage: save/load Note snapshots as JSON in .envnote/.
 * Local-first, no network. Pure-ish: takes cwd, does fs I/O.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertNote, type Note } from './schema.js';

export const SNAPSHOT_DIR = '.envnote';
export const SNAPSHOTS_SUBDIR = 'snapshots';

export function snapshotsDir(cwd: string): string {
  return join(cwd, SNAPSHOT_DIR, SNAPSHOTS_SUBDIR);
}

/** Make a snapshot id filesystem-safe. */
export function snapshotFileName(snapshotId: string): string {
  const safe = snapshotId.replace(/[^A-Za-z0-9._-]/g, '_');
  return `${safe}.json`;
}

export function snapshotPath(cwd: string, snapshotId: string): string {
  return join(snapshotsDir(cwd), snapshotFileName(snapshotId));
}

/** Save a note as a snapshot. Returns the file path written. */
export function saveSnapshot(note: Note, cwd: string): string {
  assertNote(note);
  const dir = snapshotsDir(cwd);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, snapshotFileName(note.snapshotId));
  writeFileSync(path, JSON.stringify(note, null, 2) + '\n', 'utf8');
  return path;
}

/** Load a snapshot by id. Returns null if not found. Throws on invalid JSON/schema. */
export function loadSnapshot(cwd: string, snapshotId: string): Note | null {
  const path = snapshotPath(cwd, snapshotId);
  if (!existsSync(path)) return null;
  const raw = readFileSync(path, 'utf8');
  const parsed = JSON.parse(raw);
  assertNote(parsed);
  return parsed;
}

/** List all snapshots, sorted by capturedAt ascending. */
export function listSnapshots(cwd: string): Note[] {
  const dir = snapshotsDir(cwd);
  if (!existsSync(dir)) return [];
  const notes: Note[] = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      assertNote(parsed);
      notes.push(parsed);
    } catch {
      // skip unreadable/invalid files rather than failing the whole listing
      continue;
    }
  }
  notes.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  return notes;
}

/** Load the most recent snapshot (by capturedAt). Returns null if none. */
export function loadLatestSnapshot(cwd: string): Note | null {
  const all = listSnapshots(cwd);
  return all.length === 0 ? null : all[all.length - 1];
}
