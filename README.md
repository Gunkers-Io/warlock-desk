# Warlock desk

Is that drop worth it? Paste your character once and get a plain yes or no. For Warlocks in World of Warcraft Forever.

- **Home.** The next boss, where to stand, the one habit to fix and the loot worth rolling on.
- **Raid mode.** One boss in big letters for a phone or second screen. After a wipe, tap what got you and see how to avoid it.
- **Worth it?** Search any item. You get yes, no or same, and how sure the answer is.
- **Compare.** Two gear sets or talent builds side by side.
- **Upgrades.** What to chase next, sorted by how much it gives you.
- **Bosses.** Your job, your spot, what kills people, and the trinkets that fit.
- **My logs.** Type in your numbers and get the one thing to fix first. Reading Warcraft Logs directly is built and gets switched on once the site has its own Warcraft Logs client ID (`wcl/config.js`).

## Import your character

1. Install the [SimulationCraft addon](https://www.curseforge.com/wow/addons/simulationcraft) and type `/simc` in game.
2. Copy the text and paste it into **Import /simc**.

Your gear, enchants, talents and bags are read. Everything stays in your own browser. Nothing is uploaded. You can keep several characters and switch between them. Clearing your browser data removes them.

## How far to trust it

Answers assume level 60, raid buffs and one target for three minutes. They come from a simulation, so close calls are shown as "same". Fights with a lot of movement are only a rough estimate.

## Run it yourself

Any static web server works, for example `python3 -m http.server`. Opening `index.html` straight from disk does not.

`node tools/check.js` runs the checks. Every day a GitHub Action fetches the newest sim files, runs those checks and publishes the site only if they pass.

## Credit and licence

The damage engine and item data are [Xn's WarlockSIM](https://github.com/XNWLK/WarlockSIM), used unchanged in `sim/`. The log reader in `wcl/` is from [Xn's WCL Analyzer](https://github.com/XNWLK/WCL), with only the client ID changed. Boss plans are cut down from the Remix guild's raid guides. Because of that this project is GPL-3.0 too: see [LICENSE](LICENSE). Item names, icons and tooltips come from [Wowhead](https://www.wowhead.com/forever). World of Warcraft belongs to Blizzard Entertainment. This is a fan project with no link to either.
