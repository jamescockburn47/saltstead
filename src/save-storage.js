// Local voyages belong to an account on this browser, never to an invite secret.
const DB = 'saltstead', STORE = 'meta', LEGACY = 'game', MIGRATED = 'game:legacy-owner';

export function saveSlotKey(auth) {
  if (!auth || auth.guest === true) return 'game:guest';
  if (typeof auth.acct !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(auth.acct)) {
    throw new Error('This player has no valid local save identity. Sign in again.');
  }
  return `game:account:${auth.acct}`;
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other Saltstead tabs to open your saved voyage.'));
  });
}

async function transaction(mode, work) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Saved voyage transaction was cancelled.'));
      try { work(tx.objectStore(STORE), value => { result = value; }); }
      catch (error) { tx.abort(); reject(error); }
    });
  } finally { db.close(); }
}

function migrateLegacy(key) {
  return transaction('readwrite', store => {
    const marker = store.get(MIGRATED);
    marker.onsuccess = () => {
      if (marker.result !== undefined) return;
      const legacy = store.get(LEGACY), destination = store.get(key);
      destination.onsuccess = () => {
        // Copy, never move. An existing account voyage wins over the legacy slot.
        if (destination.result === undefined && legacy.result !== undefined) store.put(legacy.result, key);
        store.put({ slot: key }, MIGRATED);
      };
    };
  });
}

// Serialize reads, writes, clears and migration. Capture the slot before enqueueing:
// changing captain must not redirect an old save or let it resurrect a cleared game.
export function createSaveStorage() {
  let slot = saveSlotKey(null), queue = Promise.resolve();
  function enqueue(work) {
    const result = queue.then(work);
    // The operation's caller receives the failure; later saves can still be tried.
    queue = result.catch(() => undefined);
    return result;
  }
  return {
    configure(auth, { migrateLegacy: migrate = false } = {}) {
      const key = saveSlotKey(auth);
      slot = key;
      return enqueue(() => migrate ? migrateLegacy(key) : undefined);
    },
    save(meta) {
      const key = slot, copy = structuredClone(meta);
      return enqueue(() => transaction('readwrite', store => { store.put(copy, key); }));
    },
    load() {
      const key = slot;
      return enqueue(() => transaction('readonly', (store, result) => {
        const request = store.get(key);
        request.onsuccess = () => result(request.result);
      }));
    },
    clear() {
      const key = slot;
      return enqueue(() => transaction('readwrite', store => { store.delete(key); }));
    },
  };
}
