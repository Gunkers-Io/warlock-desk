cd /tmp/sty; NODE_PATH=/tmp/t3/node_modules /tmp/t3/node_modules/.bin/esbuild al.js --bundle --format=esm --outfile=al.b.js --log-level=error --alias:three=/tmp/t3/node_modules/three || exit 1
rm -f al_*.png; python3 sh2.py ${2:-1800} ${3:-1000} "al?$1" 2>&1 | grep -v "agent\|google\|allow\|Allow\|README"; mv al_*.png al.png 2>/dev/null; true
