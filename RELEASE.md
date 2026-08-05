# Release

**Two ways to release.** The automatic CI path is the default; the manual local path is preserved as a fallback. Pick one per release — don't interleave.

Every release goes to **two registries**:

* [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Soulcode.vscode-unwanted-extensions) — VS Code (`vsce`)
* [Open VSX Registry](https://open-vsx.org/extension/Soulcode/vscode-unwanted-extensions) — Cursor, VSCodium, Windsurf, Gitpod, Theia (`ovsx`)

Both get the identical `.vsix` file, built once per release.

## Automatic — via `release-please` (preferred)

1. Merge your work into `develop` with conventional-commit messages (`feat: …` / `fix: …` trigger a release; `chore:` / `docs:` / `test:` / `refactor:` don't).
2. Merge `develop` into `main` when you want to ship.
3. `release-please` opens (or amends) a Pull Request titled `chore(main): release <version>` containing the version bump (`package.json` + `package-lock.json`) and the `CHANGELOG.md` entry.
4. **Before merging it**, push one commit onto the Release PR branch adding the matching entry to [`src/config/releaseMessages.conf.ts`](src/config/releaseMessages.conf.ts), keyed by the exact version in the PR title. This is the in-editor "what's new" popup — release-please cannot write it, and without it users see no update notice.
5. Review and **merge the Release PR**. That creates the tag and the GitHub Release, and triggers the `publish` workflow: it packages the extension, publishes it to both registries and attaches the `.vsix` to the GitHub Release. Hands-off.
6. Back-merge `main` into `develop` so the version bump and changelog travel back to the working branch.

**Version numbers.** `release-please` is configured with `always-bump-patch`, so a release is always `1.2.4 → 1.2.5 → 1.2.6`. That is deliberate: [VERSIONING.md](VERSIONING.md) reserves odd minors (`1.3.x`) for pre-releases, and an automatic minor bump would land on one. To ship a real feature release, put `Release-As: 1.4.0` in a commit body and the next Release PR uses that version.

If the publish workflow fails after a Release PR merge, re-run it from the Actions tab — `publish` → "Run workflow" → enter the tag, leaving `publish: true`. The re-run rebuilds, re-publishes and re-attaches the `.vsix` to the existing GitHub Release. Publishing a version a registry already has will fail; that is expected, and means the publish had in fact succeeded.

### One-time setup

Two repository secrets under *Settings → Secrets and variables → Actions*:

| Secret | Where it comes from |
| --- | --- |
| `VSCE_PAT` | Azure DevOps personal access token for the `Soulcode` publisher, scope *Marketplace → Manage*. |
| `OVSX_PAT` | Access token from the [open-vsx.org](https://open-vsx.org) user settings. |

Getting an Open VSX token requires, once:

1. Log in to [open-vsx.org](https://open-vsx.org) with GitHub.
2. Create an Eclipse Foundation account and sign the **Eclipse Publisher Agreement** from the Open VSX profile page.
3. Claim the publisher namespace: `npx ovsx create-namespace Soulcode -p <token>`.
4. Optional but recommended: request namespace ownership via an issue on [`EclipseFdn/open-vsx.org`](https://github.com/EclipseFdn/open-vsx.org/issues) so the extension shows as *verified* instead of carrying an "unverified publisher" note.

Until `OVSX_PAT` exists the publish workflow **skips** the Open VSX step with a warning instead of failing — the Marketplace release still goes out. Once the secret is added, the next release publishes to both with no further changes.

## Manual — local fallback

Use this when you need to bypass the automated flow: emergency releases, debugging the workflow, or a pre-release.

### Checklist

* Verify first if pre-release or release version — see [VERSIONING.md](VERSIONING.md)!
* Update [README](README.md), [CHANGELOG](CHANGELOG.md)
* Check `package.json` & `package-lock.json` for having the correct version number
* Update the message for the release in [releaseMessages](src/config/releaseMessages.conf.ts)
* Export `VSCE_PAT` and `OVSX_PAT` in your shell — both CLIs read them from the environment
* Execute the building steps according to your release

### Release version

Run `npm run release`, or manually:

Compile the TypeScript code: `npm run compile`

Package the extension: `npm run package`

Publish to the Marketplace: `npm run publish`

Publish to Open VSX: `npm run publish:openvsx`

### Pre-release

Run `npm run pre-release`, or manually:

Compile the TypeScript code: `npm run compile`

Package the extension as a pre-release: `npm run package:preRelease`

Publish to the Marketplace as a pre-release: `npm run publish:preRelease`

Publish to Open VSX as a pre-release: `npm run publish:openvsx:preRelease`

A pre-release can also be shipped through CI: Actions → `publish` → "Run workflow", enter the tag and tick `prerelease`.
