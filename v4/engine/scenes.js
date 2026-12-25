// v4 이야기 장면 자료. 화면(E3)은 VOCAB에 있는 낱말만 받는다.
// 고장(REGIONS)·장면(SCENES)·가중치(WEIGHTS)를 나눠 두어 글이나 가중치만 따로 바꿀 수 있다.
// 가중치는 만든 사람이 판단해 정한 값이며 실제 사람 자료로 검증하지 않았다. (docs/persona.md)

import { RECALLS } from './scenes-recall.js';

export const DATA_VERSION = 'v4-1223-6';

export const VOCAB = Object.freeze({
  place: ['yard', 'mountain_path', 'forest', 'market', 'ferry', 'eaves', 'feast', 'fork', 'campfire', 'bridge', 'field', 'village', 'well', 'temple', 'workshop', 'pass', 'riverside', 'inn', 'stone_stairs', 'flood_village', 'star_pass', 'dawn_pass'],
  time: ['dawn', 'day', 'dusk', 'night'],
  weather: ['clear', 'cloudy', 'mist', 'rain', 'snow', 'wind'],
  role: ['elder', 'child', 'merchant', 'traveler', 'boatman', 'monk', 'musician', 'craftsman', 'friend', 'dog', 'cat', 'ox'],
  pose: ['stand', 'sit', 'walk', 'wave', 'work', 'sleep'],
  kind: ['lantern', 'umbrella', 'map', 'book', 'flute', 'drum', 'basket', 'bench', 'table', 'boat', 'rope', 'signpost', 'well', 'stone_pile', 'kite', 'letter', 'box', 'tree', 'flower', 'fire', 'pot', 'food', 'tea', 'bag', 'staff', 'bell', 'mirror', 'loom', 'gate', 'cart', 'fish'],
  slot: ['left_near', 'left_far', 'center_near', 'center_far', 'right_near', 'right_far'],
  action: ['walk', 'pick', 'approach', 'wait', 'give', 'leave'],
  targetType: ['cast', 'prop', 'path', 'self'],
  // cast·props에 붙는 선택 항목. 모르면 무시해도 이야기는 통한다.
  look: ['giant', 'tiny', 'floating', 'glowing', 'shadow'],
});

export const MEMORY_KINDS = Object.freeze([
  { kind: 'move', label: '이사하거나 학교를 옮김', hint: '옮김' },
  { kind: 'illness', label: '크게 앓음', hint: '앓음' },
  { kind: 'bond', label: '소중한 사람을 만남', hint: '만남' },
  { kind: 'parting', label: '가까운 사람과 멀어짐', hint: '멀어짐' },
  { kind: 'win', label: '크게 이룸', hint: '이룸' },
  { kind: 'turn', label: '가던 길이 바뀜', hint: '바뀜' },
  { kind: 'none', label: '별일 없었음', hint: '잔잔함' },
]);
export const MEMORY_ESCAPES = Object.freeze([
  { id: 'unknown', label: '기억이 안 남', hint: '기억 안 남' },
  { id: 'skip', label: '말하지 않음', hint: '넘어가기' },
]);

// 네 글자 축. plus 글자가 양수, minus 글자가 음수.
export const AXES = Object.freeze({
  EI: { plus: 'E', minus: 'I', name: '기운을 얻는 쪽', plusSide: '사람들 사이에서 힘을 얻는 편', minusSide: '조용한 데서 힘을 모으는 편' },
  SN: { plus: 'S', minus: 'N', name: '눈이 먼저 가는 곳', plusSide: '눈앞의 것에서 답을 찾는 편', minusSide: '보이지 않는 것을 그려 보는 편' },
  TF: { plus: 'T', minus: 'F', name: '판단의 첫 기준', plusSide: '까닭부터 짚는 편', minusSide: '사람 마음부터 살피는 편' },
  JP: { plus: 'J', minus: 'P', name: '길을 가는 방식', plusSide: '정해 두고 움직이는 편', minusSide: '열어 두고 움직이는 편' },
});

// 일곱 갈래. 어느 쪽도 더 낫지 않다. 네 글자로 환산하지 않는다.
export const TRAITS = Object.freeze({
  newness: { name: '새로움 앞에서', plus: '낯선 것부터 집어 보는 편', minus: '아는 것을 깊이 쓰는 편' },
  risk: { name: '앞이 안 보일 때', plus: '가면서 알아 가는 편', minus: '알아보고 나서 가는 편' },
  warmth: { name: '사람의 기색 앞에서', plus: '기색을 따라 움직이는 편', minus: '한 걸음 두고 맡겨 두는 편' },
  endure: { name: '먼 길을 갈 때', plus: '같은 걸음을 이어 가는 편', minus: '쉬거나 바꿀 때를 고르는 편' },
  steer: { name: '방향을 정할 때', plus: '내 기준부터 세우는 편', minus: '묻고 맞춰 가며 정하는 편' },
  together: { name: '함께 일할 때', plus: '곁에서 직접 맡는 편', minus: '여럿이 할 수 있게 잇는 편' },
  beyond: { name: '뜻을 둘 때', plus: '나 다음의 일까지 잇는 편', minus: '내가 지나온 길에 모으는 편' },
});

// 고장 순서와 이름, 겹쳐 놓은 일생의 시기. 화면에 보이는 이름은 여기서만 고친다(game/story.js의 regions도 이 표에서 꺼내 쓴다).
// 결과에 붙는 때 말(각 선택의 moment: 「자라는 산에서 …」「서로 붙든 마을에서 …」)은 따로 적혀 있으니 이름을 바꾸면 그쪽도 함께 본다.
export const REGIONS = Object.freeze([
  { id: 'market', title: '나보다 큰 숲', place: 'market', trait: 'newness', stage: 'childhood', stageTitle: '어린 날', ages: [3, 12] },
  { id: 'bridge', title: '아직 없는 다리', place: 'bridge', trait: 'risk', stage: 'youth', stageTitle: '열몇 살', ages: [13, 19] },
  { id: 'inn', title: '속 보이는 달', place: 'inn', trait: 'warmth', stage: 'twenties', stageTitle: '스무 살 무렵', ages: [20, 29] },
  { id: 'stairs', title: '자라는 산', place: 'stone_stairs', trait: 'endure', stage: 'thirties', stageTitle: '일하는 날들', ages: [30, 44] },
  { id: 'ferry', title: '되묻는 강', place: 'ferry', trait: 'steer', stage: 'midlife', stageTitle: '반쯤 건너온 날들', ages: [45, 59] },
  { id: 'flood', title: '서로 붙든 마을', place: 'flood_village', trait: 'together', stage: 'later', stageTitle: '나누며 지내는 날들', ages: [60, 74] },
  { id: 'starpass', title: '별이 돋는 들판', place: 'star_pass', trait: 'beyond', stage: 'last', stageTitle: '머리가 하얘진 날들', ages: [75, 120] },
]);

// 길의 길이. count는 행동으로 고르는 장면 수, recall은 회상에서 묻는 수(산 시기면 마지막 하나는 그 무렵의 큰일).
const everyRegion = (count, recall) => REGIONS.map((r) => ({ region: r.id, count, recall }));
export const PLANS = Object.freeze({
  full: everyRegion(3, 6), // 행동 21 + 회상 7편(35~42문)
  short: everyRegion(2, 2), // 행동 14 + 회상 7편(14문)
  // 지름길에 짧은 물음을 더한 깊은 길. 둘 다(고장마다 5+5, 모두 70), 네 글자 아래만, 기질과 성품만. 고른 까닭은 docs/persona-grains.md
  deep: everyRegion(2, 2).map((x) => ({ ...x, quick: { letters: 5, nature: 5 } })),
  deepLetters: everyRegion(2, 2).map((x) => ({ ...x, quick: { letters: 8 } })),
  deepNature: everyRegion(2, 2).map((x) => ({ ...x, quick: { nature: 8 } })),
  first: [{ region: 'market', count: 1, recall: 6 }, { region: 'bridge', count: 1, recall: 0 }, { region: 'inn', count: 1, recall: 0 }],
});
// 행동과 회상을 합칠 때의 비중. 말로 떠올린 답은 실제로 고른 행동보다 조금 가볍게 친다.
export const SOURCE_WEIGHTS = Object.freeze({ action: 1, recall: 0.7 });

export const ENDING = Object.freeze({ id: 'dawn', title: '이름이 적힌 문', stageTitle: '동틀 무렵', place: 'dawn_pass' });

// 걷는 이를 부르는 말. 마지막 문 앞에서 읽는 이름의 꼬리(fusion.js의 GAIT), 동물을 고르기 전의 별호(persona-cards.js, game/cast.js), 모자랄 때의 이름(game/story.js)이 모두 여기서 꺼내 쓴다.
export const TRAVELER = '여행자';
// 이름 카드의 머리말. 마지막 문 앞의 이름 카드(game/story.js의 dawn.name), 결과 머리와 공유 그림(game/result.js), 결과의 이름 카드(fusion.js)가 같은 말을 쓴다.
export const NAME_TITLE = '걷다 보니 생긴 이름';

// 보따리·소지품을 글로 부를 때 쓰는 이름
export const ITEM_NAMES = Object.freeze({
  lantern: '등불', box: '빗소리 상자', food: '떡', umbrella: '우산', letter: '젖은 편지',
  flute: '피리', rope: '밧줄', book: '이야기책', map: '지도', kite: '연', staff: '지팡이', tea: '찻잎', basket: '바구니', flower: '들꽃',
});

// ---- 짧게 쓰기 위한 도우미. 대상의 slot은 장면 안 물건·사람 자리에서 가져온다.
const who = (id, role, slot, pose = 'stand', look) => ({ id, role, slot, pose, ...(look && { look }) });
const thing = (id, kind, slot, look) => ({ id, kind, slot, ...(look && { look }) });
const act = (id, action, ref, hint, label, moment, caption, sets = {}) =>
  ({ id, action, ref, hint, label, moment, consequence: { caption, sets } });

function build(raw) {
  const { choices, ...scene } = raw;
  const region = REGIONS.find((r) => r.id === scene.region);
  const find = (ref) => {
    const [type, id] = ref.split(':');
    if (type === 'self') return { type, id: 'self', slot: id || 'center_near' };
    if (type === 'path') return { type, id: `path_${id}`, slot: id };
    const hit = (type === 'cast' ? scene.cast : scene.props).find((x) => x.id === id);
    if (!hit) throw new Error(`${scene.id}: ${ref} 대상이 없습니다`);
    return { type, id, slot: hit.slot };
  };
  return {
    ...scene,
    kind: 'choice',
    stage: region.stage,
    place: region.place,
    choices: choices.map(({ ref, ...c }) => ({ ...c, target: find(ref) })),
  };
}

/* part 'a'는 고장에 들어설 때, 'b'는 떠날 무렵. 한 고장에서 a와 b를 적어도 하나씩 만나 서로 다른 맥락을 다룬다.
   story: 확정한 줄거리의 장면 ①②를 옮긴 것.
   echoes: 앞 시기의 선택이 돌아오는 자막·사람·날씨. 먼저 맞는 하나만 쓴다.
   fixedWeather: 자막이 날씨를 말하므로 앞 선택의 날씨로 덮지 않는다. */
