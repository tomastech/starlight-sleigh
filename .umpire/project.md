# Starlight Sleigh

Follow the [workspace instructions](../AGENTS.md), [source map](../README.md#source-map) and [verification guide](../.agents/skills/verify-starlight/SKILL.md).

## Components and checks

| Path                               | Owner                              | Check                              |
| ---------------------------------- | ---------------------------------- | ---------------------------------- |
| `apps/starlight-sleigh`            | Web shell and static assets        | `npm run build`                    |
| `apps/starlight-sleigh-e2e`        | Offline and hosted journeys        | `npm run e2e`                      |
| `libs/domains/game/feature-flight` | Screen flow, input and sound       | `npm run e2e`                      |
| `libs/domains/game/data-access`    | Seasonal standings and persistence | `npm test`                         |
| `libs/domains/game/util`           | Configuration, flight and scoring  | `npm test`                         |
| `libs/domains/game/ui-kit-scene`   | Three.js scene and keepsake        | `npm test` and `npm run art`       |
| `libs/shared/util-math`            | Interpolation and clamping         | `npm run typecheck` and `npm test` |
| `scripts`                          | Preview, build and release files   | `npm run package`                  |

Use the root npm lockfile and local Nx. Run `npm run check` across the workspace when comparison history or input coverage is uncertain. Preview with `npm run dev` at `http://127.0.0.1:4173/`.

## Browser verification

Use `apps/starlight-sleigh-e2e/src/browser.mjs` with isolated Playwright contexts, simulated dates and a synthetic pilot. The driver rebuilds the game for the delivery scenario. It starts and closes a loopback server under `/starlight-sleigh/`. It opens the standalone file offline, retries a flight, saves a name, reloads the board and downloads a finale card. Sharing uses a stub.

The `sleigh-game` recipe expects `Offline retry, saved pilot and 1200 x 1500 card passed` in Chromium. A browser error, external request or failed assertion stops verification. The full suite includes WebKit and Firefox. Check the title and finale at widths 320, 360, 390, 568, 667, 768, 844, 860, 1280 and 1440. Keep optional captures in `test-results/`. The maintainer reviews visual changes.

```umpire-recipes
[{ "id": "sleigh-game", "driver": "scripts/verify-game.mjs" }]
```

```umpire-native
{
  "graphInputsReviewed": true,
  "consumers": [
    {
      "project": "starlight-sleigh-e2e",
      "target": "e2e",
      "covers": ["apps/starlight-sleigh-e2e/src/browser.mjs", "apps/starlight-sleigh-e2e/src/presentation.mjs"]
    }
  ]
}
```

## Delivery

Keep the tracker local, sync off and review risk-based. Recheck consumer mappings after graph changes. [Verify](../.github/workflows/verify.yml) checks pull requests and pushes to `main` with Chromium. The [Pages workflow](../.github/workflows/pages.yml) requires manual dispatch on `main`. Follow the [release checklist](../README.md#release-checklist) before publication.
