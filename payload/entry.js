// Injected into the OpenCode web UI.
// Served from /__omo/entry.js, prefixed by omo with `const OMO_VERSION="..."`.

// A document load already pulls this file fresh, so the only way to end up
// running an old payload is to never reload at all: the app was merely resumed
// from memory. Re-check when the app comes back to the foreground and reload
// once if the server has moved on.
document.addEventListener("visibilitychange", async () => {
  // Only when the tab actually became visible; hidden is not worth a request.
  if (document.visibilityState !== "visible") return;

  // At most one reload per session, so a check that never converges (omo
  // restarting mid-reload, a stale proxy in front) cannot reload forever.
  if (sessionStorage.getItem("omo-reloaded")) return;

  const res = await fetch("/__omo/version", { cache: "no-store" }).catch(() => null);

  // omo unreachable: leave the app alone, it works fine with the payload it has.
  if (!res?.ok) return;
  if ((await res.text()).trim() === OMO_VERSION) return;

  sessionStorage.setItem("omo-reloaded", "1");

  location.reload();
});

// ---------------------------------------------------------------------------
// Collapsible composer (touch devices)
// ---------------------------------------------------------------------------

// On a phone the composer takes a big slice of the screen and stays open while
// you read. OpenCode moves the composer's actions into a "touch bar" docked at
// the bottom edge, for coarse pointers only. That bar mounts only while the user
// is composing, so it is not a phone test; we ask the pointer question ourselves
// and live in the shell's bottom slot.
//
// Folded, we hide the session composer form and OpenCode's whole touch bar, and
// our own bar (the omo bar) takes the bottom edge with one prompt button that
// opens the composer again. Our bar stays visible while open too, so the toggle
// and the scheme switch remain in reach; OpenCode's bar may appear above it
// while composing. The state lives on <html> so the CSS can switch both looks
// from one attribute.

const STATE_ATTRIBUTE = "data-omo-composer";

// Our own bar and the toggle that lives in it. They take turns with OpenCode's
// touch bar: folded, ours is on screen and theirs is hidden; open, the reverse.
// The bar and the button each get an attribute so CSS from either state can
// find them by a plain selector instead of a class we would have to keep in sync.
const BAR_ATTRIBUTE = "data-omo-bar";
const TOGGLE_ATTRIBUTE = "data-omo-composer-toggle";

// The shell's bottom slot: OpenCode portals its touch bar here, and we park our
// bar in the same place. The form is the only thing we hide: its wrapper also
// holds the permission and question docks, which must stay on screen.
const TOUCH_BAR_MOUNT = '[data-slot="composer-touch-bar-mount"]';
const SESSION_DOCK = '[data-component="session-composer-dock"]';
const COMPOSER = 'form[data-component="composer"]';
const COMPOSER_FORM = `[data-slot="composer-face"] ${COMPOSER}`;
const EDITOR = '[data-component="composer-editor"]';

// The session header's title row; it holds the second switch copy on wide
// screens, whether or not a touch bar is present.
const HEADER_TITLE = ".session-header-title";

// The pointer question OpenCode asks. The touch bar is not a phone test: it is
// absent until the user starts typing.
const TOUCH = window.matchMedia("(hover: none) and (pointer: coarse)");

// The composer state lives in sessionStorage under this key: "open" or
// "collapsed". sessionStorage is per tab — the state survives reloads and
// navigation, and dies with the tab, which is exactly the lifetime we want.
const COMPOSER_KEY = "omo-composer";

// Missing key means folded, so a fresh tab starts hidden, like before. Every
// reader asks the key instead of keeping a copy, the same way the color scheme
// switch reads its preference: one source of truth, nothing to drift.
function readExpanded() {
  return sessionStorage.getItem(COMPOSER_KEY) === "open";
}

// The live OpenCode elements, cached between passes of the observer below.
let mount;
let dock;
let form;

// Our bar. It lives in the shell's bottom slot and holds our quick actions: the
// color scheme switch leads it, and the composer toggle closes it. It starts
// empty and stays hidden by CSS until folding applies, so the app never sees an
// empty strip on a desktop or the landing screen.
const omoBar = document.createElement("div");

omoBar.setAttribute(BAR_ATTRIBUTE, "");

