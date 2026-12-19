/**
 * @type {Record<string, {
 *  standalone: boolean
 * }>}
 */
export const BUILD_VARIANTS = {
    standalone: {
        standalone: true,
    },
    // Static web build (Sidikulous Arcade). Plain browser, IndexedDB saves, no image minifier binaries.
    web: {
        standalone: false,
    },
};
