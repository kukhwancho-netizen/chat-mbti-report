// 필요한 파일을 모두 기기에 갖춰 두어 인터넷이 끊겨도 열리게 한다. 사용자가 넣은 값은 여기 저장하지 않는다.
// 받을 때는 늘 서버에 바뀌었는지 묻는다(no-cache). 바뀌지 않았으면 방금 받은 것을 그대로 쓰고, 새 판이 올라왔으면 다시 온 사람이 새로 고치지 않아도 새 판을 본다.
const VERSION = 'bottari-v4-335ffe42943c';
const FILES = ['./', 'index.html', 'game/app.css', 'game/boot.js', 'game/main.js', 'game/kit.js', 'game/wash.js', 'game/tints.js', 'game/paper.js', 'game/pen.js', 'game/draw.js', 'game/places-pen.js', 'game/people.js', 'game/props.js', 'game/places.js', 'game/places-late.js', 'game/save.js', 'game/stage.js', 'game/intake.js', 'game/journey.js', 'game/result.js', 'game/ui.js', 'game/story.js', 'game/audio.js', 'game/engines.js', 'game/flat.js', 'game/pulse.js',
  'game/labels.js', 'game/cast.js', 'game/trail.js', 'game/cards.js', 'game/round.js', 'engine/persona-grains.js', 'engine/persona-grains-text.js', 'engine/scenes-quick.js', 'engine/quick-text.js', 'engine/saju.js', 'engine/saju-calendar.js', 'engine/saju-chart.js', 'engine/saju-reading.js', 'engine/saju-bundle.js', 'engine/saju-life.js', 'engine/persona-details.js', 'engine/persona-cards.js', 'engine/persona-cards-text.js', 'engine/persona-cards-witness.js', 'engine/persona-facets.js', 'engine/persona-detail-text.js', 'engine/saju-details.js', 'engine/saju-weave.js', 'engine/data/saju-weave-text.js', 'engine/data/saju-detail-text.js', 'engine/data/saju-days.js', 'engine/data/lunar-years.js', 'engine/data/solar-terms.js', 'engine/data/saju-text.js', 'engine/persona.js', 'engine/fusion.js', 'engine/scenes-recall.js', 'engine/scenes.js',
  'vendor/three-0.170.0.module.min.js', 'assets/fonts/NanumMyeongjo-Regular.sub.woff2', 'assets/fonts/NanumMyeongjo-Bold.sub.woff2', 'assets/fonts/NotoSerifKR-Bold.hanja.woff2',
  // 새 겉모습 본보기(look.html)
  'look.html', 'game/look.css', 'game/look.js', 'game/cinema.js', 'game/cinema-story.js', 'game/look-demo.js', 'game/animals.js', 'game/animals-pen.js', 'game/zodiac-pen.js', 'game/folk-pen.js', 'game/places-market2.js', 'game/places-bright.js', 'game/props-bright.js', 'assets/fonts/Jua-Regular.sub.woff2',
  // 휴대폰 탈 막기, 그림 저장·링크 보내기, 링크 미리보기 그림과 아이콘
  'game/phone.css', 'game/phone.js', 'game/share.js', 'manifest.webmanifest', 'assets/share/og.jpg', 'assets/share/icon-48.png', 'assets/share/icon-192.png', 'assets/share/icon-512.png', 'assets/share/apple-touch-icon.png',
  // 결과 엽서(링크): 주소의 # 뒤 다루기, 받은 엽서 화면, 카드 앞면 꼴, 엽서 싸기와 풀기
  'game/hash.js', 'game/note.js', 'game/card-front.js', 'engine/persona-cards-note.js',
  // 겹의 표시와 길에서 생긴 것: 겹과 등불 점의 셈, 생긴 것의 셈, 이름 표, 작은 그림
  'game/layers.js', 'game/keeps.js', 'game/keeps-text.js', 'game/keeps-art.js',
  // 첫 장면의 문, 첫째 세계의 숲과 소품, 어린 나와의 만남
  'game/door.js', 'game/places-forest.js', 'game/props-forest.js', 'game/meet.js', 'game/room.js', 'game/places-room.js', 'game/meet-text.js', 'game/meet-forest.js',
  // 세계의 표와 세계마다의 무대·소품·만남
  'game/worlds.js',
  'game/places-bridge.js', 'game/props-bridge.js', 'game/meet-bridge.js',
  'game/places-inn.js', 'game/props-inn.js', 'game/meet-inn.js',
  'game/places-stairs.js', 'game/props-stairs.js', 'game/meet-stairs.js',
  'game/places-ferry.js', 'game/props-ferry.js', 'game/meet-ferry.js',
  'game/places-flood.js', 'game/props-flood.js', 'game/meet-flood.js',
  'game/places-starpass.js', 'game/props-starpass.js', 'game/meet-starpass.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const immutable = /\/(vendor|assets)\//.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), hit = await cache.match(req, { ignoreSearch: true });
    if (immutable && hit) return hit;
    try { const res = await fetch(req, { cache: 'no-cache' }); return res; } catch (err) { if (hit) return hit; if (req.mode === 'navigate') { const idx = await cache.match('index.html'); if (idx) return idx; } throw err; }
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'files') e.source.postMessage({ files: FILES, version: VERSION }); });
