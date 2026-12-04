#!/usr/bin/env node
/**
 * EnvNote CLI: init, capture, diff, report, rollback.
 * Thin wrapper over the pure library (capture/snapshot/diff/report/rollback).
 */
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { VERSION } from './index.js';
import { captureNote } from './capture.js';
import { saveSnapshot, loadLatestSnapshot, snapshotsDir, SNAPSHOT_DIR } from './snapshot.js';
import { diffNotes, hasDrift } from './diff.js';
import { renderReport } from './report.js';
import { rollbackCommand, nextCommand } from './rollback.js';
import { exportEnvFile } from './envfile.js';

const USAGE = `envnote — local-first env/config drift note

Usage: envnote <command> [options]

Commands:
  init       Create .envnote/ storage directory
  capture    Capture current env/flags into a snapshot
  diff       Compare current state vs latest snapshot
  report     Render the markdown drift note (stdout)
  rollback   Print the rollback command for the current state
  export     Print the current variables as .env content (stdout)

Options:
  --help, -h     Show this help
  --version, -v  Show version
  --cwd <dir>    Working directory (default: process.cwd())
  --env-file <p> Path to .env file (default: .env, 'none' to skip)

Examples:
  envnote init
  envnote capture
  envnote diff
  envnote report
  envnote rollback
`;

interface ParsedArgs {
  command: string | null;
  argv: string[];
  cwd: string;
  envFile: string | null;
  help: boolean;
  version: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = {
    command: null,
    argv: [],
    cwd: process.cwd(),
    envFile: '.env',
    help: false,
    version: false,
  };
  const rest = [...argv];
  // first positional is the command
  while (rest.length > 0) {
    const a = rest.shift()!;
    if (a === '--help' || a === '-h') { out.help = true; continue; }
    if (a === '--version' || a === '-v') { out.version = true; continue; }
    if (a === '--cwd') { out.cwd = rest.shift() ?? out.cwd; continue; }
    if (a.startsWith('--cwd=')) { out.cwd = a.slice('--cwd='.length); continue; }
    if (a === '--env-file') {
      const v = rest.shift();
      out.envFile = v === 'none' ? null : (v ?? '.env');
      continue;
    }
    if (a.startsWith('--env-file=')) {
      const v = a.slice('--env-file='.length);
      out.envFile = v === 'none' ? null : v;
      continue;
    }
    if (a.startsWith('-')) { out.argv.push(a); continue; } // unknown flag: pass through to capture
    out.command = a;
    break;
  }
  out.argv = [...out.argv, ...rest];
  return out;
}

function cmdInit(cwd: string): number {
  const dir = snapshotsDir(cwd);
  mkdirSync(dir, { recursive: true });
  console.log(`Initialized ${SNAPSHOT_DIR}/ in ${cwd}`);
  return 0;
}

function cmdCapture(cwd: string, envFile: string | null, argv: string[]): number {
  const note = captureNote({ cwd, envFile, argv, processEnv: process.env });
  const path = saveSnapshot(note, cwd);
  console.log(`Captured snapshot ${note.snapshotId}`);
  console.log(`  variables: ${note.variables.length}, flags: ${note.flags.length}`);
  console.log(`  saved: ${path}`);
  return 0;
}

function cmdDiff(cwd: string, envFile: string | null, argv: string[]): number {
  const previous = loadLatestSnapshot(cwd);
  const current = captureNote({ cwd, envFile, argv, processEnv: process.env });
  if (!previous) {
    console.log('No previous snapshot found — this is the first capture.');
    console.log(`Current: ${current.variables.length} variables, ${current.flags.length} flags.`);
    return 0;
  }
  const drift = diffNotes(current, previous);
  if (!hasDrift(drift)) {
    console.log('No drift — current state matches the latest snapshot.');
    return 0;
  }
  console.log(`Drift vs snapshot ${previous.snapshotId}:`);
  for (const c of drift.added) console.log(`  + ${c.name} (${c.entryType}) = ${c.after}`);
  for (const c of drift.removed) console.log(`  - ${c.name} (${c.entryType}) was ${c.before}`);
  for (const c of drift.changed) console.log(`  ~ ${c.name} (${c.entryType}): ${c.before} → ${c.after}`);
  return 0;
}

function cmdReport(cwd: string, envFile: string | null, argv: string[]): number {
  const previous = loadLatestSnapshot(cwd);
  const current = captureNote({ cwd, envFile, argv, processEnv: process.env });
  const drift = previous ? diffNotes(current, previous) : null;
  process.stdout.write(renderReport(current, drift));
  return 0;
}

function cmdRollback(cwd: string, envFile: string | null, argv: string[]): number {
  const previous = loadLatestSnapshot(cwd);
  const current = captureNote({ cwd, envFile, argv, processEnv: process.env });
  const drift = previous ? diffNotes(current, previous) : null;
  console.log(rollbackCommand(current, drift));
  console.log('');
  console.log(`Next: ${nextCommand(current, drift)}`);
  return 0;
}

function cmdExport(cwd: string, envFile: string | null, argv: string[]): number {
  const note = captureNote({ cwd, envFile, argv, processEnv: process.env });
  process.stdout.write(exportEnvFile(note));
  return 0;
}

export function run(argv: string[]): number {
  const parsed = parseArgs(argv);
  if (parsed.help) { process.stdout.write(USAGE); return 0; }
  if (parsed.version) { console.log(VERSION); return 0; }
  if (!parsed.command) { process.stderr.write(USAGE); return 1; }
  try {
    switch (parsed.command) {
      case 'init': return cmdInit(parsed.cwd);
      case 'capture': return cmdCapture(parsed.cwd, parsed.envFile, parsed.argv);
      case 'diff': return cmdDiff(parsed.cwd, parsed.envFile, parsed.argv);
      case 'report': return cmdReport(parsed.cwd, parsed.envFile, parsed.argv);
      case 'rollback': return cmdRollback(parsed.cwd, parsed.envFile, parsed.argv);
      case 'export': return cmdExport(parsed.cwd, parsed.envFile, parsed.argv);
      case 'help': process.stdout.write(USAGE); return 0;
      default:
        process.stderr.write(`Unknown command: ${parsed.command}\n\n${USAGE}`);
        return 1;
    }
  } catch (err) {
    console.error(`envnote: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

// Run when executed directly
const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  process.exit(run(process.argv.slice(2)));
}
