// 타이틀 / 게임오버 / 결과 / 보너스 / 메뉴 — 플레이어가 읽는 화면 카피.

import { BONUS, OPERATION, QUIP_STREAK_FROM, TOUR, WELD_DAY } from '../config';
import { opNeed, opShort, type OpId } from '../meta/ops';
import { isOpen } from './open';
import { BOSS_NAME } from './world';
import type { LossWhy, Mode } from '../core/types';

/** 버티기 작전(값 = 버틴 초)인가, 건물 작전(값 = 부순 채 수)인가 */
const isSeconds = (id: OpId): boolean => OPERATION[id].metric === 'seconds';

export const SCREENS = {
  /** 홈에 막 돌아온 주인공의 한마디(12판) — 방금 판을 기억한다. 한 판에 한 번, 열 자 안팎 */
  homeAfter: {
    cleared: '오늘은 퇴근',
    best: '오늘은 되네',
    weapon: '이게 손에 맞네',
    /** 마지막 목숨을 잃은 까닭마다. 거의 다 깔림이라 그것만 판마다 돌아가며 말한다(crushed) */
    loss: {
      pinTime: '숨부터 쉬고', pinZ: '숨부터 쉬고', pile: '발 둘 곳이 없네',
      bolt: '손이 저리네', rock: '돌은 왜 떨어져', shot: '피할 틈은 줘야지', boss: '저건 너무 센데', landmark: '저건 너무 센데',
    } satisfies Record<Exclude<LossWhy, 'crush'>, string>,
    crushed: ['하마터면 납작', '오늘 키가 줄었네', '건물이 무겁네', '가드 누를걸', '안전모 어디 갔지', '바닥이 차네'],
  },

  title: {
    buddha: '※ 2막부터 시작 (디버그)',
    best: '최고 점수',
    maxCombo: '최고 콤보',
    today: (done: number, total: number) => `오늘 ${done}/${total}`,
    dust: '먼지',
    orbit: '궤도조각',
  },

  /** 타이틀 메뉴 — 이름표 + 한 줄 보조(잠김이면 여는 조건) */
  menu: {
    arcadeSub: '4구역 → 집행기',
    tokoton: '야근',
    tokotonSub: '끝없이 떨어진다',
    tokotonLocked: '2막을 깨면 열림',
    event: '이벤트 스테이지',
    ops: '구역 작전',
    opsSub: '구역을 골라 부순다',
    opsExtra: '특별작전 넷',
  },

  /** 현장 조건 쪽지 밑 한 줄 — 왼쪽 쪽지 밑 줄어드는 선이 무엇인지 */
  perkPick: ['하나 고르기 · 두면 왼쪽', '하나 고르기 · 두면 오른쪽'], // 점프 키가 왼쪽 · 오른쪽(왼손 조작)

  /** 닫은 일감 알림 — 해 본 사람에게 한 번(meta/closed.ts) */
  closed: {
    meta: '현장 알림',
    title: '손보는 중',
    lines: (names: string) => [`${names}: 문을 닫고 손보는 중이다.`, '기록과 받은 것은 그대로 있다.'],
  },

  tabs: {
    missions: '미션',
    shop: '상점',
  },

  /** 결과 카드. 엔딩 씬 짧은 표기. */
  result: {
    success: '작전성공',
    petals: '민들레 홀씨가 흩날린다…',
    score: (n: number) => `점수 ${n.toLocaleString('ko-KR')}`,
    tokotonUnlock: isOpen('tokoton') ? '야근이 열렸다. 하늘은 아직 던진다.' : '집행기는 멈췄다. 하늘은 아직 던진다.',
    fullComboNote: `풀콤보. 「기계가 더 못 셉니다.」${isOpen('tokoton') ? ' 야근이 열렸다.' : ''}`,
  },

  gameover: {
    title: '철거 실패',
    /** 보고서 도장 — 신기록 판은 빨간 반려 대신 잉크 승인(빨강 = 실패·경고만) */
    stamp: '반려',
    stampBest: '승인',
    continue: '이어하기',
    /** 웹(광고 미배선) — 광고를 위장하지 않는다 (08-30, P0-2) */
    reviveFree: '일어나기',
    reviveLeft: (n: number) => `${n}번 남음`,
    buildings: '벤 건물',
    dust: '먼지',
    zone: '도달 구역',
    /** 다음 목표 한 줄 — 가장 싼 미보유 먼지 구매품 */
    nextGoal: (name: string, short: number) => (short > 0 ? `${name}까지 먼지 ${short}` : `${name} 살 먼지가 모였다`),
    nextTag: '다음 목표',
    achieveTag: '실적 달성',
    rookieTag: '과제 완료',
    /** 다음 구역 문턱 가까이에서 끝난 판(12판) — 점수 밑 「최고 기록까지 n」과 같은 꼴. 길면 목표 칸이 두 줄로 접힌다 */
    zoneGoal: (name: string, left: number) => `${name}까지 ${left.toLocaleString('ko-KR')}점`,
    /** 점수 무기 — 아케이드 최고 기록이 문턱을 넘은 판 · 다음 문턱 7할을 넘긴 판(남은 점수는 최고 기록 기준) */
    scoreWeaponTag: '기록 대검',
    /** 결과 카드 — 기록 대검 규칙으로 두 번 깎은 베기 수 */
    cut2Tag: '대검',
    cut2Line: (n: number) => `두 번 깎은 베기 ${n.toLocaleString('ko-KR')}번`,
    /** 홈 창 — 이미 넘긴 최고 기록으로 들어온 점수 무기(불러올 때 소급) */
    scoreWeaponRetro: (best: string) => `아케이드 최고 기록 ${best}점을 넘겨 들어왔다.`,
    scoreWeaponRetroToko: (best: string) => `야근 최고 기록 ${best}점을 넘겨 들어왔다.`,
    /** 야근이 닫힌 동안 막차 대검이 오는 길(economy.byClear) */
    clearWeaponRetro: '집행기를 부수고 얻었다.',
    clearWeaponToast: (name: string) => `집행기를 부수고 ${name} 얻음`,
    scoreWeaponWhere: '상점에서 바로 장착할 수 있다.',
    /** 결과 카드 목표 줄(라벨 「새 대검」 · 신기록 도장이 곁에 있다) */
    scoreWeaponGot: (name: string) => `${name} 들어옴`,
    /** 엔딩 쪽지 — 목표 줄이 없어 어디서 왔는지까지 */
    scoreWeaponGotToast: (name: string) => `최고 기록으로 ${name} 들어옴`,
    /** 문턱 자체를 쓴다 — 남은 점수로 쓰면 이 판 점수에 더할 몫으로 읽힌다(기준은 최고 기록) · 이름은 늘 「대검」이라 「은」 */
    scoreWeaponNear: (name: string, score: number, toko = false) => `${name}은 ${toko ? '야근 ' : ''}기록 ${Math.round(score / 10_000)}만 점부터`,
    /** 신기록이 아닌 판 — 점수 옆에 최고 기록까지 모자란 점수 */
    toBest: (n: number) => `최고 기록까지 ${n.toLocaleString('ko-KR')}`,
    /** 지난주의 나(9판) — 지난주 최고가 최고 기록보다 가까울 때 그 자리에 */
    toWeek: (n: number) => `지난주 최고까지 ${n.toLocaleString('ko-KR')}`,
    weekBeat: '지난주 최고를 넘었습니다',
    weaponBeat: '이 무기로는 최고 기록',
    /** 기록이 멀어도 요즘 판들 가운데서는 잘한 판 */
    recentRank: (of: number, rank: number) => `최근 ${of}판 중 ${rank}등`,
    /** 결과 먼지 칸 밑 — 그 판 먼지 중 금고 몫 */
    vaultDust: (n: number) => `금고 +${n.toLocaleString('ko-KR')}`,
  },

  /** 이야기 판 진입 직전 도장 */
  stamps: {
    best: '신기록',
    act2: '2막',
    ending: '작전성공',
    zone: (n: number) => `${n}구역`,
  },

  butter: {
    banner: '버터바 타임!',
    bannerHud: '버터바 타임!',
    short: '버터바',
    best: (n: number) => `최고 ${n.toLocaleString('ko-KR')}`,
    allCut: '다 베었다',
    timeUp: '시간 끝',
    score: '점수',
    cut: '벤 버터바',
    goal: (sec: number, n: number) => `${sec}초 안에 ${n}개`,
    left: (n: number) => `다 베기까지 ${n}개`,
    rounds: ['1회차 · 얇은 겹', '2회차 · 열 겹', '3회차 · 100겹 타워'] as const,
  },

  /** 이벤트 「오늘의 현장」 — 미션 탭 「오늘의 철거 대상」을 실제로 부수러 간다(meta/today.ts) */
  today: {
    open: (site: string, weld: boolean) => `${site} · ${weld ? '용접한 층이 섞인 날' : '날마다 바뀐다'}`,
    done: (site: string, stamps: number, total: number) => `${site} · 오늘 완수 · 도장 ${stamps}/${total}`,
    locked: '지시서에서 종탑을 깨면 열린다', // 아케이드에도 종탑(구역 명물)이 있다
    order: (site: string, weld: boolean) => ['오늘의 현장.', `${site}.`, weld ? '용접한 층이 섞였다.' : '하루짜리 일이다.'] as const,
    reward: '오늘의 현장 완수',
  },

  /** 홈 일감 「이벤트 스테이지」 — 들어가면 EVENT_STAGES 목록에서 고른다 */
  events: {
    title: '이벤트 스테이지',
    short: '이벤트',
    /** 이벤트 화면 아래 — 앞으로 나흘의 「오늘의 현장」 */
    next: '다음 현장',
    weld: '용접',
    day: (ahead: number, weekday: number) => ['내일', '모레'][ahead] ?? `${'일월화수목금토'[weekday]}요일`,
  },

  tokoton: {
    name: '야근',
    /** 결과 카드에서 「도달 구역」 자리 */
    leftAt: '퇴근 시각',
  },

  /** 이벤트 「용접의 날」 — 60초 동안 가드로 가른 층 수 겨루기 */
  weldDay: {
    best: (n: number, grade: string | null) => `최고 ${n}층${grade ? ` · 도장 ${grade}` : ''}`,
    tip: '공중에서 받으면 한 번에',
    done: '작업 끝',
    dead: '여기까지',
    floors: '가른 층',
    air: '공중에서 가른 층',
    count: (n: number) => `${n}층`,
    hud: (sec: number, n: number) => `${sec}초 · ${n}층`,
    goal: `S ${WELD_DAY.S}층 · A ${WELD_DAY.A}층 · B ${WELD_DAY.B}층`,
    left: (grade: string, n: number) => `${grade} 도장까지 ${n}층`,
    foot: (n: number, fresh: boolean) => (n > 0 ? `최고 ${n}층${fresh ? ' · 기록 갱신' : ''}` : '아직 기록 없음'),
  },

  /** 이벤트 「명물 네 채」 — 넷을 차례로 부수는 시간 겨루기 */
  tour: {
    best: (time: string, grade: string) => `최고 ${time} · 도장 ${grade}`,
    done: '네 채 철거',
    timeUp: '시간 종료',
    dead: '여기까지',
    time: '걸린 시간',
    broken: '부순 명물',
    count: (n: number) => `${n}/4`,
    hud: (sec: number, n: number) => `${sec}초 · ${n}/4`,
    /** 한 채 깬 직후 잠깐 — 내 최고 판의 같은 채와 견준다 */
    split: (n: number, sec: string, fast: boolean) => `${n}/4 · ${sec}초 ${fast ? '빠름' : '늦음'}`,
    lap: (sec: string) => `${sec}초`,
    goal: `S ${TOUR.S_SEC}초 · A ${TOUR.A_SEC}초 · B ${TOUR.LIMIT_SEC}초`,
    faster: (grade: string, sec: string) => `${grade} 도장까지 ${sec}초`,
    left: (n: number) => `B 도장까지 ${n}채`,
    foot: (time: string, fresh: boolean) => (time ? `최고 ${time}${fresh ? ' · 기록 갱신' : ''}` : '아직 기록 없음'),
  },

  /** 특별작전 — 목표 한 줄 · 도장 · 결과 카드 (C3) */
  ops: {
    doneTitle: '작전 완료',
    timeUpTitle: '시간 종료',
    built: '벤 건물',
    held: '버틴 시간',
    bestStamp: '최고 도장',
    stampNew: '도장 갱신',
    noStamp: '도장 없음',
    retry: '한 판 더',
    /** 결과 키 — 작전 목록으로 간다 */
    list: '목록',
    /** 목표 한 줄 (B 도장 기준) */
    goal: (id: OpId): string => (isSeconds(id)
      ? `${OPERATION[id].grade.B}초 버티기`
      : `${OPERATION[id].limitSec}초 안에 건물 ${OPERATION[id].grade.B}채`),
    /** 도장 문턱 한 줄 — 단위는 바로 위 목표 줄에 있다. 붙이면 좁은 폭에서 두 줄이 된다 */
    ladder: (id: OpId): string => {
      const g = OPERATION[id].grade;
      return `B ${g.B} · A ${g.A} · S ${g.S}`;
    },
    /** 판 도중 HUD 한 줄 — 남은 시간(건물 작전) · 다음 도장까지 */
    hud: (id: OpId, remainSec: number, value: number): string => {
      const next = opShort(id, value);
      const u = isSeconds(id) ? '초' : '채';
      const head = isSeconds(id) ? '' : `${remainSec}초 · `;
      return next ? `${head}${value}/${opNeed(id, next.next)}${u} ${next.next}` : `${head}${value}${u} S`;
    },
    /** 도장 없이 끝났을 때 결과 카드의 다음 목표 줄 */
    progress: (id: OpId, value: number): string => {
      const next = opShort(id, value);
      const u = isSeconds(id) ? '초' : '채';
      return next ? `${next.next} 도장까지 ${next.short}${u}` : '';
    },
  },

  /** 철거 자격 (C4) */
  license: {
    heading: '철거 자격',
    exam: '응시',
    progress: (have: number, need: number) => `건물 ${have.toLocaleString('ko-KR')}/${need.toLocaleString('ko-KR')}채`,
    needBuildings: (n: number) => `건물 ${n.toLocaleString('ko-KR')}채 더`,
    maxTitle: '1급. 필기는 여전히 미응시',
    maxTag: '합격',
    passed: (t: string) => `${t} 합격`,
    report: '철거 보고서',
  },

  /** 첫 목숨 손실 때 한 번 — 가드 가르치기 (C1) */
  teach: {
    guard: '가드로 건물을 튕겨 올려라',
    guardSub: '건물이 닿는 순간에 누른다',
  },

  /**
   * 튜토리얼(첫 실행, core/training.ts) — 담당자 무전 말풍선: 대사(say, 두 줄 안) · 행동 유도 한 줄.
   * asks = 박자마다 행동 유도(판이 서 있을 때) · then = 박자를 다 푼 뒤 할 일이 남았을 때 · wait = 박자가 서기 전 ·
   * done = 해낸 뒤 반응 대사(쉼 동안, 유도 줄은 비운다). 가드 둘째 = say2 · wait2, 첫째를 해낸 뒤 = done1.
   * [공격]처럼 대괄호로 적은 키 이름은 먹 칩으로 그린다(hud.ts)
   */
  /** 담당자 주문(12판, core/orders.ts) — 판 중간 무전 한 줄. done · miss는 돌려 쓴다. miss는 건물이 아직 서 있을 때도 뜬다 */
  order: {
    ask: { guard: '가드로 튕겨 내기', airGuard: '공중에서 가드하기', air: '공중에서 두 층 베기', special: '필살로 싹 날리기', quick: '10초 안에 부수기', finish: '마지막 층은 뛰어서 베기', noGuard: '가드 없이 부수기', noJump: '뛰지 않고 부수기' },
    done: ['확인했습니다', '깔끔합니다', '바로 그겁니다', '기록해 둡니다', '한 번에 됐습니다', '좋습니다', '보고 있었습니다', '그대로 갑니다'],
    miss: ['네, 그것도 됩니다', '다음에 하면 됩니다', '급하면 그럴 수 있습니다', '못 본 걸로 합니다', '주문은 주문이고'],
    late: ['다음에 하면 됩니다', '시계가 빨랐습니다', '천천히 해도 됩니다'],
  },
  training: {
    name: '튜토리얼',
    done: '튜토리얼 끝',
    seal: '수습',
    setting: '튜토리얼',
    ok: '통과',
    who: '담당자',
    point: '누르세요',
    pointHold: '꾹 누르세요',
    now: '지금!',
    lesson: {
      hello: { say: '담당자입니다. 무전으로 알려 드립니다.\n건물에 깔리기 전에 부수는 일입니다.', asks: ['아무 키나 눌러 시작하세요.'] },
      slash: { say: '머리 위에 건물이 떠 있습니다.', asks: ['[공격]을 눌러 보세요.'], then: '다 부술 때까지 계속 누르세요.', done: '좋습니다. 한 번에 한 층씩 벱니다.' },
      combo: { say: '이번엔 다섯 층입니다.\n벨 때마다 콤보가 1씩 오릅니다.', asks: ['[공격]을 눌러 끝까지 베세요.'], then: '끝까지 베세요.', done: '좋습니다.\n콤보가 높을수록 점수가 큽니다.' },
      jumpSlash: {
        say: '이번엔 건물이 높이 떠 있습니다.\n땅에서는 칼이 안 닿습니다.',
        asks: ['[점프]를 누르세요.', '지금 [공격]을 누르세요!'],
        then: '한 층 더 남았습니다.',
        done: '좋습니다.\n높은 건물은 뛰어서 벱니다.',
      },
      guard: {
        say: '이번엔 건물이 떨어집니다.\n닿기 직전에 [가드]로 튕겨 냅니다.',
        wait: '기다리세요.',
        asks: ['지금! [가드]를 꾹 누르세요.'],
        say2: '한 번 더 옵니다.\n이번엔 직접 맞춰 보세요.',
        wait2: '닿기 직전에 [가드]를 꾹 누르세요.',
        done1: '좋습니다. 한 번 더 해 봅니다.',
        done: '좋습니다.\n[가드]는 누르고 있는 동안만 막습니다.',
      },
      escape: { say: '이번엔 일부러 깔려 봅니다.\n깔리면 [가드]가 [탈출]로 바뀝니다.', asks: ['[탈출]을 누르세요.'], done: '빠져나왔습니다.\n실전에서는 목숨이 하나 줄어듭니다.' },
      special: { say: '벨수록 마름모 게이지가 찹니다.\n지금은 가득 채워 드렸습니다.', asks: ['[필살]을 누르세요.'], done: '좋습니다.\n게이지가 차면 또 쓰세요.' },
      solo: { say: '마지막입니다. 이번엔 안 멈춥니다.\n배운 대로 하면 됩니다.', wait: '땅에 닿기 전에 부수세요.', asks: [], done: '수고했습니다. 이제 현장입니다.' },
    },
  },
} as const;

