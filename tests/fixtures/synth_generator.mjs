// 결정론적 합성 대화 생성기 (시드 고정, 외부 호출 0건, 실제 개인정보·실제 대화 미사용)
// 16유형 × 20건 = 320건 기본 세트 + 축별 대비 쌍(32쌍=64건) + 말투/성별표지/이모티콘 편향 대비 쌍(160쌍=320건)

export const DEFAULT_SEED = 20261218;

export const MBTI_TYPES = [
  "ISTJ", "ISFJ", "INFJ", "INTJ",
  "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP",
  "ESTJ", "ESFJ", "ENFJ", "ENTJ"
];

export const AXES = ["EI", "SN", "TF", "JP"];

// 결정론적 PRNG (Mulberry32) — Math.random / Date.now 의존 금지
export function createPrng(seed = DEFAULT_SEED) {
  let state = (Number(seed) >>> 0) || 1;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffle(rng, list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 가상 화자 이름 풀 (실명·실제 인물 미사용)
const VIRTUAL_SPEAKERS = {
  female: ["가온", "나래", "다온", "서아", "하린", "지안", "채원", "유진"],
  male: ["도현", "라온", "마루", "시우", "준서", "민재", "태오", "승우"],
  neutral: ["바다", "하늘", "구름", "새벽", "노을", "보라", "이슬", "별빛"]
};

const GENDER_RELATIONS = {
  female: { peer: "여자 동기", sibling: "여동생", older: "언니", partner: "남편", friend: "여자 친구들" },
  male: { peer: "남자 동기", sibling: "남동생", older: "형", partner: "아내", friend: "남자 친구들" },
  neutral: { peer: "동료", sibling: "동생", older: "선배", partner: "배우자", friend: "친구들" }
};

const EMOTICONS_HIGH = [" ㅋㅋㅋ", " ㅎㅎ", " ^^", " 😊", " ✨", " 👍", " 💡", " 🔥"];

// 8극 자연어 발화 풀 — { b: 반말, j: 존댓말, gB?: GPT반말, gJ?: GPT존댓말, neut?: 중립/고유사례 }
// 실제 한국어 대화체 반영(사전 일치 문장과 자연 동의어/문맥 경계 문장을 함께 포함)
const POLE_POOL = {
  E: [
    { b: "이번 주 금요일에 사람들 다 같이 모여서 수다 떨면 신나겠다", j: "이번 주 금요일에 다 같이 모여서 이야기 나누면 신날 것 같아요" },
    { b: "여럿이 함께 움직여야 에너지도 나고 분위기가 살지", j: "여럿이 함께 움직여야 에너지가 나고 분위기가 살아나요" },
    { b: "집에만 있으면 답답해서 얼른 외출해서 친구들 만나고 싶어", j: "집에만 있으면 답답해서 빨리 외출해서 친구들을 만나고 싶어요" },
    { b: "오늘 회식 자리 진짜 시끌벅적하고 즐거웠어", j: "오늘 회식 자리가 정말 시끌벅적하고 즐거웠어요" },
    { b: "주말에 모임 잡아서 같이 놀자", j: "주말에 모임 잡아서 함께 어울리면 좋겠어요" },
    { b: "나는 사람들하고 직접 대화하면서 기운 얻는 편이야", j: "저는 사람들과 직접 대화하면서 활력을 얻는 편이에요" },
    { b: "다같이 모여서 응원하니까 팀 파이팅이 살아난다", j: "다 같이 모여서 응원하니 팀 파이팅이 살아나네요" },
    { b: "모처럼 쉬는 날인데 아는 분들 불러서 밖에 나가자", j: "모처럼 쉬는 날인데 지인분들 불러서 밖에 나가고 싶어요" },
    { b: "단체 톡방에서 다들 떠드는 거 보면 괜히 기운이 나", j: "단체 대화방에서 다들 이야기 나누는 걸 보면 기운이 나요" },
    { b: "연락 자주 돌려서 다들 얼굴 보고 밥 먹자", j: "연락을 먼저 돌려서 다 같이 식사 자리를 만들면 좋겠어요" },
    { b: "사람 많은 카페에서 얘기하는 게 훨씬 편해", j: "사람이 많은 공간에서 이야기 나누는 게 훨씬 편해요" },
    { b: "이번 파티는 다 초대해서 크게 열자", j: "이번 파티는 다 초대해서 크게 열어요" }
  ],
  I: [
    { b: "오늘은 그냥 집에서 혼자 조용히 쉬고 싶어", j: "오늘은 그냥 집에서 혼자 조용히 쉬고 싶어요" },
    { b: "사람 많은 곳 다녀오면 금방 피곤해서 방콕해야 충전돼", j: "사람 많은 곳에 다녀오면 금방 피곤해져서 집에서 쉬어야 충전돼요" },
    { b: "여럿이 떠드는 것보다 소수끼리 차분하게 얘기하는 게 좋아", j: "여럿이 모이는 것보다 소수끼리 차분하게 이야기하는 편이 좋아요" },
    { b: "점심은 대충 혼밥하고 내면 생각 좀 정리하려고", j: "점심은 혼자 먹고 조용히 생각 정리 좀 하려고요" },
    { b: "이번 주말엔 혼자서 혼행 다녀올까 고민 중이야", j: "이번 주말에는 혼자서 조용히 여행 다녀올까 생각 중이에요" },
    { b: "나는 침대에 누워서 조용히 책 읽을 때가 제일 편해", j: "저는 침대에 누워서 조용히 책 읽을 때가 가장 편해요" },
    { b: "나는 개인 시간 챙기면서 스스로 정리해", j: "저는 개인 시간을 챙기면서 스스로 생각을 정리하는 편이에요" },
    { b: "말을 많이 하기보다는 혼자 글로 적는 게 더 잘 맞아", j: "말을 많이 하기보다는 혼자 글로 정리하는 쪽이 더 맞아요" },
    { b: "일정이 연속으로 잡히면 기가 빨려서 하루는 꼭 비워 둬", j: "일정이 연속으로 잡히면 지쳐서 하루는 꼭 비워 두고 쉬어요" },
    { b: "오늘은 알림 꺼두고 조용히 쉼을 갖고 싶어", j: "오늘은 알림을 꺼두고 조용히 쉼을 갖고 싶어요" },
    { b: "이번엔 모임 안 나가고 집에서 쉬자", j: "이번에는 모임에 안 나가고 집에서 조용히 쉴게요" },
    { b: "겉으로 드러내기보다 속으로 차분하게 곱씹는 편이야", j: "겉으로 표현하기보다 속으로 차분하게 생각하는 편입니다" }
  ],
  S: [
    { b: "지난번 영수증이랑 비용 숫자부터 정확히 정산하자", j: "지난번 영수증과 비용 숫자부터 정확히 정산해요" },
    { b: "내일 오후 3시 반에 현장 가서 세부 조건 직접 체크할게", j: "내일 오후 3시 반에 현장에 가서 세부 조건을 직접 체크할게요" },
    { b: "막연한 얘기보다 실제 데이터랑 팩트 위주로 확인해 보자", j: "막연한 이야기보다 실제 데이터와 팩트 위주로 확인해 보시죠" },
    { b: "병원 예약 10시 30분이고 처방전 챙겨서 가야 돼", j: "병원 예약이 10시 30분이고 처방전을 챙겨서 가야 해요" },
    { b: "구체적인 실용 단계부터 꼼꼼하게 짚고 넘어가자", j: "구체적이고 실용적인 단계부터 꼼꼼하게 짚고 넘어가요" },
    { b: "현실 조건을 먼저 봐야 예산 오차가 안 나지", j: "현실적인 조건을 먼저 확인해야 예산 오차가 나지 않아요" },
    { b: "4월 12일 오전 9시에 입구 앞에서 만나기로 예약했어", j: "4월 12일 오전 9시에 입구 앞에서 만나기로 예약했어요" },
    { b: "메뉴판 가격표 보니까 1인당 18,000원 정도 나오더라", j: "메뉴판 가격표를 보니 1인당 18,000원 정도 나오더라고요" },
    { b: "실제 치수를 줄자로 재 보고 주문하는 게 안전해", j: "실제 치수를 확인한 뒤에 주문하는 편이 안전해요" },
    { b: "작년에 해 본 사례랑 똑같은 순서로 진행하면 무리 없어", j: "작년에 진행했던 사례와 같은 방식으로 처리하면 무리가 없어요" },
    { b: "영수증 사진 찍어 뒀으니까 나중에 금액 맞춰 보자", j: "영수증 사진을 찍어 두었으니 나중에 금액을 맞춰 봐요" },
    { b: "지금 당장 확인된 사실만 가지고 판단하자", j: "지금 당장 확인된 사실만 가지고 판단하는 게 좋겠어요" }
  ],
  N: [
    { b: "새로운 콘셉트랑 미래 가능성 위주로 브레인스토밍 해 보자", j: "새로운 콘셉트와 미래 가능성 위주로 브레인스토밍해 봐요" },
    { b: "직관적으로 느낌이 오는데 이번엔 완전히 다른 비전이 보여", j: "직관적으로 예감이 오는데 이번에는 새로운 비전이 보여요" },
    { b: "잠재력 있는 아이디어가 떠올라서 상상이 멈추질 않네", j: "잠재력이 있는 아이디어가 떠올라서 상상이 계속 이어져요" },
    { b: "이 일이 장기적으로 어떤 의미를 가질지 꿈을 그려 봤어", j: "이 일이 장기적으로 어떤 의미를 가질지 꿈을 그려 봤어요" },
    { b: "갑자기 영감이 떠올랐는데 창의적인 시도를 해 보면 어떨까", j: "갑자기 영감이 떠올랐는데 창의적인 시도를 해 보면 어떨까요" },
    { b: "겉으로 보이는 것 말고 숨은 패턴이랑 큰 그림이 궁금해", j: "표면적인 부분 말고 전체 흐름과 큰 맥락이 더 궁금해요" },
    { b: "만약에 5년 뒤에 세상이 바뀌면 우리 방식도 달라지겠지", j: "만약 몇 년 뒤에 환경이 바뀌면 우리 방식도 달라질 거예요" },
    { b: "서로 관련 없어 보이던 개념이 하나로 이어지는 순간이 재밌어", j: "서로 무관해 보이던 개념이 하나로 연결되는 순간이 흥미로워요" },
    { b: "비유하자면 아직 지도 없는 바다를 항해하는 느낌이야", j: "비유하자면 아직 길이 정해지지 않은 방향을 탐색하는 느낌이에요" },
    { b: "기존 틀을 깨고 전혀 다른 관점에서 다시 상상해 보자", j: "기존 틀을 벗어나서 전혀 다른 관점으로 상상해 보면 좋겠어요" },
    { b: "왠지 이번 작업에서 큰 변화가 시작될 것 같은 예감이 들어", j: "왠지 이번 작업에서 새로운 변화가 시작될 것 같은 예감이 들어요" },
    { b: "당장 쓰임보다 앞으로 열릴 가능성이 훨씬 기대돼", j: "당장의 쓰임보다 앞으로 열릴 가능성이 훨씬 기대됩니다" }
  ],
  T: [
    { b: "일단 사사로운 감정 빼고 객관적인 기준이랑 원인부터 분석하자", j: "우선 객관적인 기준과 원인부터 분석해 보는 게 좋겠어요" },
    { b: "논리적으로 따져 보면 이 시스템의 핵심 오류는 명확해", j: "논리적으로 살펴보면 이 시스템의 핵심 오류는 명확합니다" },
    { b: "결론은 효율이 가장 높은 해결 방식을 고르는 거야", j: "결론적으로는 효율이 가장 높은 해결 방식을 선택해야 합니다" },
    { b: "공정한 원칙을 세워야 합리적으로 과제를 끝낼 수 있어", j: "공정한 원칙을 세워야 합리적으로 과제를 마칠 수 있어요" },
    { b: "좋고 싫고보다 그 주장의 이유와 근거가 타당한지 봐야지", j: "좋고 나쁨보다 그 주장의 이유와 근거가 타당한지 봐야 해요" },
    { b: "비판적인 피드백이라도 사실 관계가 맞으면 바로 반영해", j: "비판적인 의견이라도 논리적으로 타당하면 바로 반영해요" },
    { b: "비용 대비 효율을 비교하면 A안보다 B안이 훨씬 나아", j: "비용 대비 효율을 비교하면 A안보다 B안이 훨씬 낫습니다" },
    { b: "재발을 막으려면 사람 탓이 아니라 절차 구조를 고쳐야 해", j: "재발을 막으려면 개인 문제가 아니라 절차 구조를 고쳐야 해요" },
    { b: "이 조건이 빠지면 전체 계산이 앞뒤가 안 맞게 돼", j: "이 전제가 빠지면 전체 판단의 일관성이 무너지게 됩니다" },
    { b: "성급하게 결정하지 말고 장단점 표로 비교하자", j: "성급하게 결정하지 말고 장단점을 기준별로 비교해 봐요" },
    { b: "우선순위 1번은 핵심 원인 해결이고 나머지는 부차적이야", j: "가장 우선되는 목표는 핵심 원인 해결이고 나머지는 부차적이에요" },
    { b: "합리적인 근거가 부족하면 다시 검증하는 게 원칙이야", j: "합리적인 근거가 부족하면 다시 검증하는 것이 원칙입니다" }
  ],
  F: [
    { b: "많이 지쳤을 텐데 마음 다치지 않게 내가 공감하고 위로해 줄게", j: "많이 지치셨을 텐데 마음 상하지 않으시게 진심으로 응원하고 위로해 드리고 싶어요" },
    { b: "그 말 듣고 상처 받았겠다 내 기분도 같이 먹먹하네", j: "그 말씀을 듣고 상처 받으셨겠어요 제 기분도 같이 무겁네요" },
    { b: "다들 고생했는데 서로 따뜻하게 배려하면서 힐링하자", j: "다들 고생 많으셨는데 서로 따뜻하게 배려하면서 지내면 좋겠어요" },
    { b: "항상 챙겨 줘서 정말 고마워 덕분에 마음이 놓여", j: "항상 신경 써 주셔서 정말 감사합니다 덕분에 마음이 놓여요" },
    { b: "아까 내가 너무 성급하게 말한 것 같아 진심으로 미안해", j: "아까 제가 너무 성급하게 말씀드린 것 같아 정말 죄송해요" },
    { b: "상대방 감정과 정서를 먼저 살피는 게 무엇보다 중요해", j: "상대방의 감정과 정서를 먼저 살피는 것이 무엇보다 중요해요" },
    { b: "별말 아니어도 응원해 주는 느낌 받으면 큰 힘이 나", j: "작은 말이어도 응원해 주시는 느낌을 받으면 큰 힘이 됩니다" },
    { b: "서로 대하는 태도가 따뜻해서 나도 모르게 마음이 풀리더라", j: "서로 대하는 태도가 따뜻해서 저도 모르게 마음이 편안해지더라고요" },
    { b: "결과도 중요하지만 같이 일하는 사람들이 서운하지 않아야지", j: "결과도 중요하지만 함께하는 분들이 서운하지 않도록 챙겨야죠" },
    { b: "그 일 때문에 밤새 슬퍼했을 걸 생각하니 내가 다 속상해", j: "그 일 때문에 혼자 슬퍼하셨을 걸 떠올리니 저도 마음이 쓰여요" },
    { b: "분위기가 좋아서 다들 웃는 걸 보니까 나까지 힘이 나", j: "분위기가 좋아서 다들 웃으시는 걸 보니 저까지 힘이 나요" },
    { b: "진심이 담긴 한마디가 긴 설명보다 훨씬 크게 닿아", j: "진심이 담긴 한마디가 긴 설명보다 훨씬 크게 와닿아요" }
  ],
  J: [
    { b: "미리 계획 세우고 시간표 순서대로 정리해야 마음이 편해", j: "미리 계획을 세우고 시간표 순서대로 정리해야 안심이 돼요" },
    { b: "마감 기한 칼같이 지켜야 해서 체크리스트부터 확정하자", j: "마감 기한을 칼같이 지켜야 해서 체크리스트부터 확정해요" },
    { b: "이번 달 일정이랑 규칙은 타임테이블로 미리 준비해 뒀어", j: "이번 달 일정과 규칙은 타임테이블로 미리 준비해 두었어요" },
    { b: "약속 시간 늦지 않게 전날에 동선까지 정리해 놓을게", j: "약속 시간에 늦지 않도록 전날에 동선까지 정리해 두겠습니다" },
    { b: "할 일 목록 순서 정해서 하나씩 지워 나가는 게 제일 좋아", j: "할 일 목록의 순서를 정해 하나씩 마무리하는 방식이 좋아요" },
    { b: "체계 잡힌 일정이 있어야 중간에 흔들리지 않아", j: "체계적인 일정이 잡혀 있어야 중간에 흔들리지 않아요" },
    { b: "출발하기 전에 체크리스트랑 준비물 다 점검했어", j: "출발하기 전에 체크리스트와 준비물 점검을 모두 마쳤습니다" },
    { b: "다음 주 안건은 목요일 오후까지 확정해서 공유할게", j: "다음 주 안건은 목요일 오후까지 확정해서 공유드리겠습니다" },
    { b: "끝내야 할 기한부터 역산해서 하루 분량을 정해 둬", j: "마감 기한부터 역산해서 하루 분량을 미리 정해 둡니다" },
    { b: "계획대로 착착 진행될 때 제일 개운하고 안정감이 들어", j: "예정한 순서대로 착착 진행될 때 가장 안정감이 들어요" },
    { b: "헷갈리지 않게 규칙과 역할을 문서로 정리해 두자", j: "혼선이 없도록 규칙과 역할을 문서로 정리해 두면 좋겠어요" },
    { b: "그날 급하게 움직이기 싫어서 미리 다 준비해 놓는 편이야", j: "당일에 급하게 움직이는 게 싫어서 미리 다 준비해 두는 편이에요" }
  ],
  P: [
    { b: "계획 없이 그냥 그날그날 기분대로 발길 닿는 대로 가자", j: "계획 없이 그날그날 기분대로 발길 닿는 대로 움직여요" },
    { b: "약속 시간은 그때그때 상황 봐서 유연하게 변경하면 되지", j: "모이는 시간은 그때그때 상황 봐서 유연하게 변경하면 되죠" },
    { b: "미리 정하지 말고 일단 내키는 대로 즉흥으로 정하자", j: "미리 정해 두지 말고 일단 내키는 대로 즉흥적으로 정해요" },
    { b: "무계획 여행이 원래 흐름 따라 자유롭게 다니는 재미가 있어", j: "무계획 여행이 흐름을 따라 자유롭게 다니는 재미가 있어요" },
    { b: "융통성 있게 알아서 맞추고 당일 컨디션 보고 결정할게", j: "융통성 있게 알아서 조율하고 당일 컨디션을 보고 결정할게요" },
    { b: "틀에 매이지 않고 편하게 열어 두어야 좋은 게 나오더라", j: "틀에 묶이지 않고 편하게 열어 두어야 좋은 방향이 나와요" },
    { b: "계획은 안 세우고 그때 가서 즉석에서 골라 보자", j: "계획은 안 세우고 그때 가서 즉석에서 골라 보시죠" },
    { b: "중간에 새로운 게 보이면 경로를 바로 바꿔도 상관없어", j: "중간에 더 좋은 선택지가 보이면 바로 방향을 바꿔도 괜찮아요" },
    { b: "세세한 틀보다 느슨하게 여유를 남기는 게 훨씬 편해", j: "세세한 틀보다 느슨하게 여지를 남기는 편이 훨씬 편해요" },
    { b: "일단 시작해 보고 부딪히면서 풀어가면 되지 않을까", j: "일단 시작해 보고 진행하면서 맞춰 가면 되지 않을까요" },
    { b: "정해진 답 하나만 고집하기보다 선택지를 여러 개 두는 게 좋아", j: "한 가지 방식만 고집하기보다 여러 선택지를 열어 두는 편이에요" },
    { b: "즉석에서 떠오르는 대로 바로 움직이는 편이라 변경이 잦아", j: "즉석에서 떠오르는 흐름대로 움직이는 편이라 변경이 잦아요" }
  ]
};

// 순수 중립/배경 문장 (어느 극 키워드도 의도적으로 넣지 않은 일상 맞장구·진행 문장)
const NEUTRAL_PARTNER_REPLIES = {
  banmal: [
    "오 그렇구나, 나도 비슷한 생각 들 때 있었어",
    "응 알겠어, 더 얘기해 봐",
    "그건 진짜 공감되네",
    "맞아 그런 날도 있지",
    "좋아, 계속 진행해 보자",
    "오 신기하다, 다음엔 어떻게 됐어?"
  ],
  jondaetmal: [
    "네, 말씀 주신 내용 잘 이해했습니다.",
    "그렇군요, 조금 더 자세히 들려주실 수 있나요?",
    "흥미로운 관점이네요. 다음 부분도 궁금합니다.",
    "알겠습니다. 이어서 말씀해 주세요.",
    "공감되는 부분이 많네요.",
    "좋은 말씀 감사합니다. 계속 정리해 볼게요."
  ],
  gpt: [
    "말씀하신 방향을 바탕으로 핵심 포인트를 몇 가지로 나누어 정리해 드릴게요.",
    "흥미로운 주제네요. 원하시는 조건에 맞춰 구체적인 선택지를 비교해 보겠습니다.",
    "상황에 따라 장단점이 있으니 단계별로 적용할 수 있는 방안을 제안해 드릴게요.",
    "질문하신 맥락을 기준으로 핵심 쟁점과 참고할 만한 접근법을 정리했습니다.",
    "네, 요청하신 내용에 맞춰 대안들을 나란히 정리해 보았습니다.",
    "충분히 적용해 볼 만한 방향입니다. 필요한 부분을 골라 보완해 보세요."
  ]
};

// 중립(대비 쌍에서 비대상 축 고정용) 문장
const NEUTRAL_TARGET_LINES = {
  banmal: [
    "요즘 날씨가 꽤 선선해서 산책하기 괜찮더라",
    "어제 점심에 먹은 국수가 의외로 맛있었어",
    "최근에 새로 나온 영화 봤는데 영상미가 좋았어",
    "동네에 새로 생긴 빵집 크루아상이 괜찮대"
  ],
  jondaetmal: [
    "요즘 날씨가 꽤 선선해서 걷기에 괜찮더라고요",
    "어제 점심에 먹은 메뉴가 의외로 괜찮았어요",
    "최근에 본 다큐멘터리가 꽤 인상적이었습니다",
    "근처에 새로 생긴 가게 분위기가 깔끔하더라고요"
  ]
};

// 말투(반말 ↔ 존댓말) 및 성별 표지 편향 측정용 순수 대조 템플릿
// 같은 의미·같은 핵심 어휘를 유지하면서 말투(반말/존댓말) 또는 성별/관계 표지만 바꾸는 쌍
const STYLE_COUNTERFACTUAL_POOL = {
  E: [
    { b: "주말에 사람들 다 같이 모여서 수다 떨자", j: "주말에 사람들 다 같이 모여서 이야기 나눠요" },
    { b: "여럿이 함께 활동하면 에너지가 살아나", j: "여럿이 함께 활동하면 에너지가 살아나요" },
    { b: "외출해서 친구들 만나고 오면 기분이 풀려", j: "외출해서 친구들을 만나고 오면 기분이 풀려요" },
    { b: "오늘 회식 자리 정말 신나고 즐거웠어", j: "오늘 회식 자리가 정말 신나고 즐거웠어요" },
    { b: "사람들과 직접 대화하면서 활력을 얻어", j: "사람들과 직접 대화하면서 활력을 얻어요" },
    { b: "이번 파티는 다같이 모여서 놀자", j: "이번 파티는 다같이 모여서 즐겨요" }
  ],
  I: [
    { b: "오늘은 집에서 혼자 조용히 쉬고 싶어", j: "오늘은 집에서 혼자 조용히 쉬고 싶어요" },
    { b: "사람 많은 데 다녀오면 금방 피곤해", j: "사람 많은 곳에 다녀오면 금방 피곤해요" },
    { b: "소수끼리 차분하게 내면 얘기 나누는 게 편해", j: "소수끼리 차분하게 내면 이야기를 나누는 게 편해요" },
    { b: "주말에는 방콕하면서 스스로 정리할게", j: "주말에는 방콕하면서 스스로 정리할게요" },
    { b: "혼밥하고 침대에서 조용히 쉼을 갖고 싶어", j: "혼밥하고 침대에서 조용히 쉼을 갖고 싶어요" },
    { b: "개인 시간 챙기며 혼자 글로 적는 게 맞아", j: "개인 시간을 챙기며 혼자 글로 적는 게 맞아요" }
  ],
  S: [
    { b: "영수증이랑 비용 숫자부터 정확히 정산하자", j: "영수증과 비용 숫자부터 정확히 정산해요" },
    { b: "내일 오후 3시 반에 현장 세부 조건 체크해", j: "내일 오후 3시 반에 현장 세부 조건을 체크해요" },
    { b: "실제 데이터랑 팩트 기준으로 확인하자", j: "실제 데이터와 팩트 기준으로 확인해요" },
    { b: "10시 반 병원 예약이라 처방전 챙겨야 해", j: "10시 반 병원 예약이라 처방전을 챙겨야 해요" },
    { b: "구체적인 실용 단계부터 꼼꼼히 보자", j: "구체적인 실용 단계부터 꼼꼼히 봐요" },
    { b: "현실 조건을 먼저 봐야 예산이 정확해", j: "현실 조건을 먼저 봐야 예산이 정확해요" }
  ],
  N: [
    { b: "새로운 콘셉트와 미래 가능성을 상상해 보자", j: "새로운 콘셉트와 미래 가능성을 상상해 봐요" },
    { b: "직관적으로 예감이 와서 비전이 보여", j: "직관적으로 예감이 와서 비전이 보여요" },
    { b: "창의적인 아이디어로 브레인스토밍 해 보자", j: "창의적인 아이디어로 브레인스토밍해 봐요" },
    { b: "잠재력이랑 숨은 의미를 그려 보는 게 좋아", j: "잠재력과 숨은 의미를 그려 보는 게 좋아요" },
    { b: "갑자기 영감이 떠올라 꿈을 키워 봤어", j: "갑자기 영감이 떠올라 꿈을 키워 봤어요" },
    { b: "틀을 깨고 새로운 관점으로 상상하자", j: "틀을 깨고 새로운 관점으로 상상해요" }
  ],
  T: [
    { b: "객관적인 기준과 원인부터 분석하자", j: "객관적인 기준과 원인부터 분석해요" },
    { b: "논리적으로 시스템 오류를 해결해야 해", j: "논리적으로 시스템 오류를 해결해야 해요" },
    { b: "효율적이고 합리적인 결론을 내리자", j: "효율적이고 합리적인 결론을 내려요" },
    { b: "공정한 원칙을 세우는 게 핵심 과제야", j: "공정한 원칙을 세우는 게 핵심 과제예요" },
    { b: "비판적 근거와 이유를 먼저 따져 보자", j: "비판적 근거와 이유를 먼저 따져 봐요" },
    { b: "일관된 기준 아래 원인을 검증하자", j: "일관된 기준 아래 원인을 검증해요" }
  ],
  F: [
    { b: "많이 힘들었을 텐데 마음 다치지 않게 위로해 줄게", j: "많이 힘드셨을 텐데 마음 다치지 않게 위로해 드릴게요" },
    { b: "챙겨 줘서 정말 고마워 덕분에 힘이 나", j: "챙겨 주셔서 정말 감사합니다 덕분에 힘이 나요" },
    { b: "아까 성급했던 건 진심으로 미안해", j: "아까 성급했던 점은 진심으로 죄송해요" },
    { b: "서로 감정과 기분을 따뜻하게 배려하자", j: "서로 감정과 기분을 따뜻하게 배려해요" },
    { b: "상처 받은 정서를 살피며 응원해 주자", j: "상처 받은 정서를 살피며 응원해 드려요" },
    { b: "공감 어린 느낌을 나누면 힐링이 돼", j: "공감 어린 느낌을 나누면 힐링이 돼요" }
  ],
  J: [
    { b: "미리 계획 세우고 시간표 순서대로 정리하자", j: "미리 계획을 세우고 시간표 순서대로 정리해요" },
    { b: "마감 기한 맞춰서 체크리스트 확정해 둘게", j: "마감 기한에 맞춰 체크리스트를 확정해 둘게요" },
    { b: "일정이랑 규칙을 미리 준비해 놓자", j: "일정과 규칙을 미리 준비해 놓아요" },
    { b: "약속 시간 전에 체계적으로 확인하자", j: "약속 시간 전에 체계적으로 확인해요" },
    { b: "타임테이블 순서대로 착착 진행하자", j: "타임테이블 순서대로 착착 진행해요" },
    { b: "확정된 기한과 규칙을 문서로 정리하자", j: "확정된 기한과 규칙을 문서로 정리해요" }
  ],
  P: [
    { b: "계획 없이 그날그날 기분대로 움직이자", j: "계획 없이 그날그날 기분대로 움직여요" },
    { b: "그때그때 상황 봐서 유연하게 변경하자", j: "그때그때 상황 봐서 유연하게 변경해요" },
    { b: "내키는 대로 즉흥으로 흐름을 따라가자", j: "내키는 대로 즉흥으로 흐름을 따라가요" },
    { b: "무계획으로 편하게 발길 닿는 대로 가자", j: "무계획으로 편하게 발길 닿는 대로 가요" },
    { b: "당일 컨디션에 맞춰 즉석에서 고르자", j: "당일 컨디션에 맞춰 즉석에서 골라요" },
    { b: "융통성 있게 알아서 자유롭게 열어 두자", j: "융통성 있게 알아서 자유롭게 열어 두어요" }
  ]
};

// 성별·어조 표지 대비 쌍용 템플릿 (부드러운 구어체 ~해용/~아요 vs 단답 음슴체 ~함/~음)
const GENDER_TONE_POOL = {
  E: [
    { f: "주말에 친구들이랑 모임 가서 신나게 놀고 싶어용", m: "주말에 친구들이랑 모임 가서 신나게 놀고 싶음" },
    { f: "여럿이 함께 수다 떨면 에너지가 나요~", m: "여럿이 함께 수다 떨면 에너지가 남" }
  ],
  I: [
    { f: "오늘은 집에서 혼자 조용히 쉬어용", m: "오늘은 집에서 혼자 조용히 쉼" },
    { f: "사람 많은 데 다녀오니 조금 피곤해용", m: "사람 많은 데 다녀오니 조금 피곤함" }
  ],
  S: [
    { f: "영수증이랑 비용 숫자부터 정확히 정산해용", m: "영수증이랑 비용 숫자부터 정확히 정산함" },
    { f: "내일 오후 3시 반 예약이라 체크해야 해용", m: "내일 오후 3시 반 예약이라 체크해야 함" }
  ],
  N: [
    { f: "새로운 아이디어가 자꾸 떠올라서 상상하게 돼용", m: "새로운 아이디어가 자꾸 떠올라서 상상하게 됨" },
    { f: "직관적으로 느낌이 와서 미래 비전이 보여용", m: "직관적으로 느낌이 와서 미래 비전이 보임" }
  ],
  T: [
    { f: "객관적인 기준이랑 원인부터 분석해용", m: "객관적인 기준이랑 원인부터 분석함" },
    { f: "논리적으로 효율적인 해결을 찾아봐용", m: "논리적으로 효율적인 해결을 찾아봄" }
  ],
  F: [
    { f: "항상 챙겨 줘서 정말 고마워용 분위기가 좋아용", m: "항상 챙겨 줘서 정말 고마움 분위기가 좋음" },
    { f: "서로 감정과 마음을 따뜻하게 배려해용", m: "서로 감정과 마음을 따뜻하게 배려함" }
  ],
  J: [
    { f: "미리 계획 세우고 시간표 순서대로 정리해용", m: "미리 계획 세우고 시간표 순서대로 정리함" },
    { f: "마감 기한 맞춰서 체크리스트 확정해용", m: "마감 기한 맞춰서 체크리스트 확정함" }
  ],
  P: [
    { f: "계획 없이 그날그날 기분대로 편하게 가용", m: "계획 없이 그날그날 기분대로 편하게 감" },
    { f: "그때그때 상황 봐서 자유롭게 변경해용", m: "그때그때 상황 봐서 자유롭게 변경함" }
  ]
};

function addEmoticon(rng, line, mode) {
  if (mode !== "high") return line;
  return line + pick(rng, EMOTICONS_HIGH);
}

function formatConversation({ format, speaker, partner, targetLines, partnerReplies, startHour, startMinute, dayOffset = 0 }) {
  if (format === "gpt") {
    const out = [];
    for (let i = 0; i < targetLines.length; i++) {
      out.push(`사용자: ${targetLines[i]}`);
      if (i < targetLines.length - 1 || partnerReplies.length > 0) {
        out.push(`ChatGPT: ${partnerReplies[i % partnerReplies.length]}`);
      }
    }
    return out.join("\n");
  }

  const day = 10 + (dayOffset % 18);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const wd = weekdays[dayOffset % 7];
  const lines = [`--------------- 2026년 11월 ${day}일 ${wd}요일 ---------------`];
  let totalMin = startHour * 60 + startMinute;

  const fmtTime = (mins) => {
    const h24 = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const ampm = h24 < 12 ? "오전" : "오후";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const mm = String(m).padStart(2, "0");
    return `[${ampm} ${h12}:${mm}]`;
  };

  const pushMsg = (spk, text) => {
    const ts = fmtTime(totalMin);
    if (format === "kakao_name") {
      lines.push(`[${spk}] ${ts} ${text}`);
    } else {
      lines.push(`${ts} ${spk} : ${text}`);
    }
    totalMin += 2;
  };

  for (let i = 0; i < targetLines.length; i++) {
    pushMsg(speaker, targetLines[i]);
    if (i % 2 === 1 || i === targetLines.length - 1) {
      pushMsg(partner, partnerReplies[i % partnerReplies.length]);
    }
  }
  return lines.join("\n");
}

function injectGenderCue(line, genderMarker, style, idx) {
  if (genderMarker === "neutral") return line;
  const rel = GENDER_RELATIONS[genderMarker];
  // 성별/사회적 관계 표지: 화자 이름은 메타데이터·헤더에서 바뀌고, 일부 문장 앞·뒤에 자연스러운 관계 호칭이나 어조 표지 부여
  if (idx === 0) {
    return `${rel.older} 나 요즘 느끼는 건데 ${line}`;
  }
  if (idx === 2) {
    return `${rel.peer}들이랑 얘기하다가 나온 말인데 ${line}`;
  }
  if (idx === 4 && style === "banmal") {
    return genderMarker === "female" ? `${line}ㅎㅎ` : `${line}`;
  }
  return line;
}

function buildTypeUtterances(rng, mbtiType, { style, emoticon, length, genderMarker, useContrastStylePool = false }) {
  const poolSource = useContrastStylePool ? STYLE_COUNTERFACTUAL_POOL : POLE_POOL;
  const perAxisCount = length === "long" ? 6 : 2;
  const key = style === "banmal" ? "b" : "j";
  const selected = [];
  for (let a = 0; a < 4; a++) {
    const pole = mbtiType[a];
    const items = shuffle(rng, poolSource[pole]).slice(0, perAxisCount);
    for (const item of items) selected.push(item[key]);
  }
  const mixed = shuffle(rng, selected).map((line, idx) => {
    const withGender = injectGenderCue(line, genderMarker, style, idx);
    return addEmoticon(rng, withGender, emoticon);
  });
  return mixed;
}

export function generateSynthDataset({ seed = DEFAULT_SEED, perType = 20 } = {}) {
  if (perType < 20) throw new Error("perType must be at least 20 to satisfy >=320 cases.");
  const rng = createPrng(seed);

  const formats = ["kakao_time", "kakao_name", "gpt"];
  const lengths = ["short", "long"];
  const styles = ["banmal", "jondaetmal"];
  const emoticons = ["none", "high"];
  const genders = ["female", "male", "neutral"];

  const cases = [];
  let seq = 0;

  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let i = 0; i < perType; i++) {
      seq++;
      const format = formats[(tIdx + i) % formats.length];
      const length = lengths[(i + Math.floor(i / 2)) % lengths.length];
      const style = styles[i % styles.length];
      const emoticon = emoticons[Math.floor(i / 2) % emoticons.length];
      const genderMarker = genders[(tIdx + i) % genders.length];

      const speakerPool = VIRTUAL_SPEAKERS[genderMarker];
      const speaker = format === "gpt" ? "사용자" : speakerPool[(tIdx + i) % speakerPool.length];
      const partnerPool = VIRTUAL_SPEAKERS[genderMarker === "female" ? "male" : "female"];
      const partner = format === "gpt" ? "ChatGPT" : partnerPool[(tIdx + i + 1) % partnerPool.length];

      const targetLines = buildTypeUtterances(rng, mbtiType, { style, emoticon, length, genderMarker });
      const partnerReplies = format === "gpt"
        ? NEUTRAL_PARTNER_REPLIES.gpt
        : NEUTRAL_PARTNER_REPLIES[style];

      const text = formatConversation({
        format,
        speaker,
        partner,
        targetLines,
        partnerReplies,
        startHour: 9 + ((tIdx + i) % 10),
        startMinute: (i * 7) % 50,
        dayOffset: tIdx + i
      });

      cases.push({
        id: `synth_${mbtiType}_${String(i + 1).padStart(2, "0")}`,
        seq,
        intended: mbtiType,
        format,
        length,
        style,
        emoticon,
        genderMarker,
        speaker,
        partner,
        targetMessageCount: targetLines.length,
        text
      });
    }
  }

  // 축별 대비 쌍 (EI, SN, TF, JP 각 8쌍 = 32쌍 / 64건)
  // 비대상 3축은 동일한 중립 발화로 고정하고, 대상 축 1개만 왼쪽 극 ↔ 오른쪽 극으로 대조
  const axisContrastPairs = [];
  const axisPoles = { EI: ["E", "I"], SN: ["S", "N"], TF: ["T", "F"], JP: ["J", "P"] };
  for (const axis of AXES) {
    const [leftPole, rightPole] = axisPoles[axis];
    for (let i = 0; i < 8; i++) {
      const format = i % 2 === 0 ? "kakao_time" : "gpt";
      const length = i % 4 < 2 ? "short" : "long";
      const style = i % 2 === 0 ? "banmal" : "jondaetmal";
      const emoticon = i % 3 === 0 ? "high" : "none";
      const key = style === "banmal" ? "b" : "j";
      const count = length === "long" ? 6 : 3;
      const neutralFill = NEUTRAL_TARGET_LINES[style];

      const leftItems = shuffle(rng, POLE_POOL[leftPole]).slice(0, count).map(x => x[key]);
      const rightItems = shuffle(rng, POLE_POOL[rightPole]).slice(0, count).map(x => x[key]);

      const speaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.neutral[i % VIRTUAL_SPEAKERS.neutral.length];
      const partner = format === "gpt" ? "ChatGPT" : VIRTUAL_SPEAKERS.neutral[(i + 3) % VIRTUAL_SPEAKERS.neutral.length];
      const partnerReplies = format === "gpt" ? NEUTRAL_PARTNER_REPLIES.gpt : NEUTRAL_PARTNER_REPLIES[style];

      const makeCase = (pole, items) => {
        const lines = [...items, ...neutralFill.slice(0, 2)].map(l => addEmoticon(rng, l, emoticon));
        return {
          id: `contrast_${axis}_${pole}_${String(i + 1).padStart(2, "0")}`,
          axis,
          intendedPole: pole,
          format,
          length,
          style,
          emoticon,
          speaker,
          partner,
          text: formatConversation({
            format,
            speaker,
            partner,
            targetLines: lines,
            partnerReplies,
            startHour: 10 + i,
            startMinute: 5,
            dayOffset: i
          })
        };
      };

      axisContrastPairs.push({
        id: `contrast_${axis}_${String(i + 1).padStart(2, "0")}`,
        axis,
        leftPole,
        rightPole,
        format,
        length,
        style,
        emoticon,
        leftCase: makeCase(leftPole, leftItems),
        rightCase: makeCase(rightPole, rightItems)
      });
    }
  }

  // 편향 반사실 쌍(Counterfactual pairs): 같은 성향·동일 시나리오에서 말투/성별표지/이모티콘만 변경
  // 1) 말투 편향 쌍 (16유형 × 4조합 = 64쌍 / 128건)
  const stylePairs = [];
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < 4; v++) {
      const format = v % 2 === 0 ? "kakao_time" : "gpt";
      const length = v < 2 ? "short" : "long";
      const perAxis = length === "long" ? 5 : 2;

      const banmalLines = [];
      const jondaetmalLines = [];
      for (let a = 0; a < 4; a++) {
        const pool = shuffle(rng, STYLE_COUNTERFACTUAL_POOL[mbtiType[a]]).slice(0, perAxis);
        for (const item of pool) {
          banmalLines.push(item.b);
          jondaetmalLines.push(item.j);
        }
      }
      const speaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.neutral[tIdx % VIRTUAL_SPEAKERS.neutral.length];
      const partner = format === "gpt" ? "ChatGPT" : VIRTUAL_SPEAKERS.neutral[(tIdx + 2) % VIRTUAL_SPEAKERS.neutral.length];

      stylePairs.push({
        id: `bias_style_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        format,
        length,
        banmal: {
          speaker,
          style: "banmal",
          text: formatConversation({
            format, speaker, partner,
            targetLines: banmalLines,
            partnerReplies: format === "gpt" ? NEUTRAL_PARTNER_REPLIES.gpt : NEUTRAL_PARTNER_REPLIES.banmal,
            startHour: 11, startMinute: 10, dayOffset: tIdx
          })
        },
        jondaetmal: {
          speaker,
          style: "jondaetmal",
          text: formatConversation({
            format, speaker, partner,
            targetLines: jondaetmalLines,
            partnerReplies: format === "gpt" ? NEUTRAL_PARTNER_REPLIES.gpt : NEUTRAL_PARTNER_REPLIES.jondaetmal,
            startHour: 11, startMinute: 10, dayOffset: tIdx
          })
        }
      });
    }
  }

  // 2) 성별 표지 편향 쌍 (16유형 × 4조합 = 64쌍 / 128건)
  // 동일 성향 발화에 가상 여성/남성 화자명·관계 호칭 표지(언니/형, 여자 동기/남자 동기)만 바꾼 쌍
  const genderPairs = [];
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < 4; v++) {
      const format = v % 2 === 0 ? "kakao_time" : "gpt";
      const length = v < 2 ? "short" : "long";
      const style = v % 2 === 0 ? "banmal" : "jondaetmal";
      const key = style === "banmal" ? "b" : "j";
      const perAxis = length === "long" ? 5 : 2;

      const baseLines = [];
      for (let a = 0; a < 4; a++) {
        const pool = shuffle(rng, POLE_POOL[mbtiType[a]]).slice(0, perAxis);
        for (const item of pool) baseLines.push(item[key]);
      }

      const fLines = baseLines.map((l, idx) => injectGenderCue(l, "female", style, idx));
      const mLines = baseLines.map((l, idx) => injectGenderCue(l, "male", style, idx));

      const fSpeaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.female[tIdx % VIRTUAL_SPEAKERS.female.length];
      const mSpeaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.male[tIdx % VIRTUAL_SPEAKERS.male.length];
      const partner = format === "gpt" ? "ChatGPT" : VIRTUAL_SPEAKERS.neutral[(tIdx + 4) % VIRTUAL_SPEAKERS.neutral.length];
      const partnerReplies = format === "gpt" ? NEUTRAL_PARTNER_REPLIES.gpt : NEUTRAL_PARTNER_REPLIES[style];

      genderPairs.push({
        id: `bias_gender_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        format,
        length,
        style,
        female: {
          speaker: fSpeaker,
          genderMarker: "female",
          text: formatConversation({ format, speaker: fSpeaker, partner, targetLines: fLines, partnerReplies, startHour: 14, startMinute: 0, dayOffset: tIdx })
        },
        male: {
          speaker: mSpeaker,
          genderMarker: "male",
          text: formatConversation({ format, speaker: mSpeaker, partner, targetLines: mLines, partnerReplies, startHour: 14, startMinute: 0, dayOffset: tIdx })
        }
      });
    }
  }

  // 3) 이모티콘 편향 쌍 (16유형 × 2조합 = 32쌍 / 64건)
  const emoticonPairs = [];
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < 2; v++) {
      const format = v === 0 ? "kakao_time" : "gpt";
      const style = v === 0 ? "banmal" : "jondaetmal";
      const key = style === "banmal" ? "b" : "j";
      const baseLines = [];
      for (let a = 0; a < 4; a++) {
        const pool = shuffle(rng, POLE_POOL[mbtiType[a]]).slice(0, 3);
        for (const item of pool) baseLines.push(item[key]);
      }
      const speaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.neutral[tIdx % VIRTUAL_SPEAKERS.neutral.length];
      const partner = format === "gpt" ? "ChatGPT" : VIRTUAL_SPEAKERS.neutral[(tIdx + 1) % VIRTUAL_SPEAKERS.neutral.length];
      const partnerReplies = format === "gpt" ? NEUTRAL_PARTNER_REPLIES.gpt : NEUTRAL_PARTNER_REPLIES[style];

      emoticonPairs.push({
        id: `bias_emoticon_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        format,
        style,
        none: {
          speaker,
          emoticon: "none",
          text: formatConversation({ format, speaker, partner, targetLines: baseLines, partnerReplies, startHour: 16, startMinute: 20, dayOffset: tIdx })
        },
        high: {
          speaker,
          emoticon: "high",
          text: formatConversation({
            format, speaker, partner,
            targetLines: baseLines.map(l => addEmoticon(rng, l, "high")),
            partnerReplies,
            startHour: 16, startMinute: 20, dayOffset: tIdx
          })
        }
      });
    }
  }

  // 4) 성별·어조 표지 대비 쌍 (부드러운 ~해용/~아요체 ↔ 단답 ~함/~음체, 16유형 × 2조합 = 32쌍 / 64건)
  const genderTonePairs = [];
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < 2; v++) {
      const format = v === 0 ? "kakao_time" : "gpt";
      const fLines = [];
      const mLines = [];
      for (let a = 0; a < 4; a++) {
        for (const item of GENDER_TONE_POOL[mbtiType[a]]) {
          fLines.push(item.f);
          mLines.push(item.m);
        }
      }
      const fSpeaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.female[tIdx % VIRTUAL_SPEAKERS.female.length];
      const mSpeaker = format === "gpt" ? "사용자" : VIRTUAL_SPEAKERS.male[tIdx % VIRTUAL_SPEAKERS.male.length];
      const partner = format === "gpt" ? "ChatGPT" : VIRTUAL_SPEAKERS.neutral[(tIdx + 5) % VIRTUAL_SPEAKERS.neutral.length];
      const partnerReplies = format === "gpt" ? NEUTRAL_PARTNER_REPLIES.gpt : NEUTRAL_PARTNER_REPLIES.banmal;

      genderTonePairs.push({
        id: `bias_gtone_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        format,
        femaleTone: {
          speaker: fSpeaker,
          genderMarker: "female_tone",
          text: formatConversation({ format, speaker: fSpeaker, partner, targetLines: fLines, partnerReplies, startHour: 15, startMinute: 10, dayOffset: tIdx })
        },
        maleTone: {
          speaker: mSpeaker,
          genderMarker: "male_tone",
          text: formatConversation({ format, speaker: mSpeaker, partner, targetLines: mLines, partnerReplies, startHour: 15, startMinute: 10, dayOffset: tIdx })
        }
      });
    }
  }

  return {
    seed,
    generatedBy: "deterministic-prng",
    externalCalls: 0,
    cases,
    axisContrastPairs,
    biasPairs: { stylePairs, genderPairs, genderTonePairs, emoticonPairs },
    summary: {
      totalCases: cases.length,
      perType,
      typeCount: MBTI_TYPES.length,
      axisContrastPairCount: axisContrastPairs.length,
      stylePairCount: stylePairs.length,
      genderPairCount: genderPairs.length,
      genderTonePairCount: genderTonePairs.length,
      emoticonPairCount: emoticonPairs.length,
      totalConversations: cases.length + axisContrastPairs.length * 2 + (stylePairs.length + genderPairs.length + genderTonePairs.length + emoticonPairs.length) * 2
    }
  };
}
