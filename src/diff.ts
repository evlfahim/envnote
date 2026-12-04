/**
 * Drift detection: compare a current note vs a previous snapshot.
 * Pure function, no I/O.
 */
import { assertNote, type DriftChange, type DriftReport, type Note } from './schema.js';

function indexByName<T extends { name: string }>(entries: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const e of entries) map.set(e.name, e);
  return map;
}

function diffEntries<T extends { name: string; value: string }>(
  before: T[],
  after: T[],
  entryType: 'variable' | 'flag',
): { added: DriftChange[]; removed: DriftChange[]; changed: DriftChange[] } {
  const b = indexByName(before);
  const a = indexByName(after);
  const added: DriftChange[] = [];
  const removed: DriftChange[] = [];
  const changed: DriftChange[] = [];
  for (const [name, entry] of a) {
    const prev = b.get(name);
    if (!prev) added.push({ name, kind: 'added', entryType, after: entry.value });
    else if (prev.value !== entry.value)
      changed.push({ name, kind: 'changed', entryType, before: prev.value, after: entry.value });
  }
  for (const [name, entry] of b) {
    if (!a.has(name)) removed.push({ name, kind: 'removed', entryType, before: entry.value });
  }
  const byName = (x: DriftChange, y: DriftChange) => x.name.localeCompare(y.name);
  return { added: added.sort(byName), removed: removed.sort(byName), changed: changed.sort(byName) };
}

/** Compare current note vs previous snapshot. Returns a DriftReport. */
export function diffNotes(current: Note, previous: Note, comparedAt = new Date().toISOString()): DriftReport {
  assertNote(current);
  assertNote(previous);
  const vars = diffEntries(previous.variables, current.variables, 'variable');
  const flags = diffEntries(previous.flags, current.flags, 'flag');
  const report: DriftReport = {
    snapshotId: current.snapshotId,
    comparedAt,
    added: [...vars.added, ...flags.added].sort((x, y) => x.name.localeCompare(y.name)),
    removed: [...vars.removed, ...flags.removed].sort((x, y) => x.name.localeCompare(y.name)),
    changed: [...vars.changed, ...flags.changed].sort((x, y) => x.name.localeCompare(y.name)),
  };
  return report;
}

/** True if the report has any drift. */
export function hasDrift(report: DriftReport): boolean {
  return report.added.length > 0 || report.removed.length > 0 || report.changed.length > 0;
}
