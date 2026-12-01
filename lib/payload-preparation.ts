import { buildBrowserLoader, buildInjectedHead, cspHash, payloadVersion } from "./helpers.ts";

// Derive the reusable Payload values once at startup from the already-loaded source text.
export function preparePayload(entryCss: string, entryJs: string) {
  const version = payloadVersion(entryJs, entryCss);
  const browserLoader = buildBrowserLoader();

  return {
    version,
    payloadJs: `const OMO_VERSION=${JSON.stringify(version)};${entryJs}`,
    injectedHead: buildInjectedHead(browserLoader),
    browserLoaderHash: cspHash(browserLoader),
  };
}
