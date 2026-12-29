# Cute Dungeon - rules for anyone (human or AI) changing this repo

## Layout rule: fixed sizes, nothing jumps
- Every window, box, card or button has a fixed width and height that do not depend on its content.
- When text changes (another monster, another name, a longer message, more dice) or the player picks another option (another map, size or start), nothing on screen changes size or moves.
- Reserve space up front for the biggest case (max number of lines, dice or buttons).
- Text that does not fit is cut with "…" and never makes the box grow.
- A row that only shows sometimes keeps its space, invisible, when it is hidden.
- Always check by comparing two states side by side (for example before and after): they must be the same size, to the pixel.

## Pull requests: Claude never merges
- Claude (any session, any thread) NEVER merges a pull request, never pushes to main and never changes branch protection.
- Claude opens the PR and sends the link. The owner always merges it himself on GitHub.
- Words like "merge", "da merge" or "ok merge" from the owner mean HE will merge. They are never a request for Claude to merge.

## Version number: update it in every PR
- `src/version.js`: `APP_VERSION` = the new PR number / 100 (PR 107 = "1.07", PR 200 = "2.00"), `LAST_UPDATE` = today's date (for example "24 Dec 2026").
- It is shown bottom-left on the start screen, above the statistics notice.

## Unity folder: only on request
- `unity/` is a one-time C# port of the game (web v1.41) for Unity. It is NOT kept in sync with every web change.
- Update it only when the owner asks for it. See `unity/README.md` and `unity/PORTING.md`.
