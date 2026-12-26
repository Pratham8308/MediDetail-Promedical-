import type { MedicalProduct } from '../types';

const DB_NAME = 'medidetail_4k_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'product_images';
export const IDB_MEDIA_PREFIX = 'idb-media://';

// Threshold above which base64 data URLs are offloaded from localStorage into IndexedDB
// so 4K UHD product images never hit the ~5MB localStorage quota.
export const LARGE_IMAGE_THRESHOLD_CHARS = 120_000;

// In-memory cache so synchronous reads / backups immediately have the full 4K data URL
const memoryMediaCache = new Map<string, string>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.warn('IndexedDB unavailable for 4K media store:', request.error);
        resolve(null);
      };
    } catch (err) {
      console.warn('IndexedDB open failed:', err);
      resolve(null);
    }
  });

  return dbPromise;
}

export function isIdbMediaRef(url?: string): boolean {
  return Boolean(url && url.startsWith(IDB_MEDIA_PREFIX));
}

export function makeIdbMediaRef(productId: string): string {
  return `${IDB_MEDIA_PREFIX}${productId}`;
}

export function extractIdbMediaKey(url: string): string {
  return url.slice(IDB_MEDIA_PREFIX.length);
}

export function getCached4kImage(productId: string): string | undefined {
  return memoryMediaCache.get(productId);
}

/**
 * Persists a single product's full 4K image data URL into IndexedDB + memory cache.
 */
export async function saveProductImage4k(productId: string, dataUrl: string): Promise<void> {
  if (!productId || !dataUrl || isIdbMediaRef(dataUrl)) return;
  memoryMediaCache.set(productId, dataUrl);

  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, productId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Deletes a removed product's 4K image from IndexedDB + memory cache.
 */
export async function deleteProductImage4k(productId: string): Promise<void> {
  memoryMediaCache.delete(productId);
  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(productId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Syncs all products' full 4K images to IndexedDB and returns a lightweight
 * localStorage-safe copy where large data URLs are replaced with `idb-media://<id>`.
 */
export function prepareProductsForLocalStorage(products: MedicalProduct[]): {
  lightweightProducts: MedicalProduct[];
  syncPromise: Promise<void>;
} {
  const imagesToSave: Array<{ id: string; url: string }> = [];
  const activeIds = new Set<string>();

  const lightweightProducts = products.map((p) => {
    activeIds.add(p.id);
    if (p.imageUrl && p.imageUrl.startsWith('data:')) {
      memoryMediaCache.set(p.id, p.imageUrl);
      if (p.imageUrl.length > LARGE_IMAGE_THRESHOLD_CHARS) {
        imagesToSave.push({ id: p.id, url: p.imageUrl });
        return { ...p, imageUrl: makeIdbMediaRef(p.id) };
      }
    }
    return p;
  });

  const syncPromise = (async () => {
    const db = await openMediaDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const item of imagesToSave) {
          store.put(item.url, item.id);
        }
        // Clean up orphaned images from deleted products
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const existingKeys = keysReq.result as string[];
          for (const key of existingKeys) {
            if (!activeIds.has(String(key))) {
              store.delete(key);
              memoryMediaCache.delete(String(key));
            }
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  })();

  return { lightweightProducts, syncPromise };
}

/**
 * Resolves any `idb-media://<id>` references on products back into their full 4K data URLs.
 */
export async function hydrateProducts4kImages(
  products: MedicalProduct[]
): Promise<MedicalProduct[]> {
  const needsHydration = products.some((p) => isIdbMediaRef(p.imageUrl));
  if (!needsHydration) return products;

  const db = await openMediaDb();
  const resolvedMap = new Map<string, string>();

  if (db) {
    await Promise.all(
      products
        .filter((p) => isIdbMediaRef(p.imageUrl))
        .map(async (p) => {
          const key = extractIdbMediaKey(p.imageUrl!);
          const cached = memoryMediaCache.get(key);
          if (cached) {
            resolvedMap.set(key, cached);
            return;
          }
          const stored = await new Promise<string | undefined>((resolve) => {
            try {
              const tx = db.transaction(STORE_NAME, 'readonly');
              const req = tx.objectStore(STORE_NAME).get(key);
              req.onsuccess = () =>
                resolve(typeof req.result === 'string' ? req.result : undefined);
              req.onerror = () => resolve(undefined);
            } catch {
              resolve(undefined);
            }
          });
          if (stored) {
            memoryMediaCache.set(key, stored);
            resolvedMap.set(key, stored);
          }
        })
    );
  }

  return products.map((p) => {
    if (!isIdbMediaRef(p.imageUrl)) return p;
    const key = extractIdbMediaKey(p.imageUrl!);
    const resolved = resolvedMap.get(key) || memoryMediaCache.get(key);
    return resolved ? { ...p, imageUrl: resolved } : p;
  });
}

/**
 * Clears all stored 4K product images (used on factory data reset).
 */
export async function clearAllProductImages4k(): Promise<void> {
  memoryMediaCache.clear();
  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