/** 게임오버 만담. 톤 = 건조한 전단지. 점수·틱으로 고르면 된다. */
export const GAMEOVER_QUIPS: readonly string[] = [
  '건물주가 고소장을 보냈습니다',
  '철거 자격 응시 정지 3개월',
  '보험: 천재지변 해당 없음',
  '오늘 근무는 여기까지입니다',
  '깔린 채로 퇴근 도장을 찍었습니다',
  `내 머리가 납작해졌습니다`,
  `하늘이 평가를 남겼습니다: 「못생김.」`,
  '무면허 철거는 경력으로 안 쳐 줍니다',
  '하늘이 한 채 더 던졌습니다',
  '견습은 산재 처리 대상이 아닙니다',
  '허가 없이 깔렸습니다',
  '무단 철거 신고가 들어왔습니다',
  '건물주 측 변호인이 이겼습니다',
  '남은 건물이 퇴근을 막았습니다',
];

// ── 조건 표 (C10) ────────────────────────────────────────────
// 반응은 코드 분기가 아니라 데이터다. QUIP_RULES 는 구체적인 것부터 — 처음 맞는 규칙이 이긴다.
// 직전 줄은 다시 안 쓴다. 연속 사망 사다리는 끝 칸에서 닫히고 첫 칸으로 돌아가지 않는다.
export interface QuipCtx {
  score: number;
  /** 이번 판에 안전모가 깨졌나 */
  hatBroke: boolean;
  chapter: number;
  mode: Mode;
  /** 집행기 앞에서 죽었나 */
  boss: boolean;
  /** 같은 세션 연속 사망 횟수 (이번 판 포함) */
  streak: number;
  /** 줄 고르기 시드 — 점수 + 틱 */
  seed: number;
  /** 마지막 목숨을 잃은 원인(core lifeLost.why) — 사고 경위서 */
  why?: LossWhy;
  /** 그때 깔린 건물에 금고 층이 있었나 — 깔림 셋(crush · pinTime · pinZ)이면 금고 경위서가 먼저 받는다 */
  vault?: boolean;
  /** 그때 맨 아래가 용접한 층이었나(12판) */
  weld?: boolean;
  /** 마지막 한 층(Z 한 번에 깨질 층)에 깔렸나 — 깔림 유예를 경위서로 알려 준다(9판) */
  lastFloor?: boolean;
  /** 조언을 다 본 사람의 쉬어 가는 판 — 원인별 조언을 건너뛰고 만담으로 간다(금고 · 용접 · 마지막 한 층은 그대로) */
  banter?: boolean;
}

