#!/bin/sh
# Build the dev preview copy (DEV skip buttons on) into $1 for the claude.ai artifact.
set -e
mkdir -p "$1"
cp index.html pack.js x.js pose.js yt.js manifest.json icon-512.png "$1/"
sed -i '' 's/^const DEV=false;.*/const DEV=true;/' "$1/index.html"
grep -q '^const DEV=true;' "$1/index.html"