// The one button we add. Both faces live in the CSS: a regular-size "Toggle
// composer" prompt with a chevron-up when folded, a small chevron-down when it
// is open. One node, two homes — reconcile/apply move it between our bar and
// theirs, so moving it keeps its listeners and its identity.
const omoComposerToggle = document.createElement("button");

omoComposerToggle.type = "button";
omoComposerToggle.setAttribute(TOGGLE_ATTRIBUTE, "");

// The chevron-up is drawn inline, not taken from OpenCode's sprite: their sprite
// has chevron-down/left/right but no "up", so referencing a chevron-up symbol
// would silently render nothing. The path below is the same artwork as their
// chevron-down, minus the 180° rotation that makes it point down.
omoComposerToggle.innerHTML = `
  <span data-omo-face="composer">toggle composer</span>
  <svg data-omo-face="composer" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 9.5L8 6.5L11.5 9.5" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>
  <svg data-omo-face="collapse" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><use href="#opencode-v2-icon-chevron-down"></use></svg>
`;

// Write the state only when it changed: the observer below runs on every DOM
// batch, and rewriting the same value would invalidate styles for nothing.
// No form or no dock means folding does not apply here (the landing screen has
// no dock, a permission prompt replaces the form), so the attribute is cleared.
function apply() {
  const root = document.documentElement;
  const expanded = readExpanded();

  // Folding applies wherever a session composer exists: dock plus form. That is
  // true on phones and desktops; the desktop header toggle drives it there. The
  // attribute is cleared where neither is present (landing screen, a dock swapped
  // for a permission prompt).
  const applies = !!form?.isConnected && !!dock?.isConnected;

  if (!applies) {
    floatingToggle.remove();
    if (root.hasAttribute(STATE_ATTRIBUTE)) root.removeAttribute(STATE_ATTRIBUTE);
    return;
  }

  // One fixed node on <body>, mounted only while folding applies. It stays out
  // of the composer's layout, so the dock can re-render freely underneath it.
  if (!floatingToggle.isConnected && document.body) document.body.append(floatingToggle);

  // The toggle lives in our bar in both states. Their bar may appear while
  // composing; our bar and its collapse control stay put.
  const home = omoBar;

  if (home.isConnected && omoComposerToggle.parentElement !== home) home.append(omoComposerToggle);

  const label = expanded ? "Collapse composer" : "Open composer";
  if (omoComposerToggle.getAttribute("aria-label") !== label) omoComposerToggle.setAttribute("aria-label", label);
  if (floatingToggle.getAttribute("aria-label") !== label) floatingToggle.setAttribute("aria-label", label);

  // Desktop: the header toggle wears the open state as a pressed segment, the
  // same `aria-pressed` the scheme segments use, so one attribute paints both.
  const pressed = String(expanded);
  if (desktopToggle.getAttribute("aria-pressed") !== pressed) desktopToggle.setAttribute("aria-pressed", pressed);
  if (floatingToggle.getAttribute("aria-pressed") !== pressed) floatingToggle.setAttribute("aria-pressed", pressed);

  const value = expanded ? "open" : "collapsed";

  if (root.getAttribute(STATE_ATTRIBUTE) !== value) root.setAttribute(STATE_ATTRIBUTE, value);
}

// Fold or unfold, and remember it for the tab. Folding hides the editor, so its
// focus goes first or the phone keyboard would stay open over an empty bar.
// Unfolding focuses the editor once the form is visible again, which is what
// brings that keyboard up.
function setExpanded(next) {
  // Write before painting, so apply() and every later reader see the new state.
  sessionStorage.setItem(COMPOSER_KEY, next ? "open" : "collapsed");

  if (!next) document.querySelector(EDITOR)?.blur();

  apply();

  if (next) requestAnimationFrame(() => document.querySelector(EDITOR)?.focus());
}

// Fold and unfold on tap. preventDefault keeps focus where it is until our own
// focus handling runs, the same trick OpenCode's bar buttons use. The click
// reads the current state from storage, then flips it.
omoComposerToggle.addEventListener("mousedown", (event) => event.preventDefault());
omoComposerToggle.addEventListener("click", () => setExpanded(!readExpanded()));

// ---------------------------------------------------------------------------
// Color scheme switch (light / dark / system)
// ---------------------------------------------------------------------------

// The app keeps the color scheme in localStorage and paints everything from it:
// the theme's CSS variables, `data-color-scheme` on <html>, the page background,
// and the browser chrome's theme-color. There is no server setting and no API,
// so writing this key and telling the running app is the whole feature.
const SCHEME_KEY = "opencode-color-scheme";

