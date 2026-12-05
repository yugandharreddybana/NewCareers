function memoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function installIfBroken(target: object, key: 'localStorage') {
  try {
    const current = (target as { localStorage?: Storage }).localStorage;
    current?.getItem('__probe__');
    if (current) return;
  } catch {
    /* Node throws when --localstorage-file is unset. */
  }
  Object.defineProperty(target, key, {
    configurable: true,
    writable: true,
    value: memoryStorage(),
  });
}

installIfBroken(globalThis, 'localStorage');
if (typeof window !== 'undefined') {
  installIfBroken(window, 'localStorage');
}
