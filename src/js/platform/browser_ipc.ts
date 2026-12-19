/**
 * Browser stand-in for the Electron `ipcRenderer` bridge (added for the static web build used by
 * Sidikulous Arcade). It is only installed when no real `ipcRenderer` exists, so the Electron
 * standalone build is unaffected.
 *
 * - "fs-job": the savegame file system, backed by IndexedDB (one object store, key = "<id>/<file>").
 *   Missing files reject with an "ENOENT" message in the same shape Electron produces, so
 *   FsError.isFileNotFound() keeps working. Import/export of savegames uses a file picker and a
 *   download link instead of native dialogs.
 * - "get-mods": no mod loading on the web, returns [].
 * - "set-fullscreen": uses the Fullscreen API.
 */

/** True when running in a plain browser (the web build), false inside Electron. */
export const IS_BROWSER_PLATFORM = !("ipcRenderer" in window);

const DB_NAME = "shapez-web";
const STORE = "files";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => req.result.createObjectStore(STORE);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }
    return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    return openDb().then(
        db =>
            new Promise<T>((resolve, reject) => {
                const t = db.transaction(STORE, mode);
                const req = fn(t.objectStore(STORE));
                t.oncomplete = () => resolve(req.result as T);
                t.onerror = () => reject(t.error);
                t.onabort = () => reject(t.error);
            })
    );
}

function fsError(code: string, detail: string): Error {
    // Matches "Error invoking remote method 'fs-job': Error: ENOENT: ..." as parsed by FsError
    return new Error(`Error invoking remote method 'fs-job': Error: ${code}: ${detail}`);
}

function safeName(name: string): string {
    return name.replace(/[^a-z.0-9_-]/gi, "_");
}

function pickFile(extension: string): Promise<Uint8Array | undefined> {
    return new Promise(resolve => {
        const input = document.createElement("input");
        input.type = "file";
        if (extension && extension !== "*") {
            input.accept = "." + extension;
        }
        input.addEventListener("change", () => {
            const file = input.files?.[0];
            if (!file) {
                resolve(undefined);
                return;
            }
            file.arrayBuffer().then(buf => resolve(new Uint8Array(buf)));
        });
        input.addEventListener("cancel", () => resolve(undefined));
        input.click();
    });
}

function downloadFile(filename: string, contents: Uint8Array) {
    const blob = new Blob([contents as BlobPart], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

interface FsJob {
    id: string;
    type: string;
    filename?: string;
    contents?: Uint8Array;
    extension?: string;
}

async function handleFsJob(job: FsJob): Promise<unknown> {
    switch (job.type) {
        case "initialize":
            await openDb();
            return undefined;
        case "open-external":
            return pickFile(job.extension ?? "*");
        case "save-external":
            downloadFile(job.filename ?? "savegame.bin", job.contents!);
            return undefined;
    }

    const key = job.id + "/" + safeName(job.filename ?? "");
    switch (job.type) {
        case "read": {
            const value = await tx<Uint8Array | undefined>("readonly", s => s.get(key));
            if (value === undefined) {
                throw fsError("ENOENT", "no such file or directory, open '" + key + "'");
            }
            return value;
        }
        case "write":
            await tx("readwrite", s => s.put(job.contents, key));
            return undefined;
        case "delete": {
            const exists = await tx<number>("readonly", s => s.count(key));
            if (!exists) {
                throw fsError("ENOENT", "no such file or directory, unlink '" + key + "'");
            }
            await tx("readwrite", s => s.delete(key));
            return undefined;
        }
        case "list": {
            const prefix = key.endsWith("/") ? key : key + "/";
            const keys = await tx<IDBValidKey[]>("readonly", s => s.getAllKeys());
            return keys
                .map(String)
                .filter(k => k.startsWith(prefix))
                .map(k => k.slice(prefix.length));
        }
    }
    throw new Error("Unknown FS job type: " + job.type);
}

const browserIpc = {
    invoke(channel: string, ...args: unknown[]): Promise<unknown> {
        switch (channel) {
            case "fs-job":
                return handleFsJob(args[0] as FsJob);
            case "get-mods":
                return Promise.resolve([]);
            case "set-fullscreen": {
                const flag = Boolean(args[0]);
                if (flag && !document.fullscreenElement) {
                    return document.documentElement.requestFullscreen().catch(() => undefined);
                }
                if (!flag && document.fullscreenElement) {
                    return document.exitFullscreen().catch(() => undefined);
                }
                return Promise.resolve();
            }
        }
        return Promise.reject(new Error("No handler registered for '" + channel + "'"));
    },
    on() {},
    send() {},
};

if (IS_BROWSER_PLATFORM) {
    (window as unknown as { ipcRenderer: typeof browserIpc }).ipcRenderer = browserIpc;
}
