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

The automated release flow ([RELEASE.md](RELEASE.md)) cannot bump minors on its
own without breaking the rule above — a `feat:` commit would take `1.2.4` to
`1.3.0`, which is a pre-release number here. `release-please-config.json`
therefore sets `"versioning": "always-bump-patch"`: automated releases only ever
walk the patch digit of the current even minor (`1.2.4 → 1.2.5 → 1.2.6`).

Moving to the next even minor is a deliberate act: put

```text
Release-As: 1.4.0
```

in a commit body, and the next Release PR carries that version.
