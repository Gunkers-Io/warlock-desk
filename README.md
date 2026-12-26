# Warlock desk

**Race your ghost.** Paste a Warcraft Logs link and fight the best Warlock alive: same boss, same room, same clock, in the gear you already wear. For World of Warcraft Forever.

Live: https://timstrik94.github.io/warlock-desk/

- **Race.** Every boss of your raid gets a ghost: a ranked Warlock of your spec whose kill took about as long as yours. The film jumps to the moments that cost you. Every hit counts as your own average for that spell, so gear, crits and luck drop out.
- **Bosses.** Each fight as a moving 3D table with your spot on it. After a wipe, tap what got you.
- **Drill.** 45 seconds to beat your own raid: hold Wrack, keep three DoTs up, stay out of the fire.
- **Gear.** Search an item, get yes or no.

You sign in on Warcraft Logs' own page. Everything runs and stays in your browser.

## Import your character

1. Install the [SimulationCraft addon](https://www.curseforge.com/wow/addons/simulationcraft) and type `/simc` in game.
2. Copy the text and paste it into **Import /simc**.

Your gear, enchants, talents and bags are read. Everything stays in your own browser. Nothing is uploaded. You can keep several characters and switch between them. Clearing your browser data removes them.

## How far to trust it

Answers assume level 60, raid buffs and one target for three minutes. They come from a simulation, so close calls are shown as "same". Fights with a lot of movement are only a rough estimate.

## Build

`npm i three esbuild && tools/bundle.sh` turns `src/` into `world.js`. Any static web server runs the site.

## Run it yourself

Any static web server works, for example `python3 -m http.server`. Opening `index.html` straight from disk does not.

`node tools/check.js` runs the checks. Every day a GitHub Action fetches the newest sim files, runs those checks and publishes the site only if they pass.

## Credit and licence

The damage engine and item data are [Xn's WarlockSIM](https://github.com/XNWLK/WarlockSIM), used unchanged in `sim/`. The log reader in `wcl/` is from [Xn's WCL Analyzer](https://github.com/XNWLK/WCL), with only the client ID changed. [three.js](https://threejs.org) (MIT) draws the world. Fonts: Big Shoulders and Barlow (OFL). `demo.json` is a real kill with the names taken out. Boss plans are cut down from the Remix guild's raid guides. Because of that this project is GPL-3.0 too: see [LICENSE](LICENSE). Item names, icons and tooltips come from [Wowhead](https://www.wowhead.com/forever). World of Warcraft belongs to Blizzard Entertainment. This is a fan project with no link to either.
