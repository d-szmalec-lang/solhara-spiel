/* Service Worker von Solhara. FASSUNG und DATEIEN trägt der Build ein (vite.config.ts). */
const FASSUNG = '8cfe1a731f';
/** Pfad → [Prüfsumme SHA-256, Größe, Inhaltstyp] */
const DATEIEN = {
 "assets/browserAll-BUEUPQjT.js": [
  "a329d1ccda9a20dae07fd7200e6edd5f8b8f2f415b9ba42a9f8f480f599bfd9c",
  43605,
  "text/javascript; charset=utf-8"
 ],
 "assets/index-B9gxbnHZ.css": [
  "4f53364533458c5e271de8bdeeb33637e59d796985039e51f084fb643f087563",
  52528,
  "text/css; charset=utf-8"
 ],
 "assets/index-CP71N5nI.js": [
  "fd2f49e5e7f1cc045f7433483d7153eeb450ff925f6758c670a9157e47db6938",
  1694404,
  "text/javascript; charset=utf-8"
 ],
 "assets/init-dHzBO_eN.js": [
  "280b556504eba85968cfe618cd294280ee0bf1df49125561226e8b5db3d4443c",
  20932,
  "text/javascript; charset=utf-8"
 ],
 "assets/synth.worker-t3fU-bH0.js": [
  "c557aa1e8e9ac67822c3a8e383a36c197268c2f73a8f60973160663f57906036",
  14446,
  "text/javascript; charset=utf-8"
 ],
 "assets/webworkerAll-CKH861ml.js": [
  "98d5d5ca68e2766df05cbd44e8997eb4890eb1140ce5d0c542b6f0b9fa5c213a",
  55,
  "text/javascript; charset=utf-8"
 ],
 "icons/apple-touch-icon.png": [
  "0a14419b0cd4b13f6e709a092287f4930f92b0c11dde2fde33e20ba300ed089a",
  33088,
  "image/png"
 ],
 "icons/icon-192.png": [
  "a7c928e04a586eb9231342672b341f7ef6720609c4bf47b236c9431eb5d4a231",
  37178,
  "image/png"
 ],
 "icons/icon-512.png": [
  "d5bee12b476c7ab7e07d7533479f857e119d8c6f94d2070f4a7a1e42bf68e8a9",
  196357,
  "image/png"
 ],
 "icons/icon-maskable-512.png": [
  "d5bee12b476c7ab7e07d7533479f857e119d8c6f94d2070f4a7a1e42bf68e8a9",
  196357,
  "image/png"
 ],
 "index.html": [
  "0c028ad4c2b631c0cfc46e3c2882e218a29a1fb4da4d62948ed6b232de169975",
  19331,
  "text/html; charset=utf-8"
 ],
 "manifest.webmanifest": [
  "35c50f02f92290d9409dec5410eea076239ec15533be91fa693b8a623496c196",
  703,
  "application/manifest+json"
 ]
};
const ABLAGE = `solhara-${FASSUNG}`;
const ort = (pfad) => new URL(pfad, self.registration.scope).href;

const hex = async (daten) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', daten))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Holt eine Datei: erst aus älteren Ablagen, sonst aus dem Netz. Nur unversehrte Dateien gelten. */
async function hole(pfad) {
  const [summe, , typ] = DATEIEN[pfad];
  const pruefe = async (antwort) => {
    if (!antwort || !antwort.ok) return null;
    const daten = await antwort.arrayBuffer();
    // Neu verpackt, damit weder Umleitungen noch Komprimierungsangaben des Servers mitgespeichert werden
    return (await hex(daten)) === summe ? new Response(daten, { headers: { 'Content-Type': typ, 'Content-Length': String(daten.byteLength) } }) : null;
  };
  for (const name of await caches.keys()) if (name.startsWith('solhara-')) {
    const gut = await pruefe(await (await caches.open(name)).match(ort(pfad)));
    if (gut) return gut;
  }
  const gut = await pruefe(await fetch(ort(pfad), { cache: 'no-store' }));
  if (!gut) throw new Error(`Datei unvollständig: ${pfad}`);
  return gut;
}
self.addEventListener('install', (e) => e.waitUntil((async () => {
  try {
    const ablage = await caches.open(ABLAGE);
    await Promise.all(Object.keys(DATEIEN).map(async (pfad) => ablage.put(ort(pfad), await hole(pfad))));
  } catch (fehler) {
    // Alles oder nichts: Eine halbe Fassung wird nie benutzt, die alte bleibt aktiv
    await caches.delete(ABLAGE);
    throw fehler;
  }
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('solhara-') && name !== ABLAGE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data === 'uebernehmen') { e.waitUntil(self.skipWaiting()); return; }
  if (e.data !== 'pruefen') return;
  e.waitUntil((async () => {
    const ablage = await caches.open(ABLAGE);
    let missing = 0, bytes = 0;
    for (const pfad of Object.keys(DATEIEN)) {
      bytes += DATEIEN[pfad][1];
      if (await ablage.match(ort(pfad))) continue;
      try { await ablage.put(ort(pfad), await hole(pfad)); } catch { missing++; }
    }
    e.ports[0].postMessage({ version: FASSUNG, files: Object.keys(DATEIEN).length, bytes, missing });
  })());
});
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const pfad = request.mode === 'navigate' ? 'index.html' : url.href.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (!Object.hasOwn(DATEIEN, pfad)) return;
  e.respondWith((async () => (await (await caches.open(ABLAGE)).match(ort(pfad))) ?? fetch(request))());
});
