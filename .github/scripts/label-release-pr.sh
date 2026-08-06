#!/usr/bin/env bash
# Marks the open release-please PR with the channel it will publish to.
#
# Every cycle ships twice - an odd-minor pre-release first, then the even-minor
# release (see VERSIONING.md). Which one a Release PR is, is decided by the
# version it carries, so this says it on the PR instead of making the reviewer
# work out the minor's parity.
#
# Labels rather than renames on purpose: release-please parses the Release PR
# *title* to recover the version when the PR merges ("must be able to parse out
# the component and version from the pull request"), so editing the title risks
# breaking the release. Labels and comments are not parsed.
#
# Requires GH_TOKEN and REPO in the environment. Safe to run repeatedly.
set -euo pipefail

pr=$(gh pr list --repo "$REPO" --state open --limit 50 \
  --json number,headRefName,title \
  --jq '[.[] | select(.headRefName | startswith("release-please"))][0] // empty')

if [ -z "$pr" ]; then
  echo "No open Release PR; nothing to label."
  exit 0
fi

number=$(echo "$pr" | jq -r .number)
version=$(echo "$pr" | jq -r .title | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n1)

if [ -z "$version" ]; then
  echo "::warning::Could not read a version out of Release PR #$number; skipping the channel label."
  exit 0
fi

minor=$(echo "$version" | cut -d. -f2)
if [ $((minor % 2)) -eq 1 ]; then
  keep="pre-release"
  drop="release"
  colour="fbca04"
  note="🚧 **Pre-release \`$version\`** (odd minor). Merging this publishes to both registries with \`--pre-release\`, so only users who opted into pre-releases get it. The matching **release** PR is opened automatically once this one has shipped."
else
  keep="release"
  drop="pre-release"
  colour="0e8a16"
  note="🚀 **Release \`$version\`** (even minor). Merging this publishes the stable version to both registries."
fi

echo "Release PR #$number carries $version -> $keep"

# --force makes label creation idempotent across runs.
gh label create "$keep" --repo "$REPO" --color "$colour" \
  --description "Release channel, see VERSIONING.md" --force

gh pr edit "$number" --repo "$REPO" --add-label "$keep"
# The PR can carry the other label from an earlier version proposal; removing a
# label that isn't there is an error, so this is allowed to fail.
gh pr edit "$number" --repo "$REPO" --remove-label "$drop" 2>/dev/null || true

# Only say it once - release-please amends this PR on every push to main.
if gh pr view "$number" --repo "$REPO" --json comments --jq '.comments[].body' \
    | grep -qF "\`$version\`"; then
  echo "Channel comment for $version already present."
else
  gh pr comment "$number" --repo "$REPO" --body "$note"
fi
