# Game Center for version 1.0

The default iPhone preview runs entirely offline. It compiles out GameKit, including the sign-in controls. Signing a guest preview alone leaves Game Center off. Web Friends invite boards stay separate.

## Player choices

In a Game Center build, open **Flight passport → Level** or **Leaderboard → Game Center**, then choose **Sign in**. Check the displayed Game Center name before choosing **Share new flights**. Launching the app and opening either screen never start authentication. Sign-in alone sends no flight results.

- Sharing ends when the app session ends, the player changes or January 1 arrives in local time. Each new season needs fresh consent even if Game Center stays signed in. **Play as guest** stops future submissions without deleting earlier results or signing out of Apple. Cancellation, unavailable persistent player IDs, underage status and multiplayer restrictions leave guest play available.
- Only regular flights started after consent and finished with the same player, session and local calendar year qualify. Practice and earlier guest progress stay local. The app keeps separate progress for each sharing player on the device, keyed by a hash of the game-scoped player ID.
- Game Center receives eligible scores and achievement percentages. The pilot name, keepsake, raw flight details and web memberships stay out of submissions. The app uses Apple's Friends view without requesting the friends list. [Apple explains who can see nicknames, scores and activity](https://www.apple.com/legal/privacy/data/en/game-center/).
- If a submission fails, play continues locally. The app leaves [offline score handling](https://developer.apple.com/documentation/GameKit/creating-engaging-challenges-from-leaderboards) to GameKit and keeps no separate upload queue. Local tests check submission attempts only.

## Prepare a separate build

Run `npx --no-install nx run starlight-sleigh-ios:candidate` to check the metadata and create a local, unsigned arm64 Release archive at `.nx/sleigh-candidate/StarlightSleigh.xcarchive`. This uses the registered `tech.tomas.StarlightSleigh` identifier and the Game Center overlay. It checks GameKit linkage, bundle contents and symbols without contacting Apple. Keep the existing guest preview on its separate development ID. The unsigned candidate cannot prove a signed entitlement.

1. Have the Apple Developer Program Account Holder or Admin [register or verify an explicit App ID](https://developer.apple.com/help/account/identifiers/register-an-app-id/) with Game Center enabled. Match its bundle ID exactly in the app target, provisioning profile and App Store Connect app record. Use a separate development ID and record for an isolated setup, or the approved production ID and record for the shipping app.
2. For the app build only, add `-xcconfig apps/starlight-sleigh-ios/GameCenter.xcconfig` to `xcodebuild` from the repository root. The [overlay](GameCenter.xcconfig) defines `GAME_CENTER` and selects [GameCenter.entitlements](GameCenter.entitlements). It supplies neither signing credentials nor a bundle ID. For Xcode distribution, apply these settings to a dedicated app configuration. Keep team and signing settings private. Verify `com.apple.developer.game-center` in the profile and signed app.
3. [Enable Game Center for the app version](https://developer.apple.com/help/app-store-connect/configure-game-center/manage-an-app-version-for-game-center/). Configure the components below with artwork and localized metadata. Include them in review with the matching version.

### Private development archive

Set `SLEIGH_TEAM_ID` and `SLEIGH_BUNDLE_ID` privately. Use your own team and a separate development App ID with Game Center enabled. The following command uses installed signing assets and a dedicated output path. If Xcode needs to provision this App ID, use the signed-in team under Signing & Capabilities or explicitly authorize provisioning updates. Keep the archive, signing logs and plist output private.

```sh
npm run build
xcodebuild -project apps/starlight-sleigh-ios/StarlightSleigh.xcodeproj \
  -scheme StarlightSleighPreview -configuration Release \
  -destination 'generic/platform=iOS' -xcconfig apps/starlight-sleigh-ios/GameCenter.xcconfig \
  -derivedDataPath .nx/sleigh-connected-development/DerivedData \
  -archivePath .nx/sleigh-connected-development/StarlightSleigh.xcarchive \
  CODE_SIGNING_ALLOWED=YES CODE_SIGNING_REQUIRED=YES CODE_SIGN_STYLE=Automatic \
  CODE_SIGN_IDENTITY='Apple Development' DEVELOPMENT_TEAM="${SLEIGH_TEAM_ID:?Set the team ID locally}" \
  PRODUCT_BUNDLE_IDENTIFIER="${SLEIGH_BUNDLE_ID:?Set the development bundle ID locally}" archive
```

Check the signature with `codesign --verify --deep --strict`. Verify the app identifier, team, eligible test devices, expiration and Game Center flag in both the app and embedded profile before installing. Development builds allow debugging. A distribution export must carry the correct distribution profile without debug access. Keep the two builds distinct.

## Seasonal competition

Use [GameCenter.json](GameCenter.json) for the English names, descriptions, score bounds and exact component IDs. Each season needs its own [classic leaderboard](https://developer.apple.com/help/app-store-connect/configure-game-center/manage-leaderboards/) and [repeatable challenge](https://developer.apple.com/help/app-store-connect/configure-game-center/manage-challenges/). The 2026 pair is `sleigh.best.2026` and `sleigh.challenge.2026`. Pair `sleigh.best.2027` with `sleigh.challenge.2027` for January 1. Configure each new year in advance. Use **Best Score**, highest first, integers 1–999,999. Submit every eligible result, even below a personal best. A zero-point finish can advance achievements without sending a score.

**Friends** opens this year's board. On iOS and iPadOS 26 or later, **Challenges** opens the specific definition only when both the challenge ID and its associated leaderboard ID match this year. Personalized communication restrictions hide the option. Players compete asynchronously. Ranked flights and new challenges close at local midnight on December 25. As on the web, a regular flight already underway can settle at the cutoff or on resume that year. Practice stays local. Check the end-of-season cutoff with two test accounts before making challenges available.

## Achievements

The 18 nonrepeatable achievements total 920 Game Center points. These points are separate from pilot XP. Use each achievement ID to find its PNG in the private art catalog. Use `before` and `earned` for the two descriptions. The numeric `goal` is the in-game progress threshold.

Create these [achievements](https://developer.apple.com/help/app-store-connect/configure-game-center/manage-achievements/) once across seasons. Match the case in [Pilot.swift](src/Pilot.swift). Progress accumulates across eligible flights unless a single flight or streak is specified.

| ID                 | Name                 | Goal                                         |
| ------------------ | -------------------- | -------------------------------------------- |
| `sleigh.stamp`     | First stamp          | Visit one destination                        |
| `sleigh.tour`      | World tour           | Visit all 20 destinations                    |
| `sleigh.firstTen`  | Cleared for treasure | Finish 10 flights to open the treasure hunt  |
| `sleigh.veteran`   | Frequent flyer       | Finish 100 flights                           |
| `sleigh.skim`      | Snow surfer          | Skim the snow and climb back up              |
| `sleigh.slalom`    | Slalom star          | Clear 3 close calls in one flight            |
| `sleigh.precision` | Thread the needle    | Clear 25 close calls                         |
| `sleigh.coal`      | Clean getaway        | Dodge a thrown lump of coal                  |
| `sleigh.collector` | Full stocking        | Collect all five gate items and a candy cane |
| `sleigh.streak`    | On a roll            | Collect 6 gate items in a row                |
| `sleigh.dozen`     | Perfect dozen        | Collect 12 gate items in a row               |
| `sleigh.surge`     | Starlight power      | Trigger 10 Surges                            |
| `sleigh.century`   | Century              | Score 100 in one flight                      |
| `sleigh.record`    | Pole position        | Score 250 in one flight                      |
| `sleigh.thousand`  | Four figures         | Score 1,000 across all flights               |
| `sleigh.level`     | Captain              | Reach pilot level 10                         |
| `sleigh.finder`    | Treasure seeker      | Catch one destination treasure               |
| `sleigh.vault`     | Around the world     | Find all 20 treasures                        |

## Check achievement notifications

If Game Center shows `*MISSING TITLE*` and an identifier, compare that ID with the catalog. Check the [achievement localization](https://developer.apple.com/help/app-store-connect/reference/game-center/achievements/) in App Store Connect. Open the saved language and verify its display name, pre-earned description, earned description and processed PNG. The reference name alone does not supply the player-facing title.

For `sleigh.record`, check **Pole position** and the 250-point goal. Reopen **Achievements** in the connected app and check the title and artwork. On the next authorized flight, verify the [completion banner](https://developer.apple.com/documentation/gamekit/gkachievement/showscompletionbanner) for a newly earned medal. Preserve existing player progress.

## Before testing or distribution

[Apple uses the live Game Center environment for prerelease testing](https://developer.apple.com/help/app-store-connect/configure-game-center/overview-of-testing-game-center/). Friends may see unreleased games and results. Use dedicated test accounts with controlled friend lists. Verify cancellation, player changes mid-flight, practice, offline recovery, Friends, achievements and challenges. Remove test leaderboard data after testing.

Compare the in-app policy and [review notes](StoreListing.json) with the signed candidate and the [App Privacy answers](https://developer.apple.com/app-store/app-privacy-details/). Publish the revised public policy and support pages only with approval. Verify the public URLs against the reviewed build before submitting.
