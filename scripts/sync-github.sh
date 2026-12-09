#!/bin/sh
# Puts the version about to be deployed on GitHub: plan-2 pushed, main
# fast-forwarded to plan-2 and pushed. Run before every production deploy
# and after the Status commit that follows it. Stops without changing
# anything if the work is not committed or the branches have drifted.
set -e

branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" != "plan-2" ]; then
  echo "sync-github: on branch $branch, expected plan-2. Switch to plan-2 first."
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "sync-github: uncommitted changes. Commit them first, so GitHub and Vercel get the same version:"
  git status --short
  exit 1
fi

git fetch --quiet origin

if ! git merge-base --is-ancestor origin/plan-2 plan-2; then
  echo "sync-github: GitHub's plan-2 has commits this checkout lacks. Pull them first (git pull)."
  exit 1
fi

if ! git merge-base --is-ancestor main plan-2; then
  echo "sync-github: main has commits that are not on plan-2, so it cannot simply move up. Ask before merging."
  exit 1
fi

git push --quiet origin plan-2
if [ "$(git rev-parse main)" != "$(git rev-parse plan-2)" ]; then
  git fetch --quiet . plan-2:main
fi
git push --quiet origin main

echo "sync-github: GitHub main and plan-2 at $(git log -1 --format='%h %s' plan-2)"
