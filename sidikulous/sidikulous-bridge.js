/*!
 * sidikulous-bridge.js
 * Copyright (c) 2026 Sidikulous Arcade
 * SPDX-License-Identifier: MIT
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
 * following conditions: The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
 *
 * What it does: when this page is framed by a same-origin parent, it posts
 *   {source: <slug>, type: 'playtime', seconds: 60}
 * to window.parent every 60 s of active, visible play (tab visible, window focused, and some
 * keyboard/mouse/touch/wheel input in the last 90 s). Nothing else: no network, no storage, no game hooks.
 * The slug comes from the script tag: <script src="sidikulous-bridge.js" data-slug="shapez"></script>
 */
(function () {
    "use strict";
    var script = document.currentScript;
    var slug = (script && script.getAttribute("data-slug")) || "unknown";
    var parentWin;
    try {
        parentWin = window.parent;
    } catch (e) {
        return;
    }
    if (!parentWin || parentWin === window) return; // not framed: do nothing

    var IDLE_MS = 90 * 1000;
    var CHUNK = 60;
    var lastInput = Date.now();
    var active = 0;

    function touch() {
        lastInput = Date.now();
    }
    ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach(function (t) {
        window.addEventListener(t, touch, { capture: true, passive: true });
    });

    setInterval(function () {
        var visible = document.visibilityState === "visible";
        var focused = typeof document.hasFocus !== "function" || document.hasFocus();
        if (!visible || !focused || Date.now() - lastInput > IDLE_MS) return;
        active += 1;
        if (active >= CHUNK) {
            active -= CHUNK;
            try {
                parentWin.postMessage({ source: slug, type: "playtime", seconds: CHUNK }, location.origin);
            } catch (e) {
                /* parent on another origin: postMessage drops it */
            }
        }
    }, 1000);
})();
