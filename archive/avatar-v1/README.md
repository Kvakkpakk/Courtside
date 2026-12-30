# Avatar v1 (archived 25 Dec 2026)

The original card avatar: a torso with build-scaled width, stroked arms and legs, shorts and shins, and shoes below. It is replaced by the round-body avatar (see `docs/planned/players.md`, "Avatar redesign").

Nothing in the game imports this folder. It is kept as a reference and so the old look can be restored.

- `avatarV1.js` is `js/shared/avatar.js` as it was, `avatarBodyV1.js` is `js/shared/avatarBody.js` as it was. Only the names and the import paths changed (no two game files share a name).
- They still import the shared parts that the new avatar also uses: `avatarHair.js`, `avatarFace.js`, `avatarParts.js`, `avatarExpressions.js`, `aging.js` and `data/player/avatarConfig.js`. If those change, the archive renders with the changed parts. The hair gloss line was removed from 15 hair styles on 25 Dec, after which the archive no longer draws it for those styles either.
- Builds: lean 0.88, average 1, strong 1.12, heavy 1.26 torso width (`BUILD_PARTS`).
- Poses: stand, hold, seated, back view, and the arm poses crossed, hips, cheer, fist, point, clap, rest, shrug.
- `avatar-v1-builds.png` and `avatar-v1-poses.png` are rendered from the files in this folder.
- The git history also has it; tag `avatar-v1` on the last commit before the change if you want a second copy.
