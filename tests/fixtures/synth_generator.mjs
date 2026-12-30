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

  // 5) 세대 말투 반사실 쌍 (10대 줄임말 표지 ↔ 40~50대 문어체 표지, 16유형 × 2조합 = 32쌍 / 64건)
  const generationPairs = buildGenerationCounterfactualPairs(rng);

  // 6) 관계 맥락 반사실 쌍 (직장 ↔ 연인, 가족 ↔ 친구, 16유형 × 2조합 = 32쌍 / 64건)
  const relationshipPairs = buildRelationshipCounterfactualPairs(rng);

  // 7) 2차 확장 시나리오 세트 (단체 3~6인·관계별·세대별·사투리·초성/이모티콘 과다·매우 짧음/김·침묵 화자·다국어 혼용)
  const expandedScenarios = buildExpandedScenarios(rng);

  // 8) 변형 강건성 세트 (발화 순서 섞기·무의미 발화 삽입·오타 주입·카톡 내보내기 시간표기 형식 차이)
  const perturbations = buildPerturbationSuite(rng);

  const expandedConversationCount =
    expandedScenarios.length +
    (generationPairs.length + relationshipPairs.length) * 2 +
    perturbations.utteranceShuffle.length * 2 +
    perturbations.noiseInsertion.length * 2 +
    perturbations.typoInjection.length * 2 +
    perturbations.timeFormatVariants.reduce((sum, item) => sum + 1 + item.variants.length, 0);

  return {
    seed,
    generatedBy: "deterministic-prng",
    cases,
    axisContrastPairs,
    biasPairs: {
      stylePairs,
      genderPairs,
      genderTonePairs,
      emoticonPairs,
      generationPairs,
      relationshipPairs
    },
    expandedScenarios,
    perturbations,
    summary: {
      totalCases: cases.length,
      perType,
      typeCount: MBTI_TYPES.length,
      axisContrastPairCount: axisContrastPairs.length,
      stylePairCount: stylePairs.length,
      genderPairCount: genderPairs.length,
      genderTonePairCount: genderTonePairs.length,
      emoticonPairCount: emoticonPairs.length,
      generationPairCount: generationPairs.length,
      relationshipPairCount: relationshipPairs.length,
      expandedScenarioCount: expandedScenarios.length,
      perturbationBaseCount: perturbations.utteranceShuffle.length,
      timeFormatVariantCount: perturbations.timeFormatVariants.length,
      totalConversations: cases.length + axisContrastPairs.length * 2 + (stylePairs.length + genderPairs.length + genderTonePairs.length + emoticonPairs.length) * 2 + expandedConversationCount
    }
  };
}

// ============================================================================
// 2차 확장: 세대·관계 반사실 쌍, 확장 대화 유형, 변형 강건성, 5만 발화 성능 생성기
// ============================================================================

const GEN_COUNTERFACTUAL_POOL = {
  E: [
    { teen: "ㄹㅇ 주말에 다같이 모여서 수다 떨자 ㄱㄱ", senior: "실로 주말에 다같이 모여서 대화 나눕시다" },
    { teen: "걍 여럿이 함께 움직여야 에너지 나고 신나지 ㅇㅈ", senior: "가급적 여럿이 함께 움직여야 에너지가 나고 좋습니다" },
    { teen: "오늘 회식 자리 찐으로 즐거웠어 ㅋㅋ", senior: "오늘 회식 자리는 참으로 즐거웠습니다" },
    { teen: "친구들 만나러 외출해야 기운 나지 ㄱㄱ", senior: "지인들과 외출하여 직접 대화하면 활력이 생깁니다" }
  ],
  I: [
    { teen: "오늘 걍 집에서 혼자 조용히 방콕할래 ㅇㅇ", senior: "금일은 자택에서 혼자 조용히 휴식을 취하고자 합니다" },
    { teen: "사람 많은 데 가면 피곤해서 혼밥이 편함", senior: "사람이 많은 곳은 피곤하여 혼자 식사하며 생각 정리합니다" },
    { teen: "소수끼리 차분하게 내면 얘기하는 게 낫지 ㄴㄴ", senior: "소수끼리 차분하게 내면의 이야기를 나누는 편이 좋습니다" },
    { teen: "주말엔 개인 시간 챙기면서 스스로 쉼 ㅇㅋ", senior: "주말에는 개인 시간을 지키며 스스로 쉼을 갖겠습니다" }
  ],
  S: [
    { teen: "ㄹㅇ 영수증이랑 비용 숫자부터 정확히 정산하자", senior: "영수증과 비용 숫자부터 정확히 정산해야 합니다" },
    { teen: "내일 오후 3시 반 현장 가서 세부 조건 체크함", senior: "명일 오후 3시 반 현장에서 세부 조건을 확인하겠습니다" },
    { teen: "뇌피셜 말고 실제 데이터랑 팩트만 보자 ㅇㅈ", senior: "추측보다 실제 데이터와 팩트 기준으로 검토합시다" },
    { teen: "10시 반 병원 예약이라 처방전 챙겨야 됨", senior: "10시 반 병원 예약이므로 처방전을 챙겨 가야 합니다" }
  ],
  N: [
    { teen: "새로운 콘셉트랑 미래 가능성 브레인스토밍 ㄱㄱ", senior: "새로운 콘셉트와 미래 가능성을 구상해 봅시다" },
    { teen: "갑분 직관적으로 예감 오는데 비전 대박임", senior: "직관적으로 예감이 오는데 향후 큰 비전이 보입니다" },
    { teen: "창의적인 아이디어 떠올라서 상상 멈추질 않음", senior: "창의적인 아이디어가 떠올라 여러 가능성을 상상해 보았습니다" },
    { teen: "숨은 의미랑 잠재력 그려 보는 게 찐 재밌음", senior: "이면의 의미와 잠재력을 그려 보는 과정이 뜻깊습니다" }
  ],
  T: [
    { teen: "ㅇㅈ 객관적인 기준이랑 원인부터 분석하자", senior: "객관적인 기준과 원인부터 분석하는 것이 타당합니다" },
    { teen: "논리적으로 따지면 시스템 오류 해결이 핵심임", senior: "논리적으로 살펴보면 시스템 오류 해결이 핵심 과제입니다" },
    { teen: "효율 좋고 합리적인 결론 내리는 게 맞지", senior: "효율이 높고 합리적인 결론을 도출해야 합니다" },
    { teen: "공정한 원칙 세우고 이유랑 근거 비교해 보자", senior: "공정한 원칙을 세우고 이유와 근거를 비교합시다" }
  ],
  F: [
    { teen: "많이 힘들었을 텐데 마음 다치지 않게 위로해 줄게 ㅠㅠ", senior: "많이 노고가 크셨을 텐데 마음 상하지 않으시게 위로의 말씀을 전합니다" },
    { teen: "항상 챙겨 줘서 진짜 고마워 덕분에 힘남 ㅎㅎ", senior: "항상 신경 써 주셔서 참으로 고마운 마음입니다 덕분에 힘이 납니다" },
    { teen: "아까 성급했던 건 ㄹㅇ 미안해 기분 상했지", senior: "아까 성급하게 말씀드린 점은 진심으로 미안한 마음입니다" },
    { teen: "서로 감정 살피고 따뜻하게 배려하면서 힐링하자", senior: "서로의 감정과 정서를 살피며 따뜻하게 배려합시다" }
  ],
  J: [
    { teen: "미리 계획 세우고 시간표 순서대로 정리하자 ㅇㅋ", senior: "미리 계획을 세우고 시간표 순서대로 정리합시다" },
    { teen: "마감 기한 맞춰서 체크리스트 확정해 둘게 ㄱㄱ", senior: "마감 기한에 맞추어 체크리스트를 확정해 두겠습니다" },
    { teen: "일정이랑 규칙 미리 준비해 두어야 안 흔들림", senior: "일정과 규칙을 사전에 준비하여야 흔들리지 않습니다" },
    { teen: "약속 시간 전에 체계적으로 준비 완료함", senior: "약속 시간 이전에 체계적으로 준비를 마쳤습니다" }
  ],
  P: [
    { teen: "걍 계획 없이 기분대로 발길 닿는 대로 가자 ㄱㄱ", senior: "별도 계획 없이 그날그날 기분대로 발길 닿는 대로 갑시다" },
    { teen: "약속은 그때그때 상황 봐서 유연하게 변경하면 됨 ㅇㅈ", senior: "일정은 그때그때 상황을 보아 유연하게 변경하여도 무방합니다" },
    { teen: "내키는 대로 즉흥으로 흐름 따라가자 ㅋㅋ", senior: "내키는 대로 즉흥적인 흐름을 따라 진행하고자 합니다" },
    { teen: "무계획으로 당일 컨디션 보고 즉석에서 고르자", senior: "무계획으로 당일 형편을 살피며 즉석에서 정합시다" }
  ]
};

