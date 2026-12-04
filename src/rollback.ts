/**
 * Rollback / next-step commands.
 * Pure functions, no I/O.
 */
import { assertNote, type DriftReport, type Note } from './schema.js';
import { hasDrift } from './diff.js';

/**
 * Revert command for the current note.
 * - If the note came from a .env file, revert it via git.
 * - Otherwise, fall back to the envnote rollback command.
 */
export function rollbackCommand(note: Note, drift?: DriftReport | null): string {
  assertNote(note);
  const hasEnvFile = note.variables.some((v) => v.source.kind === 'env-file');
  if (hasEnvFile) return 'git checkout -- .env';
  if (drift && hasDrift(drift)) return 'envnote rollback';
  return 'envnote rollback';
}

/**
 * Next-step command.
 * - With drift: capture a fresh snapshot and re-render the note.
 * - Without drift: just capture (nothing to re-render).
 */
export function nextCommand(note: Note, drift?: DriftReport | null): string {
  assertNote(note);
  if (drift && hasDrift(drift)) return 'envnote capture && envnote report';
  return 'envnote capture';
}