// The modes in the order the segments show. "system" is also what the app falls
// back to for a key it does not recognise, so our reading below matches its own.
const SCHEME_MODES = ["light", "dark", "system"];

const COLOR_SCHEME_ATTRIBUTE = "data-omo-color-scheme";
const COLOR_SCHEME_SEGMENT_ATTRIBUTE = "data-omo-color-scheme-segment";

// Drawings, not a sprite reference: OpenCode's icon catalog has no sun and no
// moon, and borrowing one of its symbols while drawing the others beside it
// shows at 16px. These are Tabler's 24-unit grid at stroke-width 1.5, which a
// 16px box scales to the 1px stroke OpenCode's own icons use (their paths set no
// width and inherit 1). Only the `<path>` children are kept.
const SCHEME_FACES = {
  light: `<path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7"/>`,
  dark: `<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008"/>`,
  system: `<path d="M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10"/><path d="M7 20h10"/><path d="M9 16v4"/><path d="M15 16v4"/>`,
};

const SCHEME_LABELS = { light: "Light", dark: "Dark", system: "System" };

// One segment per mode, each asking for its own mode from a closure.
// preventDefault on mousedown keeps focus where it is, the same trick the
// composer toggle uses so a tap does not dismiss the phone keyboard.
function colorSchemeSegment(mode) {
  const segment = document.createElement("button");

  segment.type = "button";
  segment.setAttribute(COLOR_SCHEME_SEGMENT_ATTRIBUTE, mode);
  segment.setAttribute("aria-label", SCHEME_LABELS[mode]);
  segment.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SCHEME_FACES[mode]}</svg>`;

  segment.addEventListener("mousedown", (event) => event.preventDefault());
  segment.addEventListener("click", () => setScheme(mode));

  return segment;
}

// One switch group, built from scratch so two independent copies can exist: one
// leads the omo bar, one trails the session header's title row. Each copy carries
// its own buttons and listeners; only the stored preference is shared, through
// syncColorSchemeGroup below.
function createColorSchemeGroup() {
  const group = document.createElement("div");

  group.setAttribute(COLOR_SCHEME_ATTRIBUTE, "");
  group.append(...SCHEME_MODES.map(colorSchemeSegment));

  return group;
}

// The desktop composer toggle: a fourth segment leading the header group. Phones
// already have a toggle in the omo bar; desktop has no touch bar, so this is its
// only way to fold the composer. Same Tabler drawing as the omo bar's prompt,
// on the same 24-unit grid the scheme faces use.
const DESKTOP_TOGGLE_ATTRIBUTE = "data-omo-desktop-composer-toggle";

const desktopToggle = document.createElement("button");

desktopToggle.type = "button";
desktopToggle.setAttribute(DESKTOP_TOGGLE_ATTRIBUTE, "");
desktopToggle.setAttribute("aria-label", "Toggle composer");
desktopToggle.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M16.5 10c3.038 0 5.5 2.015 5.5 4.5c0 1.397 -.778 2.645 -2 3.47l0 2.03l-1.964 -1.178a6.649 6.649 0 0 1 -1.536 .178c-3.038 0 -5.5 -2.015 -5.5 -4.5s2.462 -4.5 5.5 -4.5"/><path d="M11.197 15.698c-.69 .196 -1.43 .302 -2.197 .302a8.008 8.008 0 0 1 -2.612 -.432l-2.388 1.432v-2.801c-1.237 -1.082 -2 -2.564 -2 -4.199c0 -3.314 3.134 -6 7 -6c3.782 0 6.863 2.57 7 5.785l0 .233"/><path d="M10 8h.01"/><path d="M7 8h.01"/><path d="M15 14h.01"/><path d="M18 14h.01"/></svg>`;

// preventDefault keeps focus where it is, the same trick every segment uses;
// the click flips the shared composer state, exactly like the omo bar's toggle.
desktopToggle.addEventListener("mousedown", (event) => event.preventDefault());
desktopToggle.addEventListener("click", () => setExpanded(!readExpanded()));

// ---------------------------------------------------------------------------
// Timeline width toggle (Comfortable / Wide)
// ---------------------------------------------------------------------------

