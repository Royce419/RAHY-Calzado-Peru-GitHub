/** Public catalog only: shared at each Cloudflare location for at most 60 seconds.
 * Other locations expire naturally; fresh reads always bypass the cache.
 * Never use this cache for sessions, orders, or inventory checks at checkout.
 */
const cacheName = 'rahy-public-catalog-v1';
const key = (request: Request) => new Request(new URL('/api/catalog', request.url));
const ttlMs = 60_000;
let generation = 0;
let memory: {value: unknown; expiresAt: number; generation: number} | null = null;
let pending: {promise: Promise<unknown>; generation: number} | null = null;

async function storage() {
  try { return typeof caches === 'undefined' ? null : await caches.open(cacheName); }
  catch { return null; }
}

export async function invalidatePublicCatalog(request: Request) {
  generation++;
  memory = null;
  pending = null;
  try { await (await storage())?.delete(key(request)); }
  catch { /* Expiration remains the fallback if cache storage is unavailable. */ }
}

export async function publicCatalogResponse(request: Request, load: () => Promise<unknown>) {
  const fresh = new URL(request.url).searchParams.has('fresh');
  if (fresh) return Response.json(await load(), {headers: {
    'Cache-Control': 'no-store',
    'X-Catalog-Cache': 'BYPASS',
  }});

  const cache = await storage(), cacheKey = key(request), revision = generation;
  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const response = new Response(cached.body, cached);
        response.headers.set('X-Catalog-Cache', 'HIT');
        response.headers.set('Cache-Control', 'public, max-age=0, s-maxage=60');
        return response;
      }
    } catch { /* Fall back to the database. */ }
  }

  if (memory && memory.generation === revision && memory.expiresAt > Date.now()) {
    return Response.json(memory.value, {headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=60',
      'X-Catalog-Cache': 'HIT',
    }});
  }

  if (pending?.generation === revision) {
    return Response.json(await pending.promise, {headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=60',
      'X-Catalog-Cache': 'HIT',
    }});
  }

  const promise = load();
  pending = {promise, generation: revision};
  try {
    const value = await promise;
    const response = Response.json(value, {headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=60',
      'X-Catalog-Cache': 'MISS',
    }});
    if (revision === generation) {
      memory = {value, expiresAt: Date.now() + ttlMs, generation: revision};
      if (cache) {
        const stored = response.clone();
        stored.headers.set('Cache-Control', 'public, max-age=60');
        try { await cache.put(cacheKey, stored); }
        catch { /* A successful catalog read must not fail because caching failed. */ }
      }
    }
    return response;
  } finally {
    if (pending?.promise === promise) pending = null;
  }
}
