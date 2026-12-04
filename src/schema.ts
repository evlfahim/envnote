/**
 * EnvNote note schema.
 *
 * A Note is the structured capture of the current environment: variables,
 * flags, their source, why each is set, and the snapshot id it belongs to.
 * Pure types + validation, no I/O.
 */

export type SourceKind = 'env-file' | 'process-env' | 'flag' | 'default';

export interface Source {
  kind: SourceKind;
  /** e.g. path to the .env file, or flag name, or 'process.env' */
  detail: string;
}

export interface VariableEntry {
  /** Variable name, e.g. DATABASE_URL */
  name: string;
  /** Raw string value */
  value: string;
  source: Source;
  /** Why this is set (comment/rationale). Empty string if unknown. */
  reason: string;
  /** Owner of the setting, if known */
  owner?: string;
}

export interface FlagEntry {
  /** Flag name without leading dashes, e.g. 'port' */
  name: string;
  /** Flag value ('true' for boolean flags) */
  value: string;
  source: Source;
  reason: string;
  owner?: string;
}

export interface Note {
  /** Schema version */
  version: 1;
  /** Snapshot id (timestamp-based or user-provided) */
  snapshotId: string;
  /** ISO 8601 timestamp of capture */
  capturedAt: string;
  /** Working directory the note was captured from */
  cwd: string;
  variables: VariableEntry[];
  flags: FlagEntry[];
}

export interface DriftChange {
  name: string;
  kind: 'added' | 'removed' | 'changed';
  entryType: 'variable' | 'flag';
  before?: string;
  after?: string;
}

export interface DriftReport {
  snapshotId: string;
  comparedAt: string;
  added: DriftChange[];
  removed: DriftChange[];
  changed: DriftChange[];
}

const SOURCE_KINDS: readonly SourceKind[] = ['env-file', 'process-env', 'flag', 'default'];

export function isSourceKind(x: unknown): x is SourceKind {
  return typeof x === 'string' && (SOURCE_KINDS as readonly string[]).includes(x);
}

export function isSource(x: unknown): x is Source {
  if (typeof x !== 'object' || x === null) return false;
  const s = x as Record<string, unknown>;
  return isSourceKind(s.kind) && typeof s.detail === 'string';
}

export function isVariableEntry(x: unknown): x is VariableEntry {
  if (typeof x !== 'object' || x === null) return false;
  const v = x as Record<string, unknown>;
  return (
    typeof v.name === 'string' &&
    typeof v.value === 'string' &&
    isSource(v.source) &&
    typeof v.reason === 'string' &&
    (v.owner === undefined || typeof v.owner === 'string')
  );
}

export function isFlagEntry(x: unknown): x is FlagEntry {
  if (typeof x !== 'object' || x === null) return false;
  const f = x as Record<string, unknown>;
  return (
    typeof f.name === 'string' &&
    typeof f.value === 'string' &&
    isSource(f.source) &&
    typeof f.reason === 'string' &&
    (f.owner === undefined || typeof f.owner === 'string')
  );
}

export function isNote(x: unknown): x is Note {
  if (typeof x !== 'object' || x === null) return false;
  const n = x as Record<string, unknown>;
  return (
    n.version === 1 &&
    typeof n.snapshotId === 'string' &&
    typeof n.capturedAt === 'string' &&
    typeof n.cwd === 'string' &&
    Array.isArray(n.variables) &&
    n.variables.every(isVariableEntry) &&
    Array.isArray(n.flags) &&
    n.flags.every(isFlagEntry)
  );
}

export function assertNote(x: unknown): asserts x is Note {
  if (!isNote(x)) throw new Error('Invalid note: does not match schema');
}

/** Create an empty note skeleton. */
export function emptyNote(snapshotId: string, cwd: string, capturedAt = new Date().toISOString()): Note {
  return { version: 1, snapshotId, capturedAt, cwd, variables: [], flags: [] };
}