// The app keeps this setting inside one JSON blob and syncs it over a
// BroadcastChannel, not `storage` events like the color scheme. So a key write
// alone is invisible to the running app, and the html attribute alone is undone
// when the app mounts or its store hydrates. We write all three things below
// and let each do its job: the blob survives a reload, the channel makes the
// running app adopt the value (and agree in its Settings page), and the
// attribute paints immediately even if a future build stops accepting messages.
const TIMELINE_WIDTH_ATTRIBUTE = "data-omo-timeline-width-toggle";

// Both names are upstream's: the localStorage key and the channel it builds
// from `{ key: "settings.v3", sync: true }` (no storage namespace means
// "default").
const SETTINGS_KEY = "settings.v3";
const SETTINGS_CHANNEL = "opencode.persist:default:settings.v3";

// The app's whole settings object, or an empty object when the blob is absent or
// unparsable. Its schema recovers defaults for whatever is missing, so writing a
// partial object is safe.
function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

// Upstream's third value, "focused", is narrower than Comfortable and our button
// never sets it, so anything that is not "wide" reads as Comfortable. Focused
// stays reachable from OpenCode's own Settings page.
function readTimelineWidth() {
  return readSettings().general?.timelineWidth === "wide" ? "wide" : "comfortable";
}

// One channel object for the page's lifetime; a broadcast is not delivered back
// to the object that sent it, only to every other one — including the app's.
const settingsChannel = new BroadcastChannel(SETTINGS_CHANNEL);

// Write the choice, then paint it. The spread keeps every other setting intact,
// because the app stores all of them in this one string.
function setTimelineWidth(width) {
  const settings = readSettings();
  const json = JSON.stringify({ ...settings, general: { ...settings.general, timelineWidth: width } });

  localStorage.setItem(SETTINGS_KEY, json);

  // The app's listener accepts a message carrying its own key and a non-empty
  // newValue, then hydrates its store from it.
  settingsChannel.postMessage({ key: SETTINGS_KEY, newValue: json });

  // Reached at most 100ms late through the store, too late for a click to feel
  // instant, so set the attribute the app derives from it ourselves.
  document.documentElement.dataset.timelineWidth = width;

  syncTimelineWidthToggle();
}

// Paint the button from the stored preference. `aria-pressed` carries the state
// for both assistive tech and the CSS, the same attribute the scheme segments
// use. Written only where it differs, because reconcile calls this on every pass.
function syncTimelineWidthToggle() {
  const pressed = String(readTimelineWidth() === "wide");

  if (timelineToggle.getAttribute("aria-pressed") !== pressed) timelineToggle.setAttribute("aria-pressed", pressed);
}

// The button, as a fifth segment in the header group. Same 24-unit Tabler grid
// and stroke as the scheme faces, scaled to a 16px box like they are.
const timelineToggle = document.createElement("button");

timelineToggle.type = "button";
timelineToggle.setAttribute(TIMELINE_WIDTH_ATTRIBUTE, "");
timelineToggle.setAttribute("aria-label", "Timeline width");
timelineToggle.title = "Timeline width";
timelineToggle.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M10 12h-7l3 -3"/><path d="M6 15l-3 -3"/><path d="M14 12h7l-3 -3"/><path d="M18 15l3 -3"/><path d="M3 6v-1a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v1"/><path d="M3 18v1a2 2 0 0 0 2 2h14a2 2 0 0 0 2 -2v-1"/></svg>`;

// The same focus trick as every other control here, then flip between the two
// states we expose.
timelineToggle.addEventListener("mousedown", (event) => event.preventDefault());
timelineToggle.addEventListener("click", () => setTimelineWidth(readTimelineWidth() === "wide" ? "comfortable" : "wide"));

// A second composer toggle, fixed at the bottom-right corner. Same state, same
// handler as the header toggle above; it is only a different home for the same
// action. The pencil-down face means "composer is open" (press to fold it), the
// pencil-up face means "composer is hidden" (press to open it). Its desktop-only
// visibility is a plain media query in entry.css.
const FLOAT_TOGGLE_ATTRIBUTE = "data-omo-floating-composer-toggle";

const floatingToggle = document.createElement("button");

