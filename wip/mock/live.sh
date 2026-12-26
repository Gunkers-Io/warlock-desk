cd /tmp/sty; NODE_PATH=/tmp/t3/node_modules /tmp/t3/node_modules/.bin/esbuild live.js --bundle --format=esm --outfile=live.b.js --log-level=error --alias:three=/tmp/t3/node_modules/three || exit 1
for n in "$@"; do time python3 sh2.py 1600 900 "live?n=$n" 2>&1 | grep -v "agent\|google\|llow\|README"; done
