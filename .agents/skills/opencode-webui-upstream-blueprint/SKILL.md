---
name: opencode-webui-upstream-blueprint
description: >
  Use when working on omo's injected payload (payload/entry.js, payload/entry.css)
  and you need to know how OpenCode's web UI renders — the session header, the
  composer dock and form, the touch bar, or the color-scheme key. Maps the
  upstream DOM, the gates that show or hide each part, and the gotchas that
  waste time when reading opencode/. Trigger even when the task only says
  "hide the composer", "move that button", "make it fit mobile", or "the header
  controls", without naming OpenCode internals.
---

# OpenCode Web UI Blueprint

omo is a reverse proxy that injects CSS and JS into OpenCode's web UI. `opencode/` is a vendored read-only copy of the source (branch `dev`, package version `2.5.1`). This skill tells you how the parts omo touches actually render, so you can change the payload without re-digging the source each time.

Use it before exploring `opencode/`. For the exact selector, snippet, or anchor of a specific part, read `references/selectors.md`.

## Fast path for any payload change

1. **Find what you're changing by its stable hook.** Grep `data-slot`, `data-component`, `data-action` in `opencode/`. Tailwind classes churn; these handles match what our payload selects on.
2. **Confirm which gate applies.** Visibility comes from a JS `createMediaQuery` or a `Show when=` in the render tree. Decide whether the gate is width or pointer (see Gotchas).
3. **Read narrow.** Files are big. Grep the selector, read about 30 lines around it.
4. **Prefer DOM hooks over controller internals.** Toggling through a `data-*` attribute plus CSS keeps us off OpenCode's state machines that move.

## How the pieces fit

```
screen.tsx
├─ header  (desktop only: hideHeader={!isDesktop()})
│   └─ .session-header-layout
│       ├─ .session-header-location
│       ├─ .session-header-title   ← omo appends its scheme group here
│       └─ .session-header-actions
├─ [data-slot="session-location-bar"]  (mobile only)
└─ [data-component="session-composer-dock"]   (desktop + mobile)
    └─ [data-slot="composer-face"]
        └─ form[data-component="composer"]    ← omo folds this
touch bar: separate, coarse-pointer only, portals to the shell
```

## Gates

Only two axes decide desktop vs phone, and they are separate:

- **Width.** `const isDesktop = createMediaQuery("(min-width: 768px)")`. Drives the header (`hideHeader={!isDesktop()}`) and the mobile location bar.
- **Pointer.** `const touch = createMediaQuery("(hover: none) and (pointer: coarse)")`. Drives the touch bar. A narrow desktop window keeps the desktop composer.

## Gotchas

- **Gates live in JS, often not CSS.** The header is desktop-only through a prop, with no `@media` in its CSS. To answer "does this show on a phone?", read the render tree.
- **Width and pointer are separate.** Small width does not mean touch. Check which query a gate uses.
- **SolidJS, not React.** `Show when=`, `For`, signals, `createMemo`. No hooks. `Show` is a real gate: its `when` decides if the node exists.
- **Portals move DOM out of its JSX parent.** The touch bar portals to a shell mount. Do not infer nesting from the JSX tree; check `Portal`/`mount`, or the live DOM.
- **No git inside `opencode/`.** Shallow clone with `.git` removed. No blame, no commit to pin. Version is `package.json`.
- **Labels are i18n keys** (`language.t(...)`). Grepping English UI text finds nothing; grep the key or the `data-action`.
- **The composer face swaps.** Under a permission or question prompt the face becomes `"docks"` and the form disappears. A `form && dock` test drops naturally there.
- **The header can flash on a phone.** Its loading states render without the width gate (`route.tsx:163`, `:221`), so it appears briefly while a session prepares. The loaded header still respects 768px.
- It also uses Tailwind v4, but only classes already used in `opencode/` exist.

## Keeping this current

When you dig into `opencode/` and the fact is reusable, add or fix a short selector entry in `references/selectors.md` — a whole component, or a gate spanning files. Skip one-off facts. Keep each entry short: selector, one-line behavior, the smallest snippet, an anchor. Prune entries an update makes wrong.
