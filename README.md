# EnvNote

A local-first CLI that turns a raw `.env`/flags dump into a human-readable **drift note** — each variable, flag and why it's set, plus a rollback/next command — so config changes are understood, not just listed.

No network, no paid services: plain JSON snapshots and Markdown reports in the repo.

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

## Quick start

```sh
envnote init                 # create .envnote/ storage directory
envnote capture              # capture current env/flags into a snapshot
# ... change something ...
envnote diff                 # show added/removed/changed variables & flags
envnote report               # full markdown drift note (stdout)
envnote rollback             # print rollback + next-step command
envnote export               # print current variables as .env content
```

## Commands

| Command | What it does |
| --- | --- |
| `init` | Create `.envnote/snapshots/` in the working directory |
| `capture` | Read `.env` + `process.env` + CLI flags into a Note and save it as a snapshot |
| `diff` | Compare current state vs the latest snapshot; prints added/removed/changed entries |
| `report` | Render the full markdown note: drift summary, per-variable why/owner, rollback & next commands |
| `rollback` | Print the rollback command (e.g. `git checkout -- .env`) and the next-step command |
| `export` | Print current variables as `.env` content (flags are not `.env`-representable) |

Global options:

- `--cwd <dir>` — working directory (default: current directory)
- `--env-file <path>` — path to the `.env` file (default: `.env`; `none` to skip)
- `--help`, `--version`

Anything else is passed through to capture as flags, e.g. `envnote capture --port 8080 --debug`.

## How it works

1. **Capture** (`src/capture.ts`) — parses the `.env` file (with `#` comment lines as the per-variable "why"), merges `process.env` (excluding nothing by default; pass `excludeProcessEnv` via the library), and parses CLI flags (`--flag`, `--flag=value`, `--flag value`, `-f value`).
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
2. In the extension's `activate()`, call `captureNote()` / `loadLatestSnapshot()` / `diffNotes()` / `renderReport()` directly — no child processes needed.
3. Show the rendered markdown in a webview (`vscode.window.createWebviewPanel`) or a tree view; run `rollbackCommand()` / `nextCommand()` as a "Run command" action.
4. Alternatively, shell out to the CLI (`envnote report`) via `child_process` and stream stdout into the webview.

## Development

```sh
npm test           # vitest
npm run build      # tsc
npm run typecheck  # tsc --noEmit
```

## License

MIT
