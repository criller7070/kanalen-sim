# Kanalen simulator

A simulator for electrifying M/F Kanalen, the double-ended car ferry between Thyborøn and Agger. It runs a
real day of service trip by trip and shows whether a bigger battery and one fast charger at Thyborøn can carry
the ferry, and what that costs in weight, charging time, diesel and money. It is drawn like the ferry's own
general-arrangement drawing and runs entirely in the browser, so the site is a static page, hosted on Vercel.
Built by [DTU Innovation Pilot group 15](#who-made-it) for Lemvig Kommune. The figures are estimates, not official numbers.

**Live:** <https://kanalen-sim.vercel.app>, built from the `production` branch. Work goes to `main`, which Vercel builds as a preview; `git push origin main:production` puts it live. See [docs/deployment.md](docs/deployment.md).

## How to present

1. Open the site. It starts on **The day**: the ferry, the battery over the day and the departure schedule,
   with a plate that says in one line whether the day works.
2. Change the **six controls** in the title block. There are no others, on purpose:
   - **Battery:** 80 to 120 modules of 6.56 kWh.
   - **Charger at Thyborøn:** 100 to 1000 kW.
   - **Speed:** 2 to 10.5 knots.
   - **Type of day:** winter weekday, summer weekday, Saturday, Sunday or non-stop.
   - **Weather:** calm, normal or windy.
   - **Compare:** puts today's ferry (A) above your scenario (B), with a line for the difference.
3. **Play the day:** press space to start or stop, and ←/→ to step 15 minutes. The ship, the battery chart, the
   departure schedule and the maps all follow the same clock. Click the chart to jump to a time.
4. **Share link** in the title block copies a link that carries the six controls and Compare, not the sheet or the
   time of day. Open it and you get the same scenario.
5. Use the tabs to move between the sheets:
   - **The day:** the main sheet.
   - **Route:** the sea chart with the moving ferry, and the depth under the keel.
   - **What if:** your scenario while speed, battery or charger changes.
   - **Economy:** the figures we know, the ones we don't, and the break-even.
   - **Emergency:** the rules checklist, endurance and reserve (not a regulatory assessment).
   - **Assumptions & sources:** every number, where it comes from and what the model leaves out.

Prices that are not known yet show as "Unknown" with the reason. Nothing is filled in with a guess.

## Run it on your PC

Needs Node.js 24 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. The maps need an internet connection; the rest works without one.

## Working on it

```bash
npm test           # model, store and chart logic tests (Vitest)
npm run check      # svelte-check and TypeScript
npm run numbers    # fetch the group's numbers sheet (npm run build does this first)
npm run build      # static site into build/ (Vercel publishes it from the production branch)
npm run preview    # serve the build
node scripts/screenshot.mjs <waitMs> <w> <h> <url> <out.png> [<url> <out.png> …]   # real-time screenshots
```

| Doc | Read it when you want to |
|---|---|
| [docs/architecture.md](docs/architecture.md) | understand how the model, the store, the clock and the sheets fit together, or how the link keeps its state |
| [docs/model.md](docs/model.md) | know exactly how the day, the charging, the weight, the economy and the emergency figures are worked out, and where each rule lives |
| [docs/ui.md](docs/ui.md) | change a sheet, the ship drawing, a chart, the map, or the look and feel |
| [docs/sources.md](docs/sources.md) | find where a number comes from, and which source wins when two disagree |
| [docs/testing.md](docs/testing.md) | write tests, see what they guard, or take the screenshots for a visual check |
| [docs/deployment.md](docs/deployment.md) | publish the site, or see what happens when the map service is down |
| [docs/decisions.md](docs/decisions.md) | know why things are the way they are, and what was left out on purpose |
| [docs/backlog.md](docs/backlog.md) | see the bugs, changes, ideas and missing numbers the group has noted |
| [docs/open-source.md](docs/open-source.md) | know what publishing the code as open source takes: the licence, crediting the software and data it uses, what the repository holds, and how the docs get split |

[CLAUDE.md](CLAUDE.md) is the short version for AI coding assistants. Every number the model uses is in
`src/lib/model/defaults.ts`, each with its source. A number without a source stays `null` there, and the
simulator shows "Unknown" until you fill it in with one. Group members who don't edit code fill in those numbers in
the group's [numbers sheet](https://docs.google.com/spreadsheets/d/1HNQStnf1u2kUq5TcWkzkkfsyPcl7v6J_ME0829yVvbI/edit) instead: a row with a value and a source is on the site at its next build. The
numbers that are missing:

- every price in the economy: the battery, diesel and electricity prices, the equipment, the grid connection and
  charges (NOE decides the level; its prices per level are in `NOE_2026`), O&M, battery life, contingency, grant
  and loan terms. The Economy sheet lists them, each with who can supply it. The ZPP800 tower is the one estimate:
  6 × Zinus's quote for the ZPP500MCS, the group's call;
- `fuelTank_L`: the volume of the fuel tank.

Put the source in the comment next to the number, and in `assumptions.ts`.

## The map

The key plan on The day and the chart on Route are drawn by [MapLibre](https://maplibre.org) 6.17. It loads
the Open Waters sea chart (depth shading, contours, soundings, buoys and lights). If that style can't be
loaded, the map switches to OpenFreeMap with the OpenSeaMap seamarks on top and says so. If that fails too, or
the browser has no WebGL, the map shows a quiet "Map unavailable" and the rest of the sheet keeps working. The
depth profile needs the sea chart, so on the fallback it says it is unavailable.

## Who made it

DTU Innovation Pilot group 15, autumn 2026:

- Casper Sponholtz Lindberg Eriksen
- Christian Nikolai Parmo Olesen
- Christian Seestern Hyllested
- Christopher Norrbohm
- Emil Johannes Gantzel Gungaard
- Gustav Pemann Berg

The code is under the [MIT licence](LICENSE).
