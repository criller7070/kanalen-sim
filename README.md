# Kanalen e-ferry simulator

A small static web app for DTU Innovation Pilot, Group 15: turn the knobs (speed, battery, chargers, voltage,
timetable, prices) for electrifying the Thyborøn–Agger ferry *Kanalen* and immediately see crossing time,
energy, battery state through a day, diesel use, costs and weight/draught.

Prototype for Lemvig Kommune – estimates only, not official figures.

**Stack:** SvelteKit 2 + Svelte 5 (runes) + TypeScript · SMUI 9 (Svelte Material UI) · Chart.js · Vitest ·
`@sveltejs/adapter-static` → GitHub Pages. No backend: the whole scenario lives in the URL.

## Run it

Requires Node 20+ and npm.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # model + URL-state tests (Vitest)
npm run check      # type-check (svelte-check)
npm run build      # static site in ./build
npm run preview    # serve ./build locally
```

`npm run dev` and `npm run build` first run `npm run theme`, which compiles the Material theme
(`src/theme/`) into `static/smui.css` and `static/smui-dark.css`. The Sass deprecation warnings it prints
come from SMUI itself and are harmless.

## Change default values

Everything you are likely to edit is in **`src/lib/defaults.ts`**:

| What | Where in `defaults.ts` |
|---|---|
| Starting value of every knob (what "Reset to defaults" restores) | `DEFAULTS` |
| Battery chemistry presets (kg/kWh, max C, €/kWh, cycle life) | `CHEMISTRIES` |
| Timetable per day type and days per year | `TIMETABLE` |
| Today's ferry (the Economy baseline) | `TODAY` |
| Scenario buttons in the top bar | `PRESETS` |
| Connector ratings (Zinus ZPP800) | `CONNECTOR` |
| Lemvig budget context (maintenance, dredging, budget) | `BUDGET_CONTEXT` |

Slider ranges, labels, units, tooltip texts and which knobs carry the "Assumption – ask Lemvig" chip are in
`src/lib/knobs.ts`. The physics and economics are pure functions in `src/lib/model.ts`; if you change a
formula, run `npm test`. The acceptance tests in `src/lib/model.test.ts` pin the known numbers.

## Deploy to GitHub Pages

1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`: it installs dependencies, runs the tests, builds
   with `BASE_PATH=/<repo-name>` and publishes `build/`.
4. The site appears at `https://<user>.github.io/<repo-name>/`. Share scenarios with the **Copy link** button.

To deploy somewhere else (Netlify, Vercel, any static host) run `npm run build` and upload `build/`. Leave
`BASE_PATH` unset when the site is served from the domain root.

## How scenarios are shared

Every knob that differs from its default is written to the query string (debounced), e.g.
`?batteryCapacity_kWh=500&thyboron_kVA=750&tab=day`. Opening the link reproduces the scenario. Invalid values
in a link are ignored. **Export CSV** downloads the crossing-by-crossing table of the day being simulated.

## Project layout

```
src/lib/defaults.ts       all default values, chemistries, timetable, presets
src/lib/knobs.ts          slider ranges, labels, units, sources
src/lib/model.ts          the model (pure functions) + warnings
src/lib/model.test.ts     acceptance tests and model checks
src/lib/urlState.ts       scenario ⇄ query string (+ tests)
src/lib/sim.svelte.ts     the reactive store the UI reads
src/lib/components/       Knob, LineChart, SummaryBar, Warnings, …
src/lib/tabs/             one component per tab
src/routes/+page.svelte   page shell: presets, actions, tabs, URL sync
src/theme/                Material colours (light + dark)
```

## Modelling choices worth knowing

- **Propulsion:** P(v) = 446 kW · (v / 8 kn)³ (exponent adjustable), calibrated so a crossing at 8 kn takes
  ≈ 11.7 min and ≈ 90 kWh. The current changes speed over ground only.
- **Day simulation:** the battery starts full (socMax). Shore power covers the 40 kW dock load first and the
  rest charges the battery after the connection time. Below socMin the diesel generators cover the shortfall.
  A late arrival delays the next departure; dock stops with no time left are flagged with a suggested headway.
- **Slow when slack:** a round trip sails at the slow speed when the next Thyborøn departure is ≥ 50 min away
  (`SLACK_HEADWAY_MIN`).
- **Overnight:** assumes no load while laid up; checks the Thyborøn charger can refill the battery before the
  first departure.
- **Economy baseline ("today"):** 156 kWh battery and 45 kVA at Thyborøn on the same timetable and cruise
  speed, without slow-when-slack, so slowing down shows up as a saving of the scenario.
- **CAPEX:** battery, inverter (sized to the largest charging power into the battery) and ship integration
  only when the battery differs from today's; quay costs only where the charger is bigger than today's.
  The grant reduces the financed amount; the battery reserve is battery cost ÷ lifetime.