floatingToggle.type = "button";
floatingToggle.setAttribute(FLOAT_TOGGLE_ATTRIBUTE, "");
floatingToggle.innerHTML = `
  <svg data-omo-float-face="open" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/><path d="M19 16v6"/><path d="M22 19l-3 3l-3 -3"/></svg>
  <svg data-omo-float-face="collapsed" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/><path d="M19 22v-6"/><path d="M22 19l-3 -3l-3 3"/></svg>
`;

// Same focus trick and the same state flip as every other toggle in this file.
floatingToggle.addEventListener("mousedown", (event) => event.preventDefault());
floatingToggle.addEventListener("click", () => setExpanded(!readExpanded()));

// Two homes, one group each. Both stay put on their own, so an absent bar or
// header simply hides its copy instead of needing the node moved around.
const barGroup = createColorSchemeGroup();
const headerGroup = createColorSchemeGroup();

// The header copy gains the composer toggle at its leading edge and the timeline
// width toggle at its trailing edge; the omo bar copy stays the plain
// three-segment switch.
headerGroup.prepend(desktopToggle);
headerGroup.append(timelineToggle);

const groups = [barGroup, headerGroup];

// The session header's title row, cached between reconcile passes like `bar`.
let header;

// The stored preference, read the way the app reads it: anything that is not
// light or dark means System, so the highlight always has a segment to sit on.
function readScheme() {
  const stored = localStorage.getItem(SCHEME_KEY);

  return stored === "light" || stored === "dark" ? stored : "system";
}

// Change the mode for the running app. The app follows `storage` events to keep
// other tabs in sync, but a browser never sends one to the tab that wrote the
// key, so we dispatch it ourselves. Its handler then repaints the theme tokens
// and <html data-color-scheme>: no reload, and the key persists for next time.
function setScheme(scheme) {
  if (readScheme() === scheme) return;

  localStorage.setItem(SCHEME_KEY, scheme);

  window.dispatchEvent(new StorageEvent("storage", { key: SCHEME_KEY, newValue: scheme }));

  syncColorSchemeGroup();
}

// Paint every copy's segments from the one stored preference. `aria-pressed` is
// what assistive tech announces and also what the CSS colours, so one attribute
// carries both jobs. Written only where it differs, because the observer calls
// this on every pass.
function syncColorSchemeGroup() {
  const scheme = readScheme();

  for (const group of groups) {
    for (const segment of group.children) {
      const mode = segment.getAttribute(COLOR_SCHEME_SEGMENT_ATTRIBUTE);

      // The header group also holds the desktop composer toggle; skip it, its
      // pressed state tracks the composer, not the color scheme.
      if (mode === null) continue;

      const pressed = String(mode === scheme);

      if (segment.getAttribute("aria-pressed") !== pressed) segment.setAttribute("aria-pressed", pressed);
    }
  }
}

// The app can change the scheme or the timeline width from its own Settings
// page, which mutates nothing the observer below watches. Any tap is a chance it
// happened, so re-read both stored preferences afterwards. Captured rather than
// bubbled, so a control that stops propagation cannot swallow the trigger;
// deferred a task, because the app writes the setting inside its own click
// handler.
document.addEventListener(
  "click",
  () => {
    setTimeout(syncColorSchemeGroup, 0);
    setTimeout(syncTimelineWidthToggle, 0);
  },
  true,
);

