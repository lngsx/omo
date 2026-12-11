# NAVIGATION.md
# Project navigation and file map for agent orientation.
# Format: YAML with usage instructions as header comments.

# ── How to use this file ──
# Before reading a file, check its entry here. The annotations often answer
# your question without opening the file.
#
# Each file entry is a four-item sequence:
# [path, description, token_density, annotations]
#
# - path, description, token_density: mandatory positional prefix, in that order.
# - annotations: fourth item, a keyed mapping. purpose is required.
# - token_density: light = safe to read directly. dense = use the active file-examine route or read selectively.
# - purpose: why the file exists. Use this to decide if it's relevant.
# - key_concepts: what you'd learn by reading it. Use this to orient without reading.
# - key_exports: what it exposes — interfaces, commands, outputs.
# - reads_from: dependencies. Use this to trace relationships.

files:
  - - main.ts
    - Bun server and request pipeline
    - light
    - purpose: Entry point. Configures upstream/port, prepares the Payload, serves its routes (/__omo/*, no-store), and runs the request pipeline — forwarding upstream, injecting the Browser Loader, and substituting optional icon references.
      key_concepts:
        - reverse proxy
        - payload routes owned by omo
        - HTMLRewriter streaming transformation
        - response header stripping (content-length, content-encoding, hop-by-hop)
        - CSP hash whitelisting
        - cache-busting via no-store
        - optional browser, Apple, and PWA icon overrides
        - PWA manifest rewriting through an omo-owned route
      key_exports:
        - Bun.serve on port 6969
        - UPSTREAM and PORT config constants
      reads_from:
        - lib/helpers.ts
        - lib/core.ts
        - lib/payload-preparation.ts
        - payload-registry.ts

  - - lib/payload-preparation.ts
    - Startup Payload preparation
    - light
    - purpose: Derives the version, versioned JavaScript, Browser Loader markup, and CSP hash once from CSS/JS text already loaded by payload-registry.ts. Performs no file I/O.
      key_concepts:
        - startup-only preparation
        - derived values shared by payload routes and HTML injection
      key_exports:
        - preparePayload(entryCss, entryJs) → { version, payloadJs, injectedHead, browserLoaderHash }
      reads_from:
        - lib/helpers.ts

  - - lib/core.ts
    - Request forwarding logic
    - light
    - purpose: Forwards one request to the upstream server preserving method, headers, and streaming body. Contains the two subtle proxy decisions — keep Host untouched, force identity encoding — with the reasons documented inline.
      key_concepts:
        - Host header passthrough (session cookie name and same-origin check derive from it)
        - accept-encoding identity (Bun fetch decompresses but keeps content-encoding header, breaking the client)
        - manual redirects
        - half-duplex request streaming
      key_exports:
        - forward(req, upstream) → Promise<Response>

  - - lib/helpers.ts
    - Pure injection helpers
    - light
    - purpose: Stateless helpers for the payload version label, the inline Browser Loader, and patching the CSP string. No I/O by design — callers pass text in.
      key_concepts:
        - Browser Loader stays the same across Payload versions; cached HTML may retain older code after edits
        - payload version derived from CSS+JS
        - script-early-termination escaping (</script> caveat noted inline)
        - CSP sha256 hash format ('sha256-<base64>')
        - idempotent CSP directive patching
      key_exports:
        - payloadVersion(js, css)
        - buildBrowserLoader()
        - buildInjectedHead(browserLoaderJs)
        - cspHash(js)
        - isHtml(response)
        - addCspSource(csp, directive, source)

  - - payload-registry.ts
    - Startup loader for payload assets
    - light
    - purpose: Reads payload CSS/JS and any provided favicon files once at startup; text is exposed as text and icons as bytes. One icon table defines supported filenames, MIME types, and browser roles. Payload edits need a proxy restart to take effect.
      key_concepts:
        - top-level await loading
        - read-once in-memory assets
        - shared icon metadata drives link and manifest substitutions
        - optional icons are not validated; missing files are ignored
      key_exports:
        - entryCss, entryJs (string exports), faviconAssets (present icon files)
      reads_from:
        - payload/entry.css
        - payload/entry.js
        - payload/favicon/*

  - - lib/browser-loader-injection.ts
    - HTML Injection and icon references
    - light
    - purpose: Appends the Browser Loader to HTML and rewrites only icon links for files present in the Payload; points the manifest to omo when custom PWA icons exist.
      key_concepts:
        - HTMLRewriter streaming transformation
        - missing custom icons preserve upstream references
        - service-worker-safe omo manifest URL
      reads_from:
        - lib/helpers.ts
        - payload-registry.ts

  - - payload/entry.js
    - Injected JavaScript, served at /__omo/entry.js
    - light
    - purpose: The JS half of the payload. Adds a color scheme switch to both the omo bar and the session header (one group each, from a factory), appends a composer toggle as a fourth segment of the header group so desktop can fold the composer too, swaps the composer's Enter and Shift+Enter (Enter adds a line, Shift+Enter sends), folds the session composer into a compact bar on touch devices while remembering the choice in sessionStorage for the tab's lifetime, and on foregrounding compares its baked-in version with /__omo/version, silently reloading once if omo has a newer payload.
      key_concepts:
        - two switch copies from one factory; the omo bar holds one, the session header's title row holds the other, and syncColorSchemeGroup paints both
        - the header copy gains a leading composer toggle (data-omo-desktop-composer-toggle); the omo bar copy stays three segments
        - color scheme switch writes `opencode-color-scheme` and dispatches a synthetic `storage` event, because browsers never send one to the tab that wrote it
        - the app's stored preference is the only state; nothing is shadowed in a variable
        - segments carry `aria-pressed`, which the CSS also colours; the composer toggle's `aria-pressed` tracks the composer state, skipped by syncColorSchemeGroup
        - folding applies wherever the session composer exists: touch bar on phones, dock+form on desktop (no width query)
        - Enter newline / Shift+Enter send via a capture-phase keydown (preventDefault + stopPropagation beats the app's bubble-phase handler)
        - submitting by clicking [data-action="composer-submit"] instead of calling app internals
        - suggestion popover defers the key to the app; touch keyboards unchanged
        - collapsible composer on touch devices and the desktop header
        - omo bar (data-omo-bar) takes turns with OpenCode's touch bar; the color scheme switch leads it and the composer toggle closes it
        - one toggle node re-parented by state between the omo bar and OpenCode's bar
        - inline chevron-up path because OpenCode's sprite has no chevron-up symbol
        - touch bar as the phone detector (coarse pointer, no width query)
        - folding only the composer form, never the wrapper holding permission docks
        - MutationObserver gated to composer-related mutations
        - composer fold choice persisted in `sessionStorage` under `omo-composer`; `apply()` derives the state instead of shadowing it in a variable
        - state changes only through explicit toggles: no auto-fold on submit
        - visibilitychange version check
        - one reload per session cap (sessionStorage)
      key_exports:
        - inline script body (consumed via payload-registry.ts)

  - - payload/entry.css
    - Payload stylesheet, served at /__omo/entry.css
    - light
    - purpose: The CSS half of the payload. First rule: pointer cursor on links/buttons, not-allowed on disabled buttons. Then the color scheme switch (same styles for both its copies), the desktop composer toggle that leads the header group, and the folded and open looks of the collapsible composer, keyed off `data-omo-composer` on <html> so the composer rules apply only where folding does.
      key_concepts:
        - state carried by a single attribute on <html>
        - color scheme segments styled off `aria-pressed`, so one attribute serves a11y and paint
        - desktop composer toggle styled as a fourth segment (same frame, hover, pressed surface)
        - hiding the composer form without hiding the docks beside it
        - omo bar shown only while folded, carrying the docked bar's background, top border, and safe-area inset
        - one toggle button, two faces picked by state
        - touch-bar restyling, including the app's own sprite icons
      key_exports:
        - inline style body (consumed via payload-registry.ts)

  - - payload/favicon/
    - Optional generated icon files
    - light
    - purpose: Holds user-generated icon outputs named favicon.ico, apple-touch-icon.png, web-app-manifest-192x192.png, and web-app-manifest-512x512.png; each file is optional.
      key_concepts:
        - missing files leave the matching OpenCode icon unchanged
        - image contents are served as-is without validation or processing

  - - README.md
    - Project intro and run instructions
    - light
    - purpose: Explains what omo does (forward everything, rewrite HTML only), how to run it (bun dev / bun start), and the port 6969 + tailscale serve setup.
      key_concepts:
        - port 6969 listening setup
        - tailscale serve integration

  - - AGENTS.md
    - Agent working instructions
    - light
    - purpose: Project mandates for agents — Bun-only stack, no tests or linting, explanatory comments, learning-oriented pacing, where the OpenCode reference source lives.
      key_concepts:
        - no tests / no linting mandate
        - explanatory comment convention
        - opencode/ as gitignored source reference

  - - package.json
    - Bun package manifest
    - light
    - purpose: Defines the two run scripts and the minimal dependency set (only @types/bun; TypeScript as peer dependency). No runtime packages.
      key_concepts:
        - zero runtime dependencies
      key_exports:
        - bun start / bun dev scripts

  - - CONTEXT.md
    - Project glossary
    - light
    - purpose: Defines the project's canonical vocabulary — omo, Upstream, Payload, Browser Loader, Injection, Pass-through — and the words to avoid instead.

  - - docs/adr/0001-payload-served-from-proxy.md
    - ADR: payload served from proxy routes
    - light
    - purpose: Records why the payload is served from /__omo/* with no-store instead of inlined — a precaching service worker freezes inlined HTML, so payload edits would never reach an installed PWA.
      key_concepts:
        - service worker precache freezing HTML
        - stable inline loader + CSP hash

  - - docs/adr/0002-keep-host-header-untouched.md
    - ADR: Host header passthrough
    - light
    - purpose: Records why omo never rewrites the Host header — OpenCode derives session cookie name and same-origin checks from it, so rewriting breaks auth.
      key_concepts:
        - Host-derived session cookies
        - reverse proxy header handling

  - - docs/adr/0003-identity-encoding-and-header-stripping.md
    - ADR: identity encoding and stale header stripping
    - light
    - purpose: Records the Bun fetch compression mismatch (decompresses body, keeps content-encoding header) and the identity-encoding workaround.
      key_concepts:
        - accept-encoding identity
        - stale content-length after rewriting

  - - opencode/
    - Reference copy of the OpenCode source (branch dev, gitignored)
    - dense
    - purpose: Read-only vendored copy of the upstream project's source, kept for inspecting how OpenCode serves its web UI (CSP, auth, HTML shape). Never part of the build; do not edit. Too large to read wholesale — grep into it for specific questions.
      key_concepts:
        - upstream web UI internals
        - session cookie derivation from Host

  - - .agents/skills/opencode-webui-upstream-blueprint/SKILL.md
    - Skill: how OpenCode's web UI renders the parts omo touches
    - light
    - purpose: Load before exploring opencode/ for the session header or composer. Maps the upstream DOM, its gates, and exploration gotchas; references/selectors.md holds the exact selectors, snippets, and anchors.
      key_concepts:
        - header desktop-only at 768px; composer dock on both; touch bar coarse-pointer only
        - composer form path: dock → composer-face → form[data-component="composer"]
        - opencode-color-scheme key