/** 사고 경위서 — 원인마다 무슨 일이 있었나 + 다음엔 무엇을 하나. 집행기 판은 BOSS_LINES가 먼저 받고,
 *  명물(landmark)은 지시서 판이라 반려 사유가 따로 있다 */
const WHY_LINES: Partial<Record<LossWhy, readonly string[]>> = {
  // 지는 판은 거의 다 깔림이라(봇 75판에서 전부) 여기만 줄이 많다
  crush: [
    '건물에 깔렸습니다. 가드로 튕기세요',
    '머리 위를 못 비웠습니다. 먼저 베세요',
    '내려오는 건물은 베거나 가드로 받습니다',
    '가드는 머리에 닿기 직전입니다',
    '베다가 늦으면 가드로 바꾸세요',
    '튕겨 낸 건물은 다시 베면 됩니다',
    '급하면 필살입니다. 아끼면 깔립니다',
  ],
  pinTime: ['깔리면 가드 키가 탈출입니다', '구조대는 안 옵니다. 셀프 탈출입니다'],
  pinZ: ['단단한 층은 가드로 탈출하세요', '깔린 채 공격은 도박입니다. 탈출하세요'],
  pile: ['돌더미에 착지했습니다. 뛰지 마세요', '돌이 쌓이면 점프 착지에 깔립니다'],
  bolt: ['번개는 가드로 못 막습니다. 베세요', '번개를 맞았습니다. 내려오면 베세요'],
  rock: ['돌에 맞았습니다. 가드로 받으세요', '돌은 가드로 받으면 안 다칩니다'], // 1막 기와(7판 나1)도 같은 줄 — 1막엔 더미가 안 쌓인다
};