const RAW = [
  // ───────── 1. 나보다 큰 숲 · 어린 날 : 새로움
  {
    id: 'market_tent', region: 'market', part: 'a', story: 1, time: 'dusk', weather: 'clear',
    cast: [who('cook', 'merchant', 'right_far', 'wave', 'giant')],
    props: [thing('tent', 'gate', 'left_far', 'giant'), thing('soup', 'pot', 'right_near', 'giant'), thing('seat', 'bench', 'center_near')],
    caption: '익숙한 냄새다. 늘 먹던 버섯 수프가 나보다 큰 솥에서 끓는다. 옆의 속 빈 나무에서는 소리가 익는단다.',
    choices: [
      act('tent', 'walk', 'prop:tent', '소리 나무', '소리가 익는다는 나무 속에 들어가 본다', '어린 날 숲에서 소리가 익는 나무 속에 들어갔을', '가지마다 소리 열매가 달렸다. 덜 익은 것을 귀에 대 보니 아직 조용하다.', { flags: ['saw_tent'] }),
      act('soup', 'approach', 'prop:soup', '수프 솥', '늘 먹던 수프 솥 앞에 옆 손님과 나란히 앉는다', '어린 날 숲에서 수프 솥 앞에 끼어 앉았을', '아는 맛이다. 옆 손님이 디디면 생기는 다리 이야기를 해 준다. 수프는 식었다.', { flags: ['heard_bridge'] }),
      act('watch', 'wait', 'prop:seat', '빈 버섯', '버섯에 올라앉아 숲이 돌아가는 모양을 본다', '어린 날 숲 버섯에 앉아 오가는 이들을 바라보았을', '구경만 했는데 해가 다 졌다. 버섯에 내가 앉은 자국이 동그랗게 남았다.', { flags: ['watched_market'] }),
    ],
  },
  {
    id: 'market_lost', region: 'market', part: 'a', time: 'dusk', weather: 'clear',
    cast: [who('seller', 'merchant', 'center_far', 'stand', 'giant')],
    props: [thing('smell', 'pot', 'left_near', 'giant'), thing('alley', 'lantern', 'right_far', 'floating')],
    caption: '같이 온 어른을 놓쳤다. 사방이 나무만 한 풀이다. 아직은 안 울었다.',
    choices: [
      act('back', 'walk', 'prop:smell', '아는 냄새', '아까 맡은 수프 냄새를 되짚어 간다', '어린 날 숲에서 아는 냄새를 되짚어 갔을', '냄새 끝에 아는 신발이 있다. 안기자마자 울었다. 여태 참은 거다.', { flags: ['found_by_smell'] }),
      act('alley', 'walk', 'prop:alley', '뜬 등불', '떠다니는 등불을 따라 모르는 샛길로 가 본다', '어린 날 숲에서 떠다니는 등불을 따라갔을', '샛길 끝에서 누가 내 이름을 부른다. 돌아보니 이번에는 등불이 나를 따라온다.', { item: 'lantern', flags: ['floating_lamp'] }),
      act('ask', 'approach', 'cast:seller', '큰 열매지기', '가까운 어른의 소매를 잡고 말을 건다', '어린 날 숲에서 모르는 어른의 소매를 잡았을', '열매지기 곰이 나를 어깨에 태운다. 다 보인다. 조금 늦게 찾으러 와도 되겠다.', { flags: ['on_shoulders'] }),
    ],
  },
  {
    id: 'market_drum', region: 'market', part: 'a', time: 'dusk', weather: 'clear',
    cast: [who('player', 'musician', 'right_far', 'sit')],
    props: [thing('drum', 'drum', 'right_near', 'giant'), thing('seat', 'bench', 'left_far'), thing('dish', 'basket', 'left_near')],
    caption: '너구리 악사가 처음 듣는 가락을 켠다. 옆에는 나만 한 열매 북이 비어 있다.',
    choices: [
      act('play', 'pick', 'prop:drum', '열매 북', '열매 북 앞에 서서 처음 듣는 가락에 맞춰 친다', '어린 날 숲에서 키만 한 열매 북을 쳐 보았을', '틀렸는데 크게 쳤더니 다들 원래 그런 줄 안다. 악사만 알고 웃는다.', { flags: ['met_musician', 'played_drum'] }),
      act('listen', 'approach', 'prop:seat', '뒷자리', '뒷자리에 앉아 곡이 끝날 때까지 듣는다', '어린 날 숲 뒷자리에서 곡을 끝까지 들었을', '끝까지 들은 손님이 나뿐이다. 악사가 나한테만 고개를 끄덕인다.', { flags: ['met_musician', 'heard_song'] }),
      act('request', 'give', 'prop:dish', '도토리 바구니', '도토리를 놓고 자장가로 듣던 노래를 청한다', '어린 날 숲에서 잘 아는 자장가를 청했을', '아는 노래다! 신나게 따라 부르다가 2절에서 조용해졌다.', { flags: ['met_musician', 'old_song'] }),
    ],
  },
  {
    id: 'market_errands', region: 'market', part: 'a', time: 'dusk', weather: 'cloudy',
    cast: [who('seller', 'merchant', 'right_near', 'wave')],
    props: [thing('list', 'letter', 'left_near'), thing('alley', 'food', 'right_far', 'giant')],
    caption: '첫 심부름이다. 찾을 것은 셋. 샛길에서 처음 맡는 단내가 나고 열매지기 곰은 손짓한다.',
    choices: [
      act('order', 'pick', 'prop:list', '심부름 쪽지', '쪽지를 펴고 아는 나무부터 차례로 들른다', '첫 심부름에서 쪽지에 적힌 순서대로 들렀을', '셋 다 찾았다. 나무 이름마다 줄을 그었다. 쪽지는 접어서 도로 넣었다.', { flags: ['list_done'] }),
      act('smell', 'walk', 'prop:alley', '샛길 단내', '심부름은 잠시 두고 단내 나는 샛길로 들어간다', '첫 심부름에서 단내를 따라 샛길로 들어갔을', '꿀떡이 내 머리만 하다. 다 먹고 나니 심부름이 생각났다. 하나가 뭐였더라.', { item: 'food', flags: ['followed_smell'] }),
      act('ask', 'approach', 'cast:seller', '부르는 열매지기', '손짓하는 열매지기에게 무엇부터 찾을지 묻는다', '첫 심부름에서 무엇부터 찾을지 열매지기에게 물었을', '열매지기 곰이 순서를 적어 준다. 덤으로 밧줄도 한 타래 얹어 준다.', { item: 'rope', flags: ['asked_seller'] }),
    ],
  },
  {
    id: 'market_strange', region: 'market', part: 'b', story: 2, time: 'dusk', weather: 'clear',
    cast: [who('seller', 'merchant', 'right_far', 'sit')],
    props: [thing('odd', 'box', 'center_near', 'glowing'), thing('picture', 'letter', 'left_near')],
    caption: '작은 상자에서 빗소리가 난다. 설명서는 뜻 모를 그림 한 장이 전부다.',
    echoes: [{ when: { flags: ['saw_tent'] }, caption: '나무 속에서 본 열매처럼, 작은 상자에서 빗소리가 난다. 설명서는 뜻 모를 그림 한 장이 전부다.' }],
    choices: [
      act('handle', 'pick', 'prop:odd', '빗소리 상자', '상자를 들고 이음새와 무게를 직접 살핀다', '어린 날 숲에서 빗소리 나는 상자를 손으로 살펴보았을', '안 열린다. 돌려 봐도 안 열린다. 열매지기가 때가 되면 열린다며 그냥 가져가란다.', { item: 'box', flags: ['rain_box'] }),
      act('hear', 'approach', 'cast:seller', '열매지기', '열매지기에게 쓰임을 듣고 나서 살펴본다', '어린 날 숲에서 상자의 쓰임을 먼저 들었을', '비가 안 올 때 여는 상자란다. 듣고 나니 홈이 보인다. 아까는 왜 안 보였지.', { flags: ['heard_box'] }),
      act('guess', 'approach', 'prop:picture', '그림', '그림만 보고 어디에 쓸지 떠올려 본다', '어린 날 숲에서 그림만 보고 쓰임을 떠올렸을', '“구름 재우는 상자네!” 틀렸는데 열매지기가 받아 적는다. 그 이름이 더 낫단다.', { flags: ['named_box'] }),
    ],
  },
  {
    id: 'market_coin', region: 'market', part: 'b', time: 'dusk', weather: 'clear',
    cast: [], props: [thing('moon', 'food', 'left_near', 'glowing'), thing('taffy', 'basket', 'right_far'), thing('purse', 'bag', 'right_near')],
    caption: '도토리가 딱 하나다. 달빛 사탕은 처음 보고, 꿀사탕은 맛있는 걸 안다.',
    choices: [
      act('moon', 'pick', 'prop:moon', '달빛 사탕', '맛을 모르는 달빛 사탕을 산다', '어린 날 도토리 하나로 달빛 사탕을 샀을', '혀끝이 환해졌다. 맛있느냐고 물으면 대답을 못 하겠다. 맛없다는 뜻은 아니다.', { flags: ['moon_candy'] }),
      act('taffy', 'pick', 'prop:taffy', '아는 꿀사탕', '맛있는 줄 아는 꿀사탕을 산다', '어린 날 도토리 하나로 늘 먹던 꿀사탕을 샀을', '역시 이 맛이다. 이에 붙어서 집에 갈 때까지 말을 못 했다.', { flags: ['old_taffy'] }),
      act('save', 'wait', 'prop:purse', '주머니', '오늘은 넣어 두고 무엇에 쓸지 정해 둔다', '어린 날 도토리를 쓰지 않고 넣어 두었을', '쓸 날을 정하고 주머니에 넣었다. 도토리 든 자리만 동그랗게 도드라졌다.', { flags: ['saved_coin'] }),
    ],
  },
  {
    id: 'market_broken', region: 'market', part: 'b', time: 'dusk', weather: 'clear',
    cast: [who('kid', 'child', 'right_near', 'stand'), who('owner', 'merchant', 'center_far', 'stand', 'giant')],
    props: [thing('jar', 'pot', 'left_near', 'glowing')],
    caption: '옆집 아이가 소리 열매를 떨어뜨려 깼다. 열매지기가 묻는데, 아이는 떨고 틈에서는 소리가 샌다.',
    choices: [
      act('tell', 'approach', 'cast:owner', '열매지기', '본 대로 말하고 어떻게 갚을지 묻는다', '어린 날 깨진 열매 앞에서 본 대로 말했을', '나무 밑을 쓸면 된단다. 아이랑 둘이 쓸었더니 금방 훤해졌다.', { flags: ['kid_met', 'told_truth'] }),
      act('hand', 'approach', 'cast:kid', '옆집 아이', '떨고 있는 아이의 손부터 잡는다', '어린 날 열매를 깬 아이의 손부터 잡았을', '손이 얼음장이다. 같이 고개를 숙였다. 잡은 손이 조금씩 녹았다.', { flags: ['kid_met', 'held_hand'] }),
      act('sound', 'approach', 'prop:jar', '새는 소리', '깨진 틈에서 새어 나오는 처음 듣는 소리를 따라간다', '어린 날 깨진 열매에서 나온 소리를 따라갔을', '파도 소리였다. 혼내던 어른도 혼나던 아이도 한참 같이 들었다.', { flags: ['kid_met', 'heard_sea'] }),
    ],
  },
  {
    id: 'market_price', region: 'market', part: 'b', time: 'dusk', weather: 'clear',
    cast: [who('seller', 'merchant', 'left_far', 'stand', 'giant')],
    props: [thing('sweet', 'lantern', 'right_near', 'glowing'), thing('stall', 'table', 'right_far')],
    caption: '밤톨만 한 등불을 팔고 있다. 앞 아이한테 부른 값이랑 내 값이 다르다.',
    choices: [
      act('fair', 'pick', 'prop:sweet', '작은 등불', '등불을 들고 앞 아이와 같은 값으로 해 달라고 한다', '어린 날 숲에서 앞 아이와 같은 값으로 해 달라고 했을', '“앞 친구랑 같은 값이요.” 목소리가 떨렸다. 열매지기가 등불을 내 쪽으로 밀어 준다.', { item: 'lantern', flags: ['fair_price'] }),
      act('reason', 'approach', 'cast:seller', '큰 열매지기', '지쳐 보이는 열매지기에게 오늘 하루가 힘들었는지 묻는다', '어린 날 숲에서 지친 열매지기의 하루를 먼저 물었을', '아침에 등불을 다 깼단다. 이야기가 끝날 즈음 열매지기 얼굴이 조금 펴졌다.', { flags: ['heard_seller'] }),
      act('other', 'leave', 'prop:stall', '옆 나무', '값은 접어 두고 옆 나무의 별난 것을 보러 간다', '어린 날 숲에서 흥정을 접고 별난 것을 보러 갔을', '저 혼자 움직이는 등이 있다. 졸졸 따라다니다 값은 까맣게 잊었다.', { flags: ['fish_lamp'] }),
    ],
  },

  // ───────── 2. 아직 없는 다리 · 열몇 살 : 앞이 안 보일 때
  {
    id: 'bridge_step', region: 'bridge', part: 'a', story: 1, time: 'night', weather: 'mist', fixedWeather: true,
    cast: [], props: [thing('sign', 'signpost', 'left_near'), thing('bell', 'bell', 'right_near')],
    caption: '발밑은 보랏빛 안개고 그 아래는 안 보인다. 발을 디뎌야 빛나는 발판이 생긴다. 순서가 반대인 것 같다.',
    echoes: [{ when: { flags: ['heard_bridge'] }, caption: '숲에서 들은 그 다리다. 디뎌야 그때 발판이 생긴다. 발밑은 안개라 아무것도 안 보인다.' }],
    choices: [
      act('cross', 'walk', 'path:center_far', '생기는 발판', '발판이 단단한지 발로 눌러 보며 건넌다', '아직 없는 다리에서 새로 생긴 발판을 눌러 보며 건넜을', '눌러 보고 딛고, 눌러 보고 딛고. 열두 번째가 삐걱했다. 나만 들었기를.', { flags: ['crossed_mist'] }),
      act('around', 'approach', 'prop:sign', '돌아가는 길', '이정표에서 돌아가는 길을 먼저 확인한다', '아직 없는 다리 앞에서 돌아가는 길부터 확인했을', '멀지만 바위를 딛고 도는 길이 있다. 안 쓰더라도 알고 있으니 다리가 덜 떨린다.', { flags: ['knew_detour'] }),
      act('call', 'pick', 'prop:bell', '다리 종', '종을 울려 먼저 건넌 이에게 건너도 되는지 묻는다', '아직 없는 다리에서 먼저 건넌 이에게 물었을', '건너편에서 등불이 두 번 흔들린다. 와도 된다는 뜻이겠지. 아니면 어쩌지.', { flags: ['answered_bell'] }),
    ],
  },
  {
    id: 'bridge_dare', region: 'bridge', part: 'a', time: 'night', weather: 'mist',
    cast: [who('peer', 'friend', 'left_far', 'wave')],
    props: [thing('rope', 'rope', 'left_near'), thing('stones', 'stone_pile', 'right_near')],
    caption: '건너편 바위섬에서 또래들이 빨리 오란다. 가운데 발판이 하나 없다. 쟤들은 어떻게 갔지?',
    echoes: [{ when: { flags: ['kid_met'] }, caption: '소리 열매를 깼던 옆집 아이가 훌쩍 자라 또래들과 “빨리 와!” 한다. 가운데 발판이 하나 없다.' }],
    choices: [
      act('jump', 'walk', 'path:center_far', '빈틈', '부르는 쪽으로 빈틈을 그대로 건너뛴다', '열몇 살, 빈틈을 그대로 건너뛰었을', '뛰고 나서 무서웠다. 다들 환호하길래 나도 같이 환호했다.', { flags: ['jumped_gap'] }),
      act('tie', 'pick', 'prop:rope', '밧줄', '밧줄을 난간처럼 묶어 두고 건넌다', '열몇 살, 건너기 전에 밧줄부터 묶었을', '“언제 와?”를 네 번 들었다. 다 묶고 나니 다들 내 줄을 잡고 건너온다.', { item: 'rope', flags: ['tied_bridge'] }),
      act('own', 'walk', 'prop:stones', '옆 돌길', '손만 흔들어 주고 옆의 돌길로 혼자 건넌다', '열몇 살, 무리와 떨어져 돌길로 건넜을', '조금 신경 쓰여서 돌아봤다. 아무도 안 놀린다. 그새 딴 얘기 중이다.', { flags: ['own_way'] }),
    ],
  },
  {
    id: 'bridge_ox', region: 'bridge', part: 'a', time: 'night', weather: 'mist',
    cast: [who('drover', 'traveler', 'center_far', 'stand'), who('ox', 'ox', 'left_far', 'stand', 'giant')],
    props: [thing('seat', 'bench', 'right_near')],
    caption: '좁은 다리에서 산만 한 안개소를 만났다. 소가 제 그림자에 놀라 얼었다. 나도 얼었다.',
    choices: [
      act('talk', 'approach', 'cast:drover', '소 주인', '소 주인과 이야기하며 지나갈 차례를 맞춘다', '아직 없는 다리에서 소 주인과 말을 맞췄을', '소 이름은 보름이란다. 보름이 자랑을 다 듣고 나니 길이 나 있었다.', { flags: ['met_ox'] }),
      act('lead', 'approach', 'cast:ox', '큰 소', '소 옆으로 바짝 붙어 목을 쓸며 함께 지난다', '아직 없는 다리에서 놀란 소 곁으로 바짝 붙었을', '목을 쓸어 주며 함께 걸었다. 누가 누구를 달래는 건지는 모르겠다.', { flags: ['met_ox', 'calmed_ox'] }),
      act('back', 'walk', 'prop:seat', '다리 어귀', '넓은 어귀로 물러나 다 지나갈 때까지 기다린다', '아직 없는 다리에서 어귀로 물러나 기다렸을', '소가 지나간다. 눈이 마주쳤다. 서로 못 본 걸로 했다.', { flags: ['met_ox'] }),
    ],
  },
  {
    id: 'bridge_fog', region: 'bridge', part: 'b', story: 2, time: 'night', weather: 'mist', fixedWeather: true,
    cast: [], props: [thing('seat', 'bench', 'left_near'), thing('lamp', 'lantern', 'right_near', 'glowing')],
    caption: '안개가 발밑 한 칸만 남기고 다 가져갔다. 한 치 앞도 안 보인다더니 진짜 한 칸이다.',
    echoes: [{ when: { flags: ['floating_lamp'] }, caption: '안개가 짙어지자 어릴 적 따라간 그 등불이 난간에 떠 있다. 그래 봐야 발밑 한 칸이다.' }],
    choices: [
      act('wait', 'wait', 'prop:seat', '난간 자리', '난간에 기대앉아 안개가 옅어지기를 기다린다', '짙은 안개 속에서 옅어질 때를 기다렸을', '한참 뒤 안개가 걷혔다. 가만히 있었을 뿐인데 뭔가 해낸 기분이다.', { weather: 'clear', flags: ['waited_fog'] }),
      act('slow', 'walk', 'path:center_far', '아는 발판', '확인한 발판만 디디며 천천히 나아간다', '짙은 안개 속을 한 걸음씩 나아갔을', '쉰두 걸음 만에 땅이다. 쉰한 걸음째에 그만둘까 했다.', { flags: ['counted_steps'] }),
      act('light', 'pick', 'prop:lamp', '난간 등불', '등불을 들고 난간에 새겨진 표시를 읽는다', '짙은 안개 속에서 난간의 표시를 읽었을', '먼저 간 이들이 열 걸음마다 금을 새겨 두었다. 다들 무서웠나 보다. 나도 하나 새겼다.', { flags: ['carved_mark'] }),
    ],
  },
  {
    id: 'bridge_voice', region: 'bridge', part: 'b', time: 'night', weather: 'mist', fixedWeather: true,
    cast: [], props: [thing('prints', 'stone_pile', 'right_near'), thing('voice', 'mirror', 'left_far', 'floating')],
    caption: '안개 너머에서 어른이 된 내 목소리가 들린다. 바닥에는 젖은 발자국이 있다.',
    choices: [
      act('prints', 'approach', 'prop:prints', '발자국', '발자국의 크기와 방향을 살핀다', '아직 없는 다리에서 발자국의 방향을 살폈을', '내 것보다 한 뼘은 크다. 아직 더 크기는 크는구나. 일단 안심이다.', { flags: ['read_prints'] }),
      act('voice', 'walk', 'prop:voice', '나의 목소리', '무슨 일을 하는 나일지 떠올리며 목소리 쪽으로 간다', '아직 없는 다리에서 어른이 된 내 목소리를 따라갔을', '저쪽에서 모르는 노래를 흥얼거린다. 따라 불렀더니 박자를 늦춰 준다.', { flags: ['future_voice'] }),
      act('still', 'wait', 'self:center_near', '제자리', '멈춰 서서 한 번 더 들리기를 기다린다', '아직 없는 다리에 멈춰 목소리가 다시 들리기를 기다렸을', '“천천히 와도 돼.” 어른이 된 나는 말이 좀 통한다.', { flags: ['heard_twice'] }),
    ],
  },
  {
    id: 'bridge_dog', region: 'bridge', part: 'b', time: 'night', weather: 'mist',
    cast: [who('dog', 'dog', 'center_far', 'sit')],
    props: [thing('rope', 'rope', 'right_near'), thing('bell', 'bell', 'left_near')],
    caption: '강아지 줄이 난간 밖 바위에 걸렸다. 낑낑대다가 나를 보고 딱 멈춘다. 이제 내 일이 됐다.',
    choices: [
      act('untie', 'pick', 'prop:rope', '걸린 줄', '난간 밖으로 몸을 내밀어 꼬인 줄을 푼다', '아직 없는 다리에서 난간 밖으로 손을 뻗어 강아지의 줄을 풀었을', '난간에 배를 걸치고 겨우 풀었다. 강아지가 저만치 앞에서 “안 와?” 하는 얼굴로 본다.', { companion: 'dog', flags: ['helped_dog'] }),
      act('soothe', 'approach', 'cast:dog', '강아지', '강아지 옆에 앉아 떨림이 가라앉기를 기다린다', '아직 없는 다리에서 겁먹은 강아지 옆에 먼저 앉았을', '옆에 앉으니 안 떤다. 줄도 느슨해졌다. 꼬리가 바닥을 톡톡 친다.', { companion: 'dog', flags: ['helped_dog'] }),
      act('ring', 'pick', 'prop:bell', '다리 종', '종을 울려 가까이 있는 이들과 함께 푼다', '아직 없는 다리에서 강아지를 구하려 종을 울렸을', '둘이 뛰어왔다. 셋이 하니 금방이다. 강아지가 셋을 번갈아 본다.', { flags: ['helped_dog'] }),
    ],
  },
  {
    id: 'bridge_split', region: 'bridge', part: 'b', time: 'night', weather: 'mist',
    cast: [who('peer', 'friend', 'right_far', 'walk')],
    props: [thing('sign', 'signpost', 'left_far'), thing('scale', 'book', 'right_near')],
    caption: '다리가 갈라진다. 어른들은 저쪽이란다. 말은 안 했지만 눈은 이쪽으로 간다.',
    echoes: [{ when: { flags: ['r_alley'] }, caption: '어릴 때 들어간 그 골목처럼 다리가 갈라진다. 어른들은 저쪽이란다. 눈은 이쪽으로 간다.' }],
    choices: [
      act('told', 'walk', 'prop:sign', '이정표 쪽', '먼저 살아 본 어른들이 가리킨 쪽으로 간다', '열몇 살 갈림길에서 어른들이 가리킨 쪽으로 갔을', '발판이 고르다. 재미없을 줄 알았는데 콧노래가 나온다.', { flags: ['told_road'] }),
      act('drawn', 'walk', 'path:center_near', '끌리는 길', '어디로 가는지 몰라도 눈이 가는 쪽으로 간다', '열몇 살 갈림길에서 눈이 가는 쪽으로 갔을', '발판이 발보다 늦게 생긴다. 무서운데 웃음이 난다.', { flags: ['drawn_road'] }),
      act('weigh', 'pick', 'prop:scale', '빈 공책', '갈래마다 얻을 것과 잃을 것을 적어 견준다', '열몇 살 갈림길에서 얻을 것과 잃을 것을 적었을', '두 쪽을 빼곡히 채웠다. 정하고 보니 처음부터 가고 싶던 쪽이다.', { flags: ['weighed_road'] }),
      act('friend', 'approach', 'cast:peer', '친구', '혼자 가기 겁난다는 친구가 가는 쪽으로 함께 간다', '열몇 살 갈림길에서 겁난다는 친구와 함께 갔을', '“너 때문에 가는 거다?” 사실 나도 혼자 가기 무서웠다.', { flags: ['friend_road'] }),
    ],
  },

  // ───────── 3. 속 보이는 달 · 스무 살 무렵 : 사람의 기색
  {
    id: 'inn_silent', region: 'inn', part: 'a', story: 1, time: 'night', weather: 'clear',
    cast: [who('guest', 'traveler', 'right_far', 'sit')],
    props: [thing('tea', 'tea', 'right_near'), thing('supper', 'food', 'left_near')],
    caption: '달 속 찻방이다. 여기서는 그림자가 속마음을 먼저 보인다. 맞은편 손님은 조용한데 그림자가 한숨을 쉰다.',
    choices: [
      act('talk', 'approach', 'cast:guest', '그 손님', '맞은편에 앉아 어디서 오는 길인지 말을 건넨다', '속 보이는 달에서 말 없는 손님에게 말을 건넸을', '“어디서 오세요?” 다음 말은 준비를 안 했다. 다행히 저쪽이 할 말이 많았다.', { companion: 'traveler', flags: ['met_guest'] }),
      act('beside', 'give', 'prop:tea', '찻잔', '차를 한 잔 놓고 곁에 말없이 앉아 있다', '속 보이는 달에서 말 없는 손님 곁에 조용히 앉았을', '한마디도 안 했다. 그런데 일어설 때 제일 친해진 기분이다.', { flags: ['met_guest', 'quiet_tea'] }),
      act('room', 'approach', 'prop:supper', '내 밥상', '혼자 있고 싶은가 보다 하고 내 상에서 밥을 먹는다', '속 보이는 달에서 손님을 그대로 두고 내 밥을 먹었을', '조용히 밥을 먹었다. 신경 쓰여서 맛은 모르겠다. 나갈 때 그림자가 손을 흔든다.', { flags: ['met_guest', 'left_alone'] }),
    ],
  },
  {
    id: 'inn_bill', region: 'inn', part: 'a', time: 'night', weather: 'clear',
    cast: [who('guest', 'traveler', 'right_near', 'sit'), who('host', 'merchant', 'center_far', 'stand')],
    props: [thing('purse', 'bag', 'left_near')],
    caption: '처음 일해서 돈을 번 날이다. 옆 손님이 주머니를 뒤지고 또 뒤진다. 밥값이 모자란 눈치다.',
    echoes: [{ when: { flags: ['on_shoulders'] }, caption: '처음 일해서 돈을 번 날이다. 목말을 태워 준 열매지기가 옆에서 주머니를 뒤진다. 밥값이 모자란 눈치다.', cast: [{ id: 'guest', role: 'merchant' }] }],
    choices: [
      act('terms', 'approach', 'cast:host', '달집 주인', '얼마가 모자란지 헤아려 갚을 방법을 내놓는다', '속 보이는 달에서 모자란 밥값을 갚을 방법을 내놓았을', '설거지 한 판으로 정리됐다. 셈만 해 주려 했는데 나도 그릇을 닦고 있다.', { flags: ['settled_bill'] }),
      act('sit', 'approach', 'cast:guest', '손님', '손님의 굳은 얼굴을 보고 옆에 가 앉는다', '속 보이는 달에서 얼굴이 굳은 손님 옆에 앉았을', '“저도 지난번에 그랬어요.” 거짓말이었는데 손님이 웃었다. 차가 한 잔 더 왔다.', { flags: ['sat_guest'] }),
      act('pay', 'give', 'prop:purse', '내 주머니', '아무 말 없이 모자란 몫을 상 밑에 놓아둔다', '속 보이는 달에서 모자란 밥값을 말없이 놓아두었을', '아무도 모르게 했다. 그런데 그림자들이 전부 나를 본다. 괜히 속 보이는 달이 아니다.', { flags: ['paid_quietly'] }),
    ],
  },
  {
    id: 'inn_book', region: 'inn', part: 'a', time: 'night', weather: 'wind',
    cast: [who('host', 'merchant', 'right_far', 'sit')],
    props: [thing('book', 'book', 'left_far', 'glowing'), thing('fire', 'fire', 'center_near')],
    caption: '밤마다 글이 바뀌는 사랑 이야기책이다. 끝 장이 비었고, 달집 주인이 그 자리를 쓰다듬는다.',
    echoes: [{ when: { flags: ['r_diary'] }, caption: '잠 안 오던 밤의 내 공책을 닮은 사랑 이야기책이다. 끝 장이 비었고, 달집 주인이 그 자리를 쓰다듬는다.' }],
    choices: [
      act('clues', 'pick', 'prop:book', '이야기책', '앞 장으로 돌아가 결말의 단서를 모은다', '속 보이는 달에서 이야기책의 단서를 모았을', '앞 장에 신발 이야기가 있었다. 사랑 이야기를 범인 찾듯이 읽었다.', { flags: ['found_clues'] }),
      act('invent', 'approach', 'prop:fire', '화롯불', '불을 보며 있을 법한 결말을 지어 본다', '속 보이는 달의 화롯불 앞에서 결말을 지어 보았을', '결말이 셋이나 나왔다. 셋 다 둘이 잘된다. 나도 모르게 그렇게 됐다.', { flags: ['wrote_ending'] }),
      act('host', 'approach', 'cast:host', '달집 주인', '주인의 손길을 보고 책에 얽힌 사연을 묻는다', '속 보이는 달에서 책을 쓰다듬는 주인의 사연을 물었을', '함께 읽던 이가 있었단다. 책은 덮고 그 이야기를 들었다.', { flags: ['heard_host'] }),
    ],
  },
  {
    id: 'inn_farewell', region: 'inn', part: 'b', story: 2, time: 'night', weather: 'clear',
    cast: [who('dear', 'friend', 'left_far', 'wave')],
    props: [thing('gift', 'food', 'left_near'), thing('note', 'letter', 'right_near')],
    caption: '좋아하던 이와 헤어지는 밤이다. 나가는 문이 서로 다르다. 할 말은 많은데 둘 다 날씨 이야기만 한다.',
    choices: [
      act('long', 'approach', 'cast:dear', '그이', '떠날 시간을 넘기며 길게 인사를 나눈다', '좋아하던 이와 헤어지며 길게 인사를 나눴을', '“이제 진짜 갈게.” 그러고도 한참 서 있었다. 찻물이 다 식었다.', { flags: ['parted_dear', 'long_bye'] }),
      act('short', 'give', 'prop:gift', '작은 꾸러미', '작은 꾸러미를 건네고 짧게 마음을 전한다', '좋아하던 이와 헤어지며 짧게 마음을 전했을', '“고마웠어.” 연습한 말은 길었는데 나온 말은 그것뿐이었다.', { flags: ['parted_dear', 'short_bye'] }),
      act('note', 'give', 'prop:note', '빈 종이', '몇 줄 적어 자리에 두고 조용히 나선다', '좋아하던 이와 헤어지며 글 몇 줄을 남겼을', '문을 닫는데 뒤에서 종이 펴는 소리가 난다. 조금 천천히 걸었다.', { flags: ['parted_dear', 'left_note'] }),
      act('go', 'leave', 'path:right_far', '밤길', '손만 들어 보이고 정한 시간에 길을 나선다', '좋아하던 이와 헤어지는 밤, 정한 시간에 길을 나섰을', '뒤돌아보지 않았다. 내 그림자가 대신 한 번 돌아봤다.', { flags: ['parted_dear', 'left_on_time'] }),
    ],
  },
  {
    id: 'inn_call', region: 'inn', part: 'b', time: 'night', weather: 'clear',
    cast: [who('host', 'merchant', 'left_far', 'wave')],
    props: [thing('bag', 'bag', 'right_near'), thing('bench', 'bench', 'left_near')],
    caption: '내 방을 얻어 나가기 전날이다. 짐은 산더미인데 창밖에서 누가 “나와 봐!” 한다.',
    echoes: [{ when: { companions: ['traveler'] }, caption: '내 방을 얻어 나가기 전날이다. 짐은 산더미인데 창밖에서 길동무가 “나와 봐!” 한다.', cast: [{ id: 'host', role: 'traveler' }] }],
    choices: [
      act('pack', 'pick', 'prop:bag', '펼친 짐', '짐을 다 싸 놓고 나서 나가 본다', '집을 떠나기 전날 부르는 소리에도 짐부터 쌌을', '“금방 나가!” 하고 짐을 다 쌌다. 나가니 창마다 불이 꺼지는 중이다.', { flags: ['packed_first'] }),
      act('out', 'approach', 'cast:host', '부르는 이', '들뜬 목소리에 짐을 두고 바로 나간다', '집을 떠나기 전날 짐을 두고 부르는 소리에 나갔을', '창마다 불이 한꺼번에 켜진다. 그거 보라고 부른 거다. 짐은 밤에 싸면 되는데 이미 밤이다.', { flags: ['saw_moon'] }),
      act('lie', 'wait', 'prop:bench', '그물침대', '손만 흔들어 주고 그물침대에 조금 더 눕는다', '집을 떠나기 전날 그물침대에 조금 더 누워 있었을', '누워서 손만 흔들었다. 조금 있다 일어날 거다. 이 말을 세 번 했다.', { flags: ['napped'] }),
    ],
  },
  {
    id: 'inn_umbrella', region: 'inn', part: 'b', time: 'night', weather: 'rain', fixedWeather: true,
    cast: [who('stranger', 'friend', 'left_far', 'stand')],
    props: [thing('umbrella', 'umbrella', 'left_near')],
    caption: '비가 거꾸로 올라간다. 지붕 밑에 둘, 우산은 하나. 서로 “먼저 쓰세요”만 네 번째다.',
    echoes: [{ when: { flags: ['kid_met'] }, caption: '지붕 밑에서 옆집 살던 아이를 다시 만났다. 둘 다 어른이 됐는데 우산은 하나다.' }],
    choices: [
      act('give', 'give', 'prop:umbrella', '우산', '젖은 어깨를 보고 우산을 건넨다', '비 오는 지붕 밑에서 우산을 건넸을', '“저는 가까워요” 하고 건넸다. 하나도 안 가깝다.', { flags: ['gave_umbrella'] }),
      act('compare', 'approach', 'cast:stranger', '옆 손님', '누가 더 멀리 가는지 비교해 우산을 쓸 쪽을 정한다', '비 오는 지붕 밑에서 갈 길을 비교해 보았을', '더 먼 쪽이 우산을 들었다. 공평해서 둘 다 할 말이 없다.', { flags: ['gave_umbrella'] }),
      act('wait', 'wait', 'self:right_near', '지붕 밑', '지붕 밑에 서서 말없이 비가 가늘어지기를 기다린다', '비 오는 지붕 밑에서 말없이 비를 보고 있었을', '말없이 비만 봤다. 어색할 줄 알았는데 비가 가늘어지니 아쉽다.', { item: 'umbrella', weather: 'cloudy', flags: ['waited_rain'] }),
    ],
  },

  // ───────── 4. 자라는 산 · 일하는 날들 : 먼 길을 가는 법
  {
    id: 'stairs_pace', region: 'stairs', part: 'a', story: 1, time: 'night', weather: 'clear',
    cast: [], props: [thing('seat', 'bench', 'left_near'), thing('sign', 'signpost', 'right_near')],
    caption: '거북이 산을 지고 걷는다. 오르는 사이에 산이 자라 계단이 한 칸씩 늘어난다. 거북은 모르는 눈치다.',
    echoes: [{ when: { companions: ['dog'] }, caption: '거북이 산을 지고 걷는다. 오르는 사이에 산도 자란다. 다리에서 만난 강아지는 저만치 위다.' }],
    choices: [
      act('steady', 'walk', 'path:center_far', '산 계단', '한 칸씩 같은 걸음으로 오른다', '자라는 산을 같은 걸음으로 올랐을', '“한 칸만 더.” 이 말로 여기까지 왔다. 거북도 내 박자로 걷는다.', { flags: ['steady_climb'] }),
      act('rest', 'wait', 'prop:seat', '쉼터', '숨이 편해질 때까지 쉬었다가 오른다', '자라는 산 쉼터에서 숨을 고르고 올랐을', '쉬었는데 올라와 있다. 앉은 자리가 그새 자랐다. 이런 일자리가 있으면 좋겠다.', { flags: ['rested_climb'] }),
      act('count', 'approach', 'prop:sign', '계단 표지', '남은 계단을 헤아려 쉴 곳을 미리 정한다', '자라는 산에서 쉴 곳을 미리 정했을', '백 칸마다 쉴 자리를 찍어 두었다. 아흔 칸부터 앉을 데를 보고 있다.', { flags: ['planned_climb'] }),
    ],
  },
  {
    id: 'stairs_load', region: 'stairs', part: 'a', time: 'night', weather: 'wind',
    cast: [who('mate', 'friend', 'right_near', 'sit')],
    props: [thing('load', 'bag', 'left_near', 'giant'), thing('lamp', 'lantern', 'center_far')],
    caption: '등짐이 해마다 불어난다. 누가 넣는지 모르겠다. 뒤에서 친구가 숨을 고른다.',
    echoes: [{ when: { flags: ['r_cover'] }, caption: '모둠 몫을 혼자 해 두던 그 밤처럼 등짐이 또 불었다. 뒤에서 친구가 숨을 고른다.' }, { when: { flags: ['friend_road'] }, caption: '등짐이 해마다 불어난다. 열몇 살에 함께 걷던 친구도 뒤에서 숨을 고른다.' }],
    choices: [
      act('sort', 'pick', 'prop:load', '불어난 짐', '짐이 왜 무거운지 풀어 보고 덜어 낼 것을 가린다', '자라는 산에서 짐이 무거운 까닭부터 살폈을', '풀어 보니 절반이 남의 걱정이다. 언제 받아 왔지. 임자별로 묶어 돌려줬다.', { flags: ['sorted_load'] }),
      act('match', 'approach', 'cast:mate', '지친 친구', '친구의 얼굴을 보고 걸음을 늦춰 나란히 간다', '자라는 산에서 지친 친구와 걸음을 맞췄을', '“나 안 힘든데?” 한다. 둘 다 힘든 얼굴이라 계단참에서 같이 웃었다.', { companion: 'friend', flags: ['matched_pace'] }),
      act('ahead', 'walk', 'prop:lamp', '위쪽 등불', '먼저 끝까지 올라가 말없이 등불을 걸어 둔다', '자라는 산에서 먼저 올라가 등불을 걸어 두었을', '말없이 올라가 등불을 걸었다. 아래에서 발소리가 빨라진다. 봤나 보다.', { flags: ['lamp_above'] }),
    ],
  },
  {
    id: 'stairs_side', region: 'stairs', part: 'a', time: 'night', weather: 'cloudy',
    cast: [], props: [thing('cloud', 'mirror', 'center_near', 'floating')],
    caption: '반쯤 올랐는데 옆으로 구름 샛길이 났다. 하던 일을 바꿀 수 있단다.',
    echoes: [
      { when: { flags: ['drawn_road'] }, caption: '열몇 살에 눈이 가던 그 길이 구름 샛길로 또 났다. 하던 일을 바꿀 수 있단다. 계단은 반이 남았다.' },
      { when: { flags: ['told_road'] }, caption: '어른들이 가리킨 길로 여기까지 왔다. 반쯤 오르니 구름 샛길이 났다. 하던 일을 바꿀 수 있단다.' },
    ],
    choices: [
      act('stay', 'walk', 'path:right_far', '오르던 계단', '발에 익은 계단을 계속 오른다', '자라는 산에서 샛길을 두고 오르던 길을 이었을', '발이 계단 높이를 외웠다. 눈 감고도 간다. 졸면서도 가 봤다.', { flags: ['stayed_course'] }),
      act('cloud', 'walk', 'path:left_far', '구름 샛길', '구름 샛길로 걸음을 옮긴다', '자라는 산에서 구름 샛길로 옮겨 갔을', '첫발이 푹 꺼졌다. 걷는 법부터 다시 배운다. 큰일 났는데 재미있다.', { flags: ['changed_course'] }),
      act('picture', 'wait', 'prop:cloud', '비친 구름', '구름에 비친 두 길의 끝을 그려 본다', '자라는 산에서 두 길의 끝을 먼저 그려 보았을', '구름 속에 내가 둘이다. 둘 다 자기가 잘 골랐다고 한다.', { flags: ['pictured_ends'] }),
    ],
  },
  {
    id: 'stairs_cairn', region: 'stairs', part: 'b', story: 2, time: 'night', weather: 'clear',
    cast: [], props: [thing('cairn', 'stone_pile', 'right_far', 'floating'), thing('stones', 'basket', 'left_near'), thing('flower', 'flower', 'center_near')],
    caption: '쌓다 만 돌탑이 있다. 누가 하다 말았는지 모른다. 돌이 아직 조금 따뜻하다.',
    choices: [
      act('stack', 'pick', 'prop:cairn', '돌탑', '빈틈에 맞는 돌을 골라 몇 층 더 쌓는다', '자라는 산의 돌탑에 맞는 돌을 더 올렸을', '딱 맞는 돌을 찾았다. 아무도 안 봤는데 혼자 두 번 끄덕였다.', { flags: ['raised_cairn'] }),
      act('gather', 'pick', 'prop:stones', '돌 바구니', '돌아올 이를 위해 쓸 만한 돌을 곁에 모아 둔다', '자라는 산에서 돌아올 이를 위해 돌을 모아 두었을', '크기대로 줄을 세웠다. 다음에 올 이는 원래 이런 줄 알겠지.', { flags: ['left_stones'] }),
      act('flower', 'give', 'prop:flower', '들꽃', '다 쌓였을 때의 모습을 떠올리며 꽃을 얹는다', '자라는 산에서 다 쌓인 돌탑을 그려 보며 꽃을 얹었을', '아직 반인데 꽃부터 올렸다. 기분으로는 다 쌓았다.', { flags: ['flowered_cairn'] }),
    ],
  },
  {
    // 끝이 안 나는 일을 맡은 장면. 일은 계단 쓸기다(등불 켜기에서 바꿨다. 장면 id·답 id·표시 이름·점수는 옛 그대로 둔다). 계단의 등불은 배경으로만 남는다.
    // 빗자루와 잎 모형이 아직 없어 쓸어 담는 바구니를 세워 둔다. 모형이 생기면 props의 kind만 바꾼다.
    id: 'stairs_lamps', region: 'stairs', part: 'b', time: 'night', weather: 'clear',
    cast: [who('keeper', 'craftsman', 'right_far', 'work')],
    props: [thing('leaves', 'basket', 'left_near'), thing('seat', 'bench', 'center_near')],
    caption: '계단 쓰는 일을 맡았다. 산이 자라서, 한 칸을 쓸면 윗칸에 잎이 또 내려앉는다.',
    choices: [
      act('all', 'pick', 'prop:leaves', '잎 바구니', '눈에 보이는 잎은 오늘 다 쓸어 낸다', '자라는 산에서 보이는 잎을 다 쓸었을', '끝까지 쓸었다. 뒤돌아보니 계단이 한 줄로 훤하다. 잎 하나가 그 위로 또 날아든다.', { flags: ['lit_all'] }),
      act('share', 'approach', 'cast:keeper', '계단지기', '다른 계단지기를 불러 칸을 나눠 쓸어 낸다', '자라는 산에서 계단지기와 칸을 나눴을', '위에서 한 칸, 아래에서 한 칸. 가운데서 만났다. 반만 했는데 다 한 기분이다.', { flags: ['shared_lamps'] }),
      act('mark', 'wait', 'prop:seat', '계단참', '오늘 몫을 정해 쓸고 내일 쓸 자리를 표시해 둔다', '자라는 산에서 오늘 쓸어 낼 몫을 정해 두었을', '남은 데에 동그라미를 치고 오늘은 여기서 접었다. 잎은 어디 안 간다. 확인했다.', { flags: ['marked_lamps'] }),
    ],
  },
  {
    id: 'stairs_house', region: 'stairs', part: 'b', time: 'night', weather: 'clear',
    cast: [], props: [thing('door', 'gate', 'left_far', 'glowing'), thing('sill', 'letter', 'right_near')],
    caption: '계단참에 우리 집이 걸어서 따라 올라왔다. 할 일은 남았는데 안에서 저녁 냄새가 난다. 반칙이다.',
    choices: [
      act('enter', 'walk', 'prop:door', '집 문', '일은 내려놓고 들어가 떠들썩하게 저녁을 먹는다', '계단참의 집에서 일을 놓고 저녁을 먹었을', '웃다가 밥이 식었다. 할 일은 문밖에 서 있다. 미안하지만 조금만 미안하다.', { flags: ['had_supper'] }),
      act('climb', 'walk', 'path:center_far', '남은 계단', '손을 흔들고 정해 둔 데까지 마저 오른다', '계단참의 집을 지나 정해 둔 데까지 올랐을', '정한 칸까지 갔다. 냄새가 계속 따라와서 마지막 열 칸은 뛰었다.', { flags: ['climbed_on'] }),
      act('note', 'give', 'prop:sill', '창틀 쪽지', '창틀에 마음을 적은 쪽지를 끼워 둔다', '계단참의 집 창틀에 쪽지를 끼워 두었을', '얼굴 보고는 못 할 말을 적었다. 창이 열리더니 귤이 나온다. 답장인가 보다.', { flags: ['window_note'] }),
    ],
  },
  {
    id: 'stairs_loom', region: 'stairs', part: 'b', time: 'night', weather: 'wind',
    cast: [who('weaver', 'craftsman', 'right_far', 'sit')],
    props: [thing('loom', 'loom', 'left_far'), thing('threads', 'basket', 'right_near', 'glowing')],
    caption: '산에 덮어 줄 천을 몇 해째 짜는데 반쯤 남았다. “아직도 해?” 소리를 해마다 듣는다.',
    choices: [
      act('finish', 'pick', 'prop:loom', '짜던 천', '무늬를 이어 끝단까지 짠다', '자라는 산에서 몇 해째 짜던 천을 끝까지 짰을', '끝단이 맞았다. 펼쳐 놓고 한참 봤다. 이제 뭘 하지.', { flags: ['finished_cloth'] }),
      act('anew', 'pick', 'prop:threads', '빛나는 실', '짜던 무늬는 풀고 새 실을 섞어 본다', '자라는 산에서 짜던 무늬를 풀고 새 실을 섞었을', '푸는 데 한나절이 걸렸다. 아까웠는데 새 색이 예쁘다. 손이 다시 빨라진다.', { flags: ['new_cloth'] }),
      act('hand', 'approach', 'cast:weaver', '이웃 직공', '뒤를 이을 이를 찾아 짜던 자리를 넘긴다', '자라는 산에서 짜던 자리를 이웃에게 넘겼을', '나보다 빨리 짠다. 조금 서운하고 많이 홀가분하다.', { flags: ['handed_cloth'] }),
    ],
  },

  // ───────── 5. 되묻는 강 · 반쯤 건너온 날들 : 방향을 정하는 법
  {
    id: 'ferry_empty', region: 'ferry', part: 'a', story: 1, time: 'night', weather: 'clear',
    cast: [], props: [thing('boat', 'boat', 'center_far', 'glowing'), thing('sign', 'signpost', 'left_near'), thing('seat', 'bench', 'right_near')],
    caption: '별이 물처럼 흐르는 강이다. 배는 있는데 강지기가 없다. 「잠깐 자리 비움」이라고만 적혀 있다.',
    choices: [
      act('row', 'pick', 'prop:boat', '빈 배', '물살과 배를 살펴보고 직접 노를 잡는다', '되묻는 강에서 배를 살피고 직접 노를 잡았을', '제자리에서 두 바퀴 돌았다. 그다음부터는 원래 할 줄 알던 것처럼 저었다.', { flags: ['rowed_self'] }),
      act('hours', 'approach', 'prop:sign', '강지기 쪽지', '강지기가 돌아오는 때를 알아보고 맞춰 준비한다', '되묻는 강에서 강지기가 돌아올 때를 알아보았을', '“별이 세 번 지면 옵니다.” 채비를 다 해 놓고 앉아서 별만 셌다.', { flags: ['waited_boatman'] }),
      act('drift', 'wait', 'prop:seat', '강가 자리', '건널 때를 정하지 않고 물소리를 듣는다', '되묻는 강가에서 때를 정하지 않고 물소리를 들었을', '안 정하고 있었더니 배가 먼저 움직였다. 이렇게도 되는구나.', { flags: ['boat_came'] }),
    ],
  },
  {
    id: 'ferry_oars', region: 'ferry', part: 'a', time: 'night', weather: 'clear',
    cast: [who('rower', 'friend', 'left_far', 'sit')],
    props: [thing('oar', 'boat', 'right_near'), thing('bow', 'lantern', 'center_far', 'glowing')],
    caption: '노가 둘인 배다. 이름도 모르는 손님이 “같이 저어요” 한다.',
    echoes: [{ when: { flags: ['parted_dear'] }, caption: '노가 둘인 배에 스무 살 무렵 헤어진 이가 먼저 타 있다. “같이 저을래?” 한다.' }],
    choices: [
      act('lead', 'pick', 'prop:oar', '남은 노', '큰 소리로 박자를 세며 젓는다', '되묻는 강에서 내가 박자를 붙이며 노를 저었을', '“하나, 둘!” 건너편에서도 따라 외친다. 이제 멈출 수가 없다.', { flags: ['called_beat'] }),
      act('follow', 'approach', 'cast:rower', '배 친구', '먼저 탄 이의 박자에 맞춰 젓는다', '되묻는 강에서 먼저 탄 이의 박자에 맞췄을', '느리다. 말할까 하다 말았다. 덕분에 별 흘러가는 것을 다 봤다.', { flags: ['followed_beat'] }),
      act('bow', 'pick', 'prop:bow', '뱃머리 등불', '노는 맡기고 뱃머리에서 말없이 앞을 비춘다', '되묻는 강에서 뱃머리에 앉아 말없이 앞을 비췄을', '젓는 건 맡기고 앞을 비췄다. 노는 것처럼 보일까 봐 열심히 비췄다.', { flags: ['lit_bow'] }),
    ],
  },
  {
    id: 'ferry_knot', region: 'ferry', part: 'a', time: 'night', weather: 'clear',
    cast: [], props: [thing('rope', 'rope', 'left_near'), thing('book', 'book', 'right_near'), thing('star', 'lantern', 'center_far', 'floating')],
    caption: '배가 묵은 매듭에 묶여 있다. 매듭이 가끔 잠꼬대를 한다.',
    choices: [
      act('undo', 'pick', 'prop:rope', '묵은 매듭', '손끝으로 가닥을 더듬으며 스스로 푼다', '되묻는 강가에서 묵은 매듭을 스스로 풀었을', '안쪽 한 가닥을 당기니 와르르 풀렸다. 아무도 못 봤다. 아까운 장면이었다.', { flags: ['untied_self'] }),
      act('guide', 'approach', 'prop:book', '매듭 책', '먼저 풀어 본 이들이 남긴 책대로 푼다', '되묻는 강가에서 먼저 푼 이들의 책을 따랐을', '책 구석에 “나도 여기서 막힘”이라고 적혀 있다. 백 년 전 글씨다.', { flags: ['read_knot'] }),
      act('star', 'pick', 'prop:star', '뜬 별', '별 하나를 끼워 전혀 다른 매듭으로 바꿔 본다', '되묻는 강가에서 매듭을 다른 모양으로 바꿔 보았을', '풀랬는데 돛을 만들었다. 매듭은 그대로인데 배는 잘 간다.', { flags: ['knot_sail'] }),
    ],
  },
  {
    id: 'ferry_lights', region: 'ferry', part: 'b', story: 2, time: 'night', weather: 'clear',
    cast: [who('rider', 'traveler', 'left_far', 'sit')],
    props: [thing('map', 'map', 'right_near'), thing('faces', 'letter', 'center_near', 'glowing')],
    caption: '물길이 둘로 갈려 하늘로 올라간다. 끝마다 불빛이 하나씩이다. 배를 댈 쪽을 고른다.',
    echoes: [{ when: { companions: ['traveler'] }, caption: '물길이 둘로 갈려 끝마다 불빛이 하나씩이다. 배를 댈 쪽을 고른다. 달에서부터 함께 온 길동무도 앞을 본다.' }],
    choices: [
      act('own', 'pick', 'prop:map', '빈 지도', '무엇을 가장 앞에 둘지 기준부터 적는다', '되묻는 강에서 뱃길을 정할 기준부터 적었을', '세 줄을 적고 두 줄을 지웠다. 지운 줄도 생각나지만 남은 줄로 간다.', { flags: ['own_rule'] }),
      act('hear', 'approach', 'cast:rider', '길동무', '함께 탄 이의 생각을 듣고 나서 정한다', '되묻는 강에서 함께 탄 이의 생각을 듣고 뱃길을 정했을', '내가 못 본 여울을 짚어 준다. 말해 놓고 저쪽이 더 긴장한다.', { flags: ['heard_rider'] }),
      act('faces', 'approach', 'prop:faces', '떠오른 얼굴', '그 불빛 아래 있을 얼굴들을 떠올려 본다', '되묻는 강에서 불빛 아래 있을 얼굴들을 떠올렸을', '불빛은 둘인데 떠오르는 얼굴은 한쪽에 모여 있다. 뱃머리가 먼저 돈다.', { flags: ['chose_faces'] }),
    ],
  },
  {
    id: 'ferry_letter', region: 'ferry', part: 'b', time: 'night', weather: 'mist',
    cast: [who('boatman', 'boatman', 'right_far', 'sit')],
    props: [thing('letter', 'letter', 'left_near', 'floating'), thing('brush', 'book', 'right_near')],
    caption: '젊은 내가 나에게 쓴 편지가 강을 거슬러 왔다. 반쯤 번졌는데 부끄러운 말만 또렷하다.',
    echoes: [{ when: { flags: ['r_future_letter'] }, caption: '생일 밤 몇 해 뒤의 나에게 쓴 편지가 왔다. 반쯤 번졌는데 부끄러운 말만 또렷하다.' }, { when: { flags: ['left_note'] }, caption: '스무 살 무렵 헤어지며 남긴 종이가 강을 거슬러 왔다. 뒷면에 젊은 내가 나에게 쓴 편지가 반쯤 번져 있다.' }],
    choices: [
      act('decode', 'pick', 'prop:letter', '번진 글자', '남은 획을 맞춰 무슨 말이었는지 스스로 읽어 낸다', '되묻는 강에서 번진 편지의 획을 맞춰 보았을', '“잘 지내지?” 네 글자를 읽었다. 강이 조용히 대답을 기다려 준다.', { item: 'letter', flags: ['read_letter'] }),
      act('continue', 'pick', 'prop:brush', '붓과 종이', '사라진 자리에 새 이야기를 이어 쓴다', '되묻는 강에서 편지의 사라진 자리를 이어 썼을', '이어 쓰다 보니 두 배가 됐다. 젊은 나한테 잔소리를 너무 했나.', { item: 'letter', flags: ['wrote_letter'] }),
      act('entrust', 'give', 'cast:boatman', '강지기', '강지기에게 어떻게 하면 좋을지 물어보고 맡긴다', '되묻는 강에서 편지를 강지기에게 물어 맡겼을', '강지기가 제일 순한 물결을 골라 띄워 보낸다. 손만 흔들었는데 후련하다.', { flags: ['sent_letter'] }),
    ],
  },
  {
    id: 'ferry_warning', region: 'ferry', part: 'b', time: 'night', weather: 'wind',
    cast: [who('boatman', 'boatman', 'right_far', 'wave')],
    props: [thing('staff', 'staff', 'right_near'), thing('boat', 'boat', 'left_far')],
    caption: '돌아온 강지기가 오늘은 건너지 말란다. 별의 물살이 빠르다. 그런데 나는 오늘 가고 싶다.',
    echoes: [{ when: { flags: ['jumped_gap'] }, caption: '강지기가 오늘은 건너지 말란다. 열몇 살에 뛰어넘던 그 빈틈보다 넓고 물살도 빠르다. 나는 오늘 가고 싶다.' }],
    choices: [
      act('measure', 'pick', 'prop:staff', '삿대', '삿대를 꽂아 물살을 재고 강지기 말이 맞는지 따진다', '되묻는 강에서 물살을 재어 까닭을 따졌을', '재 보니 가운데만 빠르다. 옆으로 돌면 된다. 강지기가 헛기침을 한다.', { flags: ['measured_flow'] }),
      act('heed', 'approach', 'cast:boatman', '강지기', '걱정하는 마음을 고맙게 받고 말을 따른다', '되묻는 강에서 강지기의 걱정을 받아 말을 따랐을', '걱정해 주니 고집이 안 부려진다. 강지기가 불을 나눠 주고 다음에 태워 준단다.', { flags: ['heeded'] }),
      act('go', 'walk', 'prop:boat', '흔들리는 배', '내가 가늠한 대로 지금 배를 띄운다', '되묻는 강에서 내 가늠대로 배를 띄웠을', '별을 뒤집어쓰고 건넜다. 강지기 말이 반은 맞았다. 그 말은 안 할 거다.', { flags: ['crossed_fast'] }),
    ],
  },
  {
    id: 'ferry_mirror', region: 'ferry', part: 'b', time: 'night', weather: 'clear',
    cast: [who('rider', 'friend', 'right_far', 'sit')],
    props: [thing('water', 'mirror', 'left_far', 'glowing'), thing('plank', 'boat', 'right_near')],
    caption: '강물에 다른 길을 고른 내가 비친다. 저쪽도 “어?” 하더니 내가 아는 노래를 흥얼거린다.',
    echoes: [{ when: { flags: ['future_voice'] }, caption: '강물에 다른 길을 고른 내가 비친다. 열몇 살에 안개 너머에서 들은 그 목소리로 노래한다.' }],
    choices: [
      act('ask', 'approach', 'prop:water', '물속의 나', '그 길에서는 무엇이 있었을지 이야기로 그려 본다', '되묻는 강에서 다른 길을 고른 나를 그려 보았을', '저쪽 나도 같은 노래를 안다. 둘 다 2절은 모른다.', { flags: ['met_other_self'] }),
      act('mend', 'pick', 'prop:plank', '내 배', '지금 탄 배의 헐거운 데를 찾아 조인다', '되묻는 강에서 지금 탄 배를 손보았을', '못 두 개를 다시 박았다. 저쪽 나도 어디서 못을 찾아 왔다.', { flags: ['mended_boat'] }),
      act('others', 'approach', 'cast:rider', '길동무', '함께 탄 이에게 지금의 내가 어때 보이는지 묻는다', '되묻는 강에서 지금의 내가 어때 보이는지 물었을', '“노를 놓을 때도 웃던데요?” 내가 그런 얼굴을 하는 줄은 몰랐다.', { flags: ['asked_self'] }),
    ],
  },

  // ───────── 6. 서로 붙든 마을 · 나누며 지내는 날들 : 함께하는 법
  {
    id: 'flood_loads', region: 'flood', part: 'a', story: 1, time: 'night', weather: 'clear',
    cast: [], props: [thing('load', 'bag', 'right_near'), thing('cart', 'cart', 'left_far', 'floating'), thing('staff', 'staff', 'center_near')],
    caption: '구름이 차올라 집들이 둥실 뜬다. 짐이 산더미인데 다들 “괜찮아요”만 한다.',
    choices: [
      act('carry', 'pick', 'prop:load', '이웃의 짐', '이웃의 짐을 어깨에 메고 직접 나른다', '서로 붙든 마을에서 이웃의 짐을 직접 날랐을', '세 번을 오갔다. 양말이 구름투성이가 됐다. 이웃이 새 양말을 준다.', { flags: ['carried_load'] }),
      act('link', 'approach', 'prop:cart', '뜬 수레', '수레가 있는 집과 짐이 많은 집을 서로 이어 준다', '서로 붙든 마을에서 수레와 짐을 서로 이어 주었을', '수레 집과 짐 많은 집을 붙여 줬다. 이제 둘이 나보다 친하다.', { flags: ['linked_carts'] }),
      act('order', 'pick', 'prop:staff', '눈금 막대', '구름 높이를 재고 옮길 순서를 정한다', '서로 붙든 마을에서 먼저 옮길 순서를 정했을', '낮은 집부터 비웠다. 마지막 짐이 나오자 구름이 문턱에 닿았다. 티 안 나게 떨었다.', { flags: ['set_order'] }),
    ],
  },
  {
    id: 'flood_roof', region: 'flood', part: 'a', time: 'night', weather: 'cloudy',
    cast: [who('dweller', 'elder', 'right_far', 'sit')],
    props: [thing('rope', 'rope', 'left_near'), thing('things', 'basket', 'right_near', 'floating'), thing('bell', 'bell', 'left_far')],
    caption: '줄이 풀린 집 하나가 흘러오다 나무에 걸렸다. 지붕 위 이웃이 찻잔을 든 채 멍하니 있다.',
    echoes: [{ when: { flags: ['parted_dear'] }, caption: '줄이 풀린 집 하나가 흘러오다 나무에 걸렸다. 지붕 위에 스무 살 무렵 헤어진 이가 앉아 있다.' }],
    choices: [
      act('tie', 'pick', 'prop:rope', '밧줄', '말없이 지붕을 나무에 묶어 멈춰 세운다', '서로 붙든 마을에서 떠가는 지붕부터 묶었을', '다 묶고 나서야 “안녕하세요” 했다. 지붕 위에서도 인사가 온다.', { flags: ['tied_roof'] }),
      act('speak', 'approach', 'cast:dweller', '지붕 이웃', '다가가 많이 놀랐겠다고 말을 건넨다', '서로 붙든 마을에서 지붕 위 이웃에게 말을 건넸을', '“많이 놀라셨죠?” 긴 숨이 나온다. 이야기하는 사이 지붕이 가만히 멎었다.', { flags: ['spoke_roof'] }),
      act('gather', 'pick', 'prop:things', '떠가는 살림', '떠가는 살림을 조용히 건져 말려 둔다', '서로 붙든 마을에서 떠가는 살림을 조용히 건졌을', '구름에 젖은 사진을 말려 두었다. 웃는 얼굴이 돌아온다. 누가 했는지는 안 적었다.', { flags: ['saved_things'] }),
      act('call', 'pick', 'prop:bell', '마을 종', '종을 쳐 이웃을 모으고 할 일을 나눈다', '서로 붙든 마을에서 종을 쳐 할 일을 나눴을', '지붕들이 줄지어 온다. 금세 동네 하나가 생겼다.', { flags: ['rallied'] }),
    ],
  },
  {
    id: 'flood_lamps', region: 'flood', part: 'a', time: 'night', weather: 'clear',
    cast: [who('kid', 'child', 'center_far', 'wave')],
    props: [thing('lamp', 'lantern', 'left_near', 'glowing'), thing('map', 'map', 'right_near'), thing('sign', 'signpost', 'left_far')],
    caption: '구름에 잠겨 바닥이 안 보이는 길을 등불로 이었다. 한 자리가 비어 아이가 못 건넌다.',
    echoes: [
      { when: { flags: ['carved_mark'] }, caption: '등불로 이은 길에 한 자리가 비어 아이가 못 건넌다. 구름 밑에서 젊은 날 난간에 새긴 내 표시가 빛난다.' },
      { when: { flags: ['lit_all'] }, caption: '계단에서 쓸어 낸 잎들이 구름에 실려 왔다. 등불로 이은 마을 길에 한 자리가 비어 아이가 못 건넌다.' }, // lit_all은 자라는 산에서 잎을 다 쓸었다는 표시다(옛 이름 그대로). 등불은 이 마을의 것이다
    ],
    choices: [
      act('stand', 'pick', 'prop:lamp', '내 등불', '내 등불을 들고 빈자리에 직접 선다', '서로 붙든 마을에서 등불을 들고 빈자리에 섰을', '구름이 무릎까지 온다. “차가워!”는 아이가 다 건넌 다음에 했다.', { flags: ['stood_light'] }),
      act('draw', 'pick', 'prop:map', '젖은 지도', '등불 든 이들이 어떻게 서면 길이 될지 새로 그린다', '서로 붙든 마을에서 등불 길을 새로 그렸을', '등불을 고래 모양으로 세웠다. 아이가 꼭 꼬리부터 밟고 건넌다.', { flags: ['drew_lightway'] }),
      act('count', 'approach', 'prop:sign', '잠긴 표지', '표지를 짚어 가며 구름 밑 바닥이 단단한 데를 찾는다', '서로 붙든 마을에서 구름 밑의 단단한 데를 찾았을', '옛날 다리가 그대로 있다. 구름이 발목까지만 온다. 다들 괜히 까치발로 건넌다.', { flags: ['found_ground'] }),
    ],
  },
  {
    id: 'flood_food', region: 'flood', part: 'b', story: 2, time: 'night', weather: 'clear',
    cast: [who('one', 'merchant', 'left_far', 'stand'), who('two', 'craftsman', 'right_far', 'stand')],
    props: [thing('rice', 'food', 'right_near'), thing('fire', 'fire', 'center_near')],
    caption: '남은 먹을거리를 두고 둘이 다퉜다. 떠 있던 집들도 조용하다. 창문만 다 열려 있다.',
    echoes: [{ when: { flags: ['r_fight'] }, caption: '어린 날 하굣길의 두 친구처럼 둘이 말없이 섰다. 남은 먹을거리를 두고 다퉜단다.' }],
    choices: [
      act('rule', 'pick', 'prop:rice', '남은 식량', '모두 모여 나누는 방법을 함께 정하자고 한다', '서로 붙든 마을에서 식량 나누는 방법을 함께 정했을', '아이 몫부터 세자고 정했다. 민망한지 둘 다 열심히 센다.', { flags: ['shared_rule'] }),
      act('hear', 'approach', 'cast:one', '다툰 둘', '사이에 앉아 둘의 말을 차례로 듣는다', '서로 붙든 마을에서 다툰 둘의 말을 차례로 들었을', '둘 다 한숨도 못 잤단다. 먹을거리 때문이 아니라 졸려서 다툰 것 같다.', { flags: ['heard_both'] }),
      act('cook', 'pick', 'prop:fire', '모닥불', '말을 보태지 않고 있는 것으로 죽을 끓인다', '서로 붙든 마을에서 말없이 죽을 끓였을', '죽이 끓자 둘이 나란히 섰다. 아직 말은 안 한다. 줄은 같이 선다.', { flags: ['cooked_for_all'] }),
    ],
  },
  {
    id: 'flood_chest', region: 'flood', part: 'b', time: 'night', weather: 'clear',
    cast: [], props: [thing('chest', 'box', 'center_near', 'floating'), thing('bell', 'bell', 'right_far'), thing('roof', 'table', 'left_near')],
    caption: '임자 모를 상자가 구름에 실려 왔다. 안에서 누가 부른 옛 노래가 나온다. 음이 조금 틀렸다.',
    echoes: [{ when: { flags: ['old_song'] }, caption: '임자 모를 상자가 구름에 실려 왔다. 어린 날 숲에서 청했던 그 자장가가 새어 나온다. 음이 조금 틀렸다.' }],
    choices: [
      act('search', 'pick', 'prop:chest', '떠온 상자', '상자를 살펴 임자를 알아낼 단서를 직접 찾는다', '서로 붙든 마을에서 떠온 상자의 단서를 찾았을', '뚜껑 안쪽에 이름이 있다. 세 집 건너 산다. 온 동네를 돌 뻔했다.', { flags: ['found_owner'] }),
      act('spread', 'pick', 'prop:bell', '마을 종', '종을 울려 집집이 말을 전하게 한다', '서로 붙든 마을에서 상자 이야기를 집집이 전하게 했을', '지붕에서 지붕으로 말이 간다. 새벽 전에 임자가 왔다. 신발은 한 짝뿐이다.', { flags: ['spread_word'] }),
      act('keep', 'wait', 'prop:roof', '마른 자리', '마른 데 올려 두고 노래나 들으며 기다려 본다', '서로 붙든 마을에서 상자를 마른 데 두고 기다려 보았을', '노래를 따라 부르며 누가 걸어온다. 틀리는 데도 똑같다. 임자다.', { flags: ['kept_chest'] }),
    ],
  },
  {
    id: 'flood_song', region: 'flood', part: 'b', time: 'night', weather: 'clear',
    cast: [who('player', 'musician', 'left_far', 'sit')],
    props: [thing('drum', 'drum', 'left_near', 'floating'), thing('flute', 'flute', 'right_near')],
    caption: '밤새 집들을 묶고 지붕에 모였다. 늙은 악사 곁에 북 자리와 피리 자리가 비었다.',
    echoes: [{ when: { flags: ['met_musician'] }, caption: '어린 날 숲의 악사가 늙어서 지붕에 앉아 있다. 나를 보더니 북과 피리를 가리킨다.' }],
    choices: [
      act('drum', 'pick', 'prop:drum', '북', '앞에 나가 북으로 판을 연다', '서로 붙든 마을 지붕 위에서 북으로 판을 열었을', '첫 박에 지붕이 다 흔들린다. 집들이 박자에 맞춰 둥실거린다. 조금 살살 칠 걸 그랬다.', { flags: ['opened_song'] }),
      act('flute', 'pick', 'prop:flute', '피리', '뒤에 앉아 피리로 한 가락을 보탠다', '서로 붙든 마을 지붕 뒤에서 피리 한 가락을 보탰을', '“누가 불었지?” 다들 두리번거린다. 나도 같이 두리번거렸다.', { item: 'flute', flags: ['added_melody'] }),
      act('parts', 'approach', 'cast:player', '늙은 악사', '악사와 순서를 짜고 저마다 맡을 소리를 나눈다', '서로 붙든 마을에서 저마다 맡을 소리를 나눴을', '빨래판도 냄비도 악기가 됐다. 쉬는 이가 없다. 쉬려고 모였는데.', { flags: ['gave_parts'] }),
    ],
  },
  {
    id: 'flood_kite', region: 'flood', part: 'b', time: 'night', weather: 'wind', fixedWeather: true,
    cast: [who('kid', 'child', 'left_far', 'stand')],
    props: [thing('kite', 'kite', 'left_near'), thing('reeds', 'tree', 'right_far')],
    caption: '손주뻘 아이의 연이 부러졌다. 구름 건너 친구에게 편지를 보내던 연이다. 안 운다는데 운다.',
    choices: [
      act('mend', 'pick', 'prop:kite', '부러진 연', '부러진 자리를 찾아 손수 살을 잇는다', '서로 붙든 마을에서 아이의 부러진 연을 이어 주었을', '이어 붙인 연이 다시 떴다. 건너편에서도 하나 올라온다. 아이가 소리를 지른다.', { flags: ['mended_kite'] }),
      act('listen', 'approach', 'cast:kid', '아이', '아이 옆에 앉아 친구 이야기부터 듣는다', '서로 붙든 마을에서 연보다 아이 이야기를 먼저 들었을', '친구 이름에 좋아하는 떡까지 들었다. 다 말하더니 아이가 먼저 일어선다.', { flags: ['heard_kid'] }),
      act('many', 'approach', 'prop:reeds', '갈대밭', '다른 모양을 떠올려 아이들끼리 갈대로 만들게 한다', '서로 붙든 마을에서 아이들이 새 연을 만들게 했을', '꼬리가 아홉인 연이 떴다. 다른 연 셋은 안 떴다. 안 뜬 연이 제일 인기다.', { flags: ['many_kites'] }),
    ],
  },

  // ───────── 7. 별이 돋는 들판 · 머리가 하얘진 날들 : 뜻을 두는 곳
  {
    id: 'star_open', region: 'starpass', part: 'a', story: 1, time: 'night', weather: 'clear',
    cast: [], props: [thing('bundle', 'bag', 'right_near', 'glowing'), thing('lamp', 'lantern', 'left_far'), thing('flower', 'flower', 'left_near')],
    caption: '보따리를 풀었다. 지나온 곳들이 발아래 별자리로 돋아 있다. 이 많은 걸 언제 다 넣었지.',
    echoes: [
      { when: { items: ['box'] }, caption: '보따리를 풀자 빗소리 상자가 저절로 열린다. 때가 됐나 보다. 지나온 곳들이 발아래 별자리로 돋아 있다.' },
      { when: { items: ['letter'] }, caption: '보따리를 풀자 강에서 건진 편지가 나온다. 지나온 곳들이 발아래 별자리로 돋아 있다.' },
    ],
    choices: [
      act('trace', 'pick', 'prop:bundle', '풀린 보따리', '물건마다 어디서 어떻게 썼는지 떠올려 길과 이어 본다', '별이 돋는 들판에서 물건을 지나온 길과 이어 보았을', '긁힌 자리마다 어디서 그랬는지 다 안다. 몇 개는 정말 내 탓이 아니다.', { flags: ['traced_life'] }),
      act('next', 'pick', 'prop:lamp', '들판 등불', '앞으로 만날 이에게 무엇이 쓸모 있을지 떠올린다', '별이 돋는 들판에서 앞으로 만날 이에게 쓸 것을 떠올렸을', '“이건 누가 쓰겠지.” 하나씩 꺼내 놓다 보니 앞이 수북하다.', { flags: ['thought_next'] }),
      act('name', 'pick', 'prop:flower', '들꽃', '꽃잎을 별자리에 얹으며 새 이름을 지어 준다', '별이 돋는 들판에서 지나온 별자리에 새 이름을 지었을', '숲은 고래, 다리는 활. 우겼더니 별들이 자리를 고쳐 앉는다.', { flags: ['named_stars'] }),
    ],
  },
  {
    id: 'star_map', region: 'starpass', part: 'a', time: 'night', weather: 'clear', fixedWeather: true,
    cast: [], props: [thing('map', 'map', 'left_near'), thing('staff', 'staff', 'right_near')],
    caption: '별이 풀처럼 돋아 손에 닿는다. “다 왔다”는 말을 들은 지 한참인데 아직도 한참이다.',
    echoes: [{ when: { flags: ['counted_steps'] }, caption: '별이 풀처럼 돋아 손에 닿는다. 안개 속을 걷던 열몇 살 때처럼, 다 왔다는데 아직 한참이다.' }],
    choices: [
      act('match', 'pick', 'prop:map', '낡은 지도', '북쪽 별을 찾아 내가 걸어온 길에 맞춘다', '별이 돋는 들판에서 북쪽 별과 걸어온 길을 맞춰 보았을', '걸어온 길이 삐뚤빼뚤하다. 그런데 북쪽 별 바로 앞으로 왔다. 신기하게.', { flags: ['matched_north'] }),
      act('reach', 'approach', 'path:center_far', '낮은 별', '나보다 오래 빛날 별들 사이에 앉아 본다', '별이 돋는 들판에서 오래 빛날 별들 사이에 앉아 보았을', '별 하나가 자리를 비켜 준다. 서로 나이는 안 물었다.', { flags: ['sat_among_stars'] }),
      act('pace', 'pick', 'prop:staff', '지팡이', '남은 걸음을 세어 해 뜰 때에 맞춘다', '별이 돋는 들판에서 남은 걸음을 해 뜰 때에 맞췄을', '여든 걸음씩 네 번이면 된다. 해가 일찍 뜨지만 않으면 딱 맞는다.', { flags: ['timed_dawn'] }),
    ],
  },
  {
    id: 'star_fire', region: 'starpass', part: 'a', time: 'night', weather: 'clear',
    cast: [], props: [thing('wood', 'basket', 'left_near'), thing('fire', 'fire', 'center_far', 'glowing'), thing('nook', 'stone_pile', 'right_far'), thing('seat', 'bench', 'right_near')],
    caption: '들판에 모닥불이 있다. 장작마다 지나온 날의 냄새가 난다. 하나는 버섯 수프 냄새다.',
    choices: [
      act('ration', 'pick', 'prop:wood', '남은 장작', '새벽까지 탈 만큼씩 나눠 쌓는다', '별이 돋는 들판에서 장작을 새벽 몫까지 나눴을', '네 묶음으로 나눴다. 조금 춥다. 그래도 셋째 묶음은 아직 안 된다.', { flags: ['rationed_wood'] }),
      act('blaze', 'approach', 'prop:fire', '모닥불', '지금 크게 피워 환한 밤을 본다', '별이 돋는 들판에서 모닥불을 지금 크게 피웠을', '불길이 내 키만큼 올랐다. 얼굴은 뜨겁고 등은 춥다. 그래도 지금이 좋다.', { flags: ['blazed'] }),
      act('leave', 'give', 'prop:nook', '바위 틈', '다음에 올 이가 쓸 장작을 바위 틈에 넣어 둔다', '별이 돋는 들판에서 다음에 올 이의 장작을 남겨 두었을', '넣으려고 보니 먼저 온 이가 남긴 부싯돌이 있다. 나만 이런 게 아니었다.', { flags: ['left_wood'] }),
      act('recall', 'wait', 'prop:seat', '불가 자리', '혼자 불을 쬐며 지나온 날을 하나씩 떠올린다', '별이 돋는 들판 불가에서 지나온 날을 하나씩 떠올렸을', '장작 하나에 하루가 탄다. 웃은 날이 생각보다 많았다.', { flags: ['recalled_days'] }),
    ],
  },
  {
    id: 'star_umbrella', region: 'starpass', part: 'a', time: 'night', weather: 'clear', requires: { flags: ['gave_umbrella'] },
    cast: [who('stranger', 'elder', 'left_far', 'wave')],
    props: [thing('umbrella', 'umbrella', 'right_near', 'glowing'), thing('path', 'lantern', 'center_far')],
    caption: '스무 살 무렵 달에서 우산을 받아 간 이가 왔다. 백발이 되어, 그 우산을 들고.',
    choices: [
      act('take', 'pick', 'prop:umbrella', '그 우산', '우산을 돌려받고 이제 서로 빚진 게 없다고 한다', '별이 돋는 들판에서 돌아온 우산을 받고 서로 빚진 게 없다고 했을', '손잡이에 내 손자국이 남아 있다. “이자는 없습니다.” 둘 다 웃었다.', { item: 'umbrella', flags: ['even'] }),
      act('sit', 'approach', 'cast:stranger', '백발 손님', '옆에 앉히고 그 뒤의 이야기를 청한다', '별이 돋는 들판에서 우산을 들고 온 이의 이야기를 청했을', '그 우산으로 만난 이가 열이 넘는단다. 나보다 우산이 더 바쁘게 살았다.', { flags: ['umbrella_story'] }),
      act('pass', 'give', 'prop:path', '언덕길', '다음에 비 맞는 이에게 건네 달라고 한다', '별이 돋는 들판에서 우산을 다음 이에게 건네 달라고 했을', '우산이 또 길을 떠난다. 이번에는 누구를 만날까.', { flags: ['passed_on'] }),
    ],
  },
  {
    id: 'star_leave', region: 'starpass', part: 'b', story: 2, time: 'night', weather: 'clear',
    cast: [], props: [thing('cairn', 'stone_pile', 'right_far', 'glowing'), thing('bundle', 'bag', 'left_near')],
    caption: '언덕에 닿았다. 먼저 온 이들이 물건을 하나씩 두고 간 돌탑이 있다.',
    echoes: [
      { when: { flags: ['r_shell'] }, caption: '언덕 위 돌탑에 닿았다. 보따리 맨 밑에서 어린 날의 조개껍데기가 나온다.' },
      { when: { flags: ['raised_cairn'] }, caption: '자라는 산에서 쌓던 그 돌탑이 언덕에 와 있다. 먼저 온 이들이 물건을 하나씩 두고 갔다.' },
      { when: { flags: ['left_stones'] }, caption: '언덕 위 돌탑에 내가 모아 둔 돌들이 쌓여 있다. 먼저 온 이들이 물건도 하나씩 두고 갔다.' },
    ],
    choices: [
      act('leave', 'give', 'prop:cairn', '돌탑', '물건 하나를 돌탑에 두고 간다', '언덕 위 돌탑에 물건 하나를 두고 왔을', '두고 온 자리에 별 하나가 돋는다. 멀리서도 보이겠다.', { flags: ['left_item'] }),
      act('keep', 'pick', 'prop:bundle', '보따리', '하나도 빠짐없이 다시 싸서 품에 안는다', '언덕에서 보따리를 다시 싸서 안았을', '품에 꼭 맞는다. 처음 받던 날과 같은 냄새가 난다.', { flags: ['kept_all'] }),
      act('undecided', 'wait', 'self:center_near', '빈손', '정하지 않고 하나씩 꺼내 보며 쉰다', '언덕에서 정하지 않고 물건을 꺼내 보았을', '들었다 놓았다 하는 사이 하늘이 조금 옅어졌다.', { flags: ['undecided'] }),
    ],
  },
  {
    id: 'star_question', region: 'starpass', part: 'b', time: 'night', weather: 'clear',
    cast: [who('mate', 'elder', 'right_far', 'sit')],
    props: [thing('stick', 'staff', 'right_near'), thing('sky', 'lantern', 'left_far', 'floating')],
    caption: '나란히 앉은 이가 묻는다. “그때 그 일, 내가 잘못한 걸까?”',
    echoes: [
      { when: { flags: ['kid_met'] }, caption: '소리 열매를 깼던 옆집 아이가 백발이 되어 앉아 묻는다. “그때 내가 잘못한 걸까?”' },
      { when: { flags: ['parted_dear'] }, caption: '스무 살 무렵 헤어진 이가 백발이 되어 앉아 묻는다. “그때 내가 잘못한 걸까?”' },
    ],
    choices: [
      act('feel', 'approach', 'cast:mate', '묻는 이', '그동안 마음이 어땠는지 먼저 묻는다', '별이 돋는 들판에서 잘잘못보다 마음을 먼저 물었을', '대답 대신 긴 숨이 나온다. 어깨가 조금 풀렸다.', { flags: ['asked_heart'] }),
      act('trace', 'pick', 'prop:stick', '막대기', '땅에 그리며 그때 일을 순서대로 짚어 준다', '별이 돋는 들판에서 지난 일을 순서대로 짚었을', '어긋난 데는 한 곳뿐이었다. 둘이 같이 지웠다.', { flags: ['traced_past'] }),
      act('sky', 'wait', 'prop:sky', '하늘의 별', '함께 하늘을 보며 그 일도 큰 길의 한 조각이라 말한다', '별이 돋는 들판에서 지난 일을 큰 길의 한 조각이라 말했을', '별 사이에 그날의 불빛도 있다. 멀리서 보니 곱다.', { flags: ['wide_sky'] }),
    ],
  },
  {
    id: 'star_child', region: 'starpass', part: 'b', time: 'night', weather: 'clear',
    cast: [who('kid', 'child', 'center_far', 'stand')],
    props: [thing('map', 'map', 'left_near'), thing('seed', 'tree', 'right_near', 'tiny')],
    caption: '들판에 처음 온 아이가 묻는다. “저 문 너머에는 뭐가 있어요?” 나도 처음인데.',
    echoes: [{ when: { flags: ['r_teach'] }, caption: '내게 배우던 아이가 들판까지 따라와 묻는다. “저 문 너머에는 뭐가 있어요?”' }, { when: { flags: ['named_box'] }, caption: '내가 이름 지은 상자를 든 아이가 들판에서 묻는다. “저 문 너머에는 뭐가 있어요?”' }],
    choices: [
      act('imagine', 'approach', 'cast:kid', '아이', '아이와 저 너머를 함께 상상한다', '별이 돋는 들판에서 아이와 저 너머를 함께 상상했을', '바다랑 말하는 산이 있기로 했다. “화장실은요?” 그것도 있기로 했다.', { flags: ['imagined_beyond'] }),
      act('road', 'pick', 'prop:map', '걸어온 지도', '지도를 펴서 내가 걸어온 길을 하나씩 보여 준다', '별이 돋는 들판에서 아이에게 걸어온 길을 펴 보였을', '아이가 수프 솥에만 동그라미를 친다. 보는 눈이 있다.', { flags: ['showed_road'] }),
      act('seed', 'pick', 'prop:seed', '어린나무', '다음에 오를 이들의 그늘이 될 나무를 심는다', '별이 돋는 들판에서 뒤에 올 이의 그늘이 될 나무를 심었을', '아이가 흙을 꾹꾹 누른다. 그늘은 언제 생기느냐고 묻는다. 네가 나만 해질 때쯤.', { flags: ['planted_tree'] }),
    ],
  },
  {
    id: 'star_dawn', region: 'starpass', part: 'b', time: 'dawn', weather: 'clear', fixedWeather: true,
    cast: [who('comer', 'traveler', 'right_far', 'walk')],
    props: [thing('lamp', 'lantern', 'left_near')],
    caption: '동쪽이 옅어진다. 뒤에서 누가 숨을 고르며 언덕을 올라온다.',
    echoes: [{ when: { flags: ['lamp_above'] }, caption: '동쪽이 옅어진다. 젊은 날 걸어 둔 등불을 보고 누군가 언덕을 올라온다.' }],
    choices: [
      act('call', 'approach', 'cast:comer', '오는 이', '손짓해 불러 첫 빛을 함께 본다', '별이 돋는 들판에서 뒤에 오는 이를 불러 첫 빛을 함께 보았을', '이름도 모르는데 같은 데서 같이 웃었다.', { flags: ['shared_dawn'] }),
      act('alone', 'walk', 'path:left_far', '바위 끝', '바위 끝에 혼자 앉아 빛 속에 잠긴다', '별이 돋는 들판의 바위 끝에서 혼자 첫 빛을 맞았을', '빛이 발끝부터 올라온다. 아무 말도 안 했다. 그게 딱 좋았다.', { flags: ['solo_dawn'] }),
      act('tidy', 'pick', 'prop:lamp', '내 등불', '내 길을 비춰 준 등불을 닦아 품에 넣는다', '별이 돋는 들판에서 내 길을 비춰 준 등불을 품에 넣었을', '등불을 닦으니 지나온 곳들이 하나씩 비친다. 여기까지 고마웠다.', { flags: ['lamp_out'] }),
    ],
  },
];

