# Christmas Rush

A 14 km street race by sleigh through a stylized London, against three rival crews. The stage has nitro, powerslides, slipstreaming, five optional parcel drops, three timed splits, a persistent workshop with neon and afterburner styling, and two flight cameras. All game assets are served from the same origin.

[Play Christmas Rush](https://theposch.github.io/santa-racer/)

## Run locally

Use Node 22 or newer. Run `npm run build`, then `python3 -m http.server 3000 --directory dist` and open `http://localhost:3000`. The static build and domain tests use Node's standard library.

GitHub Pages serves the root of the `gh-pages` branch. To prepare an update, run `SITE_BASE_PATH=/santa-racer/ npm run build` and publish the contents of `dist/` with an empty `.nojekyll` file at the branch root.

## Controls

Use the left touch pad or arrow/WASD keys to steer and change altitude. Use Shift for nitro, Space to brake, Space while turning to powerslide, E to release a parcel, C to switch view, and Escape to pause. On phones, the action buttons remain under the right thumb. Settings and career progress live in IndexedDB on the playing device.

You fly the sleigh directly: it starts moving on the first frame of a rein press, eases in over a tenth of a second and glides out on release. The reindeer are placed on the arc ahead and lean into a turn before the hull finishes rolling. A bend carries the sleigh gently towards its outside bank until you lean in. Air braking tightens the arc. Diving adds a little speed. At the 20 marked forks, clear the amber sprint opening for an exit surge or fly the wider blue opening to carry your current speed. A brushed pylon scrubs a little airspeed. Flying around a fork costs nothing but its reward, and the course edge is a cushion rather than a wall. Centering an ordinary guide ring replenishes up to 16% of the boost tank.

Three rival crews (Jack Frost, Krampus and La Befana) fly the same physics, gates and nitro rules. Holding the air brake through a committed turn swings the hull into a powerslide, which keeps most of your speed and charges nitro. Sitting in a rival's wake adds airspeed and nitro for a slingshot pass. Finishing on the podium pays a cane bonus. In the workshop's Customize tab, choose lacquer, underglow neon and nitro flame colour alongside trim, upholstery and decals.

## Development

- `src/domain` owns the fixed-step simulation, rival crews (`rivals.js`), stage definitions, delivery prediction, catalog, and atomic career updates.
- `src/render` maps simulation snapshots to the sleigh, animals, landmarks, water, and course markers. The garage reuses the race sleigh. `street-fx.js` holds the underglow, nitro plumes, light trails, drift sparks and rival rigs, and `finish-pass.js` adds the speed blur.
- `src/race` owns the stage lifecycle, touch/keyboard controls, pace notes, audio, and results.
- `src/garage` owns the workshop and equipment preview. `src/app.js` handles navigation between the hub, stage, records, and workshop.
- `assets-src` holds editable models and production scripts. Browser assets are in `public`.

Run `npm test` for domain and interface tests. For browser tests, install the dev dependency with `npm install`, install Chromium with `npx playwright install chromium`, then run `npm run test:browser`. Test rule changes first against recorded inputs. A file passing 600 lines merits a review of its responsibilities.

### Workshop inspection

Open the workshop from the hub, or append `?view=workshop` to the game URL. Drag to orbit the vehicle. In **Inspect**, the equipment tray clears the view. Use pinch, the mouse wheel, or the zoom controls to examine the joints and finishes. Performance previews show the same data used by the stage simulation.

The sleigh is assembled around stable mounting points for its drive, runners, booster, harness, and gift gear. The Blender master and its exporter live in `assets-src/sleigh/`. The original skinned reindeer and its animation source live in `assets-src/reindeer/`. Both are included with the game source.

Run `npm run test:workshop` for the browser inspection and equipment checks. Set `SCREENSHOT_DIR` to retain real-time captures. Set `CHROMIUM_PATH` when testing with a system-installed Chromium. The Blender kit can be rebuilt with Node 24 and Blender on PATH using `node assets-src/sleigh/export.mjs`.
