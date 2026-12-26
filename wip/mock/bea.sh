cd /tmp/sty; NODE_PATH=/tmp/t3/node_modules /tmp/t3/node_modules/.bin/esbuild bea.js --bundle --format=esm --outfile=bea.b.js --log-level=error --alias:three=/tmp/t3/node_modules/three || exit 1
python3 sh2.py 1800 1300 "bea?n=croc,decay,yeti,spider" 2>&1 | grep -v "agent\|google\|llow\|README"; mv bea_*.png bea.png