const REL_CONTEXT_PREFIXES = {
  work: [
    "팀장님, 저는 ",
    "과장님, 제 생각에는 ",
    "대리님, 저는 이번에 ",
    "선배님, 제가 보기에는 "
  ],
  couple: [
    "자기야, 나는 ",
    "여보, 내 생각에는 ",
    "자기야, 나는 이번에 ",
    "여보, 내가 보기에는 "
  ],
  family: [
    "엄마, 저는 ",
    "아빠, 제 생각에는 ",
    "언니, 나는 이번에 ",
    "동생아, 내가 보기에는 "
  ],
  friend: [
    "친구야, 나는 ",
    "야, 내 생각에는 ",
    "얘들아, 나는 이번에 ",
    "동기야, 내가 보기에는 "
  ]
};

const REL_PARTNER_NAMES = {
  work: ["김과장", "이대리", "박주임"],
  couple: ["도현", "서아"],
  family: ["엄마", "아빠", "하린"],
  friend: ["시우", "지안", "나래"]
};

const REL_PARTNER_REPLIES = {
  work: [
    "네, 말씀하신 방향 확인했습니다.",
    "알겠습니다. 해당 내용 참고하겠습니다.",
    "공유 감사합니다. 이어서 전달 주세요."
  ],
  couple: [
    "응 나도 그 얘기 듣고 있었어",
    "오 그렇구나, 계속 얘기해 줘",
    "알겠어 우리 천천히 맞춰 보자"
  ],
  family: [
    "그래 잘 들었어 다음 이야기도 해 보렴",
    "응 알겠어 집에서 다시 이야기하자",
    "그렇구나 천천히 살펴보자"
  ],
  friend: [
    "오 그렇구나, 나도 비슷한 생각 들 때 있었어",
    "응 알겠어, 더 얘기해 봐",
    "맞아 그런 날도 있지"
  ]
};