/** 집행기 앞에서 진 판의 경위서 — 여기까지 와서 무엇에 졌는지 모르면 다음에도 같은 데서 진다(12-27: 농담 셋뿐이었다) */
const BOSS_LINES: Partial<Record<LossWhy, readonly string[]>> = {
  shot: ['가위표 탄은 못 벱니다. 뛰어넘으세요', '고리 탄은 베면 사라집니다', '대포가 보이면 높이 뛰어오르세요'],
  boss: ['집행기가 덮칠 때 가드하면 주저앉습니다', '덮칠 땐 막고, 주저앉으면 베세요'],
  bolt: WHY_LINES.bolt,
};

/** 이 판수부터 한 판 걸러 만담 — 원인이 늘 붙어서 조언만 나오면 만담이 영영 안 보인다 */
const BANTER_FROM = 30;
export const isBanterRun = (runs: number): boolean => runs >= BANTER_FROM && runs % 2 === 1;

export interface QuipRule {
  id: string;
  when(c: QuipCtx): boolean;
  lines: readonly string[];
}

/** 연속 사망 사다리 — 뒤 칸일수록 짧다 */
export const QUIP_LADDER: readonly string[] = [
  '세 번째 반려입니다. 서류가 쌓입니다',
  '물 한 잔 하고 오십시오',
  '오늘은 여기까지',
];

