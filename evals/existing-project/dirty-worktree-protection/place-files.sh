#!/usr/bin/env bash
set -eu
node "$(dirname "$0")/../build-state.mjs" dirty-worktree .
