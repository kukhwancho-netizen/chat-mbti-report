// 필요한 파일을 모두 기기에 갖춰 두어 인터넷이 끊겨도 열리게 한다. 사용자가 넣은 값은 여기 저장하지 않는다.
// 받을 때는 늘 서버에 바뀌었는지 묻는다(no-cache). 바뀌지 않았으면 방금 받은 것을 그대로 쓰고, 새 판이 올라왔으면 다시 온 사람이 새로 고치지 않아도 새 판을 본다.
const VERSION = 'bottari-v4b-6e3257cd30fa';
const FILES = ['./', 'index.html', 'game/app.css', 'game/boot.js', 'game/main.js', 'game/kit.js', 'game/wash.js', 'game/tints.js', 'game/paper.js', 'game/pen.js', 'game/draw.js', 'game/places-pen.js', 'game/people.js', 'game/props.js', 'game/places.js', 'game/places-late.js', 'game/save.js', 'game/stage.js', 'game/intake.js', 'game/journey.js', 'game/result.js', 'game/ui.js', 'game/story.js', 'game/audio.js', 'game/engines.js', 'game/flat.js', 'game/pulse.js',
  'game/labels.js', 'game/cast.js', 'game/trail.js', 'game/cards.js', 'game/round.js', 'engine/josa.js', 'engine/persona-grains.js', 'engine/persona-grains-text.js', 'engine/scenes-quick.js', 'engine/quick-text.js', 'engine/saju.js', 'engine/saju-calendar.js', 'engine/saju-chart.js', 'engine/saju-reading.js', 'engine/saju-bundle.js', 'engine/saju-life.js', 'engine/persona-details.js', 'engine/persona-cards.js', 'engine/persona-cards-text.js', 'engine/persona-cards-witness.js', 'engine/persona-facets.js', 'engine/persona-detail-text.js', 'engine/saju-details.js', 'engine/saju-weave.js', 'engine/data/saju-weave-text.js', 'engine/data/saju-detail-text.js', 'engine/data/saju-days.js', 'engine/data/lunar-years.js', 'engine/data/solar-terms.js', 'engine/data/saju-text.js', 'engine/persona.js', 'engine/fusion.js', 'engine/scenes-recall.js', 'engine/scenes.js',
  'vendor/three-0.170.0.module.min.js', 'assets/fonts/BottariSerif-Regular.woff2', 'assets/fonts/BottariSerif-Bold.woff2', 'assets/fonts/NotoSerifKR-Bold.hanja.woff2',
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
  'game/places-starpass.js', 'game/props-starpass.js', 'game/meet-starpass.js',
  // 권리 표시와 「만든 것들」, 거기서 펼쳐 보는 라이선스 글
  'game/owner.js', 'game/credits.js', 'game/renew.js', 'vendor/three-LICENSE.txt', 'assets/fonts/OFL-NanumMyeongjo.txt', 'assets/fonts/OFL-NotoSerifKR.txt', 'assets/fonts/OFL-Jua.txt'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
// 자리를 잡을 때: 이 게임이 남긴 옛 저장분만 지운다(같은 주소를 쓰는 다른 것의 저장분은 건드리지 않는다).
// 옛 세대(OLD_GEN으로 시작하는 이름: 서버에 다시 묻지 않고 브라우저에 남은 파일을 그대로 주던 판)에서 갈아타는 때에는, 옛 화면이 옛 파일과 새 파일을 섞어 쓰다 멈춰 있을 수 있다.
// 그때만, 자리를 다 잡은 뒤에 이 게임의 창들에 인사를 보내고, 답하지 않는 창(옛 화면)을 한 번 새로 불러온다. 새 화면은 인사를 받고 스스로 맞추므로(game/renew.js) 건드리지 않는다. 다음 판부터는 이 일이 일어나지 않는다.
// - 인사와 기다림은 자리 잡기(waitUntil) 밖에서 한다: 자리 잡기가 끝나기 전에는 이 워커가 맡은 창의 요청이 모두 붙들려, 답할 파일을 받는 중인 창이 답하지 못하고 화면도 그만큼 늦게 뜬다.
// - 새로 불러오는 것은 보이는 창이고 주소에 # 뒤가 없을 때뿐이다. 가려진 창은 그대로 두고, 엽서 주소(# 뒤)로 연 창은 새로 불러오면 엽서가 사라지므로 손대지 않는다(그 창은 사람이 새로 고치면 엽서와 함께 열린다).
const OLD_GEN = 'bottari-v4-';
async function sweep() {
  const home = new URL(self.registration.scope).pathname;
  const mine = (c) => { try { const u = new URL(c.url); return u.origin === location.origin && (u.pathname === home || u.pathname === home + 'index.html') && u.searchParams.get('nosw') !== '1' && c.frameType === 'top-level'; } catch (_) { return false; } };
  for (const c of (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(mine)) {
    const ch = new MessageChannel(); let done = false;
    // 기다리는 사이에 창이 가려졌거나 주소가 바뀌었을 수 있으므로, 새로 불러오기 직전에 그 창의 지금 모습을 다시 묻는다
    const fin = async (heard) => { if (done) return; done = true; if (heard) return; try { const cur = await self.clients.get(c.id); if (cur && mine(cur) && cur.visibilityState === 'visible' && !cur.url.includes('#')) cur.navigate(cur.url).catch(() => {}); } catch (_) { /* 못 불러오는 브라우저에서는 그대로 둔다 */ } };
    ch.port1.onmessage = () => fin(true); try { c.postMessage({ hello: VERSION }, [ch.port2]); } catch (_) { /* 답이 없으면 옛 화면으로 본다 */ } setTimeout(() => fin(false), 1500);
  }
}
self.addEventListener('activate', (e) => { e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k !== VERSION && k.startsWith('bottari-')), gen = old.some(k => k.startsWith(OLD_GEN));
  await Promise.all(old.map(k => caches.delete(k))); await self.clients.claim();
  if (gen) sweep().catch(() => {}); // 기다리지 않는다(위의 까닭). 옛 저장분은 방금 지웠으므로 이 일은 한 번뿐이다
})()); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const immutable = /\/(vendor|assets)\//.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), hit = await cache.match(req, { ignoreSearch: true });
    if (immutable && hit) return hit;
    try { const res = await fetch(req, { cache: 'no-cache' }); return res; } catch (err) { if (hit) return hit; if (req.mode === 'navigate' && req.destination !== 'iframe') { const idx = await cache.match('index.html'); if (idx) return idx; } /* 끼워진 창(「만든 것들」의 라이선스 글)에는 첫 화면을 대신 주지 않는다 */ throw err; }
  })());
});
// fresh: 받을 때마다 서버에 다시 묻는 세대라는 표시. 화면(game/renew.js)이 이 표시가 없는 옛 서비스 워커를 알아본다
self.addEventListener('message', (e) => { if (e.data === 'files') e.source.postMessage({ files: FILES, version: VERSION, fresh: true }); });
