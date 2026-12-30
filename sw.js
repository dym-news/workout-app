/* 인터넷 없이도 열리게 하는 파일 (서비스 워커)
   앱 파일을 고친 뒤에는 아래 VERSION 숫자를 하나 올리면 휴대폰에 새 버전이 반영됩니다. */
const VERSION = 'v39';
const CACHE = 'workout-app-' + VERSION;
// 3D 자세 영상 보관함: 앱 버전이 올라가도 다시 받지 않음. 같은 이름의 영상을 새로 만들어 바꿨을 때만 숫자를 올리세요
const POSE_CACHE = 'workout-pose-1';
const FILES = [
  './', './index.html', './css/design.css',
  './js/db.js', './js/exercises.js', './js/photos.js', './js/guide.js', './js/guide2.js', './js/guide-front.js', './js/figures.js', './js/muscles.js', './js/pose.js', './js/machines.js', './js/logic.js', './js/foods.js', './js/data/foods-dish.js', './js/data/foods-ingr.js', './js/nutrition.js', './js/remind.js', './js/app.js', './js/bodytrend.js', './js/tabs.js', './js/meals.js', './js/data/kdri-2025.js', './js/analysis.js', './js/ai.js', './js/data/recipes.js', './js/recipes.js', './js/data/food-guide-2020.js', './js/plan.js',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './js/vendor/chart.umd.js',
  './css/fonts/Pretendard-Regular.subset.woff2', './css/fonts/Pretendard-SemiBold.subset.woff2', './css/fonts/Pretendard-Bold.subset.woff2',
];

// 운동 사진(js/photos.js 목록)도 미리 받아 둠 → 헬스장에서 인터넷이 안 돼도 보임
importScripts('./js/photos.js');
const PHOTO_FILES = Object.keys(PHOTOS).flatMap(id => [`./img/ex/${id}-0.jpg`, `./img/ex/${id}-1.jpg`]);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => null))).then(() => self.skipWaiting())
    .then(() => Promise.all(PHOTO_FILES.map(f => c.add(f).catch(() => null))))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== POSE_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 인터넷이 되면 최신 파일을 받고, 안 되면 보관한 파일을 사용
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (/\/img\/pose\/[^/]+\.mp4$/.test(new URL(e.request.url).pathname)) { e.respondWith(poseVideo(e.request)); return; }
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});

// 3D 자세 영상: 보관한 것을 먼저 쓰고, 없으면 통째로 받아 보관. 영상 칸은 일부 구간만 달라고 하므로(Range) 잘라서 줌
async function poseVideo(req) {
  const box = await caches.open(POSE_CACHE);
  let res = await box.match(req.url);
  if (!res) {
    res = await fetch(req.url);
    if (res.status !== 200) return res;
    await box.put(req.url, res.clone()).catch(() => null);
  }
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return res;
  const buf = await res.arrayBuffer(), from = +m[1], to = Math.min(m[2] ? +m[2] : Infinity, buf.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${buf.byteLength}`, 'Content-Length': String(to - from + 1) } });
}

// 식사 기록 잊음 알림: 앱이 닫혀 있어도 브라우저가 가끔 깨워 줄 때 확인 (안드로이드 크롬에 설치한 앱만, 시각은 브라우저가 정함)
importScripts('./js/remind.js');
function readDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('workout-app');
    req.onsuccess = () => {
      const db = req.result, names = ['profile', 'mealLogs', 'food'].filter(n => db.objectStoreNames.contains(n));
      const t = db.transaction(names, 'readonly'), out = {};
      names.forEach(n => { const r = n === 'profile' ? t.objectStore(n).get('me') : t.objectStore(n).getAll(); r.onsuccess = () => { out[n] = r.result; }; });
      t.oncomplete = () => { db.close(); resolve(out); }; t.onerror = () => reject(t.error);
    };
    req.onerror = () => reject(req.error);
  });
}
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'meal-check') return;
  e.waitUntil(readDb().then(d => d.profile ? Remind.notifyDue(self.registration, d.mealLogs, d.food, d.profile.mealRemind) : null).catch(() => null));
});

// 알림을 누르면 앱 화면으로 돌아가기
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
