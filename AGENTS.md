# Starlight Sleigh workspace

Read the [game and build guide](README.md) and [Umpire profile](.umpire/project.md) first.

Keep the web entry point small. Put game behavior in `libs/domains/game`. Use a workspace package's public export for every cross-project import. Declare its dependency in the consumer's manifest. Keep the scope and layer tags in each `project.json` consistent with the boundary rules in `eslint.config.mjs`.

Reuse the existing HTML, CSS and Three.js scene for interface changes. Preserve keyboard, touch and offline support. Keep the production build free of remote assets. Use synthetic profiles in tests.

Use the [verification guide](.agents/skills/verify-starlight/SKILL.md) for changes. Pick a [fast path](.umpire/project.md#fast-paths) for quick feedback with `npm run fast -- --list`. Run the full suite when the affected graph has no reliable comparison base. Check both distributions after changes to assets, shared libraries or build tooling.

Use local tracking and risk-based review. Review changes to storage, sharing, dependency boundaries and deployment permissions independently. Keep credentials, machine paths, raw test captures and personal details out of source and artifacts. Inspect replacement media and metadata before changing the approved hashes. Publication requires separate maintainer approval.