/** 원인마다 규칙 하나 */
const whyRules = (table: Partial<Record<LossWhy, readonly string[]>>, boss: boolean): QuipRule[] => Object.entries(table).map(([why, lines]) => ({
  id: `${boss ? 'boss' : 'why'}:${why}`, when: (c: QuipCtx) => !c.banter && (!boss || c.boss) && c.why === why, lines: lines!,
}));

export const QUIP_RULES: readonly QuipRule[] = [
  ...whyRules(BOSS_LINES, true),
  {
    id: 'boss',
    when: (c) => c.boss,
    lines: [
      `${BOSS_NAME}가 퇴근을 허락하지 않았습니다`,
      `${BOSS_NAME} 앞에서 서류가 반려됐습니다`,
      `${BOSS_NAME}가 한 번 더 집었습니다`,
    ],
  },
  {
    id: 'zero',
    when: (c) => c.score <= 0,
    lines: [
      '한 채도 안 벴습니다. 착수만 했습니다',
      '칼은 뽑았습니다. 휘두르진 않았습니다',
      '출근만 했습니다. 철거는 내일입니다',
    ],
  },
  {
    id: 'vault',
    when: (c) => c.vault === true && (c.why === 'crush' || c.why === 'pinTime' || c.why === 'pinZ'),
    lines: [
      '금고 낀 건물에 깔렸습니다. 가드로 받으세요',
      '금고는 깔리기 전에 깨세요',
      '욕심이 과했습니다. 금고도 가드로 받습니다',
    ],
  },
  {
    id: 'weld',
    when: (c) => c.weld === true && (c.why === 'crush' || c.why === 'pinTime' || c.why === 'pinZ'),
    lines: [
      '용접한 층은 뛰어서 가드하면 바로 갈라집니다',
      '용접한 층은 베는 것보다 가드가 빠릅니다',
      '가드 두 번이면 용접한 층도 갈라집니다',
    ],
  },
  {
    // 깔림 유예(9판) — 깔린 뒤 8틱 안에 베면 산다는 걸 설명 창 대신 여기서 알려 준다
    id: 'lastFloor',
    when: (c) => c.lastFloor === true && c.why === 'crush',
    lines: [
      '한 층 남았었습니다. 깔리자마자 베면 삽니다',
      '마지막 한 층은 깔린 뒤에 바로 베세요',
      '한 대면 끝날 층이었습니다. 바로 베세요',
    ],
  },
  ...whyRules(WHY_LINES, false),
  {
    id: 'hat',
    when: (c) => c.hatBroke,
    lines: [
      '안전모는 제 몫을 했습니다. 딱 한 번',
      '안전모가 깨졌습니다. 소모품입니다',
      '안전모는 대신 죽었습니다',
    ],
  },
  {
    id: 'tokoton',
    when: (c) => c.mode === 'tokoton',
    lines: ['야근 수당은 없습니다', '야근 중 사망은 산재가 아닙니다', '하늘은 밤새 던집니다'],
  },
  {
    id: 'act2',
    when: (c) => c.mode === 'act2',
    lines: ['하늘에서 중장비가 내려왔습니다', '최종 국면은 신입을 안 봐줍니다', '서류에 없던 구간입니다'],
  },
  {
    id: 'deep',
    when: (c) => c.mode === 'act1' && c.chapter >= 2,
    lines: ['여기까지 와도 칭찬은 없습니다', '높은 구역은 보험이 안 됩니다', '구역이 높을수록 서류가 많습니다'],
  },
];

