// 네 축과 일곱 갈래 아래의 세부 결. 결마다 양쪽 이름과 쉬운 뜻을 두고, 그 결이 드러나는 선택을 적어 둔다.
// 결은 점수로 셈하지 않는다. 어떤 선택이 어느 쪽인지는 scenes.js·scenes-recall.js의 가중치 부호를 그대로 따른다.
// 묶은 기준과 한계는 docs/persona-coverage.md.
// 선택 적는 법: 길의 장면은 「장면/선택」, 회상은 「고장:질문/답」.

const f = (id, plus, minus, picks) => ({ id, plus: side(plus), minus: minus && side(minus), picks: picks.trim().split(/\s+/) });
const side = ([name, meaning]) => ({ name, meaning });

export const FACETS = Object.freeze({
  EI: [
    f('talk', ['먼저 말 걸기', '처음 보는 사이에도 말로 물꼬를 틉니다.'], ['말없이 지켜보기', '끼어들기 전에 한발 떨어져 돌아가는 모양을 봅니다.'], `
      market_tent/soup market_lost/ask market_errands/ask bridge_step/call bridge_ox/talk inn_silent/talk flood_roof/speak star_umbrella/sit
      market:new_seat/borrow bridge:first_day/name inn:missed_train/local inn:drifted/hello ferry:dusk_walk/greet ferry:machine/ask flood:side_dish/in flood:lost_way/ask
      market_tent/watch bridge_ox/back bridge_dare/own inn_umbrella/wait market:rain_break/window market:new_seat/own market:way_home/behind`),
    f('gather', ['여럿을 불러 모으기', '일이 있든 없든 사람을 한자리에 부릅니다.'], ['한둘과 깊이 있기', '여러 사람보다 마주 앉은 한 사람에게 시간을 씁니다.'], `
      stairs_lamps/share flood_loads/link flood_chest/spread star_dawn/call market:rain_home/together market:rain_break/join inn:fine/crowd ferry:reunion/greet flood:tree/call starpass:table/call
      inn_silent/beside bridge:first_day/watch bridge:thanks/drink ferry:reunion/one ferry:few_words/near`),
    f('open', ['속을 바로 꺼내기', '마음에 걸리는 일은 그날 안에 말로 풉니다.'], ['속에 두고 고르기', '말이 되기 전에 혼자 오래 고릅니다.'], `
      bridge:sleepless/text inn:quarrel/tonight stairs:quiet_phone/call ferry:few_words/ask flood:old_quarrel/call starpass:sorry/meet
      inn_farewell/note stairs_house/note bridge:sleepless/write inn:quarrel/alone stairs:meeting/note stairs:credit/quiet flood:old_quarrel/drafts starpass:sorry/letter`),
    f('refill', ['북적이는 데서 기운 차리기', '사람 소리가 나는 곳에 있으면 살아납니다.'], ['혼자 있으며 기운 차리기', '조용한 자리에 있다 오면 다시 움직일 힘이 납니다.'], `
      stairs_house/enter inn:first_room/out inn:birthday/party stairs:empty_weekend/people flood:early_wake/who starpass:best_day/laugh
      star_fire/recall star_dawn/alone market:rain_home/under bridge:rumor/leave inn:first_room/dim stairs:empty_weekend/alone flood:early_wake/sit flood:side_dish/door starpass:best_day/alone starpass:table/mine`),
    f('stage', ['앞에 나서 판을 열기', '누가 시키지 않아도 첫소리를 냅니다.'], ['뒤에서 조용히 거들기', '눈에 띄지 않는 자리에서 할 일을 합니다.'], `
      market_drum/play ferry_oars/lead flood_roof/call flood_song/drum market:way_home/joke bridge:rumor/turn stairs:meeting/joke flood:gathering/front
      market_drum/listen inn_bill/pay stairs_load/ahead ferry_oars/bow flood_roof/gather flood_food/cook flood_song/flute flood_roof/tie flood:gathering/back`),
  ],
  SN: [
    f('look', ['눈앞을 꼼꼼히 살피기', '손에 잡히고 눈에 보이는 것부터 하나씩 봅니다.'], ['안 보이는 데를 그려 보기', '보이지 않는 쪽에 무엇이 있을지 먼저 떠올립니다.'], `
      market_strange/handle bridge_step/cross bridge_fog/light bridge_voice/prints ferry_empty/row flood_lamps/count flood_chest/search
      market:puddle/stick market:shadow/check inn:someone/notice inn:early/see inn:birthday/changed ferry:mirror/detail flood:lost_way/signs flood:tree/soil starpass:slow_steps/see starpass:bright_night/find
      market_strange/guess bridge_voice/voice stairs_side/picture ferry_mirror/ask star_child/imagine market:alley/wonder market:puddle/sky stairs:quiet_phone/guess flood:photos/outside starpass:bright_night/walk`),
    f('known', ['겪어 본 데서 찾기', '전에 해 본 일, 이미 가진 것에서 답을 고릅니다.'], ['아직 없는 데서 찾기', '아직 오지 않은 날이나 이름 없는 일에 마음이 갑니다.'], `
      market_lost/back stairs_side/stay star_open/trace star_map/match market:alley/count bridge:what_be/good_at ferry:few_words/since starpass:best_day/plain
      market_lost/alley star_map/reach bridge:what_be/unborn inn:someone/dream inn:birthday/letter ferry:mirror/future ferry:reunion/plan starpass:best_day/coming`),
    f('mend', ['있는 것을 손보기', '새로 만들기보다 지금 있는 것을 고쳐 씁니다.'], ['전혀 다르게 바꿔 보기', '같은 물건을 보고도 다른 쓰임을 떠올립니다.'], `
      stairs_cairn/stack ferry_knot/undo ferry_letter/decode ferry_mirror/mend stairs:leak/find
      ferry_knot/star ferry_letter/continue flood_kite/many star_open/name market:new_game/twist market:shell/other stairs:new_task/way stairs:leak/redo`),
    f('step', ['하나씩 짚어 가기', '첫 줄부터 차례대로 익힙니다.'], ['전체 그림부터 보기', '낱낱보다 그것들이 어떻게 이어지는지를 먼저 봅니다.'], `
      ferry_knot/guide market:new_game/rules bridge:exam/past ferry:machine/read flood:teach/hands
      stairs_cairn/flower flood_lamps/draw bridge:exam/whole flood:teach/why`),
    f('tell', ['있던 그대로 전하기', '겪은 일을 보태지 않고 들려줍니다.'], ['이야기를 지어내기', '짧은 순간에도 앞뒤 이야기를 붙입니다.'], `
      inn_book/clues star_child/road ferry:reunion/recall ferry:young_asks/mine flood:moving_in/map starpass:old_story/mine
      inn_book/invent market:shadow/story bridge:secret/scene bridge:missed_bus/film inn:early/lines starpass:old_story/made`),
  ],
  TF: [
    f('why', ['까닭부터 짚기', '무슨 일이 어디서 어긋났는지 순서를 맞춰 봅니다.'], ['마음부터 헤아리기', '일의 앞뒤보다 그 사람이 어떤지를 먼저 봅니다.'], `
      bridge_dog/untie stairs_load/sort ferry_warning/measure flood_roof/tie flood_kite/mend star_question/trace market:way_home/sort bridge:thanks/why inn:quarrel/order stairs:mistake/trace flood:old_quarrel/clear starpass:sorry/know
      market_broken/hand market_price/reason bridge_dog/soothe flood_roof/speak flood_kite/listen star_question/feel bridge:group/call bridge:secret/heart inn:quarrel/wound stairs:mistake/cup stairs:lend/hard flood:chores/sore flood:old_quarrel/glad`),
    f('fair', ['같은 잣대로 나누기', '누구에게나 똑같은 약속을 세웁니다.'], ['형편을 보아 맞추기', '사정이 다르면 다르게 대하는 쪽이 옳다고 여깁니다.'], `
      market_broken/tell market_price/fair inn_bill/terms inn_umbrella/compare flood_food/rule star_umbrella/take market:broken_pencil/same market:borrow_again/rule bridge:group/redo inn:dishes/turns stairs:lend/terms ferry:double/first flood:side_dish/return flood:chores/rule
      inn_bill/sit inn_umbrella/give stairs_load/match flood_food/hear market:broken_pencil/face market:borrow_again/quiet market:way_home/beside inn:dishes/tea ferry:young_asks/meal ferry:double/sad`),
    f('pick', ['견주어 보고 고르기', '얻을 것과 잃을 것을 나란히 놓습니다.'], ['마음 가는 사람 쪽 고르기', '고를 때 떠오르는 얼굴이 있습니다.'], `
      bridge_split/weigh ferry_lights/own inn:big_money/compare inn:two_offers/table ferry:keep_or_change/weigh ferry:all_differ/overlap starpass:where_live/pros
      bridge_split/friend ferry_lights/faces ferry_warning/heed inn:big_money/thank ferry:all_differ/dear starpass:first_time/face starpass:bright_night/with starpass:to_young/look`),
    f('say', ['따질 것은 말로 하기', '맞는지 아닌지를 그 자리에서 묻습니다.'], ['다칠 말은 삼키기', '옳은 말이라도 듣는 사람을 보고 때를 고릅니다.'], `
      bridge:secret/weigh bridge:rumor/proof inn:fine/next stairs:credit/correct ferry:young_asks/steps
      bridge:rumor/feel stairs:credit/later`),
  ],
  JP: [
    f('plan', ['차례부터 세우기', '움직이기 전에 무엇을 먼저 할지 정합니다.'], ['그때그때 정하기', '가다가 끌리는 쪽으로 길을 바꿉니다.'], `
      market_errands/order stairs_pace/count flood_loads/order flood_song/parts star_map/pace market:last_day/list bridge:exam/plan bridge:sleepless/tomorrow inn:first_room/list inn:early/route inn:missed_train/replan stairs:worn/calendar stairs:day_off/memo stairs:empty_weekend/list ferry:double/split flood:early_wake/three flood:nursing/chart
      market_errands/smell market_price/other bridge_dare/jump stairs_side/cloud bridge:exam/mood inn:early/free inn:missed_train/wander stairs:day_off/nothing stairs:empty_weekend/flow ferry:double/day ferry:dusk_walk/turn`),
    f('close', ['매듭짓고 넘어가기', '열린 채로 두지 않고 하나씩 끝맺습니다.'], ['열어 두고 더 보기', '아직 정하지 않은 채로 지내는 것이 불편하지 않습니다.'], `
      inn_farewell/go stairs_house/climb stairs_loom/finish market:late_play/tidy bridge:thanks/next stairs:meeting/close ferry:old_plan/check
      bridge_fog/wait inn_farewell/long stairs_loom/anew ferry_empty/drift star_leave/undecided market:late_play/later bridge:club/wait bridge:sleepless/drift stairs:meeting/open ferry:keep_or_change/float flood:chores/settle flood:teach/let starpass:where_live/wait starpass:to_young/loose`),
    f('ready', ['미리 챙겨 두기', '나중에 쓸 것을 지금 갈라 놓습니다.'], ['지금을 먼저 누리기', '아껴 두기보다 오늘 쓰는 쪽이 좋습니다.'], `
      market_coin/save bridge_step/around bridge_dare/tie inn_call/pack stairs_lamps/mark ferry_empty/hours star_fire/ration market:borrow_again/set inn:big_money/divide starpass:pretty/note
      inn_call/out inn_call/lie stairs_pace/rest flood_chest/keep star_fire/blaze market:last_day/sun inn:big_money/wish`),
    f('tidy', ['가지런히 두기', '물건과 날짜를 제자리에 놓아야 마음이 놓입니다.'], null, `
      star_dawn/tidy market:rain_home/row market:shell/back flood:photos/dates starpass:table/neat`),
  ],
  newness: [
    f('place', ['모르는 데로 들어가 보기', '가 본 적 없는 길이 더 궁금합니다.'], ['아는 데로 가기', '발에 익은 길과 자리가 편합니다.'], `
      market_tent/tent market_lost/alley market_errands/smell market_broken/sound bridge_voice/voice bridge_split/drawn stairs_side/cloud market:alley/enter bridge:missed_bus/walk inn:missed_train/wander flood:lost_way/round starpass:slow_steps/new
      market_tent/soup market_lost/back bridge_split/told stairs_side/stay market:alley/count inn:missed_train/snack`),
    f('taste', ['처음인 것 집어 들기', '해 본 적 없다는 까닭으로 고릅니다.'], ['좋아하던 것 다시 찾기', '한번 마음에 든 것을 오래 곁에 둡니다.'], `
      market_drum/play market_coin/moon market_price/other market:new_game/go bridge:club/strange stairs:ten_years/new ferry:mirror/hair ferry:spare/learn starpass:first_time/better
      market_drum/request market_coin/taffy market:rain_break/doodle market:new_game/again bridge:club/better inn:birthday/plain stairs:ten_years/deeper ferry:mirror/same flood:early_wake/usual starpass:first_time/mine`),
    f('way', ['하는 방법을 바꿔 보기', '늘 하던 일도 다르게 해 볼 데를 찾습니다.'], ['하던 방법을 이어 쓰기', '몸에 밴 순서를 굳이 바꾸지 않습니다.'], `
      stairs_loom/anew ferry_knot/star flood_kite/many star_open/name market:rain_home/mix bridge:quit/other inn:first_room/move stairs:leak/redo ferry:old_plan/blank flood:gathering/fresh starpass:half_done/color
      market_errands/order stairs_loom/finish ferry_knot/guide flood_kite/mend starpass:table/neat`),
  ],
  risk: [
    f('step', ['발부터 내딛기', '다 알지 못해도 해 보면서 알아 갑니다.'], ['발밑부터 살피기', '무엇이 있는지 확인하고 움직입니다.'], `
      bridge_step/cross bridge_dare/jump ferry_warning/go market:new_game/go market:alley/enter market:puddle/jump stairs:new_task/try ferry:machine/press
      bridge_step/around bridge_dare/tie flood_lamps/count market:new_game/rules market:puddle/stick stairs:new_task/time stairs:lend/sleep ferry:machine/read starpass:first_time/look`),
    f('bet', ['모르는 쪽에 걸어 보기', '어찌 될지 몰라도 궁금한 쪽을 고릅니다.'], ['든든한 쪽 고르기', '잃지 않을 길이 먼저 보입니다.'], `
      market_lost/alley market_coin/moon bridge_voice/voice bridge_split/drawn stairs_side/cloud bridge:missed_bus/walk bridge:missed_bus/film inn:two_offers/curious flood:lost_way/round
      market_lost/back market_coin/taffy bridge_split/told stairs_side/stay bridge:missed_bus/lit inn:two_offers/solid flood:lost_way/back`),
    f('face', ['마주 서기', '겁나는 일일수록 가까이 가서 봅니다.'], ['지나가기를 기다리기', '맞서기보다 잦아들 때를 봅니다.'], `
      bridge_ox/lead bridge_dog/untie flood_roof/tie flood_lamps/stand ferry_empty/row market:shadow/check inn:someone/ask starpass:sorry/meet
      bridge_ox/back bridge_fog/wait bridge_voice/still market:shadow/blanket inn:someone/sign`),
  ],
  warmth: [
    f('notice', ['기색을 알아채고 다가가기', '말하지 않아도 달라진 얼굴을 봅니다.'], ['혼자 둘 시간 주기', '말하고 싶어질 때까지 모르는 척해 줍니다.'], `
      market_broken/hand market_price/reason bridge_dog/soothe inn_silent/talk inn_silent/beside inn_bill/sit flood_roof/speak flood_food/hear flood_kite/listen star_question/feel inn:someone/sign inn:fine/eyes ferry:few_words/near flood:nursing/mood
      inn_silent/room inn_umbrella/wait market:way_home/behind inn:dishes/leave inn:fine/usual stairs:quiet_phone/wait ferry:few_words/leave`),
    f('care', ['작은 것으로 챙기기', '우산 하나, 차 한 잔으로 마음을 건넵니다.'], ['제 몫은 스스로 하게 두기', '도와주기보다 스스로 할 자리를 남깁니다.'], `
      inn_umbrella/give inn_farewell/short stairs_house/note market:new_seat/middle market:borrow_again/quiet market:puddle/warn market:shell/give bridge:thanks/drink inn:dishes/tea stairs:quiet_phone/visit ferry:young_asks/meal starpass:table/spare
      market:new_seat/own bridge:secret/yours flood:moving_in/later flood:teach/let`),
    f('linger', ['정을 길게 나누기', '헤어질 때가 되어도 한마디를 더 합니다.'], ['짧게 맺고 돌아서기', '아쉬워도 길게 끌지 않습니다.'], `
      inn_book/host inn_farewell/long inn_call/out stairs_house/enter star_umbrella/sit star_dawn/call
      inn_farewell/go inn_call/pack inn_call/lie stairs_house/climb star_umbrella/take inn:drifted/season`),
  ],
  endure: [
    f('finish', ['끝을 보고 일어서기', '한번 잡은 일은 마칠 때까지 놓지 않습니다.'], ['그만할 때를 고르기', '이만하면 됐다 싶은 데서 손을 뗍니다.'], `
      stairs_lamps/all stairs_loom/finish market:late_play/finish market:last_day/all bridge:quit/until stairs:worn/finish stairs:day_off/just_one ferry:old_plan/resume starpass:half_done/go
      stairs_lamps/mark stairs_house/enter bridge:quit/stop inn:drifted/season stairs:worn/stop ferry:old_plan/laugh starpass:half_done/short`),
    f('pace', ['같은 걸음 지키기', '느려도 늘 하던 만큼을 합니다.'], ['쉬어 가며 걷기', '숨이 차면 멈추고, 앉을 자리가 있으면 앉습니다.'], `
      bridge_fog/slow stairs_pace/steady stairs_side/stay stairs_house/climb star_map/pace ferry:dusk_walk/loop starpass:slow_steps/whole starpass:to_young/keep
      inn_call/lie stairs_pace/rest stairs_load/sort stairs:day_off/walk ferry:dusk_walk/bench starpass:slow_steps/rest`),
    f('hold', ['붙들고 파고들기', '안 풀리는 것을 오래 쥐고 있습니다.'], ['넘기거나 길을 바꾸기', '나보다 잘할 사람이나 다른 길을 찾습니다.'], `
      inn_book/clues stairs_load/ahead stairs_cairn/stack ferry_knot/undo ferry_letter/decode ferry_mirror/mend stairs:ten_years/deeper flood:teach/until flood:nursing/night
      stairs_side/cloud stairs_loom/hand ferry_letter/entrust stairs:ten_years/new starpass:half_done/pass`),
  ],
  steer: [
    f('own', ['내 기준부터 적기', '남의 말을 듣기 전에 바라는 것을 정합니다.'], ['여러 말을 듣고 정하기', '곁에 있는 사람들의 생각까지 놓고 고릅니다.'], `
      bridge_split/drawn ferry_lights/own bridge:what_be/inside stairs:credit/correct ferry:keep_or_change/line ferry:all_differ/first starpass:where_live/say starpass:to_young/own
      bridge_split/told ferry_lights/hear ferry_warning/heed ferry_mirror/others bridge:club/friend bridge:what_be/told bridge:quit/teacher inn:two_offers/ask ferry:keep_or_change/hear starpass:where_live/fit`),
    f('solve', ['직접 해결해 보기', '모르는 것도 우선 내 손으로 만져 봅니다.'], ['아는 사람에게 묻기', '먼저 해 본 사람을 찾아갑니다.'], `
      inn_bill/terms ferry_empty/row ferry_knot/undo ferry_letter/decode ferry_mirror/mend stairs:leak/find
      market_lost/ask market_errands/ask market_strange/hear bridge_step/call ferry_knot/guide ferry_letter/entrust market:late_play/ask bridge:missed_bus/call inn:missed_train/local stairs:new_task/expert stairs:leak/bowl ferry:machine/ask flood:lost_way/ask`),
    f('lead', ['앞장서서 이끌기', '내 박자로 먼저 저어 갑니다.'], ['남의 박자에 맞추기', '이미 흐르는 박자에 내 걸음을 얹습니다.'], `
      bridge_dare/own ferry_oars/lead ferry_warning/go market:new_game/twist inn:someone/ask
      ferry_oars/follow ferry_empty/hours bridge:first_day/open`),
  ],
  together: [
    f('take', ['남의 몫까지 떠맡기', '말하느니 내가 해 버립니다.'], ['몫을 나눠 맡기기', '혼자 지지 않고 할 일을 가릅니다.'], `
      inn_bill/pay stairs_lamps/all bridge:group/cover inn:dishes/myself stairs:mistake/stay flood:nursing/night
      stairs_lamps/share flood_roof/call flood_song/parts market:last_day/trade bridge:group/redo stairs:worn/split flood:nursing/shift flood:gathering/sheet`),
    f('body', ['몸으로 거들기', '말보다 먼저 상자를 하나 듭니다.'], ['사람과 사람을 이어 주기', '내가 하는 대신 맞는 사람을 찾아 줍니다.'], `
      flood_loads/carry flood_roof/tie flood_lamps/stand flood_food/cook flood_chest/search stairs:quiet_phone/visit flood:moving_in/lift flood:chores/sweep flood:gathering/back
      bridge_dog/ring flood_loads/link flood_chest/spread inn:fine/crowd stairs:lend/connect flood:moving_in/tell`),
    f('way', ['손수 고쳐 주기', '고장 난 것은 내 손으로 이어 붙입니다.'], ['함께 쓸 방법 만들기', '다음에는 여럿이 할 수 있게 길을 냅니다.'], `
      bridge_dog/untie flood_kite/mend market:broken_pencil/split flood:teach/hands
      stairs_loom/hand flood_lamps/draw flood_food/rule flood_kite/many stairs:mistake/system ferry:young_asks/back ferry:spare/gather starpass:old_story/share`),
  ],
  beyond: [
    f('leave', ['두고 가기', '쓸 사람이 있으면 내 것을 놓고 갑니다.'], ['품에 간직하기', '지나온 자국이 담긴 것은 곁에 둡니다.'], `
      inn_farewell/note stairs_cairn/gather star_fire/leave star_leave/leave ferry:spare/aside flood:photos/send starpass:pretty/hand
      star_umbrella/take star_leave/keep star_dawn/tidy market:shell/day inn:drifted/photo ferry:spare/self flood:photos/hold`),
    f('pass', ['받은 것을 다음 사람에게 잇기', '내가 받은 것을 다른 이에게 돌립니다.'], ['지나온 길을 되짚기', '어디서 어떻게 왔는지를 하나씩 꺼내 봅니다.'], `
      stairs_loom/hand star_open/next star_umbrella/pass market:shell/give inn:drifted/pass stairs:ten_years/hand flood:teach/until starpass:sorry/others starpass:half_done/pass starpass:table/spare
      star_open/trace star_fire/recall star_question/trace star_child/road inn:birthday/changed stairs:ten_years/count ferry:reunion/recall starpass:old_story/mine starpass:pretty/how`),
    f('far', ['먼 뒷날을 내다보기', '내가 못 볼 때까지를 셈에 넣습니다.'], ['지금 내 자리를 보기', '멀리보다 내 창에서 보이는 것을 고릅니다.'], `
      ferry_letter/continue star_map/reach star_question/sky star_child/seed stairs:credit/fine flood:tree/shade starpass:bright_night/after
      star_map/match flood:tree/window starpass:bright_night/with`),
  ],
});

const table = new Map();
for (const [dim, list] of Object.entries(FACETS)) for (const facet of list) for (const pick of facet.picks) {
  if (!table.has(`${dim} ${pick}`)) table.set(`${dim} ${pick}`, facet.id);
}
/** 근거 하나(result.evidence의 원소)가 드러낸 결. 표시해 두지 않은 선택이면 null. */
export const facetOf = (e) => table.get(`${e.dim} ${e.itemId ? `${e.region}:${e.itemId}/${e.answerId}` : `${e.sceneId}/${e.choiceId}`}`) ?? null;
