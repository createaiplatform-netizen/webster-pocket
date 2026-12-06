// Candidate repair to existing Pocket service worker; no native data is cached.
const CACHE='webster-pocket-v20261206-shell-recovery';
const root=new URL('./',self.registration.scope);
const shell=new URL('index.html',root).href;
const manifest=new URL('manifest.webmanifest',root).href;
const routes=new Map([[root.href,shell],[shell,shell],[manifest,manifest]]);
function route(request){
  if(request.method!=='GET'||request.headers.has('authorization')||request.headers.has('range'))return null;
  const u=new URL(request.url);
  if(u.href===root.href+'?source=pwa')u.search='';
  return routes.get(u.href)||null;
}
function cacheable(response,key){
  if(!response.ok||response.redirected||response.type==='opaque'||response.status!==200)return false;
  const ct=(response.headers.get('content-type')||'').toLowerCase();
  const cc=response.headers.get('cache-control')||'';
  if(/\b(?:private|no-store|no-cache)\b/i.test(cc)||response.headers.has('set-cookie'))return false;
  if(/\b(?:cookie|authorization)\b|\*/i.test(response.headers.get('vary')||''))return false;
  return key===shell?ct.startsWith('text/html'):/^(application\/(manifest\+json|json))\b/.test(ct);
}
// Anonymous, static-only reads: never store authenticated runtime responses.
async function staticRead(key){return fetch(key,{credentials:'omit',cache:'no-store',redirect:'error'});}
async function install(){
  const assets=await Promise.all([shell,manifest].map(async key=>{
    const response=await staticRead(key);
    if(!cacheable(response,key))throw Error('Pocket public shell not cacheable');
    return [key,response];
  }));
  const c=await caches.open(CACHE);
  try{for(const [key,response] of assets)await c.put(key,response);}
  catch(error){await caches.delete(CACHE);throw error;}
  await self.skipWaiting();
}
self.addEventListener('install',e=>e.waitUntil(install()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('webster-pocket-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
async function offline(key){
  const cached=await (await caches.open(CACHE)).match(key);
  if(!cached)return new Response('Webster Pocket is offline; no saved public shell is available.',{status:503,headers:{'content-type':'text/plain','cache-control':'no-store'}});
  // The snapshot contains its own timestamp and must never be treated as a live heartbeat.
  const headers=new Headers(cached.headers);headers.set('x-webster-shell-source','offline-snapshot');
  headers.set('cache-control','no-store');
  // A new Response body is decoded already; do not retain transfer metadata.
  headers.delete('content-encoding');headers.delete('content-length');
  return new Response(cached.body,{status:cached.status,headers});
}
async function serve(request,key){
  let response;
  try{response=await fetch(request);}catch{return offline(key);}
  if(response.status>=500&&response.status<=599)return offline(key);
  // Auth failures, redirects, 404s, etc. are never converted into successful cached pages.
  if(cacheable(response,key)){
    try{
      // Cache only a fresh anonymous static copy, not the caller's response.
      const publicCopy=await staticRead(key);
      if(cacheable(publicCopy,key))await (await caches.open(CACHE)).put(key,publicCopy);
    }catch{/* A cache/storage failure must not prevent a successful online load. */}
  }
  return response;
}
self.addEventListener('fetch',e=>{const key=route(e.request);if(key)e.respondWith(serve(e.request,key));});
