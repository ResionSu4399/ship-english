/* Full Ahead PWA：首屏资源缓存优先，后台更新；更新清单不缓存。 */
const CACHE = "full-ahead-app-6.0.45";
const SHELL_URL = new URL("./index.html", self.registration.scope).href;
const SHELL = [
  "./index.html", "./style.css", "./app.js", "./words.js", "./mne.js",
  "./qr.js", "./exam.js", "./materials.js", "./listening.js", "./talk.js",
  "./manifest.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (u) { return cache.add(new Request(u, { cache: "reload" })).catch(function () {}); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/update\.json$/i.test(url.pathname) || /\/notice\.json$/i.test(url.pathname)
      || /\/version\.json$/i.test(url.pathname) || /\/versions\.json$/i.test(url.pathname)) return;
  if (url.pathname.indexOf("/site/") === 0 || url.pathname.indexOf("/admin") === 0) return;

  if (req.mode === "navigate") {
    event.respondWith((async function () {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(SHELL_URL);
      const net = fetch(req).then(function (res) {
        if (res && res.ok) cache.put(SHELL_URL, res.clone());
        return res;
      }).catch(function () { return null; });
      if (cached) {
        event.waitUntil(net);
        return cached;
      }
      const fresh = await net;
      return fresh || Response.error();
    })());
    return;
  }

  event.respondWith((async function () {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const net = fetch(req).then(function (res) {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(function () { return null; });
    if (cached) {
      event.waitUntil(net);
      return cached;
    }
    const fresh = await net;
    return fresh || Response.error();
  })());
});



