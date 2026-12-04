# Christmas Rush

A solo, 14 km sleigh rally through a stylized London. The stage has five optional parcel drops, three timed splits, a persistent workshop, and two flight cameras. All game assets are served from the same origin.

## Run locally

Use Node 22 or newer. Run `npm run build`, then `python3 -m http.server 3000 --directory dist` and open `http://localhost:3000`. The static build and domain tests use Node's standard library.

## Controls

Use the left touch pad or arrow/WASD keys to steer and change altitude. Use Shift to boost, Space to brake, E to release a parcel, C to switch view, and Escape to pause. On phones, the action buttons remain under the right thumb. Settings and career progress live in IndexedDB on the playing device.

Aim between the four center marks on a gold guide gate to refill up to 16% of the boost tank. Air braking tightens a turn. Release it on the exit and use the next straight to spend your boost.

## Development

- `src/domain` owns the fixed-step simulation, stage definitions, delivery prediction, catalog, and atomic career updates.
- `src/render` maps simulation snapshots to the sleigh, animals, landmarks, water, and course markers. The garage reuses the race sleigh.
- `src/race` owns the stage lifecycle, touch/keyboard controls, pace notes, audio, and results.
- `src/garage` owns the workshop and equipment preview. `src/app.js` handles navigation between the hub, stage, records, and workshop.
- `assets-src` holds editable models and production scripts. Browser assets are in `public`.

Run `npm test` for domain and interface tests. For browser tests, install the dev dependency with `npm install`, install Chromium with `npx playwright install chromium`, then run `npm run test:browser`. Test rule changes first against recorded inputs. A file passing 600 lines merits a review of its responsibilities.

### Workshop inspection

Open the workshop from the hub, or append `?view=workshop` to the game URL. Drag to orbit the vehicle. In **Inspect**, the equipment tray clears the view. Use pinch, the mouse wheel, or the zoom controls to examine the joints and finishes. Performance previews show the same data used by the stage simulation.

The sleigh is assembled around stable mounting points for its drive, runners, booster, harness, and gift gear. The Blender master and its exporter live in `assets-src/sleigh/`. The original skinned reindeer and its animation source live in `assets-src/reindeer/`. Both are included with the game source.

Run `npm run test:workshop` for the browser inspection and equipment checks. Set `SCREENSHOT_DIR` to retain real-time captures. Set `CHROMIUM_PATH` when testing with a system-installed Chromium. The Blender kit can be rebuilt with Node 24 and Blender on PATH using `node assets-src/sleigh/export.mjs`.
