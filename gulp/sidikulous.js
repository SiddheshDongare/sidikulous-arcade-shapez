// Extra steps for the static web build used by Sidikulous Arcade (https://arcade.sidikulous.com/play/shapez/).
import fs from "node:fs/promises";
import gulp from "gulp";
import path from "node:path/posix";
import { buildFolder } from "./config.js";

const HEAD_TAGS = [
    `<title>shapez Community Edition</title>`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<meta name="robots" content="noindex">`,
    `<link rel="canonical" href="https://arcade.sidikulous.com/play/shapez/">`,
].join("\n");

const BODY_TAGS = `<script src="sidikulous-bridge.js" data-slug="shapez"></script>`;

export function copyFiles() {
    return gulp.src(["../sidikulous/*.js", "../LICENSE", "../SIDIKULOUS.md"]).pipe(gulp.dest(buildFolder));
}

export async function patchHtml() {
    const file = path.join(buildFolder, "index.html");
    let html = await fs.readFile(file, "utf-8");
    if (!html.includes('name="robots"')) {
        html = html.replace("<head>", "<head>\n" + HEAD_TAGS);
        html = html.replace("</body>", BODY_TAGS + "\n</body>");
        await fs.writeFile(file, html);
    }
}

export const webExtras = gulp.parallel(copyFiles, patchHtml);
