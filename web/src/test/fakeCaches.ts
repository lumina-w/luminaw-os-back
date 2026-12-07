/** In-memory Cache Storage for jsdom, which has none. */
export function installFakeCaches(): Map<string, Map<string, Response>> {
  const stores = new Map<string, Map<string, Response>>();

  function open(name: string) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async put(request: Request, response: Response) {
        store.set(request.url, response.clone());
      },
      async match(request: Request) {
        return store.get(request.url)?.clone();
      },
    };
  }

  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: {
      open: async (name: string) => open(name),
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    },
  });
  return stores;
}

export function setNavigatorOnline(online: boolean): void {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
}