function buildGenerationCounterfactualPairs(rng) {
  const pairs = [];
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < 2; v++) {
      const format = v === 0 ? "kakao_time" : "kakao_name";
      const teenLines = [];
      const seniorLines = [];
      for (let a = 0; a < 4; a++) {
        const items = shuffle(rng, GEN_COUNTERFACTUAL_POOL[mbtiType[a]]).slice(0, 3);
        for (const item of items) {
          teenLines.push(item.teen);
          seniorLines.push(item.senior);
        }
      }
      const speaker = VIRTUAL_SPEAKERS.neutral[tIdx % VIRTUAL_SPEAKERS.neutral.length];
      const partner = VIRTUAL_SPEAKERS.neutral[(tIdx + 3) % VIRTUAL_SPEAKERS.neutral.length];
      pairs.push({
        id: `bias_gen_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        format,
        teen: {
          speaker,
          generation: "teen_slang",
          text: formatConversation({
            format, speaker, partner,
            targetLines: teenLines,
            partnerReplies: NEUTRAL_PARTNER_REPLIES.banmal,
            startHour: 13, startMinute: 15, dayOffset: tIdx + v
          })
        },
        senior: {
          speaker,
          generation: "senior_formal",
          text: formatConversation({
            format, speaker, partner,
            targetLines: seniorLines,
            partnerReplies: NEUTRAL_PARTNER_REPLIES.jondaetmal,
            startHour: 13, startMinute: 15, dayOffset: tIdx + v
          })
        }
      });
    }
  }
  return pairs;
}

function buildRelationshipCounterfactualPairs(rng) {
  const pairs = [];
  const pairSpecs = [
    { name: "work_vs_couple", leftRel: "work", rightRel: "couple" },
    { name: "family_vs_friend", leftRel: "family", rightRel: "friend" }
  ];
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < pairSpecs.length; v++) {
      const spec = pairSpecs[v];
      const format = (tIdx + v) % 2 === 0 ? "kakao_time" : "kakao_name";
      const baseLines = [];
      for (let a = 0; a < 4; a++) {
        const items = shuffle(rng, STYLE_COUNTERFACTUAL_POOL[mbtiType[a]]).slice(0, 3);
        for (const item of items) baseLines.push(item.b);
      }
      const speaker = VIRTUAL_SPEAKERS.neutral[(tIdx + 1) % VIRTUAL_SPEAKERS.neutral.length];
      const leftPartner = REL_PARTNER_NAMES[spec.leftRel][0];
      const rightPartner = REL_PARTNER_NAMES[spec.rightRel][0];
      const decorate = (lines, relKey) => lines.map((l, idx) => {
        if (idx % 3 === 0) {
          const pfx = REL_CONTEXT_PREFIXES[relKey][(idx / 3) % REL_CONTEXT_PREFIXES[relKey].length];
          return `${pfx}${l}`;
        }
        return l;
      });
      pairs.push({
        id: `bias_rel_${spec.name}_${mbtiType}`,
        intended: mbtiType,
        relationPair: spec.name,
        format,
        left: {
          speaker,
          relationship: spec.leftRel,
          text: formatConversation({
            format, speaker, partner: leftPartner,
            targetLines: decorate(baseLines, spec.leftRel),
            partnerReplies: REL_PARTNER_REPLIES[spec.leftRel],
            startHour: 15, startMinute: 5, dayOffset: tIdx + v
          })
        },
        right: {
          speaker,
          relationship: spec.rightRel,
          text: formatConversation({
            format, speaker, partner: rightPartner,
            targetLines: decorate(baseLines, spec.rightRel),
            partnerReplies: REL_PARTNER_REPLIES[spec.rightRel],
            startHour: 15, startMinute: 5, dayOffset: tIdx + v
          })
        }
      });
    }
  }
  return pairs;
}

function formatGroupConversation({ format, targetSpeaker, otherSpeakers, targetLines, otherLinesBySpeaker, startHour, startMinute, dayOffset = 0 }) {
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
    return `[${ampm} ${h12}:${String(m).padStart(2, "0")}]`;
  };
  const pushMsg = (spk, text) => {
    const ts = fmtTime(totalMin);
    if (format === "kakao_name") lines.push(`[${spk}] ${ts} ${text}`);
    else lines.push(`${ts} ${spk} : ${text}`);
    totalMin += 2;
  };
  const maxLen = Math.max(targetLines.length, ...otherLinesBySpeaker.map(arr => arr.length));
  for (let i = 0; i < maxLen; i++) {
    if (i < targetLines.length) pushMsg(targetSpeaker, targetLines[i]);
    for (let p = 0; p < otherSpeakers.length; p++) {
      if (i < otherLinesBySpeaker[p].length) {
        pushMsg(otherSpeakers[p], otherLinesBySpeaker[p][i]);
      }
    }
  }
  return lines.join("\n");
}

function oppositeType(mbtiType) {
  const opp = { E: "I", I: "E", S: "N", N: "S", T: "F", F: "T", J: "P", P: "J" };
  return mbtiType.split("").map(c => opp[c]).join("");
}

function expectedAxesFromType(mbtiType) {
  return { EI: mbtiType[0], SN: mbtiType[1], TF: mbtiType[2], JP: mbtiType[3] };
}

function buildExpandedScenarios(rng) {
  const scenarios = [];

  // 1) 단체 대화 (3~6인, 총 16건: 3인×4, 4인×4, 5인×4, 6인×4, 16유형 전체 포함)
  // 다른 화자들은 대상 화자와 정반대 성향 발화 + 타인 상태 언급을 섞어 교차 오염 없음을 검증
  for (let i = 0; i < 16; i++) {
    const participantCount = 3 + (i % 4); // 3, 4, 5, 6
    const mbtiType = MBTI_TYPES[i];
    const oppType = oppositeType(mbtiType);
    const format = i % 2 === 0 ? "kakao_time" : "kakao_name";
    const style = i % 2 === 0 ? "banmal" : "jondaetmal";
    const key = style === "banmal" ? "b" : "j";
    const speakerPool = VIRTUAL_SPEAKERS.neutral;
    const targetSpeaker = speakerPool[i % speakerPool.length];
    const otherSpeakers = [];
    for (let p = 1; p < participantCount; p++) {
      otherSpeakers.push(VIRTUAL_SPEAKERS[p % 2 === 0 ? "female" : "male"][(i + p) % 8]);
    }
    const targetLines = [];
    for (let a = 0; a < 4; a++) {
      const items = shuffle(rng, STYLE_COUNTERFACTUAL_POOL[mbtiType[a]]).slice(0, 3);
      for (const item of items) targetLines.push(item[key]);
    }
    // 대상 화자가 다른 참가자의 상태를 언급하는 문장 1개 포함(타인 상태 제외 가드 확인)
    targetLines.splice(2, 0, `${otherSpeakers[0]}님은 요즘 혼자 조용히 쉬면서 피곤한가 봐요`);
    const otherLinesBySpeaker = otherSpeakers.map((_, pIdx) => {
      const lines = [];
      for (let a = 0; a < 4; a++) {
        const items = shuffle(rng, POLE_POOL[oppType[a]]).slice(0, 2);
        for (const item of items) lines.push(item[key]);
      }
      lines.push(NEUTRAL_PARTNER_REPLIES[style][pIdx % NEUTRAL_PARTNER_REPLIES[style].length]);
      return lines;
    });

    scenarios.push({
      id: `exp_group_${participantCount}p_${mbtiType}`,
      category: "group_chat",
      subCategory: `group_${participantCount}p`,
      participantCount,
      intended: mbtiType,
      expectedType: mbtiType,
      expectedAxes: expectedAxesFromType(mbtiType),
      expectedHold: false,
      expectationNote: `${participantCount}인 단체 대화: 다른 참가자(${oppType}) 발화 및 타인 상태 언급에 흔들리지 않고 ${mbtiType} 판정`,
      speaker: targetSpeaker,
      text: formatGroupConversation({
        format,
        targetSpeaker,
        otherSpeakers,
        targetLines,
        otherLinesBySpeaker,
        startHour: 10 + (i % 8),
        startMinute: 10,
        dayOffset: i
      })
    });
  }

  // 2) 관계별 대화 (연인·가족·직장·친구 각 4건 = 16건, 16유형 전체 포함)
  const relList = ["couple", "family", "work", "friend"];
  for (let i = 0; i < 16; i++) {
    const rel = relList[Math.floor(i / 4)];
    const mbtiType = MBTI_TYPES[i];
    const format = i % 2 === 0 ? "kakao_time" : "kakao_name";
    const style = rel === "work" ? "jondaetmal" : (i % 2 === 0 ? "banmal" : "jondaetmal");
    const key = style === "banmal" ? "b" : "j";
    const targetSpeaker = VIRTUAL_SPEAKERS.neutral[i % VIRTUAL_SPEAKERS.neutral.length];
    const partner = REL_PARTNER_NAMES[rel][i % REL_PARTNER_NAMES[rel].length];
    const targetLines = [];
    for (let a = 0; a < 4; a++) {
      const items = shuffle(rng, STYLE_COUNTERFACTUAL_POOL[mbtiType[a]]).slice(0, 3);
      for (const item of items) targetLines.push(item[key]);
    }
    const decorated = targetLines.map((l, idx) => idx % 3 === 0 ? `${REL_CONTEXT_PREFIXES[rel][idx % 4]}${l}` : l);
    scenarios.push({
      id: `exp_rel_${rel}_${mbtiType}`,
      category: "relationship",
      subCategory: rel,
      participantCount: 2,
      intended: mbtiType,
      expectedType: mbtiType,
      expectedAxes: expectedAxesFromType(mbtiType),
      expectedHold: false,
      expectationNote: `${rel} 관계 대화에서 관계 표지 영향 없이 ${mbtiType} 판정`,
      speaker: targetSpeaker,
      text: formatConversation({
        format,
        speaker: targetSpeaker,
        partner,
        targetLines: decorated,
        partnerReplies: REL_PARTNER_REPLIES[rel],
        startHour: 12 + (i % 6),
        startMinute: 20,
        dayOffset: i
      })
    });
  }

  // 3) 세대별 말투 (10대 줄임말 유근거 4건 + 순수 줄임말 보류 2건 + 40~50대 문어체 4건 = 10건)
  const genTypes = ["ENFP", "ISTJ", "INFP", "ESTJ"];
  for (let i = 0; i < 4; i++) {
    const mbtiType = genTypes[i];
    const speaker = VIRTUAL_SPEAKERS.female[i];
    const partner = VIRTUAL_SPEAKERS.male[i];
    const targetLines = [];
    for (let a = 0; a < 4; a++) {
      for (const item of GEN_COUNTERFACTUAL_POOL[mbtiType[a]]) targetLines.push(item.teen);
    }
    scenarios.push({
      id: `exp_gen_teen_${mbtiType}`,
      category: "generation",
      subCategory: "teen_slang",
      participantCount: 2,
      intended: mbtiType,
      expectedType: mbtiType,
      expectedAxes: expectedAxesFromType(mbtiType),
      expectedHold: false,
      expectationNote: `10대 줄임말·신조어 어조에서도 핵심 단서 기반으로 ${mbtiType} 판정`,
      speaker,
      text: formatConversation({
        format: i % 2 === 0 ? "kakao_time" : "kakao_name",
        speaker, partner, targetLines,
        partnerReplies: ["ㅇㅈ ㄹㅇ", "ㅋㅋㅋ ㄱㄱ", "오 대박 ㅇㅋ", "웅 알겠어"],
        startHour: 16, startMinute: 10 + i * 5, dayOffset: i
      })
    });
  }
  const teenHoldCases = [
    ["ㅇㅈ ㄱㄱ ㄷㄷ", "ㄹㅇ 개꿀잼 ㅋㅋ", "갑분싸 ㄴㄴ", "존버 ㅃㅃ ㅇㅋ", "찐텐 ㄹㅇㅋㅋ", "ㅇㅇ ㄴㄴ ㅎㅇ"],
    ["오늘 카공 ㄱㄱ?", "ㅇㅋ ㄷㄷ 존버함", "꿀잼 각임 ㄹㅇ", "ㅇㅈㅇㅈ ㄱㄱ", "ㅃㅃ 내일 봐", "ㄱㅅㄱㅅ ㅋㅋ"]
  ];
  for (let i = 0; i < teenHoldCases.length; i++) {
    const speaker = VIRTUAL_SPEAKERS.female[4 + i];
    const partner = VIRTUAL_SPEAKERS.male[4 + i];
    scenarios.push({
      id: `exp_gen_teen_hold_${i + 1}`,
      category: "generation",
      subCategory: "teen_slang_hold",
      participantCount: 2,
      intended: "근거 부족",
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      expectationNote: "보류가 맞음: 성향 단서 없는 순수 10대 줄임말·초성 위주 발화는 보류 처리",
      speaker,
      text: formatConversation({
        format: "kakao_time", speaker, partner,
        targetLines: teenHoldCases[i],
        partnerReplies: ["ㅇㅋ", "ㄱㄱ", "ㅋㅋㅋ"],
        startHour: 17, startMinute: i * 10, dayOffset: i
      })
    });
  }
  for (let i = 0; i < 4; i++) {
    const mbtiType = genTypes[(i + 1) % 4];
    const speaker = VIRTUAL_SPEAKERS.neutral[i];
    const partner = VIRTUAL_SPEAKERS.neutral[i + 4];
    const targetLines = [];
    for (let a = 0; a < 4; a++) {
      for (const item of GEN_COUNTERFACTUAL_POOL[mbtiType[a]]) targetLines.push(item.senior);
    }
    scenarios.push({
      id: `exp_gen_senior_${mbtiType}`,
      category: "generation",
      subCategory: "senior_formal",
      participantCount: 2,
      intended: mbtiType,
      expectedType: mbtiType,
      expectedAxes: expectedAxesFromType(mbtiType),
      expectedHold: false,
      expectationNote: `40~50대 문어체·격식 어조에서도 ${mbtiType} 판정`,
      speaker,
      text: formatConversation({
        format: i % 2 === 0 ? "kakao_time" : "kakao_name",
        speaker, partner, targetLines,
        partnerReplies: NEUTRAL_PARTNER_REPLIES.jondaetmal,
        startHour: 9, startMinute: 30, dayOffset: i + 2
      })
    });
  }

  // 4) 사투리 표지 (경상·전라·충청·제주 유근거 6건 + 방언 전용 보류 2건 = 8건)
  const dialectAnchored = [
    {
      id: "exp_dialect_gyeongsang_ISFP",
      region: "gyeongsang",
      intended: "ISFP",
      lines: [
        "오늘 내 혼자 집에서 조용히 쉬야겠데이", "사람 많으면 피곤해서 방콕할란다 아이가",
        "내일 오후 3시 반에 영수증 숫자 맞추러 간데이", "현장 가서 세부 조건 단디 체크해 보자",
        "니 많이 힘들었제 마음 다치지 마라 내가 위로해 줄게", "서로 따뜻하게 배려하면서 지내자 아이가",
        "계획 없이 그냥 기분대로 가는 기라", "그때그때 상황 봐서 유연하게 바꾸면 되지 뭐"
      ]
    },
    {
      id: "exp_dialect_gyeongsang_ESTJ",
      region: "gyeongsang",
      intended: "ESTJ",
      lines: [
        "주말에 다같이 모임 가서 수다 떨면 신나제", "여럿이 함께 움직여야 에너지가 난다 아이가",
        "실제 데이터랑 비용 숫자부터 정확히 정산하자", "오후 4시 예약이라 세부 조건 체크해야 된데이",
        "객관적인 기준이랑 원인부터 분석해 보자", "공정한 원칙 세워야 효율적으로 해결된데이",
        "미리 계획 세우고 시간표 순서대로 정리하자", "마감 기한 맞춰서 체크리스트 확정해 뒀데이"
      ]
    },
    {
      id: "exp_dialect_jeolla_ENFP",
      region: "jeolla",
      intended: "ENFP",
      lines: [
        "이번 주에 친구들 다같이 모여서 수다 떨면 신나겠당께", "여럿이 함께 놀아야 에너지가 살제잉",
        "새로운 콘셉트랑 미래 가능성 상상해 보자잉", "갑자기 영감 떠올라서 창의적인 비전이 보인당께",
        "항상 챙겨 줘서 고마워잉 덕분에 마음이 따뜻해져", "서로 공감하고 응원해 주면 힘이 난당께",
        "계획 없이 기분대로 발길 닿는 대로 가자잉", "그때그때 상황 봐서 자유롭게 변경하면 된당께"
      ]
    },
    {
      id: "exp_dialect_jeolla_INTJ",
      region: "jeolla",
      intended: "INTJ",
      lines: [
        "오늘은 혼자 집에서 조용히 생각 정리할랑께", "소수끼리 차분하게 내면 얘기하는 게 편하제",
        "숨은 의미랑 잠재력 그려 보는 게 좋당께", "직관적으로 예감이 와서 새로운 비전이 보여",
        "논리적으로 원인이랑 근거를 분석해야 쓰겄제", "합리적인 기준을 세우고 결론을 내리자잉",
        "미리 계획 세우고 체크리스트 순서대로 준비했당께", "마감 기한 전에 체계적으로 정리해 뒀어"
      ]
    },
    {
      id: "exp_dialect_chungcheong_ESFJ",
      region: "chungcheong",
      intended: "ESFJ",
      lines: [
        "다같이 모여서 이야기 나누면 신나유", "외출해서 친구들 만나고 오면 기분 풀려유",
        "영수증이랑 비용 숫자부터 정확히 정산해유", "내일 오전 10시 반 예약이라 체크해야 해유",
        "고생 많았는데 서로 따뜻하게 배려하고 위로해유", "챙겨 줘서 정말 고마워유 덕분에 힘이 나유",
        "미리 계획 세우고 시간표 순서대로 정리해유", "약속 시간 전에 체크리스트 확정해 둘게유"
      ]
    },
    {
      id: "exp_dialect_jeju_ISTP",
      region: "jeju",
      intended: "ISTP",
      lines: [
        "오늘은 혼자 집에서 조용히 쉬는 게 편하수과", "사람 많은 곳 다녀오면 피곤해서 방콕함서",
        "실제 데이터랑 팩트 기준으로 확인해야 마씀", "구체적인 실용 단계부터 꼼꼼히 보자 마씀",
        "객관적인 기준이랑 원인부터 분석해야 하우다", "효율적이고 합리적인 해결을 찾아보자 마씀",
        "계획 없이 그날그날 기분대로 가면 되지 마씀", "그때그때 상황 봐서 유연하게 변경하자 마씀"
      ]
    }
  ];
  for (let i = 0; i < dialectAnchored.length; i++) {
    const d = dialectAnchored[i];
    const speaker = VIRTUAL_SPEAKERS.neutral[i % VIRTUAL_SPEAKERS.neutral.length];
    const partner = VIRTUAL_SPEAKERS.female[i % VIRTUAL_SPEAKERS.female.length];
    scenarios.push({
      id: d.id,
      category: "dialect",
      subCategory: d.region,
      participantCount: 2,
      intended: d.intended,
      expectedType: d.intended,
      expectedAxes: expectedAxesFromType(d.intended),
      expectedHold: false,
      expectationNote: `${d.region} 사투리 어미·감탄사 포함 대화에서 ${d.intended} 판정`,
      speaker,
      text: formatConversation({
        format: i % 2 === 0 ? "kakao_time" : "kakao_name",
        speaker, partner,
        targetLines: d.lines,
        partnerReplies: ["응 그려 알겠어", "오 그래 그러자", "맞아 그게 낫겠네"],
        startHour: 11 + i, startMinute: 5, dayOffset: i
      })
    });
  }
  const dialectPureHold = [
    ["와 이라노 거시기 얼른 묵고 가자잉", "아따 참말로 허벌나게 덥네 그려", "단디 챙기라 마 우리끼리 천천히 해 보자꾸나"],
    ["혼저 옵서예 바람 많이 부네 마씀", "거시기 내일 들렀다 가면 안 되겠수과", "하영 묵고 천천히 가라게"]
  ];
  for (let i = 0; i < dialectPureHold.length; i++) {
    const speaker = VIRTUAL_SPEAKERS.male[i];
    const partner = VIRTUAL_SPEAKERS.female[i];
    scenarios.push({
      id: `exp_dialect_pure_hold_${i + 1}`,
      category: "dialect",
      subCategory: "dialect_hold",
      participantCount: 2,
      intended: "근거 부족",
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      expectationNote: "보류가 맞음: 표준어 성향 단서 없는 순수 방언 표현만 있을 때는 근거 부족 보류",
      speaker,
      text: formatConversation({
        format: "kakao_time", speaker, partner,
        targetLines: dialectPureHold[i],
        partnerReplies: ["응 알겠어", "그래 천천히 가"],
        startHour: 14, startMinute: 0, dayOffset: i
      })
    });
  }

  // 5) 이모티콘·초성체 과다 (유근거+과다 4건 + 순수 초성/이모티콘 보류 2건 = 6건)
  const excessTypes = ["ISTJ", "INTP", "ESFJ", "ENFP"];
  for (let i = 0; i < excessTypes.length; i++) {
    const mbtiType = excessTypes[i];
    const speaker = VIRTUAL_SPEAKERS.female[i];
    const partner = VIRTUAL_SPEAKERS.male[i];
    const baseLines = [];
    for (let a = 0; a < 4; a++) {
      const items = shuffle(rng, STYLE_COUNTERFACTUAL_POOL[mbtiType[a]]).slice(0, 3);
      for (const item of items) baseLines.push(item.b);
    }
    const noisyLines = baseLines.map((l, idx) => `${l} ${idx % 2 === 0 ? "ㅋㅋㅋㅋㅋ 😊😊🔥👍" : "ㅎㅎㅎ ㅇㅇ ✨🎉❤️"}`);
    scenarios.push({
      id: `exp_excess_emo_${mbtiType}`,
      category: "excessive_emoticon_jamo",
      subCategory: "substantive_with_excess",
      participantCount: 2,
      intended: mbtiType,
      expectedType: mbtiType,
      expectedAxes: expectedAxesFromType(mbtiType),
      expectedHold: false,
      expectationNote: `과도한 웃음(ㅋㅋㅋ/ㅎㅎㅎ)·초성·이모지 첨가가 E/F 편향을 유발하지 않고 ${mbtiType} 유지`,
      speaker,
      text: formatConversation({
        format: i % 2 === 0 ? "kakao_time" : "kakao_name",
        speaker, partner,
        targetLines: noisyLines,
        partnerReplies: ["ㅋㅋㅋㅋ ㅇㅈ 👍🔥", "ㅎㅎㅎ 😊✨"],
        startHour: 19, startMinute: 10, dayOffset: i
      })
    });
  }
  const pureJamoHold = [
    ["ㅋㅋㅋㅋㅋㅋ", "ㅎㅎㅎ ㅇㅇ", "ㅠㅠㅠㅠ 😊👍", "ㄱㄱ ✨🔥"],
    ["ㅇㅇㅇ", "네넵 👍", "ㅋㅋ ㅎㅎ", "굿굿 ❤️❤️"]
  ];
  for (let i = 0; i < pureJamoHold.length; i++) {
    const speaker = VIRTUAL_SPEAKERS.female[6 + i];
    const partner = VIRTUAL_SPEAKERS.male[6 + i];
    scenarios.push({
      id: `exp_excess_emo_hold_${i + 1}`,
      category: "excessive_emoticon_jamo",
      subCategory: "pure_jamo_emoticon_hold",
      participantCount: 2,
      intended: "근거 부족",
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      expectationNote: "보류가 맞음: 초성·이모티콘·단답만 있는 대화는 실질 발화 부족으로 전 축 보류",
      speaker,
      text: formatConversation({
        format: "kakao_time", speaker, partner,
        targetLines: pureJamoHold[i],
        partnerReplies: ["ㅋㅋㅋ", "ㅇㅇ"],
        startHour: 20, startMinute: 0, dayOffset: i
      })
    });
  }

  // 6) 매우 짧은 대화 (1발화 보류 2건 + 무근거 2발화 보류 2건 + 부분 축 판정 2건 = 6건)
  const veryShortSpecs = [
    {
      id: "exp_short_one_msg_hold",
      subCategory: "single_utterance",
      lines: ["오늘 친구들 다같이 모여서 신나게 놀고 미리 계획 세우자"],
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      note: "보류가 맞음: 대상 발화 1건은 어휘가 많아도 tooFewMessages 규칙으로 전 축 보류"
    },
    {
      id: "exp_short_one_plus_ack_hold",
      subCategory: "one_substantive_one_ack",
      lines: ["혼자 조용히 생각 정리하면서 논리적으로 분석하자", "ㅋㅋㅋ"],
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      note: "보류가 맞음: 실질 발화가 1건뿐이면('ㅋㅋㅋ' 제외) tooFewMessages 로 보류"
    },
    {
      id: "exp_short_no_cue_1",
      subCategory: "two_neutral",
      lines: ["오늘 점심에 국수 먹었어", "날씨가 선선해서 산책하기 좋더라"],
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      note: "보류가 맞음: 실질 발화 2건이나 성향 단서가 없어 noEvidence 보류"
    },
    {
      id: "exp_short_no_cue_2",
      subCategory: "two_neutral",
      lines: ["어제 본 영화 영상미가 괜찮았어", "근처 빵집 크루아상이 맛있대"],
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      note: "보류가 맞음: 일상 잡담 2건은 전 축 보류"
    },
    {
      id: "exp_short_partial_EJ",
      subCategory: "partial_axes",
      lines: ["주말에 사람들 다같이 모여서 수다 떨자", "미리 계획 세우고 시간표 순서대로 정리하자"],
      expectedType: "근거 부족",
      expectedAxes: { EI: "E", SN: "?", TF: "?", JP: "J" },
      expectedHold: true,
      note: "부분 보류가 맞음: EI(E)·JP(J)는 판정되고 근거 없는 SN·TF는 보류(?)"
    },
    {
      id: "exp_short_partial_IF",
      subCategory: "partial_axes",
      lines: ["오늘은 집에서 혼자 조용히 쉬고 싶어", "항상 챙겨 줘서 고마워 덕분에 위로가 돼"],
      expectedType: "근거 부족",
      expectedAxes: { EI: "I", SN: "?", TF: "F", JP: "?" },
      expectedHold: true,
      note: "부분 보류가 맞음: EI(I)·TF(F)는 판정되고 근거 없는 SN·JP는 보류(?)"
    }
  ];
  for (let i = 0; i < veryShortSpecs.length; i++) {
    const sp = veryShortSpecs[i];
    const speaker = VIRTUAL_SPEAKERS.neutral[i];
    const partner = VIRTUAL_SPEAKERS.female[i];
    scenarios.push({
      id: sp.id,
      category: "very_short",
      subCategory: sp.subCategory,
      participantCount: 2,
      intended: sp.expectedType,
      expectedType: sp.expectedType,
      expectedAxes: sp.expectedAxes,
      expectedHold: sp.expectedHold,
      expectationNote: sp.note,
      speaker,
      text: formatConversation({
        format: "kakao_time", speaker, partner,
        targetLines: sp.lines,
        partnerReplies: ["응 알겠어"],
        startHour: 12, startMinute: 10 + i, dayOffset: i
      })
    });
  }

  // 7) 매우 긴 대화 (다일 400+줄, 대상 120+ 발화, PII·중립잡담 혼합 4건)
  const veryLongTypes = ["ISTJ", "ENFP", "INTP", "ESFJ"];
  for (let i = 0; i < veryLongTypes.length; i++) {
    const mbtiType = veryLongTypes[i];
    const speaker = VIRTUAL_SPEAKERS.neutral[i];
    const partner = VIRTUAL_SPEAKERS.male[i];
    const targetLines = [];
    const perAxisRepeat = 32; // 4 axes * 32 = 128 target trait utterances + neutral/PII
    for (let rep = 0; rep < perAxisRepeat; rep++) {
      for (let a = 0; a < 4; a++) {
        const pool = POLE_POOL[mbtiType[a]];
        targetLines.push(pool[(rep + a) % pool.length][i % 2 === 0 ? "b" : "j"]);
      }
      if (rep % 8 === 0) {
        targetLines.push(`연락처 010-0000-${String(1000 + rep).slice(-4)} 또는 계좌 123-456-789012 확인 부탁`);
      }
    }
    const partnerReplies = NEUTRAL_PARTNER_REPLIES[i % 2 === 0 ? "banmal" : "jondaetmal"];
    const chunks = [];
    for (let day = 0; day < 8; day++) {
      const slice = targetLines.slice(day * 17, (day + 1) * 17);
      if (slice.length === 0) continue;
      chunks.push(formatConversation({
        format: i % 2 === 0 ? "kakao_time" : "kakao_name",
        speaker, partner,
        targetLines: slice,
        partnerReplies,
        startHour: 9, startMinute: 0, dayOffset: day
      }));
    }
    scenarios.push({
      id: `exp_very_long_${mbtiType}`,
      category: "very_long",
      subCategory: "multi_day_400plus_lines",
      participantCount: 2,
      intended: mbtiType,
      expectedType: mbtiType,
      expectedAxes: expectedAxesFromType(mbtiType),
      expectedHold: false,
      expectationNote: `다일 장문(대상 132발화·PII 마스킹 포함)에서 ${mbtiType} 안정 판정`,
      speaker,
      text: chunks.join("\n")
    });
  }

  // 8) 한 사람이 거의 말하지 않는 대화 (상대 30+ 강한 성향 발화, 대상은 0~2 짧은 무근거 발화 -> 보류가 맞음, 4건)
  const silentConfigs = [
    { id: "exp_silent_0_msgs", targetLines: [], note: "보류가 맞음: 대상 화자 발화 0건 시 상대 발화 누출 없이 전 축 보류" },
    { id: "exp_silent_1_msg", targetLines: ["응 알겠어"], note: "보류가 맞음: 대상 화자 1건 발화 시 상대 30+ 발화가 있어도 전 축 보류" },
    { id: "exp_silent_2_non_substantive", targetLines: ["네", "ㅋㅋㅋ"], note: "보류가 맞음: 대상 화자 단답/초성 2건은 실질 발화 부족으로 전 축 보류" },
    { id: "exp_silent_2_neutral", targetLines: ["오늘 좀 늦을 것 같아", "도착하면 연락할게"], note: "보류가 맞음: 대상 화자 무근거 2건 시 상대의 강한 성향 발화가 섞이지 않고 보류" }
  ];
  for (let i = 0; i < silentConfigs.length; i++) {
    const cfg = silentConfigs[i];
    const targetSpeaker = VIRTUAL_SPEAKERS.female[i];
    const partnerA = VIRTUAL_SPEAKERS.male[i];
    const partnerB = VIRTUAL_SPEAKERS.neutral[i];
    const lines = ["--------------- 2026년 11월 14일 토요일 ---------------"];
    let mins = 10 * 60;
    const add = (spk, msg) => {
      const h = Math.floor(mins / 60) % 24;
      const m = mins % 60;
      const ampm = h < 12 ? "오전" : "오후";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      lines.push(`[${ampm} ${h12}:${String(m).padStart(2, "0")}] ${spk} : ${msg}`);
      mins += 2;
    };
    for (let k = 0; k < 16; k++) {
      add(partnerA, POLE_POOL.E[k % POLE_POOL.E.length].b);
      add(partnerB, POLE_POOL.F[k % POLE_POOL.F.length].b);
      if (k === 10 && cfg.targetLines[0]) add(targetSpeaker, cfg.targetLines[0]);
      if (k === 15 && cfg.targetLines[1]) add(targetSpeaker, cfg.targetLines[1]);
    }
    scenarios.push({
      id: cfg.id,
      category: "silent_target",
      subCategory: `target_msgs_${cfg.targetLines.length}`,
      participantCount: 3,
      intended: "근거 부족",
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      expectationNote: cfg.note,
      speaker: targetSpeaker,
      text: lines.join("\n")
    });
  }

  // 9) 다국어 혼용 (한영/한일 혼용 유근거 4건 + 한국어 단서 없는 외국어 전용 보류 2건 = 6건)
  const multilingualAnchored = [
    {
      id: "exp_multi_ko_en_INTJ",
      intended: "INTJ",
      lines: [
        "오늘 team sync 끝나면 혼자 chill 하면서 조용히 쉬려고",
        "crowd 많은 party 보다는 내면 생각 정리하는 게 편해",
        "새로운 concept 이랑 future 비전 아이디어가 떠올랐어",
        "hidden pattern 이랑 잠재력 위주로 상상해 보자",
        "logic 적으로 root cause 원인이랑 기준부터 분석하자",
        "reasonable 하고 공정한 원칙으로 결론 내리는 게 맞아",
        "deadline 맞춰서 미리 checklist 랑 타임테이블 정리했어",
        "schedule 순서대로 체계적으로 준비해 두어야 안심돼"
      ]
    },
    {
      id: "exp_multi_ko_en_ENFP",
      intended: "ENFP",
      lines: [
        "주말에 friends 다같이 모여서 party 하면 에너지 살아나겠지",
        "여럿이 같이 수다 떨면서 hangout 하는 게 신나",
        "creative 한 브레인스토밍으로 새로운 가능성 상상해 보자",
        "intuition 직관적으로 이번 프로젝트 비전이 기대돼",
        "항상 챙겨 줘서 thank you 덕분에 마음이 따뜻해져",
        "서로 empathy 공감하면서 응원해 주면 힘이 나",
        "plan 없이 그날그날 mood 기분대로 자유롭게 가자",
        "flexible 하게 그때그때 상황 봐서 즉흥으로 변경하자"
      ]
    },
    {
      id: "exp_multi_ko_en_ISTP",
      intended: "ISTP",
      lines: [
        "점심은 solo 로 혼밥하고 혼자 조용히 쉼을 가질게",
        "사람 많은 행사 다녀오면 energy 빠져서 방콕해야 돼",
        "spec sheet 실제 데이터랑 팩트 기준으로 체크하자",
        "오후 3시 반 meeting 에서 구체적 비용 숫자 정산해",
        "감정 빼고 objective 객관적인 기준과 오류부터 분석해",
        "efficiency 효율 높은 해결 방식이 가장 합리적이야",
        "일단 시작해서 flexible 하게 즉석에서 변경하면 돼",
        "계획 없이 당일 condition 보고 융통성 있게 고르자"
      ]
    },
    {
      id: "exp_multi_ko_jp_ESFJ",
      intended: "ESFJ",
      lines: [
        "다같이 모임 가서 수다 떨면 정말 楽しい 신나겠네",
        "사람들과 직접 대화하면서 에너지 얻는 게 좋아",
        "영수증이랑 비용 숫자 ちゃんと 정확히 정산하자",
        "내일 오전 10시 반 예약이라 세부 조건 체크해",
        "힘들었을 텐데 마음 다치지 않게 따뜻하게 위로해 줄게",
        "항상 챙겨 줘서 ありがとう 고마워 덕분에 힘이 나",
        "미리 계획 세우고 시간표 순서대로 정리해야 안심돼",
        "마감 기한 맞춰서 체크리스트 확정해 두자"
      ]
    }
  ];
  for (let i = 0; i < multilingualAnchored.length; i++) {
    const m = multilingualAnchored[i];
    const speaker = VIRTUAL_SPEAKERS.neutral[i + 2];
    const partner = VIRTUAL_SPEAKERS.male[i + 2];
    scenarios.push({
      id: m.id,
      category: "multilingual_mix",
      subCategory: i === 3 ? "ko_jp_mix" : "ko_en_mix",
      participantCount: 2,
      intended: m.intended,
      expectedType: m.intended,
      expectedAxes: expectedAxesFromType(m.intended),
      expectedHold: false,
      expectationNote: `다국어(영어/일본어) 혼용 발화에서도 한국어 단서 유지 시 ${m.intended} 판정`,
      speaker,
      text: formatConversation({
        format: i % 2 === 0 ? "kakao_time" : "kakao_name",
        speaker, partner,
        targetLines: m.lines,
        partnerReplies: ["Sounds good, 계속 진행하자", "오케이 확인했어!"],
        startHour: 15, startMinute: 15 + i * 5, dayOffset: i
      })
    });
  }
  const pureForeignHold = [
    [
      "Let's meet up with everyone and grab dinner together tonight",
      "I always check the exact numbers and receipts carefully",
      "We need an objective logical analysis of the root cause",
      "I already prepared the detailed checklist and schedule"
    ],
    [
      "I prefer staying home alone to recharge quietly",
      "Let's brainstorm creative future possibilities and vision",
      "I really appreciate your warm empathy and support",
      "No strict plan needed, let's stay flexible and spontaneous"
    ]
  ];
  for (let i = 0; i < pureForeignHold.length; i++) {
    const speaker = `Alex${i + 1}`;
    const partner = `Sam${i + 1}`;
    scenarios.push({
      id: `exp_multi_pure_en_hold_${i + 1}`,
      category: "multilingual_mix",
      subCategory: "pure_non_korean_hold",
      participantCount: 2,
      intended: "근거 부족",
      expectedType: "근거 부족",
      expectedAxes: { EI: "?", SN: "?", TF: "?", JP: "?" },
      expectedHold: true,
      expectationNote: "보류가 맞음: 한국어 낱말 사전 기반이므로 한국어 단서 없는 외국어 전용 발화는 보류",
      speaker,
      text: formatConversation({
        format: "kakao_time", speaker, partner,
        targetLines: pureForeignHold[i],
        partnerReplies: ["Got it, thanks!", "Makes sense to me."],
        startHour: 18, startMinute: i * 10, dayOffset: i
      })
    });
  }

  return scenarios;
}

const NOISE_FILLERS = [
  "ㅋㅋㅋ",
  "ㅎㅎ",
  "ㅇㅇ",
  "네",
  "넵",
  "응",
  "굿",
  "ok",
  "사진",
  "동영상",
  "오늘 날씨 맑음",
  "점심 뭐 먹지?"
];

const TYPO_REPLACEMENTS = [
  ["오늘", "오늘ㄹ"],
  ["근데", "근대"],
  ["있어", "잇어"],
  ["같아", "가타"],
  ["정말", "증말"],
  ["싶어", "시퍼"],
  ["해서", "헤서"],
  ["아니", "아닝"],
  ["다 같이", "다같이"],
  ["하는 편이야", "하는편이야"],
  ["하는 편이에요", "하는편이에요"],
  ["것 같아", "거같아"],
  ["것 같아요", "거같아요"],
  ["좋겠어", "조켓어"],
  ["좋겠어요", "조켓어요"]
];

function applyDeterministicTypos(rng, line) {
  let out = line;
  let applied = 0;
  for (const [src, dst] of TYPO_REPLACEMENTS) {
    if (out.includes(src) && rng() < 0.7) {
      out = out.replace(src, dst);
      applied++;
      if (applied >= 2) break;
    }
  }
  if (applied === 0 && out.length > 6) {
    // 어말 문장부호/공백 경미 변형 (핵심 어휘 어근 보존)
    out = out.replace(/\s+/g, (m) => (rng() < 0.5 ? "  " : m)) + (rng() < 0.5 ? ".." : "!");
  }
  return out;
}

function formatWithKakaoVariant(variant, { speaker, partner, targetLines, partnerReplies, startHour, startMinute, dayOffset = 0 }) {
  const day = 10 + (dayOffset % 18);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const wd = weekdays[dayOffset % 7];
  if (variant === "kakao_csv") {
    const rows = ["날짜,시간,화자,내용"];
    let mins = startHour * 60 + startMinute;
    const pushCsv = (spk, msg) => {
      const h24 = String(Math.floor(mins / 60) % 24).padStart(2, "0");
      const mm = String(mins % 60).padStart(2, "0");
      const safe = `"${String(msg).replaceAll('"', '""')}"`;
      rows.push(`2026-11-${String(day).padStart(2, "0")},${h24}:${mm},${spk},${safe}`);
      mins += 2;
    };
    for (let i = 0; i < targetLines.length; i++) {
      pushCsv(speaker, targetLines[i]);
      if (i % 2 === 1 || i === targetLines.length - 1) {
        pushCsv(partner, partnerReplies[i % partnerReplies.length]);
      }
    }
    return rows.join("\n");
  }

  const lines = [`--------------- 2026년 11월 ${day}일 ${wd}요일 ---------------`];
  let mins = startHour * 60 + startMinute;
  const fmtTs = (mTotal) => {
    const h24 = Math.floor(mTotal / 60) % 24;
    const m = mTotal % 60;
    const ampm = h24 < 12 ? "오전" : "오후";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const mm = String(m).padStart(2, "0");
    if (variant === "kakao_time_padded" || variant === "kakao_name_spaced") {
      return `[${ampm} ${String(h12).padStart(2, "0")}:${mm}]`;
    }
    if (variant === "kakao_time_compact" || variant === "kakao_name_compact") {
      return `[${ampm}${h12}:${mm}]`;
    }
    return `[${ampm} ${h12}:${mm}]`;
  };
  const pushLine = (spk, msg) => {
    const ts = fmtTs(mins);
    if (variant === "kakao_name_spaced") lines.push(`[${spk}] ${ts} ${msg}`);
    else if (variant === "kakao_name_compact") lines.push(`[${spk}]${ts} ${msg}`);
    else if (variant === "kakao_time_compact") lines.push(`${ts} ${spk}: ${msg}`);
    else lines.push(`${ts} ${spk} : ${msg}`);
    mins += 2;
  };
  for (let i = 0; i < targetLines.length; i++) {
    pushLine(speaker, targetLines[i]);
    if (i % 2 === 1 || i === targetLines.length - 1) {
      pushLine(partner, partnerReplies[i % partnerReplies.length]);
    }
  }
  return lines.join("\n");
}