/* 가중치. axes는 AXES의 plus 쪽이 양수, traits는 TRAITS의 plus 쪽이 양수. 적지 않은 것은 0이다.
   read : 결과 글에서 「…했을 때」 뒤에 붙는 문장. 한 일만 말하고 속마음을 단정하지 않는다.
   why  : 한 선택이 두 축에 걸릴 때 그렇게 본 까닭. */
const w = (axes, traits, read, why) => (why ? { axes, traits, read, why } : { axes, traits, read });

export const WEIGHTS = {
  market_tent: {
    tent: w({}, { newness: 0.9 }, '아는 맛보다 모르는 쪽이 먼저였습니다'),
    soup: w({ EI: 0.6 }, { newness: -0.8 }, '아는 맛을 골라 여럿과 어울려 앉았습니다'),
    watch: w({ EI: -0.7 }, {}, '섞이기 전에 한자리에서 지켜보았습니다'),
  },
  market_lost: {
    back: w({ SN: 0.7 }, { newness: -0.6, risk: -0.4 }, '이미 아는 흔적으로 길을 찾았습니다'),
    alley: w({ SN: -0.5 }, { newness: 0.8, risk: 0.6 }, '길을 잃고도 처음 보는 빛을 따라갔습니다'),
    ask: w({ EI: 0.6 }, { steer: -0.6 }, '곁에 있는 이에게 바로 말했습니다'),
  },
  market_drum: {
    play: w({ EI: 0.8 }, { newness: 0.5 }, '처음 듣는 가락인데도 바로 끼어들었습니다'),
    listen: w({ EI: -0.8 }, { endure: 0.4 }, '나서지 않고 끝까지 귀를 기울였습니다'),
    request: w({}, { newness: -0.8 }, '듣고 싶은 익숙한 노래를 골랐습니다'),
  },
  market_errands: {
    order: w({ JP: 0.9 }, { newness: -0.4 }, '정해 둔 순서를 하나씩 지워 갔습니다'),
    smell: w({ JP: -0.8 }, { newness: 0.6 }, '그때 끌리는 쪽으로 방향을 틀었습니다'),
    ask: w({ EI: 0.4 }, { steer: -0.8 }, '아는 이의 말을 들어 보고 정했습니다'),
  },
  market_strange: {
    handle: w({ SN: 0.7 }, { newness: 0.4 }, '손으로 만져 보며 알아 갔습니다'),
    hear: w({}, { newness: -0.3, steer: -0.6 }, '설명을 듣고 나서 물건을 보았습니다'),
    guess: w({ SN: -0.9 }, { newness: 0.3 }, '적혀 있지 않은 쓰임을 먼저 그렸습니다'),
  },
  market_coin: {
    moon: w({ JP: -0.3 }, { newness: 0.9, risk: 0.5 }, '무슨 맛인지 몰라도 궁금한 쪽을 골랐습니다'),
    taffy: w({}, { newness: -0.9, risk: -0.4 }, '좋은 줄 아는 것을 다시 골랐습니다'),
    save: w({ JP: 0.8 }, {}, '지금 쓰기보다 쓸 날을 정해 두었습니다'),
  },
  market_broken: {
    tell: w({ TF: 0.8 }, { warmth: -0.3 }, '있었던 일을 그대로 두고 풀 방법을 물었습니다'),
    hand: w({ TF: -0.8 }, { warmth: 0.6 }, '잘잘못보다 떨리는 손을 먼저 보았습니다'),
    sound: w({ SN: -0.4 }, { newness: 0.8 }, '혼나는 자리에서도 새로운 소리에 귀가 갔습니다'),
  },
  market_price: {
    fair: w({ TF: 0.9 }, { steer: 0.3 }, '누구에게나 같은 기준을 꺼냈습니다'),
    reason: w({ TF: -0.8 }, { warmth: 0.6 }, '값보다 열매지기의 하루를 물었습니다'),
    other: w({ JP: -0.6 }, { newness: 0.7 }, '결론을 내기보다 다른 것을 보러 갔습니다'),
  },

  bridge_step: {
    cross: w({ SN: 0.5 }, { risk: 0.6 }, '발밑을 확인하면서도 바로 건넜습니다'),
    around: w({ JP: 0.5 }, { risk: -0.8 }, '건너기 전에 다른 길까지 알아 두었습니다'),
    call: w({ EI: 0.6 }, { steer: -0.5 }, '먼저 가 본 이의 말을 들었습니다'),
  },
  bridge_dare: {
    jump: w({ JP: -0.5 }, { risk: 0.9 }, '그 자리에서 몸으로 답을 냈습니다'),
    tie: w({ JP: 0.7 }, { risk: -0.7, together: 0.4 }, '건널 준비를 해 두고 움직였습니다'),
    own: w({ EI: -0.6 }, { steer: 0.7 }, '부르는 소리보다 제 걸음을 따랐습니다'),
  },
  bridge_ox: {
    talk: w({ EI: 0.8 }, {}, '이야기를 나누며 길을 텄습니다'),
    lead: w({}, { risk: 0.7, warmth: 0.5 }, '놀란 소 곁에 바짝 붙었습니다'),
    back: w({ EI: -0.6 }, { risk: -0.6 }, '넓은 곳으로 물러나 때를 보았습니다'),
  },
  bridge_fog: {
    wait: w({ JP: -0.4 }, { risk: -0.8 }, '보일 때까지 움직이지 않기로 했습니다'),
    slow: w({}, { endure: 0.7 }, '보이지 않아도 같은 걸음을 이어 갔습니다'),
    light: w({ SN: 0.8 }, {}, '눈에 보이는 표시에서 길을 찾았습니다'),
  },
  bridge_voice: {
    prints: w({ SN: 0.8 }, { risk: -0.3 }, '남아 있는 자국으로 길을 읽었습니다'),
    voice: w({ SN: -0.7 }, { risk: 0.7, newness: 0.4 }, '아직 오지 않은 모습을 그리며 갔습니다'),
    still: w({}, { risk: -0.6, endure: 0.3 }, '한 번 더 확인하고 움직였습니다'),
  },
  bridge_dog: {
    untie: w({ TF: 0.7 }, { risk: 0.6, together: 0.4 }, '몸을 내밀어 막힌 곳부터 풀었습니다'),
    soothe: w({ TF: -0.8 }, { warmth: 0.5 }, '줄보다 떨고 있는 강아지를 먼저 보았습니다'),
    ring: w({ EI: 0.4 }, { together: -0.8, risk: -0.5 }, '여럿이 안전하게 풀 방법을 골랐습니다'),
  },
  bridge_split: {
    told: w({ JP: 0.4 }, { risk: -0.6, steer: -0.6, newness: -0.3 }, '앞서 걸은 이들의 경험을 믿었습니다'),
    drawn: w({ JP: -0.4 }, { risk: 0.6, steer: 0.6, newness: 0.4 }, '까닭을 다 몰라도 끌리는 쪽을 따랐습니다'),
    weigh: w({ TF: 0.8 }, {}, '마음이 흔들릴 때 셈부터 해 보았습니다'),
    friend: w({ TF: -0.8 }, { warmth: 0.4 }, '어디로 가느냐보다 누구와 가느냐를 보았습니다'),
  },

  inn_silent: {
    talk: w({ EI: 0.8 }, { warmth: 0.5 }, '말을 꺼내 곁을 내주었습니다'),
    beside: w({ EI: -0.8 }, { warmth: 0.5 }, '말 대신 차 한 잔으로 곁에 있었습니다'),
    room: w({}, { warmth: -0.9 }, '혼자 있을 자리를 지켜 주었습니다'),
  },
  inn_bill: {
    terms: w({ TF: 0.9 }, { warmth: -0.3, steer: 0.4 }, '모두가 받아들일 방법을 찾았습니다'),
    sit: w({ TF: -0.7 }, { warmth: 0.7 }, '돈 계산보다 굳은 얼굴이 먼저 보였습니다'),
    pay: w({ EI: -0.6 }, { together: 0.6 }, '티 내지 않고 직접 메웠습니다'),
  },
  inn_book: {
    clues: w({ SN: 0.8 }, { warmth: -0.4, endure: 0.4 }, '이미 적힌 것에서 답을 좁혀 갔습니다'),
    invent: w({ SN: -0.9 }, { newness: 0.4 }, '비어 있는 자리를 새 이야기로 채웠습니다'),
    host: w({}, { warmth: 0.9 }, '책보다 책을 만지는 손을 보았습니다'),
  },
  inn_farewell: {
    long: w({ JP: -0.6 }, { warmth: 0.5 }, '정한 시간보다 나누던 마음을 앞에 두었습니다'),
    short: w({ JP: 0.4 }, { warmth: 0.5 }, '짧은 한마디에 마음을 담았습니다'),
    note: w({ EI: -0.7 }, { beyond: 0.3 }, '말로 하기보다 글로 남겼습니다'),
    go: w({ JP: 0.5 }, { warmth: -0.8 }, '담백하게 손을 들고 제시간에 나섰습니다'),
  },
  inn_call: {
    pack: w({ JP: 0.8 }, { warmth: -0.5 }, '하던 일을 마치고 나갔습니다'),
    out: w({ JP: -0.5 }, { warmth: 0.8 }, '들뜬 목소리에 바로 답했습니다'),
    lie: w({ JP: -0.5 }, { warmth: -0.4, endure: -0.5 }, '몸이 쉴 때라고 보고 더 누웠습니다'),
  },
  inn_umbrella: {
    give: w({ TF: -0.8 }, { warmth: 0.6 }, '따져 보기 전에 젖은 어깨부터 보았습니다'),
    compare: w({ TF: 0.9 }, { steer: -0.2 }, '둘 다 받아들일 기준을 찾았습니다'),
    wait: w({ EI: -0.5 }, { warmth: -0.6 }, '먼저 끼어들지 않고 비를 함께 기다렸습니다'),
  },

  stairs_pace: {
    steady: w({}, { endure: 0.9 }, '빠르지도 느리지도 않게 이어 갔습니다'),
    rest: w({ JP: -0.5 }, { endure: -0.7 }, '숨이 편해지는 때를 몸에 물었습니다'),
    count: w({ JP: 0.8 }, { steer: 0.4 }, '쉴 자리까지 미리 정해 두었습니다'),
  },
  stairs_load: {
    sort: w({ TF: 0.8 }, { endure: -0.4, steer: 0.4 }, '견디기 전에 무거운 까닭을 가렸습니다'),
    match: w({ TF: -0.7 }, { warmth: 0.5, together: 0.4 }, '늦더라도 지친 얼굴과 나란히 갔습니다'),
    ahead: w({ EI: -0.5 }, { endure: 0.8 }, '끝까지 올라가 말없이 빛을 남겼습니다'),
  },
  stairs_side: {
    stay: w({ SN: 0.4 }, { endure: 0.8, newness: -0.5, risk: -0.4 }, '발에 익은 길을 끝까지 보기로 했습니다'),
    cloud: w({ JP: -0.5 }, { newness: 0.7, endure: -0.6, risk: 0.5 }, '바꿀 때라고 보고 새 길로 옮겼습니다'),
    picture: w({ SN: -0.8 }, {}, '움직이기 전에 두 앞날을 그려 보았습니다'),
  },
  stairs_cairn: {
    stack: w({ SN: 0.7 }, { endure: 0.4 }, '빈틈의 모양을 보고 맞는 돌을 찾았습니다'),
    gather: w({ JP: 0.3 }, { beyond: 0.7 }, '내가 없을 때 이어질 일을 준비했습니다'),
    flower: w({ SN: -0.7 }, { endure: -0.2 }, '아직 없는 모습을 먼저 보았습니다'),
  },
  stairs_lamps: {
    all: w({ SN: 0.3 }, { endure: 0.9, together: 0.4 }, '보이는 데까지는 오늘 끝을 냈습니다'),
    share: w({ EI: 0.6 }, { together: -0.7 }, '혼자 다 하지 않고 칸을 나눴습니다'), // 답 글의 「칸을 나눠」와 같은 낱말(점수는 그대로)
    mark: w({ JP: 0.6 }, { endure: -0.6, steer: 0.4 }, '오늘 멈출 자리를 스스로 정했습니다'),
  },
  stairs_house: {
    enter: w({ EI: 0.6 }, { endure: -0.7, warmth: 0.4 }, '할 일보다 함께 먹는 저녁을 골랐습니다'),
    climb: w({ JP: 0.5 }, { endure: 0.7, warmth: -0.4 }, '정해 둔 데까지는 가고 나서 쉬었습니다'),
    note: w({ EI: -0.6 }, { warmth: 0.5 }, '말 대신 쪽지로 마음을 전했습니다'),
  },
  stairs_loom: {
    finish: w({ JP: 0.4 }, { endure: 0.9, newness: -0.4 }, '오래 붙든 일의 끝단을 맞췄습니다'),
    anew: w({ JP: -0.6 }, { newness: 0.7 }, '정한 무늬를 풀고 다시 시작했습니다'),
    hand: w({ EI: 0.3 }, { together: -0.6, endure: -0.5, beyond: 0.5 }, '놓을 때를 알고 이을 이를 찾았습니다'),
  },

  ferry_empty: {
    row: w({ SN: 0.4 }, { steer: 0.8, risk: 0.5 }, '물살을 직접 보고 내 손으로 저었습니다'),
    hours: w({ JP: 0.6 }, { steer: -0.6, risk: -0.4 }, '아는 이의 때에 맞춰 채비했습니다'),
    drift: w({ JP: -0.6 }, {}, '때를 정하지 않고 열어 두었습니다'),
  },
  ferry_oars: {
    lead: w({ EI: 0.5 }, { steer: 0.7 }, '박자를 소리 내어 먼저 잡았습니다'),
    follow: w({}, { steer: -0.8, warmth: 0.3 }, '상대의 박자에 기꺼이 맞췄습니다'),
    bow: w({ EI: -0.8 }, {}, '말없이 앞을 비추는 자리를 골랐습니다'),
  },
  ferry_knot: {
    undo: w({ SN: 0.6 }, { steer: 0.7, endure: 0.5 }, '손끝으로 더듬어 스스로 풀었습니다'),
    guide: w({ SN: 0.3 }, { steer: -0.8, newness: -0.4, risk: -0.3 }, '먼저 푼 이들의 방법에 기댔습니다'),
    star: w({ SN: -0.8 }, { newness: 0.7, risk: 0.4 }, '풀 것을 다른 쓰임으로 바꾸었습니다'),
  },
  ferry_lights: {
    own: w({ TF: 0.5 }, { steer: 0.8 }, '남에게 묻기 전에 기준부터 세웠습니다'),
    hear: w({ EI: 0.4 }, { steer: -0.8 }, '다른 눈에 보이는 것까지 듣고 정했습니다'),
    faces: w({ TF: -0.8 }, { warmth: 0.5 }, '어디냐보다 누가 있느냐로 골랐습니다'),
  },
  ferry_letter: {
    decode: w({ SN: 0.7 }, { steer: 0.5, beyond: -0.3, endure: 0.4 }, '남아 있는 획에서 답을 찾았습니다'),
    continue: w({ SN: -0.8 }, { beyond: 0.5 }, '끊긴 자리에서 다음 이야기를 시작했습니다'),
    entrust: w({ JP: 0.5 }, { steer: -0.7, endure: -0.4 }, '잘 아는 이에게 물어 일을 닫았습니다'),
  },
  ferry_warning: {
    measure: w({ TF: 0.8 }, { risk: -0.3 }, '말리는 까닭이 맞는지 직접 재어 보았습니다'),
    heed: w({ TF: -0.5 }, { steer: -0.7 }, '말리는 말에 담긴 걱정을 받아들였습니다'),
    go: w({}, { steer: 0.7, risk: 0.7 }, '스스로 가늠하고 그 몫을 맡았습니다'),
  },
  ferry_mirror: {
    ask: w({ SN: -0.8 }, {}, '가 보지 않은 길의 이야기를 그렸습니다'),
    mend: w({ SN: 0.6 }, { steer: 0.6, endure: 0.4 }, '지금 탄 배의 헐거운 데를 손봤습니다'),
    others: w({ EI: 0.5 }, { steer: -0.6 }, '남의 눈에 비친 나를 들어 보았습니다'),
  },

  flood_loads: {
    carry: w({ SN: 0.3 }, { together: 0.8 }, '어깨를 바로 내주었습니다'),
    link: w({ EI: 0.5 }, { together: -0.8 }, '있는 쪽과 필요한 쪽을 만나게 했습니다'),
    order: w({ JP: 0.7 }, {}, '움직이기 전에 순서를 세웠습니다'),
  },
  flood_roof: {
    tie: w({ TF: 0.7, EI: -0.4 }, { together: 0.6, risk: 0.5 }, '말없이 급한 것부터 멈춰 세웠습니다', '막을 것을 먼저 막은 점은 T, 알리지 않고 혼자 움직인 점은 I'),
    speak: w({ TF: -0.7, EI: 0.5 }, { warmth: 0.6 }, '지붕보다 놀란 이웃에게 먼저 갔습니다', '마음을 앞에 둔 점은 F, 먼저 말을 건 점은 E'),
    gather: w({ TF: -0.4, EI: -0.6 }, { together: 0.5 }, '드러내지 않고 소중한 것들을 건졌습니다', '그 이웃에게 소중할 것을 헤아린 점은 F, 조용히 움직인 점은 I'),
    call: w({ TF: 0.4, EI: 0.6 }, { together: -0.8 }, '여럿이 나눠 할 수 있게 판을 짰습니다', '일을 갈라 푼 점은 T, 사람을 불러 모은 점은 E'),
  },
  flood_lamps: {
    stand: w({}, { together: 0.9, risk: 0.5 }, '비어 있는 자리에 직접 들어가 섰습니다'),
    draw: w({ SN: -0.7 }, { together: -0.6, steer: 0.4 }, '저마다 설 자리를 새로 그려 주었습니다'),
    count: w({ SN: 0.8 }, { risk: -0.4 }, '구름 밑의 바닥부터 짚어 보았습니다'),
  },
  flood_food: {
    rule: w({ TF: 0.6 }, { together: -0.6 }, '모두가 따를 방법을 함께 만들었습니다'),
    hear: w({ TF: -0.7 }, { warmth: 0.6 }, '다툰 둘 사이에 들어가 앉았습니다'),
    cook: w({ EI: -0.7 }, { together: 0.4 }, '말을 보태지 않고 손을 움직였습니다'),
  },
  flood_chest: {
    search: w({ SN: 0.7 }, { together: 0.5 }, '상자에 남은 단서를 손수 찾았습니다'),
    spread: w({ EI: 0.6 }, { together: -0.7 }, '집집이 말을 이어 가게 했습니다'),
    keep: w({ JP: -0.7 }, { endure: 0.2 }, '서둘러 풀지 않고 때를 기다렸습니다'),
  },
  flood_song: {
    drum: w({ EI: 0.8 }, { together: 0.4 }, '앞에 나가 첫소리를 냈습니다'),
    flute: w({ EI: -0.8 }, { together: 0.4 }, '드러나지 않는 자리에서 한몫했습니다'),
    parts: w({ JP: 0.6 }, { together: -0.7 }, '저마다 맡을 몫을 미리 나눴습니다'),
  },
  flood_kite: {
    mend: w({ TF: 0.7 }, { together: 0.7, newness: -0.3 }, '고칠 수 있는 데를 찾아 손수 이었습니다'),
    listen: w({ TF: -0.8 }, { warmth: 0.6 }, '연보다 연을 띄운 까닭을 먼저 들었습니다'),
    many: w({ SN: -0.5 }, { together: -0.7, newness: 0.6, beyond: 0.3 }, '아이들이 스스로 만들 거리를 떠올렸습니다'),
  },

  star_open: {
    trace: w({ SN: 0.4 }, { beyond: -0.8 }, '물건마다 남은 자국에서 내 길을 읽었습니다'),
    next: w({ TF: -0.3 }, { beyond: 0.8 }, '내 다음에 올 이를 떠올렸습니다'),
    name: w({ SN: -0.8 }, { newness: 0.5 }, '지나온 길을 새 그림으로 보았습니다'),
  },
  star_map: {
    match: w({ SN: 0.8 }, { beyond: -0.4 }, '하늘의 별을 실제 걸어온 길과 맞췄습니다'),
    reach: w({ SN: -0.5 }, { beyond: 0.8 }, '나보다 오래 남을 것들 사이에 앉았습니다'),
    pace: w({ JP: 0.7 }, { endure: 0.4 }, '남은 걸음을 때에 맞춰 나눴습니다'),
  },
  star_fire: {
    ration: w({ JP: 0.8 }, {}, '남은 것을 새벽까지 나눠 두었습니다'),
    blaze: w({ JP: -0.8 }, {}, '아껴 두기보다 지금을 환하게 썼습니다'),
    leave: w({}, { beyond: 0.8 }, '얼굴 모를 다음 이의 몫을 남겼습니다'),
    recall: w({ EI: -0.5 }, { beyond: -0.7 }, '지나온 날을 혼자 하나씩 꺼내 보았습니다'),
  },
  star_umbrella: {
    take: w({ TF: 0.6 }, { beyond: -0.5, warmth: -0.4 }, '오래된 일을 깔끔하게 마무리했습니다'),
    sit: w({ EI: 0.5, TF: -0.4 }, { warmth: 0.5 }, '우산보다 그 뒤의 이야기를 반겼습니다', '사람을 옆자리로 부른 점은 E, 계산보다 사이를 앞에 둔 점은 F'),
    pass: w({}, { beyond: 0.8 }, '돌아온 것을 다시 길에 보냈습니다'),
  },
  star_leave: {
    leave: w({}, { beyond: 0.7 }, '가진 것 하나를 길에 돌려주었습니다'),
    keep: w({}, { beyond: -0.7 }, '지나온 것을 빠짐없이 품었습니다'),
    undecided: w({ JP: -0.7 }, {}, '정하지 않은 채로도 편안했습니다'),
  },
  star_question: {
    feel: w({ TF: -0.8 }, { warmth: 0.6 }, '판정을 내리기보다 마음을 물었습니다'),
    trace: w({ TF: 0.8 }, { beyond: -0.4 }, '그때 일의 앞뒤를 함께 짚어 주었습니다'),
    sky: w({}, { beyond: 0.8 }, '한 가지 일을 긴 길 위에 놓고 보았습니다'),
  },
  star_child: {
    imagine: w({ SN: -0.7, EI: 0.2 }, { beyond: 0.3 }, '아직 모르는 곳을 함께 그렸습니다', '없는 것을 떠올린 점은 N, 주고받으며 키운 점은 약한 E'),
    road: w({ SN: 0.6 }, { beyond: -0.6, newness: -0.3 }, '직접 걸어 본 길로 답했습니다'),
    seed: w({}, { beyond: 0.8, together: 0.3 }, '내가 보지 못할 그늘을 심었습니다'),
  },
  star_dawn: {
    call: w({ EI: 0.8 }, { warmth: 0.4 }, '좋은 순간을 함께 볼 이를 불렀습니다'),
    alone: w({ EI: -0.7 }, { beyond: 0.4 }, '빛 속에 혼자 오래 앉아 있었습니다'),
    tidy: w({ JP: 0.5 }, { beyond: -0.5 }, '함께 걸어온 것을 먼저 챙겼습니다'),
  },
};

