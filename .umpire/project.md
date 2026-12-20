# Starlight Sleigh

Follow the [workspace instructions](../AGENTS.md), [source map](../README.md#source-map) and [verification guide](../.agents/skills/verify-starlight/SKILL.md).

## Components and checks

| Path                               | Owner                              | Check                              |
| ---------------------------------- | ---------------------------------- | ---------------------------------- |
| `apps/starlight-sleigh`            | Web shell and static assets        | `npm run build`                    |
| `apps/starlight-sleigh-e2e`        | Offline and hosted journeys        | `npm run e2e`                      |
| `apps/starlight-sleigh-ios`        | Swift host and Simulator journey   | See iOS verification below         |
| `libs/domains/game/feature-flight` | Screen flow, input and sound       | `npm run e2e`                      |
| `libs/domains/game/data-access`    | Seasonal standings and persistence | `npm test`                         |
| `libs/domains/game/util`           | Configuration, flight and scoring  | `npm test`                         |
| `libs/domains/game/ui-kit-scene`   | Three.js scene and keepsake        | `npm test` and `npm run art`       |
| `libs/shared/util-math`            | Interpolation and clamping         | `npm run typecheck` and `npm test` |
| `scripts`                          | Preview, build and release files   | `npm run package`                  |

Use the root npm lockfile and local Nx. Run `npm run check` across the workspace when comparison history or input coverage is uncertain. Preview with `npm run dev` at `http://127.0.0.1:4173/`.

## Fast paths

From the repository root, run `npm run fast -- --list` after installing the locked dependencies and the [browsers](../README.md#check-both-games-without-signing). Pick one or more names in a single invocation. The runner validates the selection, runs it in order and builds once before the first check that needs the game. It never signs, installs on a device, sends scores or publishes. The web source ZIP offers the web checks only.

| Change                                       | First check                | Evidence and broader check                                                                                                                    |
| -------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [Physics and scoring](fast-paths/rules.json) | `npm run fast -- rules`    | Flight, gates, season and progress logic. For a changed trajectory, replay before visual review.                                              |
| [Tap to Fly](fast-paths/web.json)            | `npm run fast -- web`      | Chromium at 320 × 568. Use `browsers` for WebKit and Firefox too. Check the first bell, pause map, stamp, retry and logo edges.               |
| [Scenery and motion](fast-paths/scene.json)  | `npm run fast -- scene`    | Check poses and effects, then use `npm run art` for the moving scene.                                                                         |
| [Guide pages and PWA](fast-paths/site.json)  | `npm run fast -- site`     | Check navigation, media ranges and an offline reload on loopback. Verify the selected host separately after an authorized deployment.         |
| [Friends](fast-paths/friends.json)           | `npm run fast -- friends`  | Synthetic members and local database. Use `BROWSERS=chromium npm run e2e` for the invitation and two players.                                 |
| [Downloads](fast-paths/packages.json)        | `npm run fast -- packages` | Screen the three ZIPs, install from the local npm cache in a temporary directory, rebuild and compare every web file and the standalone game. |

The full checkout also provides the following iOS paths. Simulator and Swift checks need macOS and Xcode.

| Change                                                   | First check                                                 | Evidence and broader check                                                                                                                                             |
| -------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flight recordings (`fast-paths/replay.json`)             | `npm run fast -- replay`                                    | Four physics runs without a browser. Check the first mismatched tick, event and score.                                                                                 |
| Startup, coal, pickups or bridge (`fast-paths/ios.json`) | `npm run fast -- ios`                                       | Desktop WebKit and Chromium with the actual bundled game and offline adapters. Escalate to native checks and simulator UI.                                             |
| Pilot and Game Center (`fast-paths/career.json`)         | `npm run fast -- career`                                    | Check local XP, medals, treasures, guest consent and Swift persistence. Follow `apps/starlight-sleigh-ios/GameCenter.md` before separately authorized service testing. |
| Rider and target sharpness (`fast-paths/detail.json`)    | `npm run fast -- detail`                                    | Inspect `.nx/sleigh-detail/index.html`. For a prior trusted build append `--baseline DIR`.                                                                             |
| Performance (`fast-paths/bench.json`)                    | `npm run fast -- bench`                                     | Compare first flight with retry on an idle Mac. Follow the device guide before making hardware performance claims.                                                     |
| Native parity (`fast-paths/parity.json`)                 | `npx --no-install nx run starlight-sleigh-ios:parity`       | Compare web and simulator traces and inspect six scene pairs per orientation.                                                                                          |
| Local review (`fast-paths/review.json`)                  | `npx --no-install nx run starlight-sleigh-ios:device-check` | Unsigned archive and metadata. Follow the store guide for fresh private captures and hardware qualification.                                                           |

### Resolve a shortcut with Umpire

Select the actual comparison commit in `BASE`. With Umpire 1.1.1 or later, pass the full commit ID (40 characters for SHA-1 or 64 for SHA-256). For the web control, supply the origin of this checkout's preview.

```sh
full=$(git rev-parse --verify --end-of-options "${BASE:?select a comparison commit}^{commit}") &&
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" fast-path --root "$PWD" --base "$full" --id rules
```

For another entry, replace `--id rules` with its filename stem. For the start control use `--control "Tap to Fly" --feature Flight --environment chromium --origin "$ORIGIN"` instead. A focused result supplies instructions. Execute them and collect fresh observations. A fallback, an unavailable base or a stale fixture calls for the broader checks and the indicated review. Use quick checks during editing when the result can change the next edit. Before final verification, check which assertions the required suite already covers. The resolver includes uncommitted changes. Preserve Umpire's canonical JSON formatting and keep the path list, privacy checks and drivers in sync.

### Reproduce a flight

Use the web rules as the reference. The iOS simulator, WebKit checks and direct replay share `apps/starlight-sleigh-ios/tests/tapes.json`. Reset the seeded generator just before takeoff. Tap zero launches. Each later tap follows that many completed 1/120-second steps. The direct check compares every recorded event in order, ignoring only control boosts and throw announcements. It stops on the first mismatch. World tour reaches coal at tick 1904 in portrait or 1898 in landscape with 79 points, then finishes at 162. Snow landing ends at 15. For a new case use `node libs/domains/game/util/src/replay.mjs FILE` with a separate JSON array in the same format. Check the tick before contact, the contact itself and recovery in the browser. Confirm intentional rule changes against the web game before editing shared expectations.

Use a synthetic pilot and a fixed December date for reproducible checks. A fake clock can prove state transitions. Measure startup and callback gaps separately with a real clock. Compare the same seed, orientation, scale and tap sequence. Watch shader creation at the first hit and the actual foreground viewport during sustained slow frames. Record power mode and the game and adapter fingerprints. Keep captures, traces and device identifiers out of the profile.

### Extend the automation

| What to reproduce                | Pattern to reuse                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A missed pickup or a close dodge | Start in `libs/domains/game/util/src/flight.test.js`. Assert both sides of the collision margin, the score on contact and whether a pass can award twice. Cover medals in `feature-flight/src/journal.test.js` and destination eligibility in `feature-flight/src/treasures.test.js`.                                                                                                  |
| A sequence of taps               | Copy the short journey in `apps/starlight-sleigh-e2e/src/smoke.mjs`. Pass the page callback to `play(engine, null, callback)` from the same directory's `browser.mjs`. It owns the offline context, clock, error and network checks, and teardown. Wait for the game mode and assert visible progress. Use `CAPTURE=1 npm run fast -- browsers` for compact titles in `test-results/`. |
| An effect on a specific frame    | Reuse `openFlight` in the iOS `tests/native.mjs` and derive the stop from the tape's action. In `tests/replay.js`, advance at most seven simulation steps per frame, stopping at taps and both sides of each event. Preserve the one-eighth tick offset on the first frame and group same-tick actions. Wait for paint before a screenshot.                                            |
| A visual or timing regression    | Keep a trusted baseline's built HTML and matching native adapter together before editing. Compare the same scene with `npm run fast -- detail --baseline DIR`. Check the foreground dimensions in the actual rendering calls, then use `bench` on an idle Mac. The benchmark covers launch and retry. The scripted WebKit coal test checks shader reuse across impact and recovery.    |
| Progress after a relaunch        | Use the isolated bridge in the iOS `tests/tour.mjs`. Test a fresh pilot, the persisted pilot after recreating the page, practice, consent changes and the local New Year boundary. Keep shared expectations in the tests. Do not add a test mode to the shipped game.                                                                                                                  |

For one failure, filter a test by name. Rebuild the standalone file after any change to the bundled game. These examples cover a rules check and a WebKit check in the full workspace.

```sh
node --test --test-name-pattern='a near miss' libs/domains/game/util/src/flight.test.js
npm run build && node --test --test-name-pattern='first coal hit' apps/starlight-sleigh-ios/tests/native.mjs
```

## iOS verification

Use the [private iPhone preview](../README.md#preview-privately-on-an-iphone) only for authorized development signing. Keep identifying details, provisioning and install records local. Check the [native source](../README.md#review-the-native-source-before-sharing) independently of signing. Separate approval is required for public source, TestFlight and App Store distribution.

For release preparation, follow `apps/starlight-sleigh-ios/AppStore.md` in the full checkout. Run `starlight-sleigh-ios:device-check` for the unsigned archive and `node apps/starlight-sleigh-ios/tests/store-check.mjs` for metadata. Compare both offline information routes with the public pages before submission. Keep simulator evidence separate from hardware, signing, TestFlight and publishing approvals.

On macOS, use `npx --no-install nx run starlight-sleigh-ios:ui-test` to exercise the bundled game in an iOS simulator. Use `npx --no-install nx run starlight-sleigh-ios:play` for visual review. Both targets depend on the web build. Verify the standalone resource, launch, pause, rotation, landing and retry. Keep simulator results in the ignored build directory. The simulator targets exclude device signing, provisioning and distribution.

For source publication, inspect outgoing files before long checks. `native-check` covers the `ios` quick check, Game Center rules and Swift progress checks. It does not cover the journal and treasure unit tests in `career`. Keep store and hardware checks scoped to the requested work.

Use one runner per simulator across checkouts. Select it with `SLEIGH_SIMULATOR` and keep its derived data separate. After cancellation, wait for the runner and its children to exit. Preserve the first `.xcresult`, visible controls and elapsed time. After correcting an identified setup problem, retry only the failed case once. To repeat the flight case on the same revision and simulator, run the following command from the repository root.

```sh
xcodebuild -project apps/starlight-sleigh-ios/StarlightSleigh.xcodeproj \
  -scheme StarlightSleigh -configuration Debug -derivedDataPath .nx/sleigh-ios \
  -destination "platform=iOS Simulator,id=${SLEIGH_SIMULATOR:?select a simulator}" \
  CODE_SIGNING_ALLOWED=NO -parallel-testing-enabled NO \
  -only-testing:FlightTests/FlightTests/testFlight test
```

In this test, the debug simulator clock holds the first flight after 100 ms until XCTest taps Pause. Launch, Resume, landing and retry use normal frame timing.

Use `npx --no-install nx run starlight-sleigh-ios:parity` for the [two recorded flights and seasonal checks](../README.md#compare-ios-with-the-web-game). Use a 402 × 874 point iPhone simulator. Check the traces and both `comparison.png` sheets under `.nx/sleigh-parity/`. Review newly recorded expectations against the unmodified web game. Keep reports and captures local.

Run `npx --no-install nx run starlight-sleigh-ios:native-check` on macOS for offline progress and native integration. Run `ui-test` on iPhone and iPad simulators. Review the 1200 × 1500 keepsake and cancel both system sheets without sending a card. Check backgrounding, repeated simulated output loss and a synthetic relaunch with fresh WebKit storage. Use independent review for changes to the message handler, storage and sharing. Confirm actual audio routing, silent mode, calls, haptics and touch latency during hardware qualification.

Check a cold launch in portrait and landscape, retry a failed or stalled launch and inspect the Santa icon on the simulator home screen. Confirm the title fits on iPad. Verify the 16 and 32 pixel icons in both web pages, the offline file and the service worker cache.

For M5, follow `apps/starlight-sleigh-ios/DeviceQualification.md`. Run the unsigned `starlight-sleigh-ios:rehearse` target on phone and tablet simulators. Record Simulator results separately. Repeat the web parity checks on the same standalone game. Physical qualification needs a signed candidate and separate approval for signing.

## Browser verification

Open Flight passport on the web and in the native app. Check First stamp after the first visit and World tour after 20 distinct stops. Replay the route offline, relaunch, change languages and cross New Year. Confirm that achievements stay local and that iOS practice leaves results unchanged. Review the small-screen layout, focus, larger text, right-to-left labels and reduced motion. Keep live Game Center separate from the offline guest checks.

Use `apps/starlight-sleigh-e2e/src/browser.mjs` with isolated Playwright contexts, simulated dates and a synthetic pilot. The driver rebuilds the game for the delivery scenario. It starts and closes a loopback server at `/`. It opens the standalone file offline, retries a flight, saves a name, reloads the board and downloads a finale card. Sharing uses a stub.

The `sleigh-smoke` recipe rebuilds and checks the compact offline touch journey in Chromium. It expects `Compact touch flight earned 4 points and one stamp, paused and retried at zero`. The `sleigh-game` recipe expects `Offline retry, saved pilot and 1200 x 1500 card passed` in Chromium. A browser error, external request or failed assertion stops verification. The full suite includes WebKit and Firefox. Check the title and finale at widths 320, 360, 390, 568, 667, 768, 844, 860, 1280 and 1440. Keep optional captures in `test-results/`. The maintainer reviews visual changes.

```umpire-recipes
[
  { "id": "sleigh-smoke", "driver": "apps/starlight-sleigh-e2e/src/smoke.mjs" },
  { "id": "sleigh-game", "driver": "scripts/verify-game.mjs" }
]
```

```umpire-native
{
  "graphInputsReviewed": true,
  "consumers": [
    {
      "project": "starlight-sleigh-e2e",
      "target": "e2e",
      "covers": [
        "apps/starlight-sleigh-e2e/src/browser.mjs",
        "apps/starlight-sleigh-e2e/src/presentation.mjs",
        "apps/starlight-sleigh-e2e/src/pwa.mjs",
        "apps/starlight-sleigh-e2e/src/friends.mjs",
        "apps/starlight-sleigh-e2e/src/smoke.mjs"
      ]
    }
  ]
}
```

## Delivery

Keep the tracker local, sync off and review risk-based. Recheck consumer mappings after graph changes. [Verify](../.github/workflows/verify.yml) checks pull requests and pushes to `main` with Chromium. The [Pages workflow](../.github/workflows/pages.yml) requires manual dispatch on `main`. Follow the [release checklist](../README.md#release-checklist) before publication.
