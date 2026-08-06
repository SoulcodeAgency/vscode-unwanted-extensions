# Versioning of this extensions

<https://code.visualstudio.com/api/working-with-extensions/publishing-extension#prerelease-extensions>

> VSCODE extensions only support x.y.z, not SEMVER! (-alpha)

Make sure to use the right command for **pre releases**!

## pre-release (odd)

⚠️ Make sure that pre-releases have separate version numbers, like **1.1** / **1.3** etc.

> `major.ODD_NUMBER.patch`

## release version (even)

Real releases should stick to **1.2** / **1.4** etc.

> `major.EVEN_NUMBER.patch`

## How this interacts with `release-please`

Every cycle ships **both** numbers, in this order:

```text
1.3.0   pre-release   (odd minor)   -> published with --pre-release
1.4.0   release       (even minor)  -> published as the stable version
```

So the automated flow ([RELEASE.md](RELEASE.md)) produces **two Release PRs per
cycle**, each labelled `pre-release` or `release`. The version is the single
source of truth for the channel: `publish.yml` derives `--pre-release` from the
minor's parity, so the number and the channel cannot disagree.

`release-please-config.json` sets `"versioning": "always-bump-patch"` so nothing
crosses a minor boundary by itself — an automatic `feat:` bump would walk
`1.2.4 → 1.3.0` and silently turn a release into a pre-release. Crossing is
always deliberate, via a commit body footer:

```text
Release-As: 1.3.0
```

You write that once, to open a cycle. The promotion to `1.4.0` afterwards is
pushed by the release workflow itself.

Patch bumps stay inside their channel, which is what you want: `1.3.0 → 1.3.1`
is another pre-release, `1.4.0 → 1.4.1` another release.
