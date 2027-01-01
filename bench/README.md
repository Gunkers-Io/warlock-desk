# bench: benchmarks and score

Not part of the page. Runs in GitHub Actions or on a desk.

| File | Does |
|---|---|
| wcl.mjs | Warcraft Logs with client credentials. Counts points, stops before the hourly limit |
| read.mjs | One kill in, one small record per player out. No names are kept |
| pick.mjs | Chooses kills: mostly drawn at random from all ranked kills, a few aimed at specs we lack |
| harvest.mjs | The nightly job. Every kill is its own file, so a stop loses nothing |
| probe.mjs | The tiny first run: do the secrets work, what does each request cost |
| cheese.mjs | Marks kills and logs that say nothing about play: bugged bosses, more than one Power Infusion, Pendulum of Doom |
| score.mjs | How much of the difference between players the rules explain, on unseen kills |

    node --test bench/test/*.test.mjs
    WCL_ID=.. WCL_SECRET=.. node bench/probe.mjs
    WCL_ID=.. WCL_SECRET=.. node bench/harvest.mjs --out ../data
    node bench/score.mjs ../data

Data lives on the branch `benchmarks`, never on main. Secrets come from the environment only.
