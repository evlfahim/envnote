/**
 * .env import/export: convert a Note's variables to/from .env file content.
 * Pure functions, no I/O.
 */
import { parseEnvFile } from './capture.js';
import type { Note } from './schema.js';

/** Quote a value if it contains characters that would break .env parsing. */
function quoteValue(value: string): string {
  if (value === '') return '""';
  if (/^[A-Za-z0-9_./:=@%+-]+$/.test(value)) return value;
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * Export a note's variables as .env file content.
 * Reasons are emitted as preceding comment lines. Only env-file/process-env
 * variables are exported (flags are not .env-representable).
 */
export function exportEnvFile(note: Note): string {
  const lines: string[] = [];
  for (const v of note.variables) {
    if (v.reason) lines.push(`# ${v.reason}`);
    lines.push(`${v.name}=${quoteValue(v.value)}`);
  }
  return lines.length ? lines.join('\n') + '\n' : '';
}

/**
 * Import .env file content into structured entries.
 * Alias of parseEnvFile for a symmetric import/export API.
 */
export function importEnvFile(content: string): Array<{ name: string; value: string; reason: string }> {
  return parseEnvFile(content);
}