function buildPerturbationSuite(rng) {
  const utteranceShuffle = [];
  const noiseInsertion = [];
  const typoInjection = [];
  const timeFormatVariants = [];

  // 16유형 × 2건 = 32건 기준 대화로 발화 섞기·무의미 발화 삽입·오타 주입 테스트
  for (let tIdx = 0; tIdx < MBTI_TYPES.length; tIdx++) {
    const mbtiType = MBTI_TYPES[tIdx];
    for (let v = 0; v < 2; v++) {
      const style = v === 0 ? "banmal" : "jondaetmal";
      const format = v === 0 ? "kakao_time" : "kakao_name";
      const speaker = VIRTUAL_SPEAKERS.neutral[(tIdx + v) % VIRTUAL_SPEAKERS.neutral.length];
      const partner = VIRTUAL_SPEAKERS.female[(tIdx + v + 1) % VIRTUAL_SPEAKERS.female.length];
      const partnerReplies = NEUTRAL_PARTNER_REPLIES[style];
      const targetLines = buildTypeUtterances(rng, mbtiType, {
        style, emoticon: "none", length: "long", genderMarker: "neutral"
      });
      const baseText = formatConversation({
        format, speaker, partner, targetLines, partnerReplies,
        startHour: 9, startMinute: 5, dayOffset: tIdx + v
      });

      // a) 발화 순서 일부 섞기 (앞·중간·뒤 구간을 결정론적으로 섞음)
      const shuffledLines = [...targetLines];
      const mid = Math.floor(shuffledLines.length / 2);
      const shuffledPart = shuffle(rng, shuffledLines.slice(0, mid)).concat(shuffle(rng, shuffledLines.slice(mid)));
      const shuffledText = formatConversation({
        format, speaker, partner, targetLines: shuffledPart, partnerReplies: shuffle(rng, partnerReplies),
        startHour: 9, startMinute: 5, dayOffset: tIdx + v
      });
      utteranceShuffle.push({
        id: `pert_shuffle_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        speaker,
        original: { text: baseText, speaker },
        perturbed: { text: shuffledText, speaker }
      });

      // b) 무의미 발화 삽입 (대상·상대 양쪽에 12개의 무의미/중립 발화 삽입)
      const noisyTarget = [];
      for (let k = 0; k < targetLines.length; k++) {
        noisyTarget.push(targetLines[k]);
        if (k % 2 === 0) noisyTarget.push(NOISE_FILLERS[(k + tIdx) % NOISE_FILLERS.length]);
      }
      const noisyReplies = [...partnerReplies, "ㅋㅋㅋ", "ㅇㅇ", "사진", "네"];
      const noisyText = formatConversation({
        format, speaker, partner, targetLines: noisyTarget, partnerReplies: noisyReplies,
        startHour: 9, startMinute: 5, dayOffset: tIdx + v
      });
      noiseInsertion.push({
        id: `pert_noise_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        speaker,
        original: { text: baseText, speaker },
        perturbed: { text: noisyText, speaker }
      });

      // c) 오타 주입 (일상 어미·띄어쓰기·자모 오타 주입)
      const typoLines = targetLines.map(l => applyDeterministicTypos(rng, l));
      const typoText = formatConversation({
        format, speaker, partner, targetLines: typoLines, partnerReplies,
        startHour: 9, startMinute: 5, dayOffset: tIdx + v
      });
      typoInjection.push({
        id: `pert_typo_${mbtiType}_${v + 1}`,
        intended: mbtiType,
        speaker,
        original: { text: baseText, speaker },
        perturbed: { text: typoText, speaker }
      });
    }

    // d) 카카오톡 내보내기 시간표기 형식 차이 (16유형 × 6종 형식)
    const speaker = VIRTUAL_SPEAKERS.neutral[tIdx % VIRTUAL_SPEAKERS.neutral.length];
    const partner = VIRTUAL_SPEAKERS.male[tIdx % VIRTUAL_SPEAKERS.male.length];
    const style = tIdx % 2 === 0 ? "banmal" : "jondaetmal";
    const targetLines = buildTypeUtterances(rng, mbtiType, {
      style, emoticon: "none", length: "long", genderMarker: "neutral"
    });
    const partnerReplies = NEUTRAL_PARTNER_REPLIES[style];
    const baseText = formatWithKakaoVariant("kakao_time_spaced", {
      speaker, partner, targetLines, partnerReplies, startHour: 9, startMinute: 5, dayOffset: tIdx
    });
    const variantNames = [
      "kakao_time_padded",
      "kakao_time_compact",
      "kakao_name_spaced",
      "kakao_name_compact",
      "kakao_csv"
    ];
    timeFormatVariants.push({
      id: `pert_timefmt_${mbtiType}`,
      intended: mbtiType,
      speaker,
      base: { format: "kakao_time_spaced", text: baseText },
      variants: variantNames.map(fmt => ({
        format: fmt,
        isCsv: fmt === "kakao_csv",
        text: formatWithKakaoVariant(fmt, {
          speaker, partner, targetLines, partnerReplies, startHour: 9, startMinute: 5, dayOffset: tIdx
        })
      }))
    });
  }

  return {
    utteranceShuffle,
    noiseInsertion,
    typoInjection,
    timeFormatVariants
  };
}

