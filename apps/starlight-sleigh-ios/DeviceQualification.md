# Device qualification

M5 checks whether the same flight stays responsive through repeated play. The proposed test devices and performance limits need maintainer review. The default scheme targets Simulator. Keep the hardware rows pending until the separate signing step and physical tests.

## Test matrix

Use [Apple's OS 17 device list](https://support.apple.com/en-mt/120949) and the project's deployment target of 17.0 as the starting point. This matrix leaves deployment settings unchanged.

| Physical device                   | OS to test                        | Priority checks                                               |
| --------------------------------- | --------------------------------- | ------------------------------------------------------------- |
| iPhone XS                         | iOS 17.x                          | Minimum phone, notch, full sustained run                      |
| iPad (6th generation)             | iPadOS 17.x                       | Minimum tablet, full sustained run, rotation                  |
| iPhone SE (2nd generation)        | Latest supported on the test unit | Compact layout, large text, tap targets and both orientations |
| iPhone 15 Pro                     | Current supported release         | High refresh, touch, audio routes and sustained run           |
| iPad Pro 11-inch (4th generation) | Current supported release         | High refresh, wide and narrow windows and sustained run       |

Run portrait and landscape on every device. Repeat the launch and recovery checks with Reduce Motion on, larger text, VoiceOver and an Arabic interface. Record the exact OS used. If a model or OS is unavailable, mark the row pending and record any substitute separately.

## Check the candidate before testing hardware

Run each command at the workspace root on the same revision. Select a booted simulator by setting `SLEIGH_SIMULATOR` to its UDID. Run the rehearsal on a phone and a tablet. Use a 402 × 874 point iPhone for parity.

```sh
npx --no-install nx run starlight-sleigh-ios:device-check
npx --no-install nx run starlight-sleigh-ios:rehearse
npx --no-install nx run starlight-sleigh-ios:ui-test
npx --no-install nx run starlight-sleigh-ios:native-check
npx --no-install nx run starlight-sleigh-ios:parity
```

- **Device build** archives the Release target for ARM64 with the iOS SDK. It checks both device families, bundled game, native adapters, launch resources and privacy manifest. The unsigned archive in `.nx/sleigh-device/` is for inspection only. This command installs nothing.
- **Release rehearsal** checks the bundled HTML against the standalone game. It uses a fresh simulator-only app ID and the real calendar. Three process starts cover an empty passport, two flights with Home, Resume and retry, and a final check for one retained stamp. The app is removed after the run. The Xcode result stays under `.nx/sleigh-rehearsal/`. Reported launch times include automation and polling.
- **Debug checks** cover launch failures, offline storage, the seasonal boundary, simulated audio loss and cancellation of both export sheets. Keep the clock and interruption fixtures out of Release.
- **First flight** uses offline WebKit in the native checks. It counts new WebGL programs at takeoff and through the first coal hit. A single hitch should preserve detail. Sustained slow frames should lower the resolution of the sky and distant scenery. Steady frames should restore it. Check the actual foreground viewport throughout. Santa, the sleigh, reindeer and pickups should remain at the launch resolution. A 390 × 844 point phone at 3× should draw 1170 × 2532 pixels or 780 × 1688 when launched in Low Power Mode. Larger screens have a pixel budget. These synthetic intervals test adaptation only.
- **Web comparison** replays World tour and Snow landing. Expect 162 and 15 points, matching events, saved best, calendar rollover and all six picture pairs in each orientation. Inspect the reports in `.nx/sleigh-parity/`. The clock is synthetic, landscape uses reduced motion and the 0.06 limit measures downsampled mean color difference. None of these measures frame rate.

[Simulator uses the Mac's resources](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices). It cannot qualify touch latency, sustained frame rate, heat, memory pressure or battery life.

## Physical run

After signing approval, use the Release configuration on a test device, outside the debugger. For an iPhone, follow the [private preview instructions](../../README.md#preview-privately-on-an-iphone) with `--install`. Record the configuration and run the physical checks before marking a device as qualified.

Compare the bundled HTML SHA-256 with `Starlight Sleigh.html` from the same revision. The hosted version used in Safari splits the assets into separate files. Use a synthetic local pilot. Keep trace files, video and device identifiers private. Never submit scores or send a card during these checks.

1. **Control conditions.** Start cool and unplugged with at least 70% charge, fixed brightness at 50%, no Low Power Mode and normal motion. Record ambient temperature, refresh settings, sound and haptics. Preload the same web build in Safari, then go offline. Compare equivalent scenes on that device with matched orientation and settings. Alternate app and web order and let the device cool between runs. Record viewport differences.
2. **Cold start.** Check a fresh installation and five terminated launches. Film the tap, first visible artwork, transition and first accepted action. Measure process launch separately with Instruments. Record median and worst to a usable menu. The unsigned simulator can briefly show black before the in-app cover. Verify the signed first frame separately. Rotate during loading and try a narrow iPad window. Require a readable title and no blank interval or inert controls.
3. **Sustained flight.** For each cold launch, start as soon as the title responds. Compare the first ten seconds of flight with an immediate retry. Record the longest interval between frames, the 95th percentile and any visible hitch at the first gate separately for each run. Accumulate 20 active minutes per orientation on each sustained-run device. Include long flights with candy during Surge, overlapping trails, coal smoke, recovery, low passes, crash and landing. Cover new scenery, pause map, all 20 passport stops across retries, the first gift reveal and card preview. Record missing scenes. Repeat the busiest scenes near the end. Use the web replay for event order, then fly with real time for measurements.
4. **Touch.** Use an external high-speed camera at 240 fps or faster. Film finger contact, the burst at the hooves and the start of upward motion in the same shot. Measure contact to the first tap-specific feedback and contact to rise separately. The [flight model](../../libs/domains/game/util/src/flight.js) includes a 60 ms dip and ignores flaps less than 115 ms apart. Space taps well beyond that limit. Sample 20 taps in flight early and 20 late, including Surge. Multiply the frame difference by 1000 and divide by camera fps. Record the median and nearest-rank p95 of each measure, plus missed and duplicate responses. Repeat on the web build.
5. **Recovery.** During flight, press Home, lock for a minute, take an interruption and disconnect wired or Bluetooth audio in separate trials. The pause map and score must remain stable until Resume. Check the first flap, sound, silent mode and haptic preference afterwards. Repeat five times. A terminated web process should offer Try again. After full process termination expect the seasonal menu, saved best, stamps, language, mute and haptics. Check the real December 25–31 Practice route separately when available. It must leave the podium unchanged.
6. **Memory and energy.** Mark Allocations generations after warm-up, after ten retries, and after ten gift previews and cancellations of each system sheet. Check for retained views and images after 30 seconds idle. Record peak and settled memory for the app and associated WebContent and GPU processes where available. Repeat a 20-minute unplugged session without the debugger or recording. Record start and end charge, thermal state, any warning, dimming or throttling and time of onset. Use [Power Profiler](https://developer.apple.com/documentation/xcode/measuring-your-app-s-power-use-with-power-profiler) where available. Compare with the paired web run under the same conditions.

## Proposed limits and decisions

| Measure          | Review threshold                                                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sustained 60 fps | At least 59 distinct game frames per second in each full minute. Check p95 ≤ 18 ms and p99 ≤ 33.4 ms each full minute and overall. No interval of 100 ms or more.                         |
| Touch            | Contact to first feedback p95 at most 100 ms both early and late. No missed or double lifts.                                                                                              |
| Launch           | Median at most 3 seconds, worst at most 5 seconds to an interactive menu.                                                                                                                 |
| Stability        | No crash, lost progress, automatic resume, failed retry, memory termination or serious or critical thermal state.                                                                         |
| Resource use     | Investigate continuing growth after dismissal, late quality loss, thermal throttling or excess battery drain against the matched web run. Record a disposition before accepting a device. |

Use [Instruments frame lifetimes and hitches](https://developer.apple.com/documentation/xcode/improving-app-responsiveness/) to locate stalls. Count distinct game presentations, excluding duplicate display refreshes. If the trace cannot isolate game frames, mark pacing unmeasured. Use Time Profiler to investigate a repeatable slowdown. Compare the antlers, runners and bell edges early and late in each orientation. The iOS renderer caps intervals at 110 ms when estimating scenery load. Keep the full gaps in the measurement.

For one device, orientation and run, extract the elapsed milliseconds between consecutive game presentations in active flight. Omit menu and paused time by starting a new interval sequence after each break. Keep stalls, preserve order and concatenate the sequences as one positive decimal per line with no header. A gap of a minute or more invalidates the run and needs investigation. Supply the active refresh ceiling in Hz. Use 60 by default or 120 when enabled. Investigate any minute or average more than 1% above the ceiling for duplicate frames or incorrect units.

```sh
node apps/starlight-sleigh-ios/tests/pacing.mjs 60 < flight-intervals.txt
```

The local calculator reports each full minute, nearest-rank percentiles, maximum interval and the count above 110 ms. It exits unsuccessfully on invalid input, insufficient duration or a missed pacing limit. A clean calculation only covers the supplied intervals. Keep the row pending if a required scene is missing, distinct frame timing cannot be verified or other required evidence is absent.

For each run, record the revision, HTML hash, device model, OS, app or web, orientation, settings, active duration, scenes, pacing report, touch and launch samples, memory, heat, battery change, recovery outcome and private trace reference. Mark each row **pending**, **failed** or **passed** with the reviewer and outstanding decisions. Repeat a failure twice and compare the same scene on the same device before proposing rendering changes. Rerun both orientations and the web comparison after a fix.