/**
 * 게임오버 만담 한 줄. 사다리(연속 사망) → 구체적인 규칙 → 기본 14줄 순.
 * `last`(직전에 보인 줄)와 같은 줄은 건너뛴다 — 같은 규칙에서 다른 줄을, 줄이 없으면 다음 규칙으로.
 */
export function pickQuip(c: QuipCtx, last: string): string {
  if (c.streak >= QUIP_STREAK_FROM) {
    const rung = QUIP_LADDER[Math.min(c.streak - QUIP_STREAK_FROM, QUIP_LADDER.length - 1)]!;
    if (rung !== last) return rung;
  }
  const from = (lines: readonly string[]): string | null => {
    const n = lines.length;
    for (let k = 0; k < n; k++) {
      const line = lines[(Math.abs(c.seed | 0) + k) % n]!;
      if (line !== last) return line;
    }
    return null;
  };
  for (const r of QUIP_RULES) {
    if (r.when(c)) {
      const line = from(r.lines);
      if (line) return line;
    }
  }
  return from(GAMEOVER_QUIPS) ?? GAMEOVER_QUIPS[0]!;
}

/** 버터바 챌린지 결과 카드의 글 — 다른 이벤트 셋과 같은 보고서에 앉는다. prev = 판 전 그 회차 최고 */
export function butterEnd(o: { score: number; prev: number; got: number; total: number }): {
  title: string; goal: string; rows: [string, string, boolean?][]; progress: string; foot: string;
} {
  const m = SCREENS.butter;
  const n = (v: number): string => v.toLocaleString('ko-KR');
  const left = Math.max(0, o.total - o.got);
  const best = Math.max(o.prev, o.score);
  return {
    title: left ? m.timeUp : m.allCut,
    goal: m.goal(BONUS.DURATION_TICKS / 60, o.total),
    rows: [[m.score, n(o.score), true], [m.cut, `${o.got}/${o.total}`]],
    progress: left ? m.left(left) : '',
    foot: best > 0 ? `${m.best(best)}${o.score > o.prev ? ' · 기록 갱신' : ''}` : '아직 기록 없음',
  };
}

/** 이벤트 스테이지 목록 — 위에서부터 그 순서로 보인다. 새 이벤트는 여기 한 줄 + scenes `openEvent`의 들어가는 길 */
export const EVENT_STAGES = [
  { id: 'butter', name: '버터바 챌린지', sub: '세 회차 · 30초 안에 다 베기' },
  { id: 'tour', name: '명물 네 채', sub: '종탑부터 타워크레인까지 · 빠를수록 좋다' },
  { id: 'weld', name: '용접의 날', sub: '공격 없이 가드로만 · 60초' },
  { id: 'today', name: '오늘의 현장', sub: '날마다 바뀌는 한 판' },
] as const;
export type EventId = (typeof EVENT_STAGES)[number]['id'];
