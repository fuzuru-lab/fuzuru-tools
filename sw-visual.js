// 視覚スケジュール作成ツール用 Service Worker
// 保存するのは道具本体（HTML・manifest・アイコン）だけ。
// 入力した予定・写真は一切キャッシュしないし、外にも送らない。
// 他の道具（なまえかくれんぼ等）のページには関与しない。

var CACHE = "visual-schedule-v2.5.1";
var ASSETS = [
  "visual-schedule.html",
  "manifest-visual.json",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png"
];

// このSWが扱うのは、視覚スケジュール本体とその付属ファイルだけ
function isTarget(url) {
  var name = url.pathname.split("/").pop();
  return ASSETS.indexOf(name) !== -1;
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS.map(function (a) {
        return new Request(a, { cache: "reload" });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        // 自分の古いキャッシュだけ消す（他の道具のキャッシュには触らない）
        if (key.indexOf("visual-schedule-") === 0 && key !== CACHE) {
          return caches.delete(key);
        }
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || !isTarget(url)) {
    return; // 対象外は通常どおり（キャッシュしない）
  }
  // ネット優先：つながっていれば常に最新版を取り込み、保存も更新する。
  // つながっていなければ、保存済みの道具本体で開く。
  event.respondWith(
    fetch(event.request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return response;
    }).catch(function () {
      return caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        // ページ遷移なら本体HTMLを返す
        if (event.request.mode === "navigate") {
          return caches.match("visual-schedule.html");
        }
        throw new Error("offline and not cached");
      });
    })
  );
});
