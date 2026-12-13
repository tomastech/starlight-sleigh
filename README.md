# Starlight Sleigh · Race to Christmas

**[Play the game](https://tomastech.github.io/starlight-sleigh/)** · [Watch the 20-second teaser](https://tomastech.github.io/starlight-sleigh/teaser.html) · [Download for offline play](https://github.com/tomastech/starlight-sleigh/releases/latest/download/Starlight-Sleigh.html)

[![Santa, three kittens and a reindeer fly over a snowy village. Play Starlight Sleigh.](media/starlight-sleigh.jpg)](https://tomastech.github.io/starlight-sleigh/)

How many chimneys can you clear before Christmas? Guide Santa through candy arches, collect bells and race nine North Pole rivals. Come back on Christmas Day to unwrap your keepsake.

Play in a browser with WebGL 2. For offline play, download the standalone HTML and open it directly. The file includes the game, fonts and licenses.

Share the game link to send friends straight to the starting line. Share the [teaser page](https://tomastech.github.io/starlight-sleigh/teaser.html) to challenge them to beat 159 points. Both links include a preview image. The [MP4](https://tomastech.github.io/starlight-sleigh/Starlight-Sleigh.mp4) also includes cover art and the play link.

## Fly

Tap the sky, click or press Space to climb. Let the sleigh fall between boosts. Press P or Escape to pause or resume. The game also pauses when the window loses focus. After landing, press Space or select **Fly Again**.

Look for station signs along the railway. The route takes you from Zermatt through 12 places on all seven continents and back to the Alps. It continues across retries until you reload the game.

| Action                          |  Points |
| ------------------------------- | ------: |
| Clear a gate                    |       1 |
| Skim an edge and clear the gate | 2 extra |
| Collect a golden bell           |       3 |
| Collect a red ornament          |       5 |

Each pickup bursts into stars and shows the points you earned. Collect a pickup at three consecutive gates to trigger a five-second Starlight Surge. A trail of pink, gold and blue light follows your flight. Surge attracts pickups and doubles the gate point. The near-miss bonus stays at two.

Use **Leaderboard** to choose a display name for your keepsake. The North Pole board includes one local player and nine simulated rivals. The browser stores your name, best score and rival progress for each season. The sound setting persists across seasons. Private windows, blocking storage, clearing browser data or moving the offline file can affect saved progress. The offline file and a hosted copy use separate storage.

## Race friends

On a connected site, open **Leaderboard → Friends**. Choose a nickname using 1–12 letters A–Z or digits. Skip your real name. Select **Create board**, then **Invite**. Friends scan the QR code or open the link, choose their own nicknames and select **Join board**. Keep the link within your group. Anyone with it can join while a place is available. Each board has room for 16 players.

Play at your own pace. Everyone starts at zero. Only better scores from flights after joining go to the board. Open **Friends** or select **Refresh** for the latest scores. If a submission fails, refresh before closing the tab to retry it. Scores come from each player's browser and rely on fair play. The North Pole season, podium and gift stay local.

**Leave board** removes your entry. The last player to leave removes the board. You can play on one board at a time in this browser. Clearing site data loses your private player key and access to your entry. The browser keeps the board ID, player key, best score and a local time limit. It clears an expired membership on use or after 60 days on the next visit. Without storage, membership lasts for this tab only.

The server stores a random board ID, two deadlines and one compact entry per player. Each entry holds a nickname, best score and a board-specific hash of the player key. The QR code is generated locally and contains only the game address and a random board ID in the URL fragment. The game stores no accounts, contact details, IP addresses or flight history. The hosting providers can keep their own operational logs.

Access ends 60 days after creation or 30 days after the last join or improvement, whichever comes first. Reading the board does not extend its life. An hourly job deletes expired boards. If the [free project pauses](https://supabase.com/pricing), deletion must wait for the database to resume. The server checks expiry on every request.

## Christmas

The countdown follows your device's local time. At midnight on December 25, an active or paused flight can still set a personal best. The competition then closes and the podium appears. **Preview Dec 25 Finale** shows the projected standings without changing your scores. **Exit preview** returns to the competition.

Select **See your gift**, then tap the gift or press Space. Drag the ornament or use the left and right arrow keys. **Save card** downloads a 1200 × 1500 PNG. **Share** uses the device share sheet if available. Otherwise the game tries to copy the image or downloads it for you. The real finale runs through December 31. January 1 starts a fresh season.

## Develop

Use Node.js 24.2 or later in the 24.x line, or Node.js 26. Run these commands from the workspace root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open [the local game](http://127.0.0.1:4173/). Set `PORT` to change the port. The preview builds once. After edits, run `npm run build` and refresh the browser.

Edit `CONFIG` in [config.js](libs/domains/game/util/src/config.js) to tune flight, timing and finale preview. Both builds expose `STARLIGHT_CONFIG`. A rebuild replaces any edits to the generated files.

The optional `leaderboardAdapter.submit(row)` receives a player's name, score, season year, title and rank after a local personal best. The adapter defaults to `null` and runs independently of Friends. The card includes your local display name. Check it before sharing.

### Preview and configure Friends

`npm run dev` serves an isolated, in-memory PostgreSQL database on loopback. Use two browser profiles on the same machine to try the copied link. A phone cannot reach a loopback address. Restarting the preview removes all boards. The fixture runs the production SQL with a simulated scheduler. The standalone HTML always uses local play.

For a new Supabase project, check that the `sleigh_private` schema, `public.sleigh_friends` function and `sleigh-friends-expiration` job name are unused. Apply the [Friends schema](supabase/migrations/20261213000000_friends.sql) followed by the [capacity update](supabase/migrations/20261213172000_release_capacity.sql). Run each migration once. Verify the [hourly Cron job](https://supabase.com/docs/guides/cron/quickstart) and enable the Data API for the public schema. Only the anonymous role can call this function. The private tables have row level security enabled and no client grants.

The HTTPS client in [friends.js](libs/domains/game/data-access/src/friends.js) targets the game's Supabase project. To switch projects, update the client URL, its test and the `connect-src` destination in [build.mjs](scripts/build.mjs). Host the game on an origin you trust. Other pages on that origin share browser storage.

Supply the project's [public browser key](https://supabase.com/docs/guides/getting-started/api-keys) as `SLEIGH_PUBLISHABLE_KEY` for `npm run check`, `npm run privacy` and `npm run package`. Only the hosted page receives it. An unset key produces a local-only static build. The Pages workflow requires the same public repository variable. Never supply a secret key, service role key or database password.

The database admits up to 100,000 boards and limits creation to a burst of 60 with one place restored per second. One shared counter tracks capacity. There is no polling or realtime subscription. Check database size, egress and Cron history before increasing these limits. They do not guarantee that the project will stay within its free allowance.

## Source map

The npm workspace uses Nx to order tasks and check dependencies. Run `npx --no-install nx graph` to inspect the projects. Import a library by its package name. Each library exposes one entry point.

| Project                  | Location                           | Responsibility                                                  |
| ------------------------ | ---------------------------------- | --------------------------------------------------------------- |
| `starlight-sleigh`       | `apps/starlight-sleigh`            | Startup, HTML and CSS                                           |
| `starlight-sleigh-e2e`   | `apps/starlight-sleigh-e2e`        | Playwright journeys, layout and art captures                    |
| `@sleigh/feature-flight` | `libs/domains/game/feature-flight` | Input, game states, clock, title art and Web Audio              |
| `@sleigh/data-access`    | `libs/domains/game/data-access`    | Calendar, simulated rivals and browser storage                  |
| `@sleigh/util`           | `libs/domains/game/util`           | Configuration, fixed-step physics, collisions and scoring       |
| `@sleigh/ui-kit-scene`   | `libs/domains/game/ui-kit-scene`   | Three.js world, characters, weather, obstacles, podium and gift |
| `@sleigh/util-math`      | `libs/shared/util-math`            | Numeric helpers for flight and rendering                        |

Build and preview tools live in `scripts/`. The scene starts in `world.js`. Change character assembly in `hero.js`, lighting in `finish.js` and grading in `cinema.js`. Keep unit tests beside their implementation.

## Verify

```sh
npx --no-install playwright install chromium webkit firefox
npm run check
```

| Command                | Scope                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `npm run format:check` | Check formatting. Use `npm run format` to apply changes.                               |
| `npm run lint`         | Enforce Nx scope, layer and public import rules. Check JavaScript source for comments. |
| `npm run typecheck`    | Check JavaScript in the flight, season and shared math libraries with TypeScript.      |
| `npm test`             | Test game rules, storage, animation, trail placement and release safeguards.           |
| `npm run e2e`          | Build, measure audio, check ten screen sizes and play both versions.                   |
| `npm run art`          | Check the title, scenery loop, pickups, Surge and reduced motion in Chromium.          |
| `npm run privacy`      | Screen the current source, site and standalone file after a build.                     |
| `npm run package`      | Rebuild, screen the files and create the source and web ZIPs.                          |

`npm run check` runs formatting, lint, type checks, tests, browser checks and privacy screening. `npm run test:browser` also runs the browser suite. Use `BROWSERS=chromium` to limit gameplay checks. Audio and layout use Chromium. Use `CAPTURE=1` to keep screenshots in `test-results/`.

The browser suite uses temporary profiles and simulated dates. It saves a real PNG and intercepts the share call. The hosted journey runs under `/starlight-sleigh/` on loopback. With `CI=true`, Playwright keeps the same viewport sizes, sets the device scale factor to 0.5 and allows more time for software WebGL.

## Search and link previews

The web build generates canonical links, Open Graph and X cards, structured data for the game and video, and [a sitemap](https://tomastech.github.io/starlight-sleigh/sitemap.xml). The game page links to the teaser from **How to play**. Playing the game requires no video download.

Edit [metadata.mjs](scripts/metadata.mjs) when changing the public address or teaser details. Keep the trailing slash on the site URL. The 1200 × 630 card and 192 × 192 touch icon live in [media](media/). The browser tests check both pages with JavaScript disabled. The offline game has no links to the hosted teaser.

## Release checklist

1. Run `npm run check` and `npm run package`. Review the source list, embedded assets, attribution and notices. The automated screen detects common private paths, email addresses and credentials. It verifies the approved poster, card, icon and teaser by SHA-256. Review changed media and metadata before updating their hashes in `scripts/public-files.mjs`.
2. Extract `Starlight-Sleigh-Source.zip` into an empty directory. Repeat the install and build there. Compare `dist/` and `Starlight Sleigh.html` with the reviewed files.
3. Confirm the root package version and public author identity. Inspect the staged files, including hidden configuration. Keep builds, raw captures, archives and caches out of source control.
4. Select GitHub Actions as the Pages source. Run **Deploy to GitHub Pages** manually from `main` at the reviewed revision. The workflow reruns verification in Chromium and publishes the verified `dist/` directory. Check both share previews, teaser playback, flight and reload on the deployed site.
5. After approval, tag the verified commit with `v<version>` from the root package. Create the release from that tag. Attach the standalone HTML, both ZIPs and the teaser. The verification and Pages workflows do not create tags.

For other static hosting, extract `Starlight-Sleigh-Web.zip` and serve its contents together. Keep the relative links intact. To use your own canonical URLs, update the site address before rebuilding.

## License

The [MIT License](LICENSE) covers the original game code, artwork, sound, poster and gameplay teaser, including its original music. Keep the copyright and permission notice with copies or substantial portions of the work.

Three.js, QR Code Generator and the Berkshire Swash, Cinzel and Nunito fonts retain their own licenses. The web build includes `LICENSE.txt` and `THIRD-PARTY.txt`. The standalone HTML embeds both notices.
