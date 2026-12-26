#!/bin/sh
# src/ -> world.js. Needs: npm i three esbuild
cd "$(dirname "$0")/.." && node_modules/.bin/esbuild src/shell.js --bundle --format=esm --minify --outfile=world.js --external:'./wcl/*'
