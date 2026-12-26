# Style B: characters and bosses (not live)
`src/` alive.js (bodies, cloth, movement), sculpt.js and beasts.js (four bosses), read.js and duel.js (any class), race, drill, shell. `mock/` holds the scenes.
Checked on 26 Dec 2026: nine classes and four boss rooms render from these files.
Bodies and movement: Quaternius, CC0, from github.com/Dallolz/moorfall-assets at 1e83864f55ff8646e929ac9b73faa75df29161de, served as `mf/`.
To render: put mock/ in a folder with `npm i three esbuild @fontsource/barlow @fontsource/big-shoulders-display`, point the imports at src/, bundle, serve on port 8792, run sh2.py.
Armour and bosses are our own designs. No Blizzard models here.
