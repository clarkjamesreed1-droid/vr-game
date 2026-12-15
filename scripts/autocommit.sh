#!/usr/bin/env bash
# Commit any changes and push. Safe to run when nothing changed.
set -u
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
git add -A
if ! git diff --cached --quiet; then
  files=$(git diff --cached --name-only | head -5 | paste -sd ', ' -)
  git commit -q -m "Auto-save: ${files}" -m "Automated checkpoint commit."
fi
branch=$(git rev-parse --abbrev-ref HEAD)
if git remote get-url origin >/dev/null 2>&1; then
  for i in 1 2 3 4; do
    git push -q -u origin "$branch" 2>/dev/null && break
    sleep $((2**i))
  done
fi
exit 0
