import {duplicateIndex, invalid, localRow, makeId, sourceKey} from "./manager-data.mjs";
import {backupSize, MAX_FILE, MAX_ROWS} from "./manager-files.mjs";

const store = "candidates";
const version = 2;
// Multiple GitHub Pages projects can share an origin. Scope storage to this installation.
export const dbName = "trumpgpt:" + encodeURIComponent(new URL("./",import.meta.url).href) + ":manager";

export function openLibrary(onClose = () => {}) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(dbName,version);
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(Error("blocked"));
    };
    request.onupgradeneeded = event => {
      const db = request.result;
      if (event.oldVersion === 0) {
        db.createObjectStore(store,{keyPath:"id"});
      } else if (event.oldVersion === 1) {
        // Upgrade the original text-only draft layout in one versionchange transaction.
        const cursor = request.transaction.objectStore(store).openCursor();
        cursor.onsuccess = () => {
          const current = cursor.result;
          if (!current) return;
          try {
            current.update({...localRow(current.value),revision:makeId()});
            current.continue();
          } catch { request.transaction.abort(); }
        };
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) { db.close(); return; }
      db.onversionchange = () => { db.close(); onClose(); };
      db.onclose = onClose;
      resolve(db);
    };
  });
}

// Some WebKit data stores reject Blob/File in IndexedDB. Store typed bytes and
// reconstruct a display Blob at the boundary, without base64 or filename metadata.
function unpack(row) {
  const image = row.image;
  if (image?.bytes instanceof ArrayBuffer) {
    return {...row,image:new Blob([image.bytes],{type:image.type})};
  }
  return row;
}

function transaction(db,changes) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction(store,changes ? "readwrite" : "readonly");
    const table = tx.objectStore(store);
    const request = table.getAll();
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error || Error("storage"));
    request.onsuccess = () => {
      if (!changes) { result = request.result.map(unpack); return; }
      try {
        const current = new Map(request.result.map(row => [row.id,unpack(row)]));
        const seen = duplicateIndex(request.result);
        const links = new Set(request.result.map(row => sourceKey(row.source)));
        // Keep conflict checks and writes together. No await in a live Safari transaction.
        for (const {row,base,allowSimilar,uniqueLink,restore,purge,attachment} of changes) {
          const clean = localRow(row);
          const existing = current.get(clean.id);
          if (existing?.revision !== base) invalid("conflict");
          if (purge) {
            if (!existing?.deleted) invalid("conflict");
            table.delete(clean.id);
            current.delete(clean.id);
            continue;
          }
          if (!allowSimilar && seen.check(clean,!!existing)) invalid("similar");
          // Batch collection may keep similar wording, but never a link saved in another tab.
          const link = sourceKey(clean.source);
          if (uniqueLink && link && links.has(link)) invalid("similar");
          links.add(link);
          // A purged ID may return via restore. Never let an old tab's version match it again.
          const saved = {...clean,revision:makeId()};
          if (!restore) saved.updated = Date.now();
          current.set(saved.id,saved);
          seen.add(saved);
          table.put({...saved,image:attachment});
        }
        result = [...current.values()];
        if (result.length > MAX_ROWS || backupSize(result) > MAX_FILE) invalid("capacity");
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}

export const list = db => transaction(db);
export async function save(db,changes) {
  const prepared = [];
  for (const change of changes) {
    const image = change.row.image;
    const attachment = image && !change.purge ? {type:image.type,bytes:await image.arrayBuffer()} : null;
    prepared.push({...change,attachment});
  }
  return transaction(db,prepared);
}
