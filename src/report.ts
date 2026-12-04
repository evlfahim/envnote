/**
 * Report: render a Note (+ optional DriftReport) as a human-readable markdown note.
 * Pure function, no I/O.
 */
import { assertNote, type DriftReport, type Note } from './schema.js';
import { hasDrift } from './diff.js';

const SENSITIVE = /(KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|AUTH)/i;

/** Mask values that look sensitive (name-based). */
export function maskValue(name: string, value: string): string {
  if (!SENSITIVE.test(name)) return value;
  if (value.length <= 4) return '****';
  return `${value.slice(0, 2)}…${value.slice(-2)}`;
}

function escapeCell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/** Rollback command: revert the env file to the last committed state. */
export function rollbackCommand(note: Note): string {
  const hasEnvFile = note.variables.some((v) => v.source.kind === 'env-file');
  if (hasEnvFile) return 'git checkout -- .env';
  return 'envnote rollback';
}

/** Next-step command: capture a fresh snapshot and re-render the note. */
export function nextCommand(note: Note): string {
  return 'envnote capture && envnote report';
}

function driftSection(drift: DriftReport | null | undefined): string {
  if (!drift) return '_No drift comparison provided._\n';
  if (!hasDrift(drift)) return '_No drift — current state matches the previous snapshot._\n';
  const lines: string[] = [
    `**Drift detected** — ${drift.added.length} added, ${drift.removed.length} removed, ${drift.changed.length} changed.`,
    '',
  ];
  const fmt = (c: { name: string; entryType: string; before?: string; after?: string }) => {
    const tag = c.entryType === 'flag' ? 'flag' : 'var';
    if (c.before !== undefined && c.after !== undefined) return `- \`${c.name}\` (${tag}): \`${c.before}\` → \`${c.after}\``;
    if (c.after !== undefined) return `- \`${c.name}\` (${tag}): added = \`${c.after}\``;
    return `- \`${c.name}\` (${tag}): removed (was \`${c.before}\`)`;
  };
  if (drift.added.length) { lines.push('**Added**'); for (const c of drift.added) lines.push(fmt(c)); lines.push(''); }
  if (drift.removed.length) { lines.push('**Removed**'); for (const c of drift.removed) lines.push(fmt(c)); lines.push(''); }
  if (drift.changed.length) { lines.push('**Changed**'); for (const c of drift.changed) lines.push(fmt(c)); lines.push(''); }
  return lines.join('\n');
}

function table(rows: string[][], headers: string[]): string {
  if (rows.length === 0) return '_None._\n';
  const out = [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`];
  for (const r of rows) out.push(`| ${r.map(escapeCell).join(' | ')} |`);
  out.push('');
  return out.join('\n');
}

/** Render the full markdown note. */
export function renderReport(note: Note, drift?: DriftReport | null): string {
  assertNote(note);
  const parts: string[] = [];
  parts.push('# EnvNote — drift note', '');
  parts.push(`- **Snapshot:** \`${note.snapshotId}\``);
  parts.push(`- **Captured:** ${note.capturedAt}`);
  parts.push(`- **CWD:** \`${note.cwd}\``);
  parts.push('');
  parts.push('## Drift summary', '');
  parts.push(driftSection(drift));
  parts.push('## Variables', '');
  const varRows = note.variables.map((v) => [
    v.name,
    maskValue(v.name, v.value),
    `${v.source.kind} (${v.source.detail})`,
    v.reason || '—',
    v.owner ?? '—',
  ]);
  parts.push(table(varRows, ['Name', 'Value', 'Source', 'Why', 'Owner']));
  parts.push('## Flags', '');
  const flagRows = note.flags.map((f) => [
    `--${f.name}`,
    maskValue(f.name, f.value),
    `${f.source.kind} (${f.source.detail})`,
    f.reason || '—',
    f.owner ?? '—',
  ]);
  parts.push(table(flagRows, ['Flag', 'Value', 'Source', 'Why', 'Owner']));
  parts.push('## Rollback', '');
  parts.push(`\`${rollbackCommand(note)}\``, '');
  parts.push('## Next step', '');
  parts.push(`\`${nextCommand(note)}\``, '');
  return parts.join('\n');
}
