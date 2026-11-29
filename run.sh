#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PATH="$PWD/.tooling/bin:$PATH"
exec npm run "${1:-dev}"
