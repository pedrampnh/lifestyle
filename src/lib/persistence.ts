// Keep the original v1 database and per-collection keys. A revision is checked
// inside the same transaction as the write so two tabs cannot silently race.
const STORE = "kv";
const REVISION = "__zy_revision";
const FALLBACK = "zy:recovery-v1";
type Records = Record<string, unknown>;
type Recovery = { revision: number | null; values: Records };
export class StorageConflict extends Error {}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("zendegi-yar", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("blocked"));
  });
}

function readAll(db: IDBDatabase, keys: readonly string[]): Promise<Records> {
  return new Promise((resolve, reject) => {
    const data: Records = {};
    const tx = db.transaction(STORE, "readonly");
    for (const key of [...keys, REVISION]) {
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => {
        if (req.result !== undefined) data[key] = req.result;
      };
    }
    tx.oncomplete = () => resolve(data);
    tx.onabort = () => reject(tx.error);
  });
}

function writeAll(db: IDBDatabase, entries: Records, revision: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const current = store.get(REVISION);
    current.onsuccess = () => {
      try {
        if ((current.result ?? 0) !== revision) throw new StorageConflict();
        for (const [key, value] of Object.entries(entries)) store.put(value, key);
        store.put(revision + 1, REVISION);
      } catch (err) {
        // put() can fail synchronously as well as through transaction.onabort.
        try { tx.abort(); } catch { /* already aborted */ }
        reject(err);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export class Persistence {
  private db?: IDBDatabase;
  private revision: number | null = null;
  private recovery: string | null = null;
  private migrated: string[] = [];
  private local?: Storage;
  conflictCopy?: Records;

  async load(keys: readonly string[]) {
    let values: Records = {};
    this.conflictCopy = undefined;
    try {
      this.db ??= await openDB();
      values = await readAll(this.db, keys);
      this.revision = Number(values[REVISION] ?? 0);
      delete values[REVISION];
    } catch {
      this.db?.close();
      this.db = undefined;
      this.revision = null;
    }
    try {
      this.local = window.localStorage;
      this.recovery = this.local.getItem(FALLBACK);
    } catch {
      this.local = undefined;
    }
    const hasPrimary = Object.keys(values).length > 0;
    this.migrated = [];
    if (this.local) {
      for (const k of keys) {
        if (values[k] !== undefined) continue;
        const raw = this.local.getItem("zy:" + k);
        if (!raw) continue;
        try {
          values[k] = JSON.parse(raw);
        } catch {
          // Keep a malformed legacy field available for a recovery download.
          values[k] = raw;
        }
        this.migrated.push(k);
      }
    }
    if (this.recovery) {
      const copy: Recovery = JSON.parse(this.recovery);
      if (!copy?.values || typeof copy.values !== "object" || Array.isArray(copy.values)) throw new Error("invalid recovery");
      if (hasPrimary && copy.revision !== this.revision) {
        // A fallback created without access to the primary DB might be partial.
        // Let the user export it instead of guessing which version should win.
        this.conflictCopy = copy.values;
      } else {
        for (const key of keys) if (copy.values[key] !== undefined) values[key] = copy.values[key];
        if (!this.db) this.revision = copy.revision;
      }
    }
    return {
      values,
      mode: this.db ? "saved" as const : this.local ? "local" as const : "error" as const,
      migrate: !!this.db && (this.migrated.length > 0 || !!this.recovery),
    };
  }

  async save(entries: Records, snapshot: Records) {
    if (this.conflictCopy || (this.local && this.local.getItem(FALLBACK) !== this.recovery)) throw new StorageConflict();
    if (this.db && this.revision !== null) {
      try {
        await writeAll(this.db, entries, this.revision);
        this.revision++;
      } catch (e) {
        if (e instanceof StorageConflict) throw e;
        this.db.close();
        this.db = undefined;
      }
      // A cleanup failure after commit is not a failed DB write. Never replace
      // a different tab's recovery snapshot or fall back to an older revision.
      if (this.db) {
        if (this.local) {
          if (this.recovery && this.local.getItem(FALLBACK) === this.recovery) {
            this.local.removeItem(FALLBACK);
            this.recovery = null;
          }
          for (const k of this.migrated) this.local.removeItem("zy:" + k);
          this.migrated = [];
        }
        return "saved" as const;
      }
    }
    if (!this.local) throw new Error("storage unavailable");
    if (this.local.getItem(FALLBACK) !== this.recovery) throw new StorageConflict();
    // One atomic fallback write, never half of a linked purchase or reminder.
    const copy = JSON.stringify({ revision: this.revision, values: snapshot });
    this.local.setItem(FALLBACK, copy);
    this.recovery = copy;
    return "local" as const;
  }

  discardConflictCopy() {
    if (!this.conflictCopy || !this.local || this.local.getItem(FALLBACK) !== this.recovery) return;
    this.local.removeItem(FALLBACK);
  }
}