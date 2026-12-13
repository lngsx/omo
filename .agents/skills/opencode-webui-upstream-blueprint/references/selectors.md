# Selectors — OpenCode web UI

Anchors are file:line in `opencode/` (branch `dev`, package version `2.5.1`). Line numbers drift; if one misses, grep the selector.

## Header

### `.session-header-title`

The desktop row that holds the session title. A flex row that takes the free width.
```css
.session-header-title { display: flex; align-items: center; gap: 2px; flex: 1; min-inline-size: 0; }
```
omo side: appends its color scheme group at the row's trailing edge.
Anchor: `session/session-identity-header.tsx:93`, `session/session-identity-header.css:68`

### Row children order

Inside the row: working indicator, title, "more options" dots menu (`class="shrink-0"`), then the gap.
```jsx
<SessionHeaderGap active={...} register={...} />
```
`SessionHeaderGap` is `flex-1` and the last child, so appending to the row lands after it, at the trailing edge.
Anchor: `session/timeline/message-timeline.tsx:743`, `session/header/drag-area.tsx:20`

### Header gate (desktop only)

The whole header renders only at ≥768px.
```jsx
<MessageTimeline hideHeader={!isDesktop()} ... />   // screen.tsx
const isDesktop = createMediaQuery("(min-width: 768px)")   // model.ts
```
Mobile gets `[data-slot="session-location-bar"]` instead. omo side: header UI needs no phone handling; it does not render there.
Anchor: `session/screen.tsx:305`, `session/model.ts:28`, `session/screen.tsx:388`

## Composer

### `[data-component="session-composer-dock"]`

The wrapper around the composer, docked at the bottom. Renders on desktop and mobile.
```jsx
<div ref={controller.setDockRef} data-component="session-composer-dock" ...>
```
omo side: this dock plus its form is the "session view" test for folding.
Anchor: `session/composer/session-composer-region.tsx:47`, `session/screen.tsx:462`

### `[data-slot="composer-face"]` and the form

The one visible face holds the composer. Path: dock → `composer-face` → `form[data-component="composer"]`.
```jsx
<form ref={composer} data-component="composer" ...>
```
The face is `"composer"` only when `showComposer() && !child() && !blocked()`; otherwise it is `"docks"` and holds a permission/question dock, so the form disappears.
omo side: fold by hiding the form; a `form && dock` test drops naturally while a prompt is up. OpenCode has no built-in composer collapse — we hide the form with our own CSS.
Anchor: `session/composer/spring-height.tsx:306`, `session/composer/session-composer-region.tsx:41`, `composer/editor/editor.tsx:256`

### `[data-slot="composer-touch-bar"]`

The phone action bar. Coarse pointers only. It mounts while the user is composing or a run is stopping.
```jsx
const touchBar = () => touch() && (props.controller.composing() || view.submit.stopping())
<Show when={touchBar()}> ... <ComposerEditorTouchBar docked /> ... </Show>
```
It portals to `[data-slot="composer-touch-bar-mount"]` in the shell. omo side: use `matchMedia("(hover: none) and (pointer: coarse)")` for the phone test and the mount for placement.
Anchor: `composer/editor/editor.tsx:158`, `:672`, `shell/shell.tsx:411`

### `[data-slot="composer-touch-bar-mount"]`

A permanent shell slot at the bottom edge, on desktop and mobile. Holds the portaled touch bar and any other docked bar.
omo side: append the omo bar here.
Anchor: `shell/shell.tsx:411`

## Color scheme

### Key

```ts
COLOR_SCHEME: "opencode-color-scheme"
```
The app reads and writes this key. Settings > Appearance's select is the only other writer.
omo side: write the key and dispatch a synthetic `storage` event to repaint.
Anchor: `packages/ui/src/theme/context.tsx:30`, `settings/appearance/appearance.tsx:96`

## Timeline width

### `settings.v3` → `data-timeline-width` → `--container-session`

`general.timelineWidth` inside one JSON blob; `focused` 488px / `comfortable` 744px (default) / `wide` 1000px.
```ts
persisted({ key: "settings.v3", sync: true }, …)   // BroadcastChannel: opencode.persist:default:settings.v3
createEffect(() => document.documentElement.dataset.timelineWidth = timelineWidth())
```
Syncs over that channel, not `storage` events. Its listener takes `{ key, newValue }` — `newValue` is the full serialized settings, decoded later — and hydrates the store. External writer: write the blob, post on the channel, set the attribute for instant paint.
omo side: the header's Timeline width toggle.
Anchor: `settings/model.tsx:469`, `:527`, `runtime/persistence/persist.ts:85`, `:137`, `packages/ui/src/styles/tailwind/index.css:55`
