# EnvNote

> A local-first CLI that turns a raw .env/flags dump into a human-readable drift note — each variable, flag and why it's set, plus a rollback/next command — so config changes are understood, not just listed.

Task: EnvNote: local-first env/config drift note that captures variables, flags and why each is set, ending in a rollback/next command; better than .env dumps by explaining the why, later a VS Code plugin #devtools #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- gookit/config and go-simpler/env load config but never explain why a value is set or what changed
- Plain .env dumps show values with zero context or history
- ai/env is a personal dotfiles repo, not a tool
- Existing tools are libraries with no drift/diff view or rollback guidance

## Features
- Capture current env/flags into a structured note (var, value, source, reason, owner)
- Drift detection: diff current vs last-known snapshot and flag added/removed/changed vars
- Per-variable 'why' field (comment/rationale) stored alongside the value
- Human-readable markdown report ending with a rollback command and a next-step command
- Local-first: plain JSON/Markdown files in the repo, no network or paid services
- Import/export .env and flags (CLI args) as sources
- CLI: init, capture, diff, report, rollback
- Core logic as a pure library (no UI) so it can be wrapped as a VS Code plugin

## Stack
TypeScript/Node (Node 20+, zero runtime deps or minimal), plain CLI + JSON/Markdown storage, vitest for tests

## Becoming a plugin
VS Code extension: the core is a pure Node library (capture/diff/report functions with no VS Code imports); the extension is a thin wrapper that activates a webview/tree view showing the drift note and runs the CLI commands via child_process or the library directly

## Steps
- [x] 1. Scaffold npm project (package.json, tsconfig, vitest) and add a smoke test
- [x] 2. Define the note schema (variables, flags, source, reason, snapshot id) in src/schema.ts
- [x] 3. Implement capture: read .env file + process.env + CLI flags into a note object
- [x] 4. Implement snapshot storage: save/load snapshots as JSON in .envnote/
- [x] 5. Implement diff: compare current note vs latest snapshot, classify added/removed/changed
- [x] 6. Implement report: render markdown note with per-var why, drift summary, rollback and next command
- [x] 7. Implement rollback: emit a revert command (e.g. git checkout / env restore) and next-step command
- [ ] 8. Wire CLI commands (init, capture, diff, report, rollback) in src/cli.ts
- [ ] 9. Add tests for capture, diff, report, rollback (vitest)
- [ ] 10. Add .env import/export and flag parsing edge cases
- [ ] 11. Write README: install, run, capture/diff/report/rollback usage, and how to wrap as a VS Code plugin
