Help the user finish this poor man's reverse proxy that injects JavaScript code to make the OpenCode web version more polished and usable, especially on small mobile screens. 

Also, this is the first time the user has tried playing with this reverse proxy, HTTP interception, HTML rewriting, whatever, and he wants to learn it. So, if anything is a non-obvious concept, take the time to briefly explain it to him when it's relevant.

Decent level of engineering, prioritizing speed to personal use, learning along the way. Not production-grade: no premature optimization or over-engineering.


## Objectives
- Make the OpenCode web UI better, especially on small mobile screens.
- Focus on speed to personal use, a decent level of engineering is enough.
- Teach non-obvious concepts to user.

## Stack
Use Bun and anything that comes with it. Keep it as minimal as possible. Suggest installing a package if it would simplify the code. The user likes simple code, so try to please him, lol.

## Mandates
- Unless the user explicitly says so, no tests for now.
- No linting or related checks.

## Code styling and conventions
- **Explanatory Comments**: Every new block of code gets a short, concise comment explaining what it is, why it's needed, and how it works. These comments exist so the user can learn how things work — the user may remove or edit them later, so don't treat them as permanent documentation.
- **Blank Line Before Final Statement**: Always add a blank line before the final statement in a function. This visually separates the conclusion from the setup.

## Context and Resources

- `opencode/` is a gitignored copy of the OpenCode source, branch `dev`. Inspect it freely, and use the `file-search` subagent when possible. If missing, download it:

  `git clone --depth 1 --branch dev https://github.com/anomalyco/opencode.git opencode && rm -rf opencode/.git`

- Before exploring that source for the session header or composer, load the `opencode-webui-upstream-blueprint` skill. After a change that needed real source digging, add or fix a short selector entry in its `references/selectors.md` only if genuinely reusable; keep the edit minimal.

- The agent may ask the user to run a JS snippet in the Firefox console and paste the output.
- The user may provide annotated screenshots; ask for one when a UI fix isn't landing.
- No browser MCP, by design.
- Bun's HTMLRewriter docs: https://bun.com/docs/runtime/html-rewriter

## Payload: desktop vs mobile controls

The color-scheme switch is one factory, two mounted copies (`payload/entry.js`):

- `createColorSchemeGroup()` (~:238) builds a `<div>` of three `<button>` segments, one per mode.
- `barGroup` (\~:267) → mounted into the omo bar. Omo bar only exists on coarse pointers.
- `headerGroup` (\~:268) → mounted into `.session-header-title` (~:342). Header only renders at ≥768px.
- `headerGroup.prepend(desktopToggle)` (\~:272) is the existing desktop-only button precedent. `desktopToggle` is defined \~:253.
- `syncColorSchemeGroup()` (\~:305) paints every copy from `localStorage["opencode-color-scheme"]`, and skips children lacking `data-omo-color-scheme-segment` (\~:314), so extra buttons need no guard.

Rules:

- Desktop-only control → append/prepend into `headerGroup`. Inherits the 768px JS gate; nothing to check.
- Mobile-only control → append into `barGroup`. Inherits the coarse-pointer gate.
- CSS is shared: both copies match `[data-omo-color-scheme]` / `[data-omo-color-scheme-segment]` (`payload/entry.css` ~:132, ~:145). Per-copy looks need a per-copy attribute selector.
- The gates are OpenCode's: header `createMediaQuery("(min-width: 768px)")`, touch bar `(hover: none) and (pointer: coarse)`. Width and pointer are separate axes.
- Gap: a narrow window with a mouse (<768px, not touch) renders neither group. Only case needing an explicit decision.


