# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A VS Code extension ("Unwanted Extensions", publisher `Soulcode`) that warns developers when extensions listed as `unwantedRecommendations` are still enabled in a workspace. VS Code cannot disable extensions programmatically, so this extension detects them and guides the user to disable them manually.

## Commands

```bash
npm run compile        # tsc -> out/ (used by tests and F5 debugging)
npm run watch          # tsc watch mode (default build task in VS Code)
npm run lint           # eslint on src/
npm test               # compile + lint, then run integration tests
node ./out/test/runTest.js   # run integration tests without pretest
npm run esbuild        # esbuild bundle -> dist/extension.js (with sourcemap)
npm run package        # vsce package -> .vsix
```

Integration tests use `@vscode/test-electron`: they download a VS Code build into `.vscode-test/` (gitignored) on first run, launch it with the extension loaded, and run the Mocha TDD suite from `out/test/suite/`. Tests run against compiled JS — always `npm run compile` before re-running tests.

## Two build outputs — don't confuse them

- `out/` — plain `tsc` output. Used only for running tests and local F5 debugging.
- `dist/extension.js` — esbuild bundle (all deps inlined, `vscode` external). This is what ships; `main` in package.json points here. `vscode:prepublish` builds it minified.

## Hard constraint: VS Code engine version

`engines.vscode` and `@types/vscode` are deliberately pinned to `1.74.0` (see commit 2e2ef75). This keeps the extension installable on old VS Code versions. **Never bump these two** during dependency updates. Everything else may be updated. Rule: `@types/vscode` must never exceed `engines.vscode`.

## Architecture

Small codebase, one activation flow:

- `src/extension.ts` — `activate()` runs `checkUpdateNotification()` then `checkingExtensions()`, and registers the manual command `vscode-unwanted-extensions.checkPackages`. `checkingExtensions()` iterates `unwantedRecommendations`, matches installed extensions (`vscode.extensions.all` contains only *enabled* extensions — that's how "enabled" is detected), applies semver range matching, and shows warnings + a summary dialog that opens the marketplace search. Exports the shared `logger` (output channel "Unwanted extensions").
- `src/utils.ts` — config discovery and merging. Finds all `**/.vscode/extensions*.{json,jsonc}` files (excluding `node_modules`) plus the `.code-workspace` file, parses them with Hjson (tolerates comments), and merges `recommendations`/`unwantedRecommendations` across all files.
- `src/update.ts` + `src/config/releaseMessages.conf.ts` — post-update notification: compares `globalState` "version" against the running version and shows the message from `releaseMessages.conf.ts` if new.
- `src/types.ts` — the `Configs` type (`extensions` sub-key handles `.code-workspace` file format).

### Config file formats the extension reads

1. `.vscode/extensions.json` — standard VS Code file, `unwantedRecommendations` without versions.
2. `.vscode/extensionsVersionCheck.json`/`.jsonc` — custom file supporting `extensionId@semverRange` entries (e.g. `"foo.bar@<2.0.0"`, ranges via `semver.satisfies`).
3. `*.code-workspace` — `extensions.unwantedRecommendations` key.

`exampleProject/` is a manual test fixture containing all three config variants (open it in the Extension Development Host to test).

## Versioning & release

VS Code Marketplace does not support semver prerelease tags. This repo uses: **odd minor = pre-release** (1.1.x, 1.3.x), **even minor = release** (1.2.x, 1.4.x). See VERSIONING.md and RELEASE.md. Per release: update CHANGELOG.md and add an entry to `src/config/releaseMessages.conf.ts` (keyed by exact version). Release via `npm run release` / `npm run pre-release`.

## Conventions

- `.npmrc` enforces `save-exact` and `ignore-scripts` — dependency versions are exact, no `^`/`~`.
- Commit messages follow `type(Scope) Message`, e.g. `fix(Maintenance) Fixed types`.
- Branches: `develop` is the working branch, `main` holds releases (merged from develop).