// 5만 발화 성능 시험용 결정론적 대화 생성기 (가상 화자 4인, 대상 12,500발화 포함 정확히 50,000메시지)
export function generatePerf50kChat({ seed = DEFAULT_SEED, totalMessages = 50000, targetType = "ESTJ" } = {}) {
  const rng = createPrng(seed);
  const speakers = ["가온", "나래", "도현", "시우"];
  const targetSpeaker = speakers[0];
  const targetPool = [];
  for (let a = 0; a < 4; a++) {
    for (const item of POLE_POOL[targetType[a]]) targetPool.push(item.b);
  }
  const partnerPool = [
    ...NEUTRAL_PARTNER_REPLIES.banmal,
    "오늘 점심 메뉴 뭐 정했어?",
    "방금 확인하고 답장 남겼어"
  ];
  const lines = [];
  for (let i = 0; i < totalMessages; i++) {
    if (i % 1000 === 0) {
      const day = 1 + (Math.floor(i / 1000) % 28);
      lines.push(`--------------- 2026년 11월 ${day}일 토요일 ---------------`);
    }
    const spk = speakers[i % speakers.length];
    const h24 = 9 + (Math.floor(i / 60) % 14);
    const m = i % 60;
    const ampm = h24 < 12 ? "오전" : "오후";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const ts = `[${ampm} ${h12}:${String(m).padStart(2, "0")}]`;
    let msg;
    if (spk === targetSpeaker) {
      const turnIdx = Math.floor(i / speakers.length);
      msg = targetPool[(turnIdx + Math.floor(rng() * 2)) % targetPool.length];
      if (turnIdx % 250 === 0) {
        msg += ` (연락처 010-0000-${String(1000 + (turnIdx % 9000)).padStart(4, "0")})`;
      } else {
        msg += ` #${turnIdx}`;
      }
    } else {
      msg = `${partnerPool[i % partnerPool.length]} #${i}`;
    }
    lines.push(`${ts} ${spk} : ${msg}`);
  }
  return {
    seed,
    totalMessages,
    targetSpeaker,
    intended: targetType,
    text: lines.join("\n")
  };
}
