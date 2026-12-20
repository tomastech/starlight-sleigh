# Starlight Sleigh for iOS · Release checks

Use [StoreListing.json](StoreListing.json) for the English listing and gameplay walkthrough. [GameCenter.json](GameCenter.json) lists the component IDs. See [GameCenter.md](GameCenter.md) for setup. Keep review contacts, signing information and test records private.

## Rehearse locally

From the repository root, set `CAPTURES` and `KIT` to new directories outside the checkout. These checks run locally without an Apple account.

```sh
npx --no-install nx run starlight-sleigh-ios:candidate
node apps/starlight-sleigh-ios/tests/store-shots.mjs "$CAPTURES"
node apps/starlight-sleigh-ios/tests/store-check.mjs --kit "$KIT" "$CAPTURES"
(cd "$KIT" && shasum -a 256 -c SHA256SUMS)
```

The candidate target builds dependencies, checks the store inputs and prepares an unsigned ARM64 Release archive with GameKit under `.nx/sleigh-candidate/`. To include Game Center artwork, append the directory containing `catalog.json`, `review.png` and the component PNGs to the `--kit` command. Run `node apps/starlight-sleigh-ios/tests/store-check.mjs` alone for a quick listing, component, policy, notice and icon check.

Inspect the [store screenshots](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) at full size on both device families. The simulator uses a Debug replay with a synthetic pilot. Compare its screens with Release, including text, language, safe areas and controls. Reject private details, test overlays or inaccurate gameplay. Recapture after visible changes. The app icon comes from the asset catalog.

## Walk through the candidate

1. **Guest flight.** Launch in airplane mode. January 1 through December 24, choose **Tap to Fly**. Tap to climb, release to glide, pause for the route, resume, finish and retry. Check sound interruption, optional haptics, and that the pilot name, score and first stamp survive relaunch. The nine local rivals are simulated.
2. **Flight passport.** Return to the title. Check stamps, the level tab with XP and 18 medals, and **Treasures**. Compare ten completed flights with flight eleven, when the hunt opens. Each of the 20 destinations has a medallion. Career progress and stamps persist across seasons.
3. **Christmas.** Choose **Preview Dec 25 Finale** before Christmas. From December 25 through 31 in local time, the game opens on the podium. Choose **Practice** and verify that career progress and stamps advance while standings stay fixed. Return via **Back to title** and **Finale**. Choose **See your gift**, tap the present and use **Save card** or **Share**. Check the preview and cancel the system picker. Reviewers need no clock change.
4. **Information.** Open **How to play → Privacy & support** and **Final standings → Privacy & support**. Read the bundled policy and licenses offline. Check the support action with and without a mail app. The selected game language can differ from the store locale. Support and policy text are in English.
5. **Optional Game Center.** On an authorized, provisioned test build with a connection, open **Flight passport → Level** or **Leaderboard → Game Center**. Choose **Sign in**, verify Apple's displayed player name, then choose **Share new flights**. Check **Friends** for the annual leaderboard and **Achievements** for reported progress. On iOS or iPadOS 26 and later, check asynchronous **Challenges** with two eligible friends. Personalized communication restrictions hide that action. Test cancellation, unavailable service, underage and multiplayer restrictions, switching players and **Play as guest**. Guest play must remain available.
6. **Reporting.** Finish a new normal flight with the same sharing player, session and year. Confirm a positive score, a lower repeat score, achievement progress and a zero-point flight against the rules below. Test the local January 1 transition with fixtures. From December 25 through 31 only Practice can start. A flight already underway at midnight can post its final result when play resumes in the same year. Record pending seasonal checks explicitly.

Use the [device checklist](DeviceQualification.md) for physical coverage. For [minimum functionality](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality), demonstrate the complete bundled 3D game, restricted WebKit navigation, native passport, haptics, interruption handling, Game Center and card export. Check [accessibility claims](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels/) across the entire task on each supported device family, including larger text, reduced motion, VoiceOver focus and export cancellation.

## Match Game Center to the season

Configure only after approval. Match the exact case, localizations and art to the [component catalog](GameCenter.json). Each **Best Flight** board is Classic, Best Score, highest first, with integer scores from 1 to 999,999. Link each repeatable **Sleigh Sprint** challenge to its own year's board.

| Local year | Leaderboard        | Challenge               |
| ---------- | ------------------ | ----------------------- |
| 2026       | `sleigh.best.2026` | `sleigh.challenge.2026` |
| 2027       | `sleigh.best.2027` | `sleigh.challenge.2027` |

Keep the 18 lifetime achievements across seasons. Check the active board and challenge before January 1, including availability and expiry. Prepare future years before rollover. The date alone cannot create a missing component.

