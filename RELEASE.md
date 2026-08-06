# Release

**Two ways to release.** The automatic CI path is the default; the manual local path is preserved as a fallback. Pick one per release — don't interleave.

Every release goes to **two registries**:

* [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Soulcode.vscode-unwanted-extensions) — VS Code (`vsce`)
* [Open VSX Registry](https://open-vsx.org/extension/Soulcode/vscode-unwanted-extensions) — Cursor, VSCodium, Windsurf, Gitpod, Theia (`ovsx`)

Both get the identical `.vsix` file, built once per release.

## Automatic — via `release-please` (preferred)

**Every cycle ships twice: a pre-release first, then the release.** Following
[VERSIONING.md](VERSIONING.md), the pre-release takes the odd minor (`1.3.0`)
and the release that follows it takes the even one (`1.4.0`). So each cycle
produces **two Release PRs**, and each is labelled with the channel it will
publish to:

| Release PR | Version | Label | What merging it does |
| --- | --- | --- | --- |
| 1st | odd minor, `1.3.0` | `pre-release` | publishes with `--pre-release` to both registries — only users who opted into pre-releases get it |
| 2nd | even minor, `1.4.0` | `release` | publishes the stable version to both registries |

Nothing anywhere asks you which channel a release is: the **version decides**.
`publish.yml` reads the minor's parity out of `package.json` and adds
`--pre-release` on odd. A mismatch between the number and the channel is
therefore not possible.

### The cycle

1. Merge your work into `develop` with conventional-commit messages (`feat: …` / `fix: …` trigger a release; `chore:` / `docs:` / `test:` / `refactor:` don't).
2. Merge `develop` into `main` when you want to ship. **Put `Release-As: 1.3.0` in a commit body** (next odd minor) — that opens the cycle. Without it the automation proposes a patch of the current even minor, which would be a release without a pre-release in front of it.
3. `release-please` opens the **pre-release PR**, `chore(main): release 1.3.0`, labelled `pre-release`, containing the version bump (`package.json` + `package-lock.json`) and the `CHANGELOG.md` entry.
4. **Before merging it**, push one commit onto the Release PR branch adding the matching entry to [`src/config/releaseMessages.conf.ts`](src/config/releaseMessages.conf.ts), keyed by the exact version in the PR title. This is the in-editor "what's new" popup — release-please cannot write it, and without it users see no update notice.
5. Merge it. That tags, creates the GitHub Release, and publishes the pre-release to both registries.
6. The **release PR** (`chore(main): release 1.4.0`, labelled `release`) is then opened **automatically** — the workflow pushes an empty commit carrying `Release-As: 1.4.0`, so you don't have to remember it. It sits there until you merge it.
7. Soak the pre-release for as long as you want. When you're happy, repeat step 4 for `1.4.0` and merge the release PR. Same code, now published as the stable version.
8. Back-merge `main` into `develop` so the version bumps and changelog travel back to the working branch.

**Fixing something during the soak.** A `fix:` commit landing on `main` while
the release PR is open is folded into that pending `1.4.0` — it does *not*
automatically get its own pre-release. If you want to test the fix as a
pre-release first, put `Release-As: 1.3.1` in its commit body; the later
`Release-As` wins and the PR goes back to being a pre-release.

If the publish workflow fails after a Release PR merge, re-run it from the Actions tab — `publish` → "Run workflow" → enter the tag, leaving `publish: true`. The re-run rebuilds, re-publishes and re-attaches the `.vsix` to the existing GitHub Release. Publishing a version a registry already has will fail; that is expected, and means the publish had in fact succeeded.

**Branch protection.** Step 6 pushes that empty commit to `main` as
`github-actions[bot]`. If `main` is protected, allow the Actions bot to push or
the promotion step fails — the pre-release is out by then, and the release PR
just has to be opened by hand with a `Release-As: 1.4.0` commit.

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

A pre-release can also be shipped through CI: Actions → `publish` → "Run workflow" and enter the tag. There is no pre-release checkbox — the workflow reads the parity of the minor in the tagged `package.json`, so an odd-minor tag publishes as a pre-release on its own.