const CHOICE_SCENES = RAW.map(build).map((scene) => ({
  ...scene,
  choices: scene.choices.map((c) => ({ ...c, weights: { ...WEIGHTS[scene.id][c.id].axes, ...WEIGHTS[scene.id][c.id].traits } })),
}));

// 회상 이야기. 마지막 질문(memory)은 그 무렵의 큰일이며 성향에 넣지 않는다.
const RECALL_SCENES = REGIONS.map((r) => {
  const { title, intro, imagined, memory, young, items } = RECALLS[r.id];
  return {
    id: `${r.id}_recall`, region: r.id, kind: 'recall', stage: r.stage, place: r.place,
    time: r.id === 'market' ? 'dusk' : 'night', weather: 'clear',
    cast: [],
    props: [thing('well', 'well', 'center_far', 'glowing'), thing('stones', 'stone_pile', 'left_near'), thing('cover', 'box', 'right_near')],
    caption: intro,
    choices: [],
    recall: { title, intro, imagined, young, items: [...items, { id: 'memory', text: memory, now: '요즈음까지, 큰일이 있었던 때를 떠올리며 우물에 돌을 놓아 본다.', memory: { ages: [...r.ages], kinds: MEMORY_KINDS } }] },
  };
});

// 「조금 더 걷기」. 결과를 본 뒤 아직 모르는 쪽을 물어볼 때만 나온다. 질문은 일곱 편에서 아직 안 물은 것을 쓴다.
export const MORE_SCENE = Object.freeze({
  id: 'more_recall', region: 'starpass', kind: 'recall', stage: 'last', place: 'star_pass', time: 'night', weather: 'clear',
  cast: [], props: RECALL_SCENES[0].props, choices: [],
  caption: '별이 가라앉은 우물에 아직 꺼내지 않은 날들이 떠오른다.',
  recall: { title: '조금 더 걷기', intro: '별이 가라앉은 우물에 아직 꺼내지 않은 날들이 떠오른다.', items: [] },
});

export const SCENES = Object.freeze([...CHOICE_SCENES, ...RECALL_SCENES]);
export const SCENE_BY_ID = Object.freeze(Object.fromEntries(SCENES.map((s) => [s.id, s])));