Review `art/review.png` for the whole set, then inspect each opaque sRGB PNG at full resolution. Match the 18 [achievement images](https://developer.apple.com/help/app-store-connect/reference/game-center/achievements/) and two [leaderboard images](https://developer.apple.com/help/app-store-connect/reference/game-center/leaderboards/) at 1024 × 1024 and two [challenge images](https://developer.apple.com/help/app-store-connect/reference/game-center/challenges/) at 3840 × 2160. Check the [system masks, cropping and text overlays](https://developer.apple.com/design/human-interface-guidelines/game-center). Only the individual component images are upload assets. Keep the contact sheet, catalog and checksums private.

[Apple's Game Center test environment](https://developer.apple.com/help/app-store-connect/configure-game-center/overview-of-testing-game-center/) uses the same servers as released games. Friends can see prerelease activity. Use controlled test profiles with limited friend lists after approval. Local tests cannot establish server acceptance or visibility.

## Data flow and privacy review

| Action                    | Data and destination                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Play locally              | WebKit and app storage retain preferences, optional pilot name, seasonal scores and simulated standings. App-private defaults retain passport, career totals, medals, treasures and haptic settings. Review the [CA92.1 defaults reason](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitypereasons) in the final privacy report. Earlier seasons and backups may remain. Delete App clears the local installation. Offloading keeps its data.          |
| Sign in                   | GameKit authenticates with Apple on request. The app checks player identity and restrictions and displays the Game Center name. Sign-in alone sends no flight reports. The app uses Apple's Friends interface without reading a friends list.                                                                                                                                                                                                                                                                                              |
| Share new flights         | The app loads Game Center achievement progress. Separate on-device career records use a hash of the game-scoped player ID as a key. Each qualifying flight can submit its score and changed achievement percentages to Apple under that profile. Zero points can advance achievements. Only scores in the board's range qualify. Guest history, Practice, the local name, raw flight details and card stay out of these reports. [Scores and activity may be visible to others](https://www.apple.com/legal/privacy/data/en/game-center/). |
| Stop sharing              | **Play as guest**, quitting the app, a player change or January 1 ends sharing. Fresh consent is required. Switching to guest leaves the Apple account signed in. Previous submissions can remain with Apple after app deletion. Reports already sent can appear later.                                                                                                                                                                                                                                                                    |
| Export or contact support | The card shows the local pilot name, year, rank, score and award. The user selects a destination in system UI and controls exported copies. A support email sends the address and user-provided content to the developer only when sent. Check the actual support retention and deletion process against the policy.                                                                                                                                                                                                                       |

Apply [Apple's App Privacy definitions and Apple services guidance](https://developer.apple.com/app-store/app-privacy-details/) to the signed build and the account holder's actual practices.

Check the privacy label for **Identifiers → User ID** and **User Content → Gameplay Content**. Both are linked to the user and used only for App Functionality. Game Center names and scores support game features and leaderboard moderation. There is no developer tracking, analytics or advertising. Voluntary support email is used only to answer requests. Revisit these answers if collection, use or retention changes.

## Other account-holder decisions

- **[Age rating](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)** — General audience, outside the Kids Category. Mark **Contests** present for player rankings and repeatable friend challenges. Assess **Frequent** against the ongoing availability of competition. No paid entry, prizes, gambling, paid loot boxes, ads or purchases. Check cartoon violence for a tumble into snow and soot from coal. Review the live messaging and user-content questions against Apple's challenge UI. The game has no built-in chat, player posts or unrestricted browser. Let Connect calculate regional ratings.
- **[Content rights](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information/)** — Confirm rights to the game, artwork, audio, icon and screenshots, territories and copyright. Check the bundled project, Three.js and QR generator MIT notices, font licenses, [Earcut ISC license](https://github.com/mapbox/earcut/blob/v3.0.2/LICENSE) and [Natural Earth map terms](https://www.naturalearthdata.com/about/terms-of-use/).
- **[Export compliance](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)** — The project declares no non-exempt encryption. Recheck system cryptography, dependencies and the final signed app before confirming. Verify the [submission SDK minimum](https://developer.apple.com/support/upcoming-requirements/) independently of the iOS 17 deployment floor.

## Before a future submission

1. Check the [privacy policy](https://starlight-sleigh.tomas.tech/privacy/) and [support page](https://starlight-sleigh.tomas.tech/support/). Run `node apps/starlight-sleigh-ios/tests/store-check.mjs --live` after building to compare public HTML, CSS and site icon with `dist/`. Verify both links from the game and check the support mailbox.
2. Check the signed archive against the tested candidate, including the bundle ID, build number, Game Center entitlement, team, permissions, icon and supported device families. Keep credentials outside the source and kit. Increment the build number for a replacement upload and check TestFlight group settings first.
3. Recheck the [review notes](https://developer.apple.com/app-store/review/guidelines/#performance), rights, labels, agreements, price, countries and release option. Verify both previews and all Game Center components in Apple’s saved submission. Get fresh approval for future submissions and distribution changes.
