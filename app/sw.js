/* Full Ahead PWA：首屏资源缓存优先，后台更新；更新清单不缓存。 */
const CACHE = "full-ahead-app-6.0.52";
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
      .then(function () {
        return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
          list.forEach(function (c) { try { c.navigate(c.url); } catch (e) { /* Safari 不支持就靠页面自己刷新 */ } });
        });
      })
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
  event.respondWith((async function () {
    const cache = await caches.open(CACHE);
    const key = req.mode === "navigate" ? SHELL_URL : req;
    const cached = await cache.match(key);
    /* 先给缓存，网络在后台刷新：Safari / Chrome 冷启动都不再等整份页面脚本 */
    const network = fetch(req, req.mode === "navigate" ? { cache: "no-store" } : { cache: "no-cache" })
      .then(function (fresh) {
        if (fresh && fresh.ok) cache.put(key, fresh.clone()).catch(function () {});
        return fresh;
      }).catch(function () { return null; });
    if (cached) {
      try { event.waitUntil(network); } catch (e) { /* ignore */ }
      return cached;
    }
    const fresh = await network;
    if (fresh) return fresh;
    if (req.mode === "navigate") {
      const shell = await cache.match(SHELL_URL);
      if (shell) return shell;
    }
    return Response.error();
  })());
});
