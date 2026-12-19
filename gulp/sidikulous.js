// Extra steps for the static web build used by Sidikulous Arcade (https://arcade.sidikulous.com/play/shapez/).
import fs from "node:fs/promises";
import gulp from "gulp";
import path from "node:path/posix";
import sharp from "sharp";
import { Transform } from "node:stream";
import { buildFolder, imageResourcesGlobs, nonImageResourcesGlobs } from "./config.js";
import * as imgres from "./image-resources.js";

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

/**
 * PNG optimisation with sharp (libimagequant), standing in for the upstream imagemin/pngquant step whose native
 * binaries don't build on linux-arm64. Same idea as upstream: lossy palette PNGs unless the path contains
 * "lossless". A result is only kept when it is smaller.
 */
function optimizePng() {
    return new Transform({
        objectMode: true,
        transform(file, _enc, done) {
            if (!file.isBuffer() || !file.path.endsWith(".png")) {
                done(null, file);
                return;
            }
            const lossless = file.history[0].includes("lossless");
            const img = sharp(file.contents);
            const out = lossless
                ? img.png({ compressionLevel: 9, effort: 10 })
                : img.png({ palette: true, quality: 90, effort: 10, compressionLevel: 9, dither: 0 });
            out.toBuffer()
                .then(buf => {
                    if (buf.length < file.contents.length) {
                        file.contents = buf;
                    }
                    done(null, file);
                })
                .catch(done);
        },
    });
}

const resDest = path.join(buildFolder, "res");

function atlasOptimized() {
    return gulp.src("../res_built/atlas/*.png").pipe(optimizePng()).pipe(gulp.dest(resDest));
}

function imageResourcesOptimized() {
    return gulp.src(imageResourcesGlobs).pipe(optimizePng()).pipe(gulp.dest(resDest));
}

function nonImageResources() {
    return gulp.src(nonImageResourcesGlobs).pipe(gulp.dest(resDest));
}

export const webResources = gulp.parallel(
    gulp.series(imgres.buildAtlas, imgres.atlasToJson, atlasOptimized),
    nonImageResources,
    imageResourcesOptimized
);
