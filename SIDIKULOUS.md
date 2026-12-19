# shapez Community Edition: Sidikulous Arcade web build

A modified version of [shapez Community Edition](https://github.com/tobspr-games/shapez-community-edition)
(GPL-3.0-or-later, see `LICENSE`), originally by tobspr Games and the shapez CE contributors. Played on Sidikulous
Arcade at https://arcade.sidikulous.com/play/shapez/. Not affiliated with or endorsed by tobspr Games.

## Changes (branch `sidikulous`)
CE only ships an Electron build. This branch adds a static **web** build variant:
- `src/js/platform/browser_ipc.ts`: a browser stand-in for the Electron `ipcRenderer` bridge, installed only when no
  real one exists. Savegames go to IndexedDB (`shapez-web` database) with the same "ENOENT" semantics; savegame
  import/export uses a file picker / download; fullscreen uses the Fullscreen API; no mods on the web.
- On the web build only: the Puzzle DLC entry is hidden (it needs api.shapez.io), the in-game tutorial videos
  (streamed from static.shapez.io) are off, the Patreon link and the "Exit" button are hidden, and external links open
  in a new tab instead of replacing the page. The Electron build behaves as before.
- `gulp/build_variants.js` + `gulp/tasks.js`: new `web` variant (lower-bitrate music like the old web build).
  The imagemin binaries don't build on linux-arm64, so `gulp/sidikulous.js` quantises PNGs with sharp
  (libimagequant, a devDependency) instead, mirroring upstream's pngquant settings ("lossless" files stay lossless).
- `gulp/sidikulous.js`: adds title, `robots: noindex`, canonical URL and the bridge script to `index.html`, and copies
  `LICENSE`, this file and `sidikulous/sidikulous-bridge.js` into the build.
- `sidikulous/sidikulous-bridge.js` (MIT, ours): when framed by a same-origin page, posts
  `{source:'shapez', type:'playtime', seconds:60}` to `window.parent` per 60 s of active, visible play. Nothing else.

## Build
Needs Node 22, ffmpeg and Java (any JRE 11+; texture packer).

    npm ci --ignore-scripts                 # skips the imagemin binary builds (not used by the web variant)
    npx gulp -f gulp/environment.js prepare # checks Java, downloads the libGDX texture packer, creates config.local.js
    npx gulp --cwd gulp build.web.full      # output in build/, fully static, works from any sub-path
