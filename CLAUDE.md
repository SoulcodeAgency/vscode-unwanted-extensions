# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A VS Code extension ("Unwanted Extensions", publisher `Soulcode`) that warns developers when extensions listed as `unwantedRecommendations` are still enabled in a workspace. VS Code cannot disable extensions programmatically, so this extension detects them and guides the user to disable them manually.

## Commands

```bash
npm run compile        # tsc -> out/ (used by tests and F5 debugging)
npm run watch          # tsc watch mode (default build task in VS Code)
npm run lint           # eslint on src/ (flat config: eslint.config.ts)
npm test               # compile + lint + unit tests + integration tests
npm run test:unit      # fast pure-Node unit tests (no VS Code needed) — compile first!
npm run test:integration   # VS Code integration tests — compile first!
npm run esbuild        # esbuild bundle -> dist/extension.js (with sourcemap)
npm run package        # vsce package -> .vsix (via local @vscode/vsce)
```

Two test layers, both fully autonomous:

- **Unit tests** (`src/test/unit/`) — plain Mocha (TDD ui) against the pure logic in `src/core.ts`. Millisecond-fast, no VS Code involved. Put all new logic tests here.
- **Integration tests** — `@vscode/test-electron` downloads a VS Code build into `.vscode-test/` (gitignored) on first run and launches it twice: `src/test/suite/` runs with `exampleProject/` opened as folder (config discovery/merging, command registration, real warning notifications via stubbed `vscode.window.showWarningMessage`), `src/test/suiteWorkspace/` runs with `exampleProject.code-workspace` opened (multi-root + workspace-file `extensions` section).

The integration tests rely on `exampleProject/` fixtures — the built-ins `vscode.typescript-language-features` and `vscode.git@>=0.0.1` in the unwanted lists are what make notifications observable. Changing fixture files means updating the count assertions in both suites.

**npm hook warning:** `.npmrc` sets `ignore-scripts=true`, which also disables npm `pre`/`post` hooks — a `pretest` script would silently never run. Scripts must chain their prerequisites explicitly (`npm test` does compile → lint → unit → integration). Tests run against compiled JS — always `npm run compile` before re-running `test:unit`/`test:integration` standalone.

## Two build outputs — don't confuse them

- `out/` — plain `tsc` output. The test *files* run from here (mocha loads `out/test/**`).
- `dist/extension.js` — esbuild bundle (all deps inlined, `vscode` external). This is what ships; `main` in package.json points here. `vscode:prepublish` builds it minified.

**Trap:** the integration test host loads the *extension itself* from `dist/extension.js` (because of `main`), while the test files come from `out/`. A stale `dist/` means you test old extension code without noticing — always run `npm run esbuild` together with `npm run compile` before integration tests (`npm test` does both).

## Hard constraint: VS Code engine version

`engines.vscode` and `@types/vscode` are deliberately pinned to `1.74.0` (see commit 2e2ef75). This keeps the extension installable on old VS Code versions. **Never bump these two** during dependency updates. Everything else may be updated. Rule: `@types/vscode` must never exceed `engines.vscode`.

Other known update ceilings (re-check before bumping): `typescript` must satisfy typescript-eslint's peer range (currently `<6.1`); runtime deps (`hjson`, `semver`) must keep supporting Node 16, the runtime of VS Code 1.74. The npm `overrides` block pins vulnerable transitive deps of mocha (`diff`, `serialize-javascript`) — drop it once mocha ships fixed versions.

## Architecture

Small codebase, one activation flow. Core rule: **all decision logic lives in `src/core.ts` (pure, no `vscode` import, unit-testable); the vscode API glue lives in `extension.ts`/`utils.ts`.** Keep it that way.