// The bar and the composer mount long after this payload runs, and they are
// torn down and rebuilt on navigation, so we look for them on changes instead
// of polling. Cached nodes keep the common pass down to a few property reads.
function reconcile() {
  // The session header is a home for a copy whenever it is on screen, which is a
  // wide window regardless of pointer or composer state. Anchor it first, so a
  // desktop (no touch bar at all) still gets its switch.
  if (!header?.isConnected) header = document.querySelector(HEADER_TITLE);

  // Park the copy at the row's trailing edge. The flex-1 drag gap is the row's
  // last child, so "after the gap" is just "at the end" — one case, no gap
  // lookup. The guard keeps a no-op pass from re-inserting the node.
  if (header && header.lastElementChild !== headerGroup) header.append(headerGroup);

  // A pass is also the cheapest moment to re-check what the app has stored, and
  // it runs before the composer returns below so the header copy is painted even
  // on a desktop, which has no bar at all. The width toggle is painted here too,
  // so a change made from OpenCode's Settings page reaches the button.
  syncColorSchemeGroup();
  syncTimelineWidthToggle();

  // The session dock exists on phones and desktops alike; it is what folding
  // needs. Fetch it before apply() below so a desktop still reaches folding.
  if (!dock?.isConnected) dock = document.querySelector(SESSION_DOCK);

  // No dock: the landing screen, whose centered composer is none of our business.
  if (!dock) {
    omoComposerToggle.remove();
    floatingToggle.remove();
    omoBar.remove();
    document.documentElement.removeAttribute(STATE_ATTRIBUTE);
    return;
  }

  // A different form means a different session, or a fresh mount of the same
  // one: re-fetch it. The stored state carries over, so a reload or a session
  // switch keeps whatever the user chose for this tab.
  if (!form?.isConnected) {
    form = dock.querySelector(COMPOSER_FORM);
  }

  // Our bar lives in the shell's bottom slot, the same home as OpenCode's touch
  // bar, so it stays put while that bar comes and goes. Desktops have the slot
  // too, but folding there is driven by the header toggle, so skip our bar.
  if (!mount?.isConnected) mount = document.querySelector(TOUCH_BAR_MOUNT);

  if (TOUCH.matches && mount) {
    if (omoBar.parentElement !== mount) mount.append(omoBar);

    // The color scheme switch leads our bar; the toggle is placed by apply().
    if (omoBar.firstElementChild !== barGroup) omoBar.prepend(barGroup);
  } else {
    omoBar.remove();
  }

  // Their bar mounts only while the user composes. Our bar does not depend on it,
  // so there is nothing to re-home here.
  apply();
}

// Only a few changes matter: the header arriving or leaving, the shell slot
// arriving, the dock mounting or unmounting, and the form being replaced. Every
// streamed token is ignored, so the timeline can mutate as much as it likes
// without costing us a scan.
const MIGHT_MATTER = `${HEADER_TITLE}, ${TOUCH_BAR_MOUNT}, ${SESSION_DOCK}, ${COMPOSER}`;

function mightMatter(records) {
  return records.some((record) =>
    [...record.addedNodes, ...record.removedNodes].some(
      (node) => node instanceof Element && (node.matches(MIGHT_MATTER) || node.querySelector(MIGHT_MATTER)),
    ),
  );
}

// documentElement, not body: this script may run while <head> is still parsing.
new MutationObserver((records) => {
  if (mightMatter(records)) reconcile();
}).observe(document.documentElement, { childList: true, subtree: true });

// Rotating a tablet or plugging in a mouse flips the pointer query, so re-home
// the bar when it changes.
TOUCH.addEventListener("change", reconcile);

// ---------------------------------------------------------------------------
// Enter adds a line, Shift+Enter sends
// ---------------------------------------------------------------------------

// Upstream, in packages/app/src/composer/editor/editor.tsx:
// - the input is a contenteditable div, not a textarea;
// - plain Enter sends, Shift+Enter has no handler and just makes a newline.
//
// How we take over:
// - its keydown reaches the document root in the bubble phase, so a capture
//   listener there runs first and stopPropagation keeps the app from seeing it;
// - sending = clicking the real submit button, so its guards still run;
// - a new line = insertLineBreak, the app's own command on touch keyboards.

// A plain attribute the app leaves on the send button, and all we need from it.
const SUBMIT = '[data-action="composer-submit"]';

// Only in the DOM while the "@" or "/" list is open, where Enter picks the
// highlighted item. Leave the key to the app then.
const SUGGESTIONS = '[data-component="composer-suggestions"]';

document.addEventListener("keydown", (event) => {
  // Real keypresses only, so a synthetic event can never feed back in.
  if (!event.isTrusted) return;
  if (event.key !== "Enter") return;

  // Enter confirming an IME candidate picks a word, not a command.
  if (event.isComposing || event.keyCode === 229) return;
  if (document.querySelector(SUGGESTIONS)) return;

  if (!(event.target instanceof Element) || !event.target.closest(EDITOR)) return;

  // Cmd/Ctrl+Enter and Alt+Enter are the app's own submit variants; keep them.
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  event.preventDefault();
  event.stopPropagation();

  if (event.shiftKey) {
    // A phone's composer form has no send button; sending happens in its touch
    // bar, so fall back to a document-wide lookup.
    const submit = event.target.closest(COMPOSER)?.querySelector(SUBMIT) ?? document.querySelector(SUBMIT);

    submit?.click();

    return;
  }

  document.execCommand("insertLineBreak");
}, true);

reconcile();
