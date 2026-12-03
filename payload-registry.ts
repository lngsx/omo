// The files we inject into the page, read once at startup and kept in memory.
// The server imports the text from here instead of doing the reads itself.
// Restart the proxy to pick up edits.

const [entryCss, entryJs] = await Promise.all([
  Bun.file(new URL("./payload/entry.css", import.meta.url)).text(),
  Bun.file(new URL("./payload/entry.js", import.meta.url)).text(),
]);

// Keep each supported filename, MIME type, and browser role together in one table.
const FAVICON_DEFINITIONS = [
  { name: "favicon.ico", type: "image/x-icon", rel: "icon", manifest: false },
  { name: "apple-touch-icon.png", type: "image/png", rel: "apple-touch-icon", manifest: false },
  { name: "web-app-manifest-192x192.png", type: "image/png", rel: null, manifest: true },
  { name: "web-app-manifest-512x512.png", type: "image/png", rel: null, manifest: true },
] as const;

// Load optional generated icons as bytes; absent files stay absent and are never validated.
const faviconAssets = (
  await Promise.all(
    FAVICON_DEFINITIONS.map(async (definition) => {
      const file = Bun.file(new URL(`./payload/favicon/${definition.name}`, import.meta.url));
      if (!(await file.exists())) return undefined;

      return { ...definition, body: await file.arrayBuffer() };
    }),
  )
).filter((asset): asset is NonNullable<typeof asset> => asset !== undefined);

export { entryCss, entryJs, faviconAssets };
