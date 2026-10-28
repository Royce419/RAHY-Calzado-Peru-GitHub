/** Public catalog only: shared at each Cloudflare location for at most 60 seconds.
 * Other locations expire naturally; fresh reads always bypass the cache.
 * Never use this cache for sessions, orders, or inventory checks at checkout.
 */
const cacheName = 'rahy-public-catalog-v1';
const key = (request: Request) => new Request(new URL('/api/catalog', request.url));
let generation = 0;

async function storage() {
  try { return typeof caches === 'undefined' ? null : await caches.open(cacheName); }
  catch { return null; }
}

export async function invalidatePublicCatalog(request: Request) {
  generation++;
  try { await (await storage())?.delete(key(request)); }
  catch { /* Expiration remains the fallback if cache storage is unavailable. */ }
}

export async function publicCatalogResponse(request: Request, load: () => Promise<unknown>) {
  const fresh = new URL(request.url).searchParams.has('fresh');
  const cache = await storage(), cacheKey = key(request), revision = generation;
  if (!fresh && cache) {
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
  const response = Response.json(await load(), {headers: {
    'Cache-Control': fresh ? 'no-store' : 'public, max-age=0, s-maxage=60',
    'X-Catalog-Cache': fresh ? 'BYPASS' : 'MISS',
  }});
  if (!fresh && cache && revision === generation) {
    const stored = response.clone();
    stored.headers.set('Cache-Control', 'public, max-age=60');
    try { await cache.put(cacheKey, stored); }
    catch { /* A successful catalog read must not fail because caching failed. */ }
  }
  return response;
}
