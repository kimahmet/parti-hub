#!/bin/sh
# Build the dev preview copy (DEV skip buttons on) into $1.
set -e
node build.mjs --dev >/dev/null
mkdir -p "$1"
cp -R www/. "$1/"
grep -q 'data-skip' "$1/index.html"
