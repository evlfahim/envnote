# EnvNote

**A local-first CLI that turns a raw `.env`/flags dump into a human-readable drift note — each variable, flag and why it's set, plus a rollback/next command — so config changes are understood, not just listed.**

No network, no paid services: plain JSON snapshots and Markdown reports in the repo.

> Screenshots: none yet — `docs/screenshots/` is reserved for them.

## Why it's better

| Tool | What it does | What it misses |
| --- | --- | --- |
| **EnvNote** | Captures env/flags into a structured note with per-variable *why*, diffs against the last snapshot, and ends with rollback/next commands | — |
| gookit/config, go-simpler/env | Load config into structs/objects | Never explain *why* a value is set or what changed |
| Plain `.env` dumps | Show values | Zero context, zero history, zero drift |
| ai/env | Personal dotfiles repo | Not a tool — no drift view, no rollback guidance |

Existing tools are libraries with no drift/diff view or rollback guidance. EnvNote is the missing layer on top.

## Features

- Capture current env/flags into a structured note (var, value, source, reason, owner)
- Drift detection: diff current vs last-known snapshot — added / removed / changed
- Per-variable "why" field (comment/rationale) stored alongside the value
- Human-readable Markdown report ending with a rollback command and a next-step command
- Local-first: plain JSON/Markdown files in the repo
- Import/export `.env` and flags as sources
- CLI: `init`, `capture`, `diff`, `report`, `rollback`, `export`
- Core logic as a pure library (no UI) — ready to wrap as a VS Code plugin

## Install

Requires Node.js 20+.

```sh
npm install
npm run build
npm link        # optional: puts `envnote` on your PATH
```

Or run without installing:

```sh
npm run build
node dist/cli.js --help
```

## Run

```sh
envnote init                 # create .envnote/ storage directory
envnote capture              # capture current env/flags into a snapshot
# ... change something ...
envnote diff                 # show added/removed/changed variables & flags
envnote report               # full markdown drift note (stdout)
envnote rollback             # print rollback + next-step command
envnote export               # print current variables as .env content
```

Global options: `--cwd <dir>`, `--env-file <path>` (`none` to skip), `--help`, `--version`.
Anything else is passed through to capture as flags, e.g. `envnote capture --port 8080 --debug`.

## Tests

```sh
npm test           # vitest
npm run build      # tsc
npm run typecheck  # tsc --noEmit
```

## How it works

1. **Capture** (`src/capture.ts`) — parses the `.env` file (`#` comment lines become the per-variable "why"), merges `process.env`, and parses CLI flags (`--flag`, `--flag=value`, `--flag value`, `-f value`).
2. **Snapshot** (`src/snapshot.ts`) — saves the Note as JSON in `.envnote/snapshots/<snapshotId>.json`.
3. **Diff** (`src/diff.ts`) — compares the current Note against the latest snapshot, classifying entries as added / removed / changed.
4. **Report** (`src/report.ts`) — renders Markdown: header, drift summary, variables and flags tables (sensitive values like `*_KEY`, `*_SECRET`, `*_TOKEN`, `*_PASSWORD` are masked), rollback and next-step commands.
5. **Rollback** (`src/rollback.ts`) — emits a revert command (`git checkout -- .env` when an env file is present) and a next-step command (`envnote capture && envnote report` when drift exists).

### .env format

```sh
# Why this is set — the comment above a variable becomes its "why"
DATABASE_URL=postgres://localhost:5432/app
API_TOKEN=secret-value
```

Quoted values (`"..."` / `'...'`) are supported; inline comments after unquoted values are stripped.

## Library usage

The core is a pure library with no CLI/UI dependencies:

```ts
import {
  captureNote, saveSnapshot, loadLatestSnapshot,
  diffNotes, hasDrift, renderReport,
  rollbackCommand, nextCommand, exportEnvFile, importEnvFile,
} from 'envnote';

const note = captureNote({ cwd: process.cwd(), envFile: '.env' });
saveSnapshot(note, process.cwd());

const previous = loadLatestSnapshot(process.cwd());
const drift = previous ? diffNotes(note, previous) : null;
console.log(renderReport(note, drift));
console.log(rollbackCommand(note, drift));
console.log(nextCommand(note, drift));
```

## Wrapping as a VS Code plugin

The core is a pure Node library (no VS Code imports), so the extension is a thin wrapper:

1. Add `envnote` as a dependency (or bundle `dist/`).
2. In `activate()`, call `captureNote()` / `loadLatestSnapshot()` / `diffNotes()` / `renderReport()` directly — no child processes needed.
3. Show the rendered markdown in a webview (`vscode.window.createWebviewPanel`) or a tree view; run `rollbackCommand()` / `nextCommand()` as a "Run command" action.
4. Alternatively, shell out to the CLI (`envnote report`) via `child_process` and stream stdout into the webview.

## License

MIT
