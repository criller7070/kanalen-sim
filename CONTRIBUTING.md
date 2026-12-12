# Contributing

The simulator was built in autumn 2026 as a DTU student project, and it is finished. The group doesn't plan
more changes and may not answer issues or pull requests. You're welcome to copy it and build on it under the
[MIT licence](LICENSE).

## Set up

Needs Node.js 24 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

## Check a change

```bash
npm test           # Vitest: the model, the store and the chart logic (src/**/*.test.ts)
npm run check      # svelte-check and TypeScript
npm run build      # reads the numbers sheet, then builds the static site into build/
npm run preview    # serves the build
node scripts/screenshot.mjs <waitMs> <w> <h> <url> <out.png> [<url> <out.png> …]   # screenshots in headless Chrome
```

Run the first three before calling a change done. For anything you can see, also look at it at 1920×1080 and
1280×720. GitHub Actions (`.github/workflows/deploy.yml`) runs the tests, the check and the build on every push to
`main` and `production`, and on every pull request.

## The numbers

- Every number the simulation uses is in `src/lib/model/defaults.ts`, with its source in a comment. Change it
  there, never in the code that uses it.
- A number without a source is `null`, and the site shows "Unknown" with the reason. Never fill one in with a
  guess. Technical assumptions the simulation can't do without, such as the power the ferry draws at the quay,
  stay, labelled as assumptions.
- The Assumptions & sources sheet reads the values from `defaults.ts`. Only the wording of each source is
  written in `src/lib/model/assumptions.ts`: update it when you change a number's source, and add an entry when
  a new fixed value reaches the site.
- On the live site, the group's numbers sheet (a Google Sheet) can override some of these numbers: a row with a
  value and a source wins. `npm run numbers`, which `npm run build` runs first, fetches the sheet into
  `src/lib/generated/`, which Git ignores, and `src/lib/app/site.ts` lays it over `defaults.ts`. Without that
  file the site uses `defaults.ts` alone. The tests always use `defaults.ts`.
- If the sheet can't be read, `npm run build` stops, so a bad build never replaces the live site. In your own
  copy you can remove the `prebuild` line in `package.json` to build from `defaults.ts` alone.

## Rules

1. **Six controls only:** battery modules (80–120), charger kW (100–1000), speed (2–10.5 kn), type of day,
   weather and Compare. Everything else is fixed in code.
2. **Unknown stays unknown:** no placeholder prices, no invented measurements.
3. **The picture never lies:** drawings and animations read `stateAt(simulateDay(…), t)`, never their own timers
   or numbers.
4. **Derived values go through their setters:** `withModules` sets the battery's capacity and C-rate;
   `withWeather` sets the reference power.
5. **The charger is at Thyborøn only.** Today's ferry charges by cable, overnight only.
6. **One navy plate per sheet:** the verdict.
7. **No regulatory claims:** missing data reads "Not verified", and the Emergency sheet says it isn't a
   regulatory assessment.
8. **English, plain and short,** for municipal decision-makers rather than engineers. The footer stays word for
   word.
9. **Barlow and Barlow Semi Condensed only.** Never Barlow Condensed: its "Ø" renders badly.

## Where things are

- `src/lib/model/`: the simulation, in plain TypeScript with no browser code. `defaults.ts` holds every number;
  `sheet.ts` the numbers sheet's rules; then `sailing.ts`, `charging.ts`, `day.ts` (a day trip by trip, and
  `stateAt` for the animation), `year.ts`, `weight.ts`, `economy.ts`, `verdict.ts`, `schedule.ts`,
  `timetable.ts`, `emergency.ts`, `whatif.ts` and `assumptions.ts`. `fixtures.ts` holds frozen inputs for the
  algorithm tests; never import it outside tests.
- `src/lib/app/`: the store (`state.svelte.ts`), the control setters, the share link's state (`url.ts`),
  formatting, the CSV export, the day clock, Compare, and `site.ts` (the site's starting numbers).
- `src/lib/map/`: the route, the map style and its fallback, loading MapLibre, the seabed samples and the
  ferry's label.
- `src/lib/ui/`: the sheets (`sheets/`), the ship drawing (`ship/`), the charts (`chart/`), and the parts every
  sheet shares: the frame, tabs, footer, verdict plate, title block, notes, play bar and key plan.
- `src/routes/+page.svelte` picks the sheet, mirrors the state to the URL and runs the clock. `src/app.css`
  holds the colours and type; 1rem is 1/100 of the sheet's width.
- `scripts/`: the screenshots, fetching the numbers sheet, and the Apps Script inside the sheet.

## Code style

- TypeScript ES modules: 2-space indent, single quotes, semicolons.
- Svelte 5 runes (`$state`, `$derived`, `$props`). Keep logic in tested `.ts` files, not in components.
- Few comments, and they explain why. Doc comments on exports and on every value in `defaults.ts`.
- Tests: Vitest, plain-English names, real objects rather than mocks. Numbers the group has checked are pinned
  in `acceptance.test.ts`; the algorithm tests run on the frozen inputs in `fixtures.ts`.

## How the live site is published

The site is a static build hosted on Vercel. Vercel publishes the `production` branch at
<https://kanalen-sim.vercel.app> and builds `main` and other branches as previews. To release, fast-forward
`production` to `main`: `git push origin main:production`.

When a group member changes the numbers sheet, an Apps Script inside it (`scripts/numbers-sheet.gs`) notices
within 10 minutes and asks Vercel to rebuild through a deploy hook. The hook's address is kept in the script's
properties, not in the code.
