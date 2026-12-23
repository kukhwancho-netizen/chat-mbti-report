// 필요한 파일을 모두 기기에 갖춰 두어 인터넷이 끊겨도 열리게 한다. 사용자가 넣은 값은 여기 저장하지 않는다.
const VERSION = 'bottari-v4-d7786e65338d';
const FILES = ['./', 'index.html', 'game/app.css', 'game/boot.js', 'game/main.js', 'game/kit.js', 'game/people.js', 'game/props.js', 'game/places.js', 'game/places-late.js', 'game/save.js', 'game/stage.js', 'game/intake.js', 'game/journey.js', 'game/result.js', 'game/ui.js', 'game/story.js', 'game/audio.js', 'game/engines.js', 'game/flat.js',
  'game/labels.js', 'game/cast.js', 'game/trail.js', 'game/cards.js', 'engine/persona-grains.js', 'engine/persona-grains-text.js', 'engine/scenes-quick.js', 'engine/quick-text.js', 'engine/saju.js', 'engine/saju-calendar.js', 'engine/saju-chart.js', 'engine/saju-reading.js', 'engine/saju-bundle.js', 'engine/saju-life.js', 'engine/persona-details.js', 'engine/persona-cards.js', 'engine/persona-cards-text.js', 'engine/persona-cards-witness.js', 'engine/persona-facets.js', 'engine/persona-detail-text.js', 'engine/saju-details.js', 'engine/saju-weave.js', 'engine/data/saju-weave-text.js', 'engine/data/saju-detail-text.js', 'engine/data/saju-days.js', 'engine/data/lunar-years.js', 'engine/data/solar-terms.js', 'engine/data/saju-text.js', 'engine/persona.js', 'engine/fusion.js', 'engine/scenes-recall.js', 'engine/scenes.js',
  'vendor/three-0.170.0.module.min.js', 'assets/fonts/NanumMyeongjo-Regular.sub.woff2', 'assets/fonts/NanumMyeongjo-Bold.sub.woff2', 'assets/fonts/NotoSerifKR-Bold.hanja.woff2',
  // 새 겉모습 본보기(look.html)
  'look.html', 'game/look.css', 'game/look.js', 'game/cinema.js', 'game/cinema-story.js', 'game/look-demo.js', 'game/animals.js', 'game/places-market2.js', 'game/places-bright.js', 'game/props-bright.js', 'assets/fonts/Jua-Regular.sub.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const immutable = /\/(vendor|assets)\//.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), hit = await cache.match(req, { ignoreSearch: true });
    if (immutable && hit) return hit;
    try { const res = await fetch(req); return res; } catch (err) { if (hit) return hit; if (req.mode === 'navigate') { const idx = await cache.match('index.html'); if (idx) return idx; } throw err; }
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'files') e.source.postMessage({ files: FILES, version: VERSION }); });
