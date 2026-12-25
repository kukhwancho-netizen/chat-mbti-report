// 물음마다 화면에 누가, 무엇이, 어떤 몸짓으로 나오는가. 아래 표(CAST)가 컷을 짜는 바탕이다.
// 표는 storyOf(글)로 한 번 뽑아 적어 둔 것이고, 손으로 고쳐도 된다. 게임은 표를 물음의 id로만 찾는다(storyOf는 표를 새로 뽑을 때만 쓴다).
// 누가: 함께 서는 이(만나는 동물의 이름). 'far:'가 붙으면 저 멀리서 오는 이, 'empty'는 빈 자리.  무엇이: 앞에 놓는 것.  몸짓: 주인공의 몸짓.
const WHO = [[/늦었|늦는단|기다리|기다려/, 'far:friend'], [/친구|길동무|짝이|짝은/, 'friend'], [/주인|판다|파는|가게|분식|거스름|떡볶이집|찻집|밥값|회비/, 'merchant'], [/아이|인형/, 'child'], [/노래|숟가락/, 'musician'], [/선원|사공|배가 조금/, 'boatman'],
  [/이웃|가르쳐|배운다|돌담|매듭|조립|고친 담/, 'craftsman'], [/길잡이|쉼터|찻잔|차가 나왔/, 'monk'], [/함께|같이|서로/, 'friend'],
  [/모임|다들|여럿|사람들|셋이|사람은 셋|넷이다|잔치|한 사람|누가 (한|만든|재미|노래|묻|부르|물)|옆 사람|옆자리|옆방|건너편|손님|처음 본 사람|처음 온 사람|저마다|집에서 묻|“/, 'traveler'], [/빈자리|구석 자리|혼자 남아/, 'empty']];
const WHAT = [[/사과|과일|수박|귤/, 'apples'], [/알림|안내문|차림표|게시판|초대장|이름을 정한/, 'board'], [/장바구니|장 볼|장 보/, 'basket'], [/호떡|떡|음식|라면|도시락|전이|과자|간식|밥|분식|국에/, 'food'], [/찻|차가|컵|그릇|물이 한 병|물 마시/, 'tea'],
  [/외투|옷|짐|가방|봇짐|신발/, 'bag'], [/의자|자리|앉/, 'bench'], [/편지|쪽지|종이|색연필|연필|지우개/, 'letter'], [/책|설명서|자료|달력|계획|시험|숙제/, 'book'], [/지도|길을|지름길|갈림길|길이 셋|새 길/, 'signpost'], [/우산|비가|비 갠|웅덩이/, 'umbrella'],
  [/배를|배가|배에서|밤배|배 위/, 'boat'], [/등 백|불빛|촛/, 'lantern'], [/돌멩이|돌담|담을/, 'stone_pile'], [/노래|마이크/, 'drum'], [/서랍|선물|상자|나무판|인형|자물쇠|손잡이/, 'box'], [/꽃/, 'flower'], [/축제|잔치|천막|연을/, 'kite'], [/매듭|끈/, 'rope'],
  [/거울|사진|목소리|화면/, 'mirror'], [/수레|탈것/, 'cart'], [/개울|강이|물이 흐려/, 'fish'], [/솥|끓/, 'pot'], [/상 위|부엌|책상/, 'table']];
const HOW = [[/늦었|늦는단|기다리|기다려|소식이 없/, 'wait'], [/들여다|살핀|생김새|눈이 먼저|올려다|읽다|본다\./, 'peek'], [/건넨|나눠|나누|내민|부탁/, 'share'], [/빚|접는|조립|묶|쌓|포장|끓인|싼다|맞춘다|고친/, 'make'],
  [/지쳤|만 보|숨이 찬|꾸벅|하품/, 'rest'], [/재미|신기|살았어|잘 찍/, 'laugh'], [/묻는다|말했다|한단다|한다\.|“|이야기/, 'listen']];
const FEEL = [[/서운|속상|지쳤|고장|끊어|늦었|운다|시무룩|굳었|떨어졌|놓쳤|숨이 찬|빨갛/, 'sad'], [/이상|모르겠|처음|하필|갑자기|정말 나라고|안 열린다|남는다/, 'surprise'], [/재미|좋아|예쁘|고맙|잘 |살았어|반짝|신기/, 'smile']];
const first = (rules, text) => { for (const [re, v] of rules) if (re.test(text)) return v; return null; };
export function storyOf(text = '') { return [first(WHO, text), first(WHAT, text), first(HOW, text), first(FEEL, text) || 'calm']; }

