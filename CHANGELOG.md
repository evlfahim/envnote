# Changelog

## 0.1.0

Initial release.

- Capture: read `.env` + `process.env` + CLI flags into a structured Note (var, value, source, reason, owner)
- Snapshot storage: JSON snapshots in `.envnote/snapshots/`
- Diff: added/removed/changed classification vs latest snapshot
- Report: human-readable Markdown note with per-variable why/owner, drift summary, rollback and next-step commands
- Rollback: revert command (`git checkout -- .env`) and next-step command
- CLI: `init`, `capture`, `diff`, `report`, `rollback`, `export`
- `.env` import/export with quoting/escaping and comment-as-why round-trip
- Pure library core (no UI) for VS Code plugin wrapping
