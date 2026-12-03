import { addCspSource } from "./helpers.ts";

// These stale and hop-by-hop headers no longer describe the injected response
// or belong to the upstream connection.
const STRIP_RESPONSE_HEADERS = [
  "content-length",
  "content-encoding",
  "connection",
  "keep-alive",
  "transfer-encoding",
];

// Append the Browser Loader and rewrite supplied icon links as HTML streams through.
export function injectBrowserLoader(
  response: Response,
  injectedHead: string,
  browserLoaderHash: string,
  requestUrl: string,
  customIconLinks: Map<string, string>,
  manifestIconOverrides: Map<string, string>,
): Response {
  const documentUrl = new URL(requestUrl);

  // Transform the Response directly so HTMLRewriter can stream its body.
  const injectedResponse = new HTMLRewriter()
    .on("head", {
      element(head) {
        head.append(injectedHead, { html: true });
      },
    })
    // One link handler uses the shared map; the manifest remains special because it is separate JSON.
    .on("link[rel][href]", {
      element(link) {
        const rel = link.getAttribute("rel");
        const href = link.getAttribute("href");
        if (!rel || !href) return;

        const iconUrl = customIconLinks.get(rel);
        if (iconUrl) {
          link.setAttribute("href", iconUrl);

          return;
        }
        if (rel !== "manifest" || manifestIconOverrides.size === 0) return;

        const manifestUrl = new URL(href, documentUrl);
        if (manifestUrl.origin !== documentUrl.origin) return;

        const path = manifestUrl.pathname + manifestUrl.search;
        link.setAttribute("href", `/__omo/favicon/manifest?path=${encodeURIComponent(path)}`);
      },
    })
    .transform(response);

  // Remove headers invalidated by Injection or specific to the upstream connection.
  for (const name of STRIP_RESPONSE_HEADERS) injectedResponse.headers.delete(name);

  // Prevent browsers and service workers from keeping HTML with stale Payload references.
  injectedResponse.headers.set("cache-control", "no-store");

  // Extend an existing CSP for the inline Browser Loader and same-origin Payload files.
  const csp = injectedResponse.headers.get("content-security-policy");
  if (csp) {
    let next = addCspSource(csp, "script-src", "'self'");
    next = addCspSource(next, "script-src", `'sha256-${browserLoaderHash}'`);
    next = addCspSource(next, "style-src", "'self'");
    injectedResponse.headers.set("content-security-policy", next);
  }

  return injectedResponse;
}
