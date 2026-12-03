# Custom favicon and PWA icons

I still use the PWA because it works better for me than the official iOS app. They had the same icon, so I kept having to check which one I had opened. Recoloring the PWA icon makes the two easier to tell apart.

## Get the icon files

Use any favicon generator or converter website. Upload the image you want to use, download and extract its generated files, then place them directly in this directory. The generator may give you many files; omo only uses these exact filenames:

- `favicon.ico`
- `apple-touch-icon.png`
- `web-app-manifest-192x192.png`
- `web-app-manifest-512x512.png`

Every file is optional. omo serves each one as-is, ignores other generator outputs, and leaves the matching OpenCode icon unchanged when a file is absent. It does not inspect or resize images; restart omo after changing them.