// 누가 / 무엇이 / 몸짓 / 표정
export const CAST = {
  "SN_see_1": ["merchant","apples","peek","calm"], // 과일 가게에 사과가 산처럼 쌓였다. 눈이 먼저 가는 쪽은?
  "TF_head_1": ["merchant",null,null,"surprise"], // 가게 주인이 오늘은 일찍 닫는단다. 하필 내 앞에서.
  "JP_order_1": [null,"basket","peek","calm"], // 장바구니를 들여다본다. 누가 봐도 내 장바구니다.
  "EI_open_1": ["far:friend","basket","wait","sad"], // 함께 장 보기로 한 사람이 이십 분 늦었다. 조금 서운하다.
  "SN_real_1": ["friend","food","listen","smile"], // “어제 간 떡볶이집 어땠어?” 친구가 눈을 반짝인다.
  "TF_even_1": ["traveler","food","share","surprise"], // 셋이 나눠 먹으려고 호떡을 샀다. 하필 네 개다.
  "JP_ahead_1": [null,"board","laugh","smile"], // 다음 달 축제 알림이 붙었다. 벌써 재미있어 보인다.
  "EI_circle_1": [null,"basket",null,"calm"], // 수박 한 통을 싸게 샀다. 냉장고에는 안 들어간다. (사과 더미 대신 손에 든 바구니: 수박 모형은 없다)
  "SN_use_1": ["merchant","table","peek","surprise"], // 처음 보는 부엌 도구를 판다. 생김새로는 도무지 모르겠다.
  "TF_ask_1": ["merchant",null,null,"surprise"], // 거스름돈이 조금 이상한 것 같다. 암산은 나도 자신이 없다.
  "JP_early_1": [null,"basket",null,"calm"], // 장 볼 것이 열 가지다. 문 닫기까지 두 시간 남았다.
  "EI_join_1": ["traveler","bag","peek","calm"], // 모임에서 첫 판을 시작할 사람을 찾는다. 다들 신발만 본다.
  "SN_learn_1": [null,"book",null,"surprise"], // 처음 해 보는 놀이다. 설명서가 놀이보다 길다.
  "TF_flaw_1": ["traveler","board",null,"calm"], // 누가 만든 모임 안내문을 봐 달란다. 먼저 보이는 쪽은?
  "JP_day_1": ["traveler",null,null,"calm"], // 모임은 저녁이다. 그 전까지 하루가 통째로 비었다.
  "EI_lively_1": ["traveler",null,"laugh","smile"], // 모임이 끝났다. 재미있었다. 기운이 더 나는 쪽은?
  "SN_keep_1": ["traveler",null,null,"smile"], // 지난 모임은 잘 끝났다. 이번에는 내가 맡았다.
  "TF_firm_1": ["merchant",null,null,"calm"], // 회비를 오늘까지 걷기로 했다. 한 사람이 며칠만 봐 달란다.
  "JP_step_1": [null,"food","peek","calm"], // 뒷정리를 맡았다. 의자, 컵, 남은 과자가 나를 본다.
  "JP_order_2": [null,"bag",null,"calm"], // 외투를 벗어 둘 자리가 생겼다. 나중에 찾을 사람도 나다.
  "EI_open_2": ["traveler",null,null,"calm"], // 누가 한 농담이 조금 걸린다. 다들 웃고 넘어갔다.
  "SN_real_2": ["traveler",null,"listen","calm"], // 오늘 모임이 어땠느냐고 집에서 묻는다.
  "TF_even_2": ["traveler","bench",null,"calm"], // 숙소에 침대가 둘, 바닥 자리가 하나다. 사람은 셋이다.
  "JP_ahead_2": [null,null,"listen","calm"], // 이번 여행이 끝나기도 전에 다음 여행 이야기가 나왔다.
  "EI_circle_2": [null,"bench",null,"calm"], // 여행 첫날 저녁이다. 앉고 싶은 자리는?
  "SN_use_2": [null,"box",null,"surprise"], // 숙소 벽에 이상한 손잡이가 있다. 돌려도 아무 일이 없다.
  "TF_ask_2": ["monk",null,"listen","surprise"], // 길잡이가 “여기는 원래 이래요” 한다. 나는 아직 모르겠다.
  "JP_early_2": [null,"bag",null,"calm"], // 내일 아침 일찍 떠난다. 짐은 아직 방 전체에 퍼져 있다.
  "EI_join_2": ["musician","drum",null,"calm"], // 마루에서 노래판이 벌어졌다. 마이크 대신 숟가락이 돈다.
  "SN_learn_2": [null,"signpost",null,"surprise"], // 처음 온 동네다. 길을 익히는 쪽은?
  "TF_flaw_2": [null,null,null,"calm"], // 숙소 문을 열었다. 내 첫마디는?
  "JP_day_2": [null,"letter",null,"calm"], // 여행 이튿날 아침, 내 손에 든 종이는?
  "EI_lively_2": ["traveler",null,null,"calm"], // 종일 여럿이 다녔다. 방에 온 지금, 기운이 도는 쪽은?
  "SN_keep_2": [null,"food","make","calm"], // 라면을 끓인다. 물 맞추는 데는 나름의 철학이 있다.
  "TF_firm_2": ["friend",null,null,"sad"], // 다 같이 정한 일인데 한 사람이 시무룩하다.
  "JP_step_2": [null,null,"rest","sad"], // 일곱 가지 일이 한꺼번에 왔다. 제목만 읽어도 숨이 찬다.
  "EI_start_1": ["traveler","tea",null,"surprise"], // 처음 만난 사람들이 모였다. 누가 물 마시는 소리만 난다.
  "SN_see_2": [null,"book",null,"calm"], // 자료를 받았다. 숫자가 개미 떼처럼 빽빽하다.
  "TF_head_2": ["friend",null,null,"sad"], // 함께 일하던 사람이 실수를 했다. 얼굴이 굳었다.
  "TF_even_3": ["traveler",null,null,"calm"], // 일을 나눈다. 한 사람은 요즘 유난히 바쁘다.
  "JP_ahead_3": [null,"book","listen","calm"], // 일이 언제 끝날지 모르는데 누가 다음 달 계획을 묻는다.
  "EI_circle_3": ["friend","food",null,"smile"], // 일이 잘 풀려서 밥을 먹기로 했다. 배도 다 같이 고프다.
  "SN_use_3": ["traveler",null,"laugh","smile"], // 누가 재미있는 생각을 하나 냈다. 먼저 나오는 말은?
  "TF_ask_3": ["traveler",null,null,"calm"], // 설명 하나가 이해되지 않는다. 다들 고개를 끄덕인다.
  "JP_early_3": [null,"book",null,"calm"], // 마감이 일주일 남았다. 달력은 아직 평화롭다.
  "EI_join_3": ["far:friend","bench","wait","calm"], // 배를 기다리며 다들 모여 논다. 내가 편한 자리는?
  "SN_learn_3": ["craftsman","rope","make","sad"], // 매듭 묶는 법을 배운다. 끈보다 손가락이 먼저 꼬인다.
  "TF_flaw_3": ["traveler",null,"share","calm"], // 옆 사람이 그린 그림을 내민다. “솔직히 어때?”
  "JP_day_3": ["far:friend","boat","wait","surprise"], // 배가 세 시간 늦는단다. 갑자기 부자가 됐다, 시간으로.
  "EI_lively_3": ["far:friend",null,"wait","sad"], // 오래 기다려 지쳤다. 쉴 곳이 두 군데 보인다.
  "SN_keep_3": [null,"bag",null,"sad"], // 가방 끈이 끊어졌다. 꼭 짐이 제일 많은 날 이런다.
  "TF_firm_3": [null,"bag","rest","calm"], // 번갈아 짐을 보기로 했다. 다음 차례가 꾸벅꾸벅 존다.
  "JP_step_3": [null,"food","make","calm"], // 배에서 먹을 도시락을 싼다. 나는 어느 쪽에 가까울까?
  "SN_see_3": [null,"fish",null,"calm"], // 창밖으로 강이 지나간다. 눈에 남는 것은?
  "TF_head_3": ["child","bench",null,"sad"], // 옆자리 아이가 운다. 어른 둘이 쩔쩔맨다.
  "JP_order_3": [null,"bench",null,"calm"], // 배를 탄 지 한 시간. 내 자리 둘레는 어떤 모습일까?
  "EI_open_3": ["friend",null,null,"calm"], // 함께 치우는데 한 사람이 자꾸 쉰다. 벌써 세 번째 물이다.
  "SN_real_3": [null,"umbrella","listen","calm"], // 간밤에 비가 얼마나 왔는지 이야기가 한창이다.
  "SN_use_4": [null,"box",null,"calm"], // 떠내려온 나무판을 주웠다. 글자가 조금 남아 있다.
  "TF_ask_4": ["craftsman",null,"share","surprise"], // 이웃이 일을 부탁하며 “대충 알지?” 한다. 대충도 모르겠다.
  "JP_early_4": [null,"bag","listen","calm"], // 젖은 신발을 말려야 한다. 신을 날은 사흘 뒤다.
  "EI_join_4": ["traveler",null,"peek","surprise"], // 앞에서 한마디 할 사람을 찾는다. 다들 갑자기 바닥을 본다.
  "SN_learn_4": ["craftsman","stone_pile","make","sad"], // 돌담 쌓는 법을 배운다. 가르쳐 주는 손이 너무 빠르다.
  "TF_flaw_4": ["craftsman","stone_pile","peek","calm"], // 다 같이 고친 담을 본다. 제법 담 같다.
  "JP_day_4": [null,null,null,"calm"], // 내일은 쉬는 날이다. 지금 머릿속은 어느 쪽일까?
  "EI_lively_4": [null,null,null,"calm"], // 바쁜 하루가 끝났다. 가고 싶은 곳은?
  "SN_keep_4": [null,"umbrella","listen","sad"], // 우산이 고장 났다. 살 하나가 혼자 만세를 한다.
  "TF_firm_4": ["traveler",null,"listen","calm"], // 해 지기 전에 닿기로 했는데 한 사람이 더 쉬자고 한다.
  "JP_step_4": ["traveler","food","make","calm"], // 여럿이 떡을 빚는다. 재료가 상 위에 다 나왔다.
  "EI_start_2": ["merchant","tea",null,"calm"], // 찻집에 손님이 둘뿐이다. 찻잔 내려놓는 소리가 유난히 크다.
  "SN_see_4": ["monk","tea",null,"calm"], // 오래된 찻잔이 나왔다. 나보다 나이가 많을 것 같다.
  "TF_head_4": ["friend",null,null,"sad"], // 길동무가 오늘 속상했던 일을 꺼낸다. 먼저 나오는 말은?
  "JP_order_4": [null,"bag",null,"calm"], // 봇짐 속을 상 위에 다 꺼냈다. 이제 다시 넣을 차례다.
  "EI_open_4": ["friend","signpost",null,"smile"], // 함께 걸어 준 사람이 고맙다. 곧 갈림길이다.
  "SN_real_4": ["traveler","signpost","listen","calm"], // 걸어온 길을 누가 묻는다. 내 이야기는 어느 쪽에 가까울까?
  "TF_even_4": ["traveler","tea",null,"calm"], // 남은 물이 한 병이다. 목마른 사람은 넷이다.
  "JP_ahead_4": ["traveler",null,"listen","calm"], // 산을 내려가면 무엇을 할 거냐고 누가 묻는다.
  "EI_circle_4": [null,null,null,"calm"], // 좋은 소식이 생겼다. 알리고 싶은 쪽은?
  "newness_thrill_1": ["merchant","food",null,"surprise"], // 처음 보는 음식을 판다. 이름부터 못 읽겠다.
  "risk_worry_1": [null,"bench",null,"calm"], // 돗자리를 펴고 앉았다. 하늘 한쪽이 조금 어둡다.
  "warmth_move_1": ["musician","drum","listen","calm"], // 길모퉁이에서 누가 노래한다. 나는 파 사러 나왔을 뿐이다.
  "endure_hold_1": ["child","box","peek","sad"], // 인형 뽑기를 세 번 놓쳤다. 인형이 아직 나를 본다.
  "newness_quick_1": ["merchant","board",null,"calm"], // 분식집 차림표 앞이다. 뒤에 줄이 있다.
  "risk_unsure_1": [null,"signpost",null,"calm"], // 지름길이라는 골목이다. 알려 준 사람도 안 가 봤단다.
  "warmth_near_1": ["friend",null,null,"calm"], // 시장에서 오랜 친구를 만났다. 헤어질 때 내 모습은?
  "endure_climb_1": [null,"food","make","surprise"], // 처음으로 떡을 예쁘게 빚었다. 사진까지 찍었다.
  "steer_own_1": [null,"bag",null,"calm"], // 옷을 하나 산다. 마지막에 따르는 쪽은?
  "together_help_1": ["friend","bag","listen","calm"], // 친구가 양손 가득 짐을 들었다. 괜찮다고는 한다.
  "beyond_awe_1": [null,null,null,"calm"], // 다리 한가운데에서 노을을 만났다. 하늘이 통째로 붉다.
  "risk_tire_1": [null,null,"rest","calm"], // 하루에 만 보를 걸었다. 지금 내 다리는?
  "endure_polish_1": [null,"board",null,"calm"], // 초대장을 다 썼다. 다 쓴 게 맞긴 하다.
  "steer_solve_1": [null,"box",null,"surprise"], // 서랍이 안 열린다. 어제까지는 분명히 열렸다.
  "steer_self_1": [null,"signpost",null,"calm"], // 오늘도 길을 잘못 들었다. 지도는 잘못이 없다.
  "together_fair_1": ["empty","bench",null,"calm"], // 온 차례대로 앉기로 했다. 내 차례에 제일 구석 자리가 남았다
  "endure_hold_2": [null,null,null,"calm"], // 그림 맞추기를 반쯤 했다. 이제 파란 하늘 조각만 남았다.
  "steer_share_1": ["friend",null,null,"calm"], // 서로 약속 시간을 다르게 알았다. 먼저 드는 생각은?
  "together_differ_1": ["friend","food","laugh","smile"], // 친구는 국에 밥을 말고, 나는 따로 먹는다. 볼 때마다 신기하
  "beyond_absorb_1": [null,null,null,"smile"], // 좋아하는 일을 시작했다. 한 시간 뒤의 나는?
  "newness_quick_2": [null,null,"listen","calm"], // 저녁 먹을 데를 정한다. 후보가 다섯인데 배는 하나다.
  "risk_unsure_2": [null,"cart",null,"surprise"], // 처음 타 보는 탈것이 있다. 타는 법은 쉬워 보인다.
  "warmth_near_2": ["friend","bag",null,"calm"], // 함께 묵은 사람들과 헤어진다. 신발은 이미 신었다.
  "endure_climb_2": [null,"book",null,"calm"], // 산책길을 끝까지 걸었다. 옆에 더 높은 길이 보인다.
  "steer_own_2": ["traveler",null,null,"calm"], // 어디를 구경할지 저마다 말이 다르다. 해는 하나뿐이다.
  "together_help_2": ["traveler",null,"listen","calm"], // 옆방 손님이 기침을 한다. 벽이 얇아 다 들린다.
  "newness_spend_1": ["merchant","tea",null,"calm"], // 여행지에서만 파는 컵이 있다. 집에 컵은 많다.
  "warmth_praise_1": ["traveler","mirror","laugh","surprise"], // “사진 정말 잘 찍으시네요!” 처음 본 사람이 말했다. 나는?
  "steer_solve_2": [null,"box",null,"calm"], // 방문 자물쇠가 말을 안 듣는다. 내 모습은?
  "together_forgive_1": ["traveler","food","share","smile"], // 어제 말다툼한 사람이 간식을 건넨다. 내가 좋아하는 맛이다.
  "together_fair_2": [null,null,null,"calm"], // 청소 날을 뽑기로 정했다. 내가 제일 바쁜 날을 뽑았다.
  "newness_thrill_2": [null,"signpost",null,"calm"], // 늘 오르던 계단 옆에 새 길이 났다. 마음이 가는 쪽은?
  "warmth_move_2": [null,"apples",null,"sad"], // 화면 속 모르는 사람이 결승선에서 운다. 나는 귤을 까던 중이
  "newness_quick_3": ["traveler",null,"peek","calm"], // “오늘 할래, 내일 할래?” 다들 내 입만 본다.
  "risk_unsure_3": [null,null,"listen","calm"], // 해 본 사람이 없는 일을 맡겠느냐고 한다.
  "warmth_near_3": ["friend",null,null,"calm"], // 함께한 일이 오늘로 끝난다. 마지막 인사는 어느 쪽?
  "endure_climb_3": [null,null,null,"calm"], // 오늘 할 만큼을 다 했는데 해가 아직 높다. 이런 날도 있다.
  "steer_own_3": ["traveler","board","listen","calm"], // 모임 이름을 정한다. 후보만 벌써 스무 개다.
  "together_help_3": ["traveler",null,"listen","calm"], // 한 사람이 혼자 남아 일한다. 도와 달라는 말은 없었다.
  "beyond_awe_2": [null,"boat","peek","calm"], // 밤배 위로 별이 쏟아진다. 올려다보니 목이 아프다.
  "risk_tire_2": [null,"boat",null,"calm"], // 아침부터 배를 탔는데 벌써 저녁이다.
  "endure_polish_2": [null,"box","make","calm"], // 선물을 포장했다. 모서리 하나가 살짝 떴다.
  "steer_solve_3": ["craftsman","bench","make","surprise"], // 의자를 조립했다. 다 됐는데 나사가 하나 남는다.
  "steer_self_2": [null,"mirror",null,"surprise"], // 녹음된 내 목소리를 들었다. 이게 정말 나라고?
  "together_fair_3": ["merchant","food","share","calm"], // 밥값을 똑같이 나누기로 했다. 나는 거의 안 먹었다.
  "newness_thrill_3": [null,"boat",null,"calm"], // 배에서 영화를 틀어 준다. 둘 가운데 하나를 고른다.
  "risk_worry_2": ["boatman","boat","rest","calm"], // 배가 조금 흔들린다. 선원은 하품을 한다. 나는 어느 쪽?
  "warmth_move_3": ["traveler","letter","peek","calm"], // 건너편 사람이 편지를 읽다 웃는다. 모르는 사람이다.
  "endure_hold_3": [null,"letter","make","calm"], // 종이 등 백 개를 접는다. 이제 예순 개째다. 내 모습은?
  "warmth_near_4": ["traveler","bag",null,"calm"], // 잔치가 끝났다. 신발 찾는 데만 십 분이 걸렸다.
  "endure_climb_4": [null,"food",null,"sad"], // 내가 부친 전이 제일 먼저 떨어졌다. 어깨가 조금 올라간다.
  "steer_own_4": ["musician","food","make","calm"], // 잔치 음식 간을 맞춘다. 숟가락마다 말이 다르다.
  "together_help_4": ["traveler",null,null,"surprise"], // 처음 온 사람이 혼자 서 있다. 빈 접시를 꼭 쥐고 있다.
  "newness_spend_2": [null,"tea",null,"calm"], // 아끼는 그릇을 꺼낼까 말까. 오늘은 그냥 목요일이다.
  "warmth_praise_2": ["traveler","kite","laugh","smile"], // “네 덕분에 잔치가 살았어.” 한마디를 들었다.
  "steer_solve_4": ["traveler","kite",null,"sad"], // 잔치 천막이 한쪽으로 기운다. 세워 본 적은 없다.
  "together_forgive_2": [null,null,null,"sad"], // 작년에 서운했던 일이 문득 떠올랐다. 지금 그 일은?
  "together_fair_4": ["monk","bench",null,"calm"], // 쉼터 의자는 한 사람에 하나로 정했다. 마침 빈자리가 많다.
  "newness_thrill_4": [null,"signpost",null,"calm"], // 언덕 너머로 길이 셋 있다. 걸어 보고 싶은 길은?
  "warmth_move_4": ["traveler","food","listen","calm"], // 길에서 주운 쪽지에 “다녀올게, 밥 먹어”라고 적혀 있다.
  "endure_hold_4": [null,null,"wait","calm"], // 해 뜨는 것을 보러 왔다. 춥고, 해는 아직 소식이 없다.
  "steer_share_2": ["far:friend",null,"wait","sad"], // 함께 온 길이 생각보다 늦었다. 해가 먼저 도착했다.
  "together_differ_2": ["friend",null,null,"calm"], // 길동무와 걷는 빠르기가 다르다. 그림자끼리도 멀다.
  "beyond_absorb_2": ["monk","tea",null,"calm"], // 쉼터에서 책을 폈다. 따뜻한 차가 나왔다.
  "newness_quick_4": [null,"stone_pile",null,"smile"], // 가져갈 돌멩이를 하나만 고른다. 둘 다 예쁘다.
  "risk_unsure_4": [null,"fish",null,"calm"], // 얕은 개울을 건넌다. 물이 흐려 바닥이 안 보인다. 내 모습은
  "rain_home": [null,"umbrella",null,"calm"], // 비가 와서 방 안에서 논다. 바닥이 장난감으로 가득해서 발 디
  "rain_break": [null,null,null,"calm"], // 비 오는 쉬는 시간이다. 교실이 운동장만큼 시끄럽다. 누가 벌
  "new_seat": ["friend","book","peek","smile"], // 짝이 바뀌었다. 새 짝은 책상만 본다. 책상에 재미있는 게 있
  "new_game": [null,null,null,"surprise"], // 처음 듣는 놀이란다. 규칙 설명이 십 분째다. 이러다 쉬는 시
  "broken_pencil": ["friend","letter",null,"sad"], // 빌려준 색연필이 두 동강이 나서 왔다. 친구는 말을 못 하고 
  "borrow_again": ["friend","letter",null,"calm"], // 며칠 뒤 그 친구가 또 왔다. 또 색연필이다. 이번에는 무슨 
  "way_home": ["friend",null,null,"surprise"], // 친구 둘이 싸웠다. 셋이 나란히 걷는데 발소리만 난다. 하필 
  "alley": [null,null,null,"calm"], // 날마다 다니던 길인데 못 보던 골목이 있다. 분명히 어제는 없
  "puddle": [null,"umbrella",null,"calm"], // 비 갠 길에 커다란 물웅덩이가 있다. 하늘이 거꾸로 들어 있다
  "late_play": ["friend",null,null,"calm"], // 친구 집에서 노는데 해가 졌다. 집에 가기로 한 시간이다. 시
  "shadow": [null,null,null,"calm"], // 불을 끄고 누웠는데 천장에서 그림자가 움직인다. 아까 이불 밖
  "last_day": [null,"book",null,"calm"], // 방학 마지막 날이다. 숙제가 한 무더기다. 밀린 일기에 쓸 날
  "shell": [null,"box",null,"surprise"], // 서랍에서 조개껍데기가 나왔다. 여기 넣은 건 분명히 나인데, 
  "memory": [null,null,"peek","calm"], // 그 시절, 큰일이 있었던 때를 떠올리며 우물에 돌을 놓아 본다.
  "first_day": ["traveler","bag","listen","calm"], // 새 학년 첫날이다. 아는 얼굴이 하나도 없다. 다들 가방 정리
  "club": ["friend","board","listen","calm"], // 동아리를 고르는 날이다. 게시판이 종이로 빼곡하다. 하나같이 
  "exam": [null,"bench",null,"surprise"], // 시험이 일주일 남았다. 책상 앞에 앉았다. 갑자기 책상이 지저
  "group": [null,null,null,"calm"], // 모둠 과제를 맡은 한 명이 연락이 없다. 발표는 모레다. 보낸
  "thanks": ["child",null,"share","surprise"], // 발표가 끝났다. 연락이 없던 그 아이가 음료수를 내민다. 하필
  "secret": ["friend",null,"listen","smile"], // 친구가 좋아하는 사람이 있단다. “너만 알고 있어.” 그러고는
  "rumor": ["child","bench","listen","smile"], // 점심시간에 자리에 없는 아이 이야기가 돈다. 나는 그 아이를 
  "missed_bus": [null,"tea",null,"calm"], // 막차가 눈앞에서 떠났다. 기사님과 눈도 마주친 것 같다. 집까
  "sleepless": [null,null,null,"calm"], // 잠이 안 온다. 낮에 한 말이 자꾸 떠오른다. 그때 할 말은 
  "what_be": ["traveler",null,"listen","calm"], // “커서 뭐가 될 거야?” 또 물으신다. 작년에도 물으셨다. 그
  "quit": [null,"bag","laugh","smile"], // 몇 해 배운 것이 이제 재미가 없다. 가방 챙기는 데만 삼십 
  "first_room": [null,null,null,"surprise"], // 처음 혼자 지내는 저녁이다. 냉장고가 이렇게 말이 많은 줄 몰
  "someone": [null,null,"peek","calm"], // 마음 가는 사람이 생겼다. 그 사람도 가끔 나를 본다. 내 뒤
  "early": [null,null,null,"calm"], // 약속한 곳에 먼저 닿았다. 그 사람은 아직이다. 전화기를 벌써
  "big_money": [null,null,null,"surprise"], // 처음으로 제법 큰돈이 들어왔다. 통장을 덮었다 다시 펼쳐도 그
  "dishes": ["friend",null,"listen","calm"], // 함께 지내는 친구가 설거지를 자꾸 미룬다. “이따 할게”의 이
  "quarrel": [null,"bench",null,"calm"], // 가까운 사람과 다퉜다. 밤이 됐는데도 가라앉지 않는다. 방이 
  "fine": ["friend","food","listen","smile"], // 바라던 일이 잘 안된 친구가 “진짜 괜찮아” 하고 웃는다. 그
  "missed_train": ["friend","food",null,"sad"], // 친구와 떠난 여행에서 기차를 놓쳤다. 도시락은 샀다. 사실 도
  "two_offers": ["friend",null,"listen","calm"], // 두 곳에서 함께 일하자고 한다. 하나는 든든하고 하나는 궁금하
  "drifted": ["traveler",null,"listen","calm"], // 친하던 사람과 어느새 연락이 뜸하다. 마지막 인사가 “조만간 
  "birthday": [null,null,null,"calm"], // 스무 몇 번째 생일 밤이다. 초가 많아져서 이제 불 끄는 데 
  "new_task": ["traveler",null,"peek","calm"], // 해 본 적 없는 일이 내게 왔다. 다들 고개를 끄덕이며 나를 
  "meeting": ["traveler",null,"listen","calm"], // 회의가 길어진다. 같은 말이 세 번째 돈다. “마지막으로 하나
  "mistake": ["friend","mirror","peek","sad"], // 함께한 일에서 실수가 나왔다. 누가 놓쳤는지 다들 안다. 갑자
  "worn": ["traveler",null,"listen","calm"], // 몇 달째 바쁘다. 이제 몸이 먼저 말을 건다. “이번 주만 지
  "day_off": [null,null,null,"calm"], // 쉬기로 한 첫날이다. 알람을 껐는데 그 시간에 눈이 떠졌다. 
  "lend": ["friend",null,"listen","calm"], // 오랜 친구가 날씨 이야기를 한참 하더니, 어렵게 돈 이야기를 
  "quiet_phone": [null,"mirror",null,"calm"], // 늘 먼저 연락하던 사람이 며칠째 조용하다. 시시한 사진도 안 
  "empty_weekend": [null,null,null,"calm"], // 아무 일도 없는 주말 아침이다. 그렇게 바라던 날인데 막상 오
  "leak": [null,null,null,"calm"], // 집에 물이 샌다. 고칠 사람은 모레 온단다. 물은 그 말을 못
  "ten_years": [null,null,"listen","calm"], // 같은 일을 한 지 십 년이다. 이제 눈 감고도 한다. 가끔은 
  "credit": [null,null,"listen","calm"], // 내가 밤새 한 일로 다른 사람이 칭찬을 받는다. 그 사람도 나
  "mirror": [null,"mirror",null,"calm"], // 아침 거울을 보다 멈칫했다. 어디서 본 얼굴이다. 낯설고 또 
  "reunion": ["friend",null,"listen","calm"], // 오랜만에 옛 친구들이 모인다. “너 하나도 안 변했다”를 벌써
  "keep_or_change": ["traveler",null,"listen","calm"], // 하던 일을 계속할지 바꿀지 정할 때다. “내년에 생각하자”고 
  "young_asks": [null,null,"listen","calm"], // 젊은 사람이 찾아와 어떻게 하면 좋겠느냐고 묻는다. 나도 아직
  "all_differ": ["traveler",null,null,"calm"], // 물어보니 사람마다 말이 다르다. 셋에게 물었는데 답이 넷이다.
  "few_words": ["traveler",null,"listen","calm"], // 가까운 사람의 말수가 요즘 줄었다. “응”과 “그래”만 번갈아
  "old_plan": ["traveler","book","listen","calm"], // 상자에서 젊은 날 적어 둔 계획이 나왔다. 첫 줄이 “일찍 일
  "machine": [null,null,null,"surprise"], // 처음 보는 주문 기계 앞이다. 뒤에 줄이 늘어난다. 내 손가락
  "double": ["traveler",null,"listen","calm"], // 같은 날에 약속이 둘 겹쳤다. 둘 다 “그날 완전히 비어 있어
  "dusk_walk": [null,null,null,"calm"], // 해 질 녘에 혼자 걷는다. 저녁 냄새가 집집마다 다르다. 저 
  "spare": [null,null,"listen","calm"], // 시간이든 돈이든 조금 여유가 생겼다. 익숙하지 않아서 자꾸 다
  "early_wake": [null,null,null,"surprise"], // 일찍 눈이 떠졌다. 할 일도 없는데 하필 이런 날 제일 개운하
  "moving_in": ["traveler","bag","listen","calm"], // 옆집에 새로 온 사람이 짐을 나른다. 상자마다 “깨짐 주의”다
  "side_dish": ["craftsman","food",null,"calm"], // 며칠 뒤 그 이웃이 음식을 들고 왔다. 냄새가 먼저 들어왔다.
  "chores": ["friend",null,null,"calm"], // 함께 쓰는 마당의 청소 차례로 말이 많다. 마당보다 대화방이 
  "teach": ["craftsman",null,null,"surprise"], // 어린 사람이 내가 잘하는 것을 가르쳐 달란다. 막상 말로 하려
  "old_quarrel": [null,"mirror","peek","calm"], // 오래전에 다툰 사람에게서 소식이 왔다. 이름을 보고 한참 화면
  "lost_way": ["merchant","signpost",null,"calm"], // 낯선 동네에서 길을 잃었다. 저 빵집을 아까도 봤다. 빵집 주
  "nursing": [null,null,null,"calm"], // 며칠 동안 누군가를 돌보게 되었다. 밤이면 숨소리부터 듣게 된
  "gathering": ["traveler",null,null,"calm"], // 동네에 큰 모임이 열린다. 손이 모자란다. 잠깐 구경 왔는데 
  "photos": [null,"mirror",null,"calm"], // 묵은 사진을 꺼냈다. 정리하려고 꺼냈는데 한 장도 정리 못 하
  "tree": [null,null,null,"calm"], // 나무 한 그루를 심는 날이다. 지금은 나보다 작다. 이번이 내
  "best_day": ["traveler",null,null,"surprise"], // 살아온 날 가운데 하루만 골라 보란다. 갑자기 다들 손을 들고
  "slow_steps": [null,null,null,"calm"], // 걸음이 느려져 늘 가던 길이 길어졌다. 길은 그대로라는데 나는
  "old_story": ["child",null,"listen","calm"], // 아이가 이야기를 해 달라고 조른다. “짧은 거 말고 긴 거.”
  "pretty": ["merchant",null,"listen","smile"], // 아끼던 물건을 보고 누가 예쁘다고 한다. 주인을 칭찬한 게 아
  "sorry": [null,null,null,"calm"], // 오래 미안했던 사람이 떠오른다. 그날 하지 못한 말이 아직 그
  "first_time": ["friend",null,"listen","calm"], // 여태 안 해 본 일을 함께하잔다. “이 나이에?” 했더니 “이
  "half_done": [null,null,null,"calm"], // 몇 해째 짜다 만 목도리를 꺼냈다. 원래는 그해 겨울에 두를 
  "where_live": ["traveler",null,"peek","calm"], // 사는 곳을 옮기자는 이야기가 나왔다. 다들 말하면서 내 얼굴을
  "bright_night": [null,"bench",null,"calm"], // 별이 밝아 잠이 깼다. 끌 수도 없는 불이다. 창가에 앉는다.
  "to_young": [null,null,"rest","calm"], // 젊은 날의 나에게 한마디를 보낼 수 있다. 안 들을 게 뻔하지
  "table": [null,"signpost",null,"calm"], // 아침상을 차린다. 누가 올지도 모른다. 국은 언제나 조금 많이
  "bond_new_year": [null,null,null,"calm"], // 새해 첫 아침이다. 떠오르는 얼굴이 하나 있다. 저쪽도 내 생
  "bond_late_reply": ["traveler",null,null,"calm"], // 친한 사람이 저녁 내내 답이 없다. 내가 보낸 글 아래가 휑하
  "bond_far_move": ["traveler","bag",null,"calm"], // 친한 사람이 먼 동네로 옮겨 간다. 짐이 다 실렸다. 할 말은
  "bond_heavy_box": ["traveler","bag",null,"calm"], // 혼자 들기 애매한 짐이 있다. 들면 앞이 안 보인다. 친한 사
  "bond_new_friend": ["traveler",null,"listen","calm"], // 친한 사람이 새로 사귄 사람 이야기를 신나게 한다. 이름을 벌
  "bond_quiet_ride": [null,"food",null,"calm"], // 나란히 앉아 먼 길을 간다. 한참 말이 없다. 둘 다 과자 봉
  "bond_second_day": ["friend",null,null,"surprise"], // 친한 사람과 떠난 여행 둘째 날 아침이다. 같이 자 보니 처음
  "bond_hidden_worry": ["friend","bench",null,"calm"], // 속으로 걱정이 하나 있다. 마주 앉은 친구는 웃고 있다. 나도
  "bond_no_greeting": [null,null,null,"calm"], // 날마다 주고받던 저녁 인사가 오늘은 없다. 전화기도 오늘은 일
  "bond_sick_day": ["traveler",null,null,"calm"], // 몸살이 나서 누워 있다. 천장 무늬를 다 외웠다. 친한 사람은
  "bond_short_thanks": ["traveler","box","make","calm"], // 두 시간을 고른 선물을 건넸다. 상대가 “고마워” 하고 짧게 
  "bond_cancelled": ["traveler",null,null,"calm"], // 만나기로 한 사람이 못 온단다. 이미 머리까지 감았다. 저녁이
  "rift_last_piece": [null,null,null,"calm"], // 빵이 하나 남았다. 두 사람의 손이 동시에 닿았다. 둘 다 안
  "rift_cold_word": ["traveler",null,null,"calm"], // 친한 사람이 차갑게 한마디 하고 돌아섰다. 대꾸할 말은 꼭 문
  "rift_no_fault": ["traveler",null,null,"calm"], // 내가 하지 않은 일로 싫은 소리를 듣고 있다. 진짜로 한 사람
  "rift_two_ways": [null,"signpost","peek","calm"], // 나는 왼쪽이 맞다 하고 상대는 오른쪽이 맞다 한다. 지도는 둘
  "rift_again": [null,null,null,"calm"], // 지난번에 다툰 그 일이 또 벌어졌다. 그때 한 말도 토씨까지 
  "rift_not_returned": [null,"book",null,"smile"], // 빌려준 책이 몇 달째 안 온다. 그 집 책장에 꽂힌 걸 사진으
  "rift_changed_work": ["friend",null,"listen","calm"], // 함께 만들던 것을 상대가 말없이 고쳐 놓았다. “조금만 손봤어
  "rift_tangled_text": ["far:friend",null,"wait","sad"], // 글로 주고받다 말이 꼬였다. “그런 뜻이 아니라”를 서로 세 
  "rift_cut_in": [null,null,null,"calm"], // 내가 말하는데 상대가 자꾸 말을 자른다. 같은 문장을 네 번째
  "rift_loud_side": ["traveler","bench",null,"calm"], // 옆자리 소리가 커서 일이 손에 안 잡힌다. 이제 그 사람 주말
  "rift_split_group": ["friend",null,null,"calm"], // 함께 가려던 데를 두고 모임이 둘로 갈렸다. 산이냐 바다냐인데
  "rift_who_first": [null,"tea",null,"calm"], // 둘 다 조금씩 잘못했다. 먼저 말을 거는 사람이 없다. 물 마
  "tired_long_week": ["friend","bag",null,"calm"], // 긴 한 주가 끝났다. 가방을 내려놓는다. 나도 그 옆에 같이 
  "tired_after_crowd": [null,"bench",null,"calm"], // 사람이 많은 자리에서 돌아왔다. 하도 웃어서 볼이 아프다. 기
  "tired_hard_tomorrow": [null,null,null,"calm"], // 내일 어려운 일이 있다. 저녁이 길다. 시계를 봤는데 아까 본
  "tired_piled_up": [null,null,null,"calm"], // 할 일이 한꺼번에 몰려왔다. 자기들끼리 날을 맞춰 온 게 분명
  "tired_free_half": [null,null,null,"calm"], // 지쳐 있던 참에 반나절이 비었다. 누가 도로 가져갈까 봐 조용
  "tired_tight_chest": [null,"food",null,"smile"], // 하루 종일 속이 답답하다. 점심은 잘 먹었다. 그러니까 밥 때
  "tired_not_worked": [null,null,null,"smile"], // 오래 애쓴 일이 잘 안되었다. 해가 지고 있다. 오늘따라 노을
  "tired_stiff": [null,"bench",null,"surprise"], // 한자리에 오래 있었더니 어깨가 딱딱하다. 목을 돌리니 이상한 
  "tired_ten_minutes": [null,null,null,"calm"], // 바쁜 가운데 잠깐 틈이 났다. 10분이다. 뭘 할지 고르다가 
  "tired_heavy_sky": [null,null,null,"calm"], // 까닭 없이 몸이 무겁다. 밖은 흐리다. 저 구름도 나랑 같은 
  "tired_first_holiday": [null,null,null,"calm"], // 긴 쉬는 날이 시작됐다. 많이 지쳐 있다. 첫날부터 끝날 날을
  "tired_better_now": ["musician","drum",null,"calm"], // 며칠 처져 있다가 오늘은 한결 낫다. 콧노래가 나와서 나도 놀
  "craft_instrument": [null,null,null,"surprise"], // 처음 보는 악기를 하나 얻었다. 어느 쪽이 위인지부터 모르겠다
  "craft_smooth_day": [null,null,null,"calm"], // 하는 일이 술술 풀린 날이다. 이런 날은 신호등도 다 초록이다
  "craft_old_piece": [null,"box",null,"calm"], // 예전에 만든 것이 서랍에서 나왔다. 그때는 분명히 걸작이었다.
  "craft_first_dish": [null,null,null,"surprise"], // 처음 해 보는 요리다. 재료를 늘어놓았다. 여기까지는 아주 요
  "craft_pick_role": ["friend","bench",null,"surprise"], // 함께 할 일을 나눈다. 자리를 먼저 고르란다. 갑자기 다들 나
  "craft_stuck": [null,null,null,"smile"], // 잘 나가다가 한 대목에서 막혔다. 어제의 나는 여기를 어떻게 
  "craft_anything": [null,null,null,"calm"], // 무엇이든 좋으니 하나 만들어 보란다. 무엇이든이 제일 어려운 
  "craft_dull_task": [null,null,"listen","calm"], // 똑같은 일을 백 번 해야 한다. 이제 일곱 번 했다. 열 번은
  "craft_use_it": [null,null,null,"calm"], // 새로 배운 것을 써 볼 때가 왔다. 분명히 어젯밤에는 다 알았
  "craft_watching": ["traveler",null,"listen","calm"], // 잘하는 사람이 앞에서 보여 준다. “쉽죠?” 하는데 손이 안 
  "craft_shown": [null,null,"peek","calm"], // 내가 만든 것을 누군가 찬찬히 본다. 아무 말이 없다. 3초가
  "craft_next_one": [null,null,"peek","calm"], // 새로 배울 것을 하나 고른다. 지난번에 고른 것이 구석에서 쳐
  "wish_paper_boat": [null,"letter",null,"calm"], // 종이배에 소원을 하나만 적는다. 칸이 작다. 작게 써도 하나란
  "wish_just_done": [null,null,null,"calm"], // 오래 걸린 일을 끝냈다. 북이라도 울릴 줄 알았는데 조용하다.
  "wish_name_tag": [null,null,"listen","calm"], // 내가 만든 것이 벽에 걸린다. 이름을 적겠느냐고 묻는다. 펜은
  "wish_dream_lost": [null,null,null,"calm"], // 꿈에서 무언가를 놓치고 깼다. 손이 아직 꽉 쥐어져 있다. 무
  "wish_reward": ["traveler",null,"listen","calm"], // 잘했다며 하나를 고르란다. “아무거나요” 하려다 참았다. 나는
  "wish_told_no": ["traveler",null,null,"calm"], // 내가 고른 방법을 보고 다들 고개를 젓는다. 미리 맞춘 것처럼
  "wish_whole_day": [null,null,null,"calm"], // 아무 일도 없는 하루를 통째로 받았다. 돌려줄 필요도 없단다.
  "wish_friend_ahead": [null,null,"share","calm"], // 가까운 사람이 바라던 것을 먼저 이루었다. 손뼉을 제일 크게 
  "wish_left_out": [null,"bench",null,"calm"], // 고마운 사람을 부르는 자리에서 내 이름이 빠졌다. 박수가 길다
  "wish_join_us": ["friend","food","listen","calm"], // 마음 맞는 사람들이 함께하자고 한다. 날마다 모인단다. 간식도
  "wish_far_picture": [null,null,null,"smile"], // 먼 뒷날의 나를 그림 한 장으로 그린다. 얼굴은 조금 잘 그려
  "wish_one_line": [null,null,null,"calm"], // 듣고 싶은 말을 하나만 고를 수 있다. 막상 고르려니 괜히 부
  "wave_sudden_news": ["traveler","bench","listen","calm"], // 뜻밖의 소식을 들었다. “앉아서 들어” 하길래 의자부터 찾았다
  "wave_barbed_joke": ["traveler","stone_pile",null,"calm"], // 누가 뼈 있는 농담을 던졌다. 다들 웃는다. 웃음이 한 박자 
  "wave_surprise": ["friend",null,"listen","calm"], // 문을 열자 사람들이 한꺼번에 축하한다. 나는 양말을 짝짝이로 
  "wave_tongue_slip": [null,null,null,"calm"], // 여러 사람 앞에서 말이 꼬였다. 세상에 없는 낱말을 하나 만들
  "wave_good_thing": [null,null,null,"calm"], // 바라던 일이 이루어졌다. 볼을 꼬집어 봤다. 아팠다. 진짜다.
  "wave_cut_line": [null,null,null,"calm"], // 한참 줄을 섰는데 누가 앞에 쏙 끼어들었다. 뒤통수가 아주 당
  "wave_sad_story": [null,"bag","listen","surprise"], // 슬픈 이야기를 보았다. 불이 켜진다. 하필 휴지는 가방 맨 밑
  "wave_waiting": [null,null,null,"surprise"], // 중요한 결과가 곧 나온다. 새로 고치는 단추를 몇 번째 누르는
  "wave_see_off": [null,null,"listen","calm"], // 한동안 못 볼 사람을 배웅한다. 도착하면 연락하라는 말을 벌써
  "wave_put_off": ["far:friend",null,"wait","surprise"], // 손꼽아 기다리던 일이 미뤄졌다. 꼽았던 손가락을 어디에 둬야 
  "wave_old_song": ["musician","drum",null,"calm"], // 길에서 옛 노래가 들려온다. 약속은 자꾸 잊는데 가사는 다 기
  "wave_mixed_day": ["traveler",null,"listen","surprise"], // 하루에 좋은 일과 나쁜 일이 다 있었다. “오늘 어땠어?”에 
  "born_coat": [null,"bag",null,"calm"], // 마음에 쏙 드는 외투를 보았다. 값이 조금 세다. 가격표를 뒤
  "born_night_before": [null,"bag",null,"calm"], // 내일 먼 길을 떠난다. 가방이 불룩하다. 뭘 이렇게 넣었는지는
  "born_new_table": ["traveler","tea",null,"calm"], // 모르는 사람들과 한 상에 앉았다. 다들 물컵만 만진다. 물이 
  "born_long_day": [null,"bag",null,"calm"], // 하루 종일 돌아다녔다. 해가 졌다. 발이 신발보다 커진 것 같
  "born_praised": ["traveler",null,null,"surprise"], // 사람들 앞에서 잘했다는 말을 들었다. 손을 어디에 둘지 모르겠
  "born_last_touch": [null,null,null,"calm"], // 맡은 일을 다 했다. 아직 하루가 남았다. 이런 적이 없어서 
  "born_found_money": [null,"bag",null,"surprise"], // 안 입던 옷에서 잊고 있던 돈이 나왔다. 작년의 내가 처음으로
  "born_no_reply": [null,null,null,"calm"], // 중요한 답이 이틀째 오지 않는다. 광고 글은 아주 부지런히 온
  "born_shared_ride": ["friend",null,"listen","surprise"], // 처음 보는 사람과 두 시간을 함께 간다. 날씨 이야기는 3분 
  "born_two_plans": [null,null,null,"surprise"], // 쉬는 날에 약속이 두 개다. 쉬는 날이라는 말이 조금 이상해졌
  "born_quiet_work": [null,"bench",null,"smile"], // 애써 해 놓았는데 아무도 말이 없다. 해 놓은 자리만 반짝반짝
  "born_crooked": ["friend",null,null,"calm"], // 벽에 건 액자가 아주 조금 비뚤다. 그림 속 배까지 같이 기울
  "raised_bad_photo": ["traveler","mirror","listen","surprise"], // 여럿이 찍은 사진에서 나만 이상하게 나왔다. 다들 “잘 나왔다
  "raised_late_group": ["friend",null,null,"surprise"], // 함께 맡은 일이 늦어졌다. 단체 대화방이 갑자기 예의 바르다.
  "raised_odd_habit": ["friend",null,null,"calm"], // 함께 지내는 사람의 버릇이 나와 많이 다르다. 치약을 가운데부
  "raised_old_hurt": ["traveler",null,null,"sad"], // 예전에 나를 서운하게 한 사람을 만났다. 저쪽은 아주 환하게 손을 
  "raised_hobby_night": [null,null,null,"smile"], // 좋아하는 일을 잡았다. 저녁때가 되었다. 점심때도 이 자세였다
  "raised_wide_sea": [null,"mirror",null,"calm"], // 오랜만에 넓은 바다 앞에 섰다. 사진으로는 이 크기가 안 담긴
  "raised_cannot": ["traveler",null,null,"surprise"], // 내가 못하는 것을 사람들이 보았다. 하필 다들 이쪽을 보고 있
  "raised_spilled": ["friend",null,"listen","calm"], // 서로 장소를 다르게 알고 기다렸다. 둘 다 “나 도착했어”라고
  "raised_other_view": [null,null,"listen","calm"], // 생각이 정반대인 사람과 이야기했다. 놀랍게도 둘 다 고개는 끄
  "raised_forgot_mine": ["traveler",null,"share","calm"], // 친한 사람이 부탁을 다 챙겼는데 내 것만 잊었다. “아 맞다!
  "raised_good_book": ["traveler","food","laugh","smile"], // 재미있는 이야기를 읽는다. 밤이 깊었다. “한 장만 더”가 서
  "raised_old_tree": [null,null,null,"calm"], // 아주 오래된 나무 아래에 섰다. 여기 있는 모두의 나이를 더해
};
// 컷은 물음의 id로만 찾는다(글이 바뀌어도 가리키는 행동은 같다). 표에 없는 물음은 주인공 혼자 나온다
const NONE = [null, null, null, 'calm'];
export const castOf = (item) => CAST[item.id] || NONE;
