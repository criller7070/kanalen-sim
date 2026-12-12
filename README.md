# Kanalen simulator

A simulator for electrifying M/F Kanalen, the double-ended car ferry between Thyborøn and Agger. It runs a
real day of service trip by trip and shows whether a bigger battery and one fast charger at Thyborøn can carry
the ferry, and what that costs in weight, charging time, diesel and money.

**Try it:** <https://kanalen-sim.vercel.app>. It runs in your browser; there is nothing to install.

Built by [DTU Innovation Pilot group 15](#who-made-it) in autumn 2026 for Lemvig Kommune, which owns the ferry.
It is a student prototype: the figures are estimates, not official numbers, and it is not a regulatory
assessment. The project is finished, and the group no longer works on it.

## Using it

1. The site opens on **The day**: the ferry, the battery over the day and the departure schedule, with a plate
   that says in one line whether the day works.
2. Change the **six controls** in the title block. There are no others, on purpose:
   - **Battery:** 80 to 120 modules of 6.56 kWh.
   - **Charger at Thyborøn:** 100 to 1000 kW.
   - **Speed:** 2 to 10.5 knots.
   - **Type of day:** winter weekday, summer weekday, Saturday, Sunday or non-stop.
   - **Weather:** calm, normal or windy.
   - **Compare:** puts today's ferry (A) above your scenario (B), with a line for the difference.
3. **Play the day:** press space to start or stop, and ←/→ to step 15 minutes. The ship, the battery chart, the
   departure schedule and the maps all follow the same clock. Click the chart to jump to a time.
4. **Share link** in the title block copies a link that carries the six controls and Compare. Open it and you get
   the same scenario.
5. Use the tabs to move between the sheets:
   - **The day:** the main sheet.
   - **Route:** the sea chart with the moving ferry, and the depth under the keel.
   - **What if:** your scenario while speed, battery or charger changes.
   - **Economy:** the figures we know, the ones we don't, and the break-even.
   - **Emergency:** the rules checklist, endurance and reserve (not a regulatory assessment).
   - **Assumptions & sources:** every number, where it comes from and what the model leaves out.

Prices that are not known yet show as "Unknown" with the reason. Nothing is filled in with a guess.

## Where the numbers come from

The **Assumptions & sources** sheet lists every number the simulator uses, where it comes from, and how sure we
are of it: measured on the ferry, taken from a document, or our own assumption. In the code they are all in
`src/lib/model/defaults.ts`, each with its source in a comment.

Many sources aren't public: the group's own notes, and what Lemvig Kommune and the operator gave us (a Q&A with
the ferry manager, an onboard visit, the ship's drawing and certificates). The public ones include the operator's
timetable, Corvus Energy's and Zinus's product pages, NOE Net's price lists, Energistyrelsen's emission factors
and OpenStreetMap.

## The map

The maps are drawn by MapLibre. The chart on Route loads the Open Waters sea chart (depth shading, contours,
soundings, buoys and lights). If that can't be loaded, it switches to OpenFreeMap with the OpenSeaMap seamarks on
top, and says so. The small key plan on The day uses OpenFreeMap, with the sea chart as its backup. If no map
loads, or the browser has no WebGL, the route is drawn plainly with "Map unavailable", and the rest of the sheet
keeps working. The depth profile needs the sea chart, so without it, it says it is unavailable.

## Run it on your PC

Needs Node.js 24 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. The maps need an internet connection; the rest works without one. To change or
build it, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Built with [Svelte](https://svelte.dev) and SvelteKit (MIT licence) and [MapLibre GL JS](https://maplibre.org)
(BSD 3-Clause licence). Set in [Barlow](https://github.com/jpt/barlow) and Barlow Semi Condensed by Jeremy
Tribby (SIL Open Font License 1.1), through [Fontsource](https://fontsource.org).

The sea chart and the seabed come from [Open Waters Seamap](https://github.com/openwatersio/seamap) (CC BY), the
fallback map from [OpenFreeMap](https://openfreemap.org) and [OpenMapTiles](https://openmaptiles.org), and the
seamarks from [OpenSeaMap](https://www.openseamap.org) (CC BY-SA). Map data and the ferry's route
([way 27832399](https://www.openstreetmap.org/way/27832399)) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
under the Open Database License.

## How it was built

The code was written with Claude Code, Anthropic's AI coding assistant. The group decided what the simulator
does, which numbers it uses and where they come from, and directed the work. Automated tests check the
simulation's arithmetic.

## Who made it

DTU Innovation Pilot group 15, autumn 2026:

- Casper Sponholtz Lindberg Eriksen
- Christian Nikolai Parmo Olesen
- Christian Seestern Hyllested
- Christopher Norrbohm
- Emil Johannes Gantzel Gungaard
- Gustav Pemann Berg

## Licence

The code is under the [MIT licence](LICENSE). The fonts, maps and map data keep their own licences (see
[Credits](#credits)).
