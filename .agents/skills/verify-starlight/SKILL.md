---
name: verify-starlight
description: Verify Starlight Sleigh gameplay, local persistence, static hosting and release files.
---

# Verify Starlight Sleigh

Use the workspace root. Follow the [project profile](../../../.umpire/project.md) for the supported journey and fixtures.

Run `npm run check` for the full check. Use `npm run e2e` to rebuild and play the offline and hosted versions. For the `sleigh-game` recipe, confirm that a synthetic player persists after reload and that the finale saves a 1200 × 1500 PNG. Keep captures and failed runs private.

Run `npm run package` for release files. Inspect both archive listings. Rebuild the extracted source in an empty directory and compare the web and offline files with the original build.