- `src/core.ts` — pure logic: `parseUnwantedEntry` (splits `id@range`), `evaluateUnwantedExtensions` (matching decision: case-insensitive id match, semver range check via `semver.satisfies`, message selection, one finding per extension with last-matching-rule-wins), `mergeConfigs`, `parseConfig` (Hjson parse + `.code-workspace` `extensions`-key unwrap). Takes `log`/`onEntry` callbacks so the extension can wire the output channel and progress UI.
- `src/extension.ts` — `activate()` runs `checkUpdateNotification()` then `checkingExtensions()`, and registers the manual command `vscode-unwanted-extensions.checkPackages`. `checkingExtensions()` maps `vscode.extensions.all` (contains only *enabled* extensions — that's how "enabled" is detected) into plain objects, calls `evaluateUnwantedExtensions`, and shows warnings + a summary dialog that opens the marketplace search. Exports the shared `logger` (output channel "Unwanted extensions").
- `src/utils.ts` — config discovery. Finds all `**/.vscode/extensions*.{json,jsonc}` files (excluding `node_modules`) plus the `.code-workspace` file, reads them, and delegates parsing/merging to core.
- `src/update.ts` + `src/config/releaseMessages.conf.ts` — post-update notification: compares `globalState` "version" against the running version and shows the message from `releaseMessages.conf.ts` if new.
- `src/types.ts` — the `Configs` type (`extensions` sub-key handles `.code-workspace` file format).

### Config file formats the extension reads

1. `.vscode/extensions.json` — standard VS Code file, `unwantedRecommendations` without versions.
2. `.vscode/extensionsVersionCheck.json`/`.jsonc` — custom file supporting `extensionId@semverRange` entries (e.g. `"foo.bar@<2.0.0"`, ranges via `semver.satisfies`).
3. `*.code-workspace` — `extensions.unwantedRecommendations` key.

`exampleProject/` is a manual test fixture containing all three config variants (open it in the Extension Development Host to test).

## Versioning & release

VS Code Marketplace does not support semver prerelease tags. This repo uses: **odd minor = pre-release** (1.1.x, 1.3.x), **even minor = release** (1.2.x, 1.4.x). See VERSIONING.md and RELEASE.md.

Releases are automated with `release-please` (`.github/workflows/release-please.yml`): a push to `main` opens a Release PR, merging it tags + creates the GitHub Release and triggers `.github/workflows/publish.yml`, which builds one `.vsix` and publishes it to **both** the Visual Studio Marketplace (`vsce`, secret `VSCE_PAT`) and the **Open VSX Registry** (`ovsx`, secret `OVSX_PAT` — the registry Cursor/VSCodium install from, see issue #18). `npm run release` / `npm run pre-release` remain as the local fallback and cover both registries too.

**Every cycle ships twice — two Release PRs:** the odd-minor pre-release (`1.3.0`, labelled `pre-release`) and then the even-minor release (`1.4.0`, labelled `release`). The channel is never an input anywhere: `publish.yml` derives `--pre-release` from the parity of the minor in `package.json`, so the number and the channel cannot disagree. `release-please-config.json` uses `always-bump-patch` so nothing crosses a minor boundary by itself; you open a cycle with `Release-As: 1.3.0` in a commit body, and the `promote` job pushes the `Release-As: 1.4.0` commit for the second PR by itself. The Release PR is labelled rather than renamed because release-please parses its own PR title to recover the version on merge (`.github/scripts/label-release-pr.sh`).

Two things release-please cannot do for you: the entry in `src/config/releaseMessages.conf.ts` (keyed by exact version, drives the in-editor update popup) has to be committed onto the Release PR branch before merging it, and `main` has to be back-merged into `develop` afterwards.

## Conventions

- `.npmrc` enforces `save-exact` and `ignore-scripts` — dependency versions are exact, no `^`/`~`.
- Commit messages follow **conventional commits**: `type(scope): Message`, e.g. `fix(maintenance): Fixed types`. The colon is load-bearing — `release-please` ignores anything it cannot parse, so a malformed message silently never ships. `feat:`/`fix:` produce a release, `chore:`/`docs:`/`test:`/`refactor:`/`ci:` do not. (Commits before v1.2.4 use the older `type(Scope) Message` style without the colon.)
- Branches: `develop` is the working branch, `main` holds releases (merged from develop).
