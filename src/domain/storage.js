// IndexedDB read/write transactions serialize profile changes across open tabs.
export function createMemoryStore(initial) {
  let value = structuredClone(initial);
  return {
    async read() {
      return structuredClone(value);
    },
    async update(transform) {
      const next = transform(structuredClone(value));
      value = structuredClone(next);
      return next;
    },
  };
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('christmas-rush-career', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('profiles');
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  });
}

const fallbackKey = 'christmas-rush-career-v1';

function localCareer() {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    storage.getItem(fallbackKey);
    const read = () => {
      const raw = storage.getItem(fallbackKey);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    };
    return {
      read,
      async update(transform) {
        const apply = () => {
          const result = transform(read());
          storage.setItem(fallbackKey, JSON.stringify(result));
          return result;
        };
        if (globalThis.navigator?.locks) return navigator.locks.request(fallbackKey, apply);
        return apply();
      },
    };
  } catch {
    return null;
  }
}

function databaseStore(db) {
  function transact(transform) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('profiles', transform ? 'readwrite' : 'readonly');
      const profiles = tx.objectStore('profiles');
      const load = profiles.get('career');
      let result;
      let failure;
      load.onsuccess = () => {
        try {
          result = transform ? transform(load.result) : load.result;
          if (transform) profiles.put(result, 'career');
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Unable to save the career.'));
    });
  }
  return { read: () => transact(null), update: transact };
}

export function createBrowserStore() {
  let selection;
  async function chooseBackend() {
    const fallback = localCareer();
    if (fallback?.read()) return fallback;
    try {
      return databaseStore(await openDatabase());
    } catch {
      return fallback ?? createMemoryStore();
    }
  }
  // A failed write must never fork an established career into another backend.
  const backend = () => (selection ??= chooseBackend());
  return {
    read: async () => (await backend()).read(),
    update: async transform => (await backend()).update(transform)
  };
}
