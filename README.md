# 🍒 omo

A poor man's reverse proxy for OpenCode's web UI. It sits in front of the real server, slips its own CSS and JS into the page, and makes the UI feel good in your hand, and no, size doesn't matter.

Listens on **6969**, symmetric, unforgettable, lickable, and *definitely* keeps the connection… intimate. Point `tailscale serve` at it.

## What it does

- Forwards requests to `127.0.0.1:49374`, except for HTML customization and omo-owned icon routes.
- Serves the CSS/JS payload at `/__omo/entry.css`, `/__omo/entry.js`, `/__omo/version`; optional icons in `payload/favicon/` are served under `/__omo/favicon/` (never cached).
- Rewrites HTML to append a tiny loader and replace links only for supplied icons; the PWA manifest is adjusted only when custom PWA icons are present.
- Keeps the CSP and `Host` happy, so auth and streaming just work.

## Run

```sh
bun install

bun dev     # auto-restart on edits
bun start   # just run it
```

Now go make something dirty with it, something you'll have to clean up.

---

## Field notes

### Adding a new button.

> TLDR: Don't worry about complexity accumulating because the desktop and mobile containers are already separated. Just ask an agent to do it. It lives separately.

The scheme switch is built twice from one factory, and the two copies are independent:

- `headerGroup` lives in the session header — desktop only.
- `barGroup` lives in the omo bar — phones only.

Adding a button to one doesn't touch the other. One shared factory, two separate (virtual) components.

