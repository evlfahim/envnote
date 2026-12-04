/**
 * Capture: read .env file + process.env + CLI flags into a Note.
 * Pure-ish: takes injected inputs, no hidden globals except defaults.
 */
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { emptyNote, type FlagEntry, type Note, type VariableEntry } from './schema.js';

export interface CaptureOptions {
  cwd?: string;
  /** Path to .env file (relative to cwd). Defaults to '.env'. Pass null to skip. */
  envFile?: string | null;
  /** Process env to read. Defaults to process.env. */
  processEnv?: Record<string, string | undefined>;
  /** CLI args (without node/script). Defaults to process.argv.slice(2). */
  argv?: string[];
  /** Snapshot id. Defaults to ISO timestamp. */
  snapshotId?: string;
  capturedAt?: string;
  /** Names to exclude from process.env capture (e.g. PATH, HOME). */
  excludeProcessEnv?: string[];
}

/** Parse .env file content. Returns entries with reason from preceding comment lines. */
export function parseEnvFile(content: string): Array<{ name: string; value: string; reason: string }> {
  const entries: Array<{ name: string; value: string; reason: string }> = [];
  let pendingComment = '';
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '') {
      pendingComment = '';
      continue;
    }
    if (line.startsWith('#')) {
      const c = line.replace(/^#\s?/, '').trim();
      if (c) pendingComment = pendingComment ? `${pendingComment} ${c}` : c;
      continue;
    }
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    const name = m[1];
    let value = m[2].trim();
    // strip inline comment for unquoted values
    if (!/^["']/.test(value)) {
      const hashIdx = value.indexOf(' #');
      if (hashIdx >= 0) value = value.slice(0, hashIdx).trimEnd();
    }
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1).replace(/\\(["\\])/g, '$1');
    } else if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1);
    }
    entries.push({ name, value, reason: pendingComment });
    pendingComment = '';
  }
  return entries;
}

/** Parse CLI flags from argv. Supports --flag, --flag=value, --flag value, -f value. */
export function parseFlags(argv: string[]): Array<{ name: string; value: string }> {
  const flags: Array<{ name: string; value: string }> = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      // remaining args are positional; ignore
      break;
    }
    if (!arg.startsWith('-') || arg === '-') continue;
    const body = arg.replace(/^-+/, '');
    const eq = body.indexOf('=');
    if (eq >= 0) {
      flags.push({ name: body.slice(0, eq), value: body.slice(eq + 1) });
      continue;
    }
    // next arg is a value if it doesn't start with '-'
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('-')) {
      flags.push({ name: body, value: next });
      i++;
    } else {
      flags.push({ name: body, value: 'true' });
    }
  }
  return flags;
}

const DEFAULT_EXCLUDE = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'PWD', 'OLDPWD', 'TERM', 'LANG', 'LC_ALL', 'SHLVL', '_'];

export function captureNote(opts: CaptureOptions = {}): Note {
  const cwd = opts.cwd ?? process.cwd();
  const capturedAt = opts.capturedAt ?? new Date().toISOString();
  const snapshotId = opts.snapshotId ?? capturedAt;
  const note = emptyNote(snapshotId, cwd, capturedAt);

  const envFile = opts.envFile === undefined ? '.env' : opts.envFile;
  const fileVars: VariableEntry[] = [];
  if (envFile) {
    const path = resolve(cwd, envFile);
    let content: string | null = null;
    try {
      content = readFileSync(path, 'utf8');
    } catch {
      content = null;
    }
    if (content !== null) {
      for (const e of parseEnvFile(content)) {
        fileVars.push({
          name: e.name,
          value: e.value,
          source: { kind: 'env-file', detail: basename(path) },
          reason: e.reason,
        });
      }
    }
  }

  const processEnv = opts.processEnv ?? process.env;
  const exclude = new Set([...DEFAULT_EXCLUDE, ...(opts.excludeProcessEnv ?? [])]);
  const fileNames = new Set(fileVars.map((v) => v.name));
  const envVars: VariableEntry[] = [];
  for (const [k, v] of Object.entries(processEnv)) {
    if (v === undefined) continue;
    if (exclude.has(k)) continue;
    if (fileNames.has(k)) continue; // env-file wins; avoid duplicate
    envVars.push({
      name: k,
      value: v,
      source: { kind: 'process-env', detail: 'process.env' },
      reason: '',
    });
  }

  note.variables = [...fileVars, ...envVars].sort((a, b) => a.name.localeCompare(b.name));

  const argv = opts.argv ?? process.argv.slice(2);
  const flagEntries: FlagEntry[] = parseFlags(argv).map((f) => ({
    name: f.name,
    value: f.value,
    source: { kind: 'flag', detail: `--${f.name}` },
    reason: '',
  }));
  note.flags = flagEntries.sort((a, b) => a.name.localeCompare(b.name));

  return note;
}
