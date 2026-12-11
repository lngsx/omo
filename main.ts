// Reverse proxy in front of the OpenCode web UI.
//
// This file is the Bun server and nothing else: config, wiring, Bun.serve.
// It forwards requests, serves the Payload and optional icons at /__omo/*,
// and adjusts HTML icon links plus the PWA manifest only when icon files exist.
//
// Other upstream responses, including JS bundles, API data and SSE streams,
// remain pass-through so the app keeps working as if omo were not there.

import { isHtml } from "./lib/helpers.ts";
import { injectBrowserLoader } from "./lib/browser-loader-injection.ts";
import { preparePayload } from "./lib/payload-preparation.ts";
import { forward } from "./lib/core.ts";
import { entryCss, entryJs, faviconAssets } from "./payload-registry.ts";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

// Dev switch: false serves upstream HTML untouched, so the web UI can be
// inspected without any omo injection when upstream changes its layout.
// Keep true in normal use; flip it and restart the proxy to inspect upstream.
const INJECTION_ENABLED = true;

// Where the real OpenCode server listens. Tailscale points at *us*, we point here.
const UPSTREAM = "http://127.0.0.1:49374";

// Port we listen on. Tailscale serve should target this.
// 6969: symmetric, unforgettable, lickable, and *definitely* keeps the connection… intimate.
const PORT = 6969;

// ---------------------------------------------------------------------------
// Injected payload
// ---------------------------------------------------------------------------

// Prepare the reusable Payload values once, keeping derivation out of the server wiring.
const { version, payloadJs, injectedHead, browserLoaderHash } = preparePayload(entryCss, entryJs);

// Derive HTML-link and manifest substitutions from the same metadata as the served files.
const customIconLinks = new Map(
  faviconAssets.flatMap(({ name, rel }) => (rel ? [[rel, `/__omo/favicon/${name}`] as const] : [])),
);
const manifestIconOverrides = new Map(
  faviconAssets.flatMap(({ name, manifest }) =>
    manifest ? [[name, `/__omo/favicon/${name}`] as const] : [],
  ),
);

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

// Serve our text Payload and optional icon bytes without letting clients reuse stale copies.
function omoAsset(type: string, body: string | ArrayBuffer): Response {

  return new Response(body, {
    headers: { "content-type": type, "cache-control": "no-store" },
  });
}

const server = Bun.serve({
  port: PORT,

  // Bun closes a connection that sits idle for 10s by default. OpenCode's event
  // stream (SSE) is quiet between events and only proves it is alive with a
  // heartbeat every 15s — so the default would kill the stream just before each
  // heartbeat, forever. 0 disables idle closing; the upstream still drops the
  // connection when the stream really ends.
  idleTimeout: 0,

  // Our own payload routes. Bun matches these BEFORE fetch ever runs, so the
  //    proxy below never sees them. Handlers (not static Responses) on purpose:
  //    static routes get Bun's automatic ETag/304 caching, and this payload's
  //    whole trick is cache-control: no-store — nothing may answer for us.
  routes: {
    "/__omo/entry.css": () => omoAsset("text/css; charset=utf-8", entryCss),
    "/__omo/entry.js": () => omoAsset("text/javascript; charset=utf-8", payloadJs),
    "/__omo/version": () => omoAsset("text/plain; charset=utf-8", version),
    // Serve only icon files that exist in payload/favicon/; absent ones keep using OpenCode's URLs.
    ...Object.fromEntries(
      faviconAssets.map(({ name, type, body }) => [
        `/__omo/favicon/${name}`,
        () => omoAsset(type, body),
      ] as const),
    ),
    // Fetch OpenCode's manifest and change only entries for custom PWA icons when any were supplied.
    ...(manifestIconOverrides.size
      ? {
          "/__omo/favicon/manifest": async (req: Request) => {
            const requestUrl = new URL(req.url);
            const path = requestUrl.searchParams.get("path");
            if (!path?.startsWith("/")) return new Response(null, { status: 404 });

            const manifestUrl = new URL(path, requestUrl);
            if (!manifestUrl.pathname.endsWith("/site.webmanifest")) {
              return new Response(null, { status: 404 });
            }

            const upstreamManifest = await forward(new Request(manifestUrl, req), UPSTREAM);
            if (!upstreamManifest.ok) return upstreamManifest;

            let manifest: { icons?: { src?: string }[] } | null;
            try {
              manifest = (await upstreamManifest.clone().json()) as { icons?: { src?: string }[] } | null;
            } catch {
              return upstreamManifest;
            }
            if (!manifest || !Array.isArray(manifest.icons)) return upstreamManifest;

            const body = JSON.stringify({
              ...manifest,
              icons: manifest.icons.map((icon) => {
                const name = icon.src?.split(/[?#]/, 1)[0]?.split("/").pop();
                const src = name ? manifestIconOverrides.get(name) : undefined;

                return src ? { ...icon, src } : icon;
              }),
            });
            const headers = new Headers(upstreamManifest.headers);
            headers.delete("content-length");
            headers.delete("content-encoding");
            headers.delete("transfer-encoding");
            headers.set("cache-control", "no-store");

            return new Response(body, {
              status: upstreamManifest.status,
              statusText: upstreamManifest.statusText,
              headers,
            });
          },
        }
      : {}),
  },

  // Only requests no route matched land here. This is the proxy, nothing else.
  async fetch(req) {
    // Everything goes to upstream first.
    const upstream = await forward(req, UPSTREAM);

    // Dev switch: pass everything through untouched while injection is off.
    if (!INJECTION_ENABLED) return upstream;

    // Unmatched non-HTML responses pass through untouched (and stay streamed).
    if (!isHtml(upstream)) return upstream;

    // Keep this HTML-only branch thin; the helper owns the streaming Injection and related headers.

    return injectBrowserLoader(
      upstream,
      injectedHead,
      browserLoaderHash,
      req.url,
      customIconLinks,
      manifestIconOverrides,
    );
  },
});

console.log(`omo proxy listening on http://127.0.0.1:${server.port}`);
