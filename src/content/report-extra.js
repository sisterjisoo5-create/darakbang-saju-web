// ─── 새 운세 섹션 빌더 (연애운 · 재회운 · 재물운 · 자미두수 심층) ───
// 모든 문장은 computeChart / computeJami 결과에서만 나온다. 점수도 같은 입력이면 같은 값.

import {
  ILGAN, JIJI, TTI, SIPSUNG_DETAIL, OHAENG_DETAIL, JAMI_STAR_MEANING, DAEWOON_SIPSUNG,
  STAR_LINE, PALACE_LIFE, PALACE_PLAIN, SIPSUNG_PLAIN, REL_KIND_PLAIN,
  DAEWOON_WORK_LINE, CAREER_GATE_LINES, CAREER_FIELDS, CAREER_CAUTION, tempWorkLine,
} from './data.js';
import { OHAENG, OHAENG_META } from '../engine/constants.js';
import { branchRelation, withJosa } from '../engine/compat.js';
import { seoulNow } from '../engine/clock.js';
import { loveMonthTiming, LOVE_TIERS } from './love-months.js';
import { reunionMonthNote } from './month-notes.js';
import { reunionFlow, careerFlow, wealthFlow, flowBlocks, monthAppendix } from './month-flow.js';

const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

/** 십성 개수 — 천간 3개 + 지지 4개(시간 미상이면 3개) */
function sipsungCount(chart) {
  const list = [
    chart.sipsung.year, chart.sipsung.month, chart.sipsung.hour,
    chart.sipsung.yearBranch, chart.sipsung.monthBranch, chart.sipsung.dayBranch, chart.sipsung.hourBranch,
  ].filter(Boolean);
  const count = {};
  for (const s of list) count[s] = (count[s] || 0) + 1;
  return count;
}

function tempWord(t) {
  if (t <= 13) return '얼음장처럼 차가운';
  if (t <= 19) return '서늘한';
  if (t <= 25.5) return '온화한';
  if (t <= 31) return '따뜻한';
  return '뜨거운';
}

const LUCKY_MEANING = {
  좌보: '옆에서 밀어주는 사람 — 귀인·도움',
  우필: '뒤에서 받쳐주는 사람 — 협력·보좌',
  문창: '배움과 문서의 별 — 시험·공부·계약',
  문곡: '말과 표현의 별 — 언변·예술·설득',
  천괴: '막힌 것을 뚫는 별 — 구원·기회',
  천월: '치료와 위로의 별 — 회복·돌봄',
  녹존: '재물과 안정의 별 — 봉급·복',
  천양: '급한 일을 정면으로 받는 별',
  타라: '막힘과 지체를 만드는 별',
};

const DAE_LOVE = {
  정관: '약속과 형식이 구체해지는 10년 — 결혼·동거 이야기가 여기서 나옵니다.',
  편관: '강하게 끌리는 인연이 오는 10년 — 속도를 조절해야 오래갑니다.',
  정재: '안정된 만남이 오는 10년 — 소개·직장·생활 반경에서 만납니다.',
  편재: '만남이 많고 선택이 어려운 10년입니다.',
  식신: '편안함이 매력이 되는 10년 — 오래된 인연이 다시 보입니다.',
  상관: '표현이 세져 마찰도 큰 10년 — 말조심이 필요합니다.',
  정인: '배움·소개·가족의 자리에서 인연이 옵니다.',
  편인: '혼자가 편해지는 10년 — 먼저 문을 열어야 합니다.',
  비견: '내가 먼저 다가가는 10년입니다.',
  겁재: '경쟁·삼각관계를 조심할 10년입니다.',
};

/** 여자에게 인연의 별은 관성, 남자에게는 재성 (전통 명리 기준) */
function partnerStar(chart) {
  return chart.input.gender === 'male' ? ['정재', '편재'] : ['정관', '편관'];
}

export function nowAgeOf(chart, now) {
  return Math.max(0, seoulNow(now).year - chart.solarYear);
}

export function currentDaewoon(chart, now) {
  const d = chart.daewoon;
  const age = nowAgeOf(chart, now);
  const idx = d.list.findIndex((x) => age >= x.fromAge && age <= x.toAge);
  return {
    age,
    cur: d.list[idx >= 0 ? idx : 0],
    next: d.list[(idx >= 0 ? idx : 0) + 1] || null,
  };
}

/** 한 자리(궁)의 별을 한 줄로 — 앱 starLineFor 그대로 (report.js의 secJami도 함께 쓴다) */
export function starLineFor(p) {
  const stars = p.empty ? p.borrowed : p.main;
  if (!stars.length) return '주요 별이 비어 있는 궁입니다. 맞은편 궁의 별을 빌려 읽습니다.';
  return stars.map((n) => `${n} — ${(STAR_LINE[n] || '').split('.')[0].replace(/(입니다|습니다)$/, '')}`).join(' · ');
}

/** 별 한 줄 + 생활 풀이 — 앱 palaceLifeText 그대로 */
export function palaceLifeText(p) {
  const star = starLineFor(p);
  const life = PALACE_LIFE[p.name] || '';
  return life ? `${star} ${life}` : star;
}

export function buStarsOf(jami) {
  const bu = jami ? jami.bucheoPalace : null;
  if (!bu) return [];
  return bu.empty ? bu.borrowed : bu.main;
}

function starLine(names) {
  return names.map((s) => `${s}(${(JAMI_STAR_MEANING[s] || '').split('.')[0]})`).join(' · ');
}

/** 「별이름(설명)」 뒤에 붙일 조사 — 괄호가 아니라 설명의 끝소리를 따른다 (천부가 / 태음이) */
function starJosa(names, withBatchim, withoutBatchim) {
  const last = names[names.length - 1];
  const word = (JAMI_STAR_MEANING[last] || '').split('.')[0];
  // 조사만 돌려준다 — 이름은 starLine 이 이미 찍었다
  return withJosa(word, withBatchim, withoutBatchim).slice(word.length);
}

/* ─────────────── 연애운 · 사랑운 ─────────────── */

/** 사랑에 빠지면 — 생각 → 행동 → 후회 (일간별, ILGAN.love의 결을 따른다) */
const LOVE_PATTERN = {
  갑: ['서운해도 "상대가 알아주겠지" 하고 기다려요.', '말을 안 하고 기다리다가 마음이 식어요.', '기다리기 전에, 서운하면 그날 한 마디만 해 보세요. 후회는 말하지 않은 데서 와요.'],
  을: ['"내가 원하는 건 나중에 말해도 돼" 하고 상대 기분부터 맞춰요.', '내가 원하는 걸 잃어버린 채 애매한 관계에 오래 머물러요.', '애매함이 당신을 소모시켜요. "나는 이게 좋아"를 먼저 말해 보세요.'],
  병: ['"이 열기를 상대도 다 받아줄 거야" 하고 표현을 쏟아요.', '상대가 열기를 다 받아주지 못하면 서운함이 커져요.', '서운하면 표현을 줄이기보다, 지칠 때 조명을 잠깐 꺼줄 사람을 찾아보세요.'],
  정: ['"한 사람에게 깊게 빠지면 돼" 하고 천천히 다가가요.', '시작하면 오래 가는데, 질투가 두려움으로 번질 때가 있어요.', '질투는 사랑이 아니라 "혹시 덜 사랑하면 어쩌지"라는 두려움이에요. 두려움은 말로 풀어요.'],
  무: ['"말보다 행동이면 알아줄 거야" 하고 행동으로 보여줘요.', '상대가 못 알아채면 서운해져요. 무뚝뚝함이 무관심으로 읽혀요.', '한 달에 한 번은 말로 해주세요. 행동에 말 한 줄이 붙으면 오해가 줄어요.'],
  기: ['"챙기면 사랑이 전해질 거야" 하고 상대 생활을 편하게 만들어 줘요.', '상대가 당신을 "편한 사람"으로만 대하게 돼요.', '설렘은 챙김에서 오지 않아요. 가끔은 챙기지 마세요. 그 빈자리가 당신의 설렘이에요.'],
  경: ['"직진이 답이야" 하고 고백을 던져요.', '표현이 짧아서 상대가 "사랑받고 있다"는 느낌을 못 받을 때가 있어요.', '말 한마디를 아끼지 마세요. 당신의 세 글자가 상대에게는 한 계절이에요.'],
  신: ['"취향이 맞아야 마음이 열려" 하고 문을 닫아 둬요.', '서운함을 말로 안 하고 표정으로만 해서, 상대는 그걸 시험으로 읽어요.', '서운함은 표정이 아니라 말로 전해요. 말 한 마디가 시험을 대화로 바꿔요.'],
  임: ['"자유가 있어야 사랑도 있어" 하고 구속을 피해요.', '구속받는 느낌이 들면 조용히 멀어져요.', '멀어지기 전에, 속마음을 한 문장이라도 먼저 열어 주세요.'],
  계: ['"좋아하면 다 기억하면 돼" 하고 상대의 모든 걸 기억해요.', '확인 없이 혼자 결론을 내려요.', '"물어보기"가 관계를 살려요. 결론보다 질문이 먼저예요.'],
};

/** 나는 금사빠일까, 금사식일까 (일간별 한 줄) */
const LOVE_PACE = {
  갑: { type: '금사빠', line: '먼저 고백하는 쪽이라 시작은 빨라요. 다만 서운함을 말로 안 하고 기다리다 보면, 식는 것도 조용히 와요.' },
  을: { type: '느리게 빠지고 오래 가요', line: '정이 들면 쉽게 못 끊는 결이라, 시작은 느린데 한 번 빠지면 오래 가요.' },
  병: { type: '금사빠', line: '표현이 과감하고 고백이 빨라요. 다만 상대가 열기를 다 받아주지 못하면 서운함이 커져서 식기도 빨라요.' },
  정: { type: '느리게 빠지고 오래 가요', line: '한 사람에게 깊게 빠지는 타입이라 시작은 느리지만, 시작하면 오래가요.' },
  무: { type: '천천히, 행동으로', line: '말보다 행동이 먼저라 빠지는 속도도 천천히 와요. 대신 한 번 정들면 쉽게 식지 않아요.' },
  기: { type: '천천히 스며들어요', line: '헌신적으로 챙기다 보면 어느새 깊어져 있어요. 빠지는 건 느린데, 식는 건 더 느려요.' },
  경: { type: '금사빠', line: '직진하는 고백이라 시작이 빨라요. 다만 표현이 짧아서 상대가 모르면 마음이 식을 수 있어요.' },
  신: { type: '느리게 빠지고 깊게 가요', line: '취향이 안 맞으면 마음이 잘 안 열려요. 그래서 시작은 느린데, 한 번 열리면 깊어요.' },
  임: { type: '금사식', line: '자유를 중요하게 여겨서, 구속받는 느낌이 들면 조용히 멀어져요. 식는 건 빠를 수 있어요.' },
  계: { type: '조용히 빠르게 빠져요', line: '겉은 조용한데 속은 이미 깊어져 있어요. 좋아하면 상대의 모든 걸 기억하는 게 그 증거예요.' },
};

/** 마음이 식는 순간 — 어떤 행동을 보면 금방 식는지 (일간별 한 줄) */
const COOL_TRIGGER = {
  갑: '서운함을 알아주지 않을 때 — 말을 안 해도 알아주길 바라는데, 그걸 못 알아채면 마음이 조용히 식어요.',
  을: '내가 원하는 걸 계속 미룰 때 — 맞춰주기만 하다 지치면, 애매한 관계에서 빠져나와요.',
  병: '열기를 받아주지 않을 때 — 표현이 과감한 만큼, 반응이 시원찮으면 서운함이 커져요.',
  정: '덜 사랑받는다고 느낄 때 — 질투가 두려움으로 번지면, 확인하려 들다가 지쳐요.',
  무: '행동을 못 알아챌 때 — 말보다 행동으로 보여주는데, 그걸 못 알아채면 서운해져요.',
  기: '챙김을 당연하게 여길 때 — 편한 사람으로만 대하면, 설렘이 식어요.',
  경: '짧은 말을 오해할 때 — 세 글자도 안 되는 말이 오해되면 마음이 닫혀요.',
  신: '서운함을 시험으로 읽을 때 — 표정으로만 한 서운함을 상대가 모르면, 문이 닫혀요.',
  임: '구속하려 들 때 — 자유를 조이면 조용히 멀어져요.',
  계: '확인 없이 결론 내릴 때 — 물어보지 않고 혼자 결론 내리면, 오해가 쌓여 식어요.',
};

/** 인연 온도 그래프 — 달의 결별 높이 (0~100) */
const TIER_SCORE = { open: 90, mixed: 75, link: 70, warm: 65, real: 55, daily: 45, quiet: 40, guard: 30, rival: 25, shake: 20 };
const TIER_COLOR = { open: '#C2A05F', mixed: '#C2A05F', link: '#7BA88B', warm: '#D08063', real: '#6E8FC9', daily: '#AEB6C2', quiet: '#6E8FC9', guard: '#D08063', rival: '#D08063', shake: '#D08063' };

export function loveSections(chart, jami, { freeBlocks = 2, now } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const jj = JIJI[chart.pillars.day.branchKo];
  const sc = sipsungCount(chart);
  const [s1, s2] = partnerStar(chart);
  const starCount = (sc[s1] || 0) + (sc[s2] || 0);
  const bu = jami ? jami.bucheoPalace : null;
  const buStars = buStarsOf(jami);
  const { cur, next } = currentDaewoon(chart, now);
  const loveDaeAll = chart.daewoon.list.filter((x) => x.sipsung === s1 || x.sipsung === s2);
  const loveDae = loveDaeAll.filter((x) => x.toAge >= cur.fromAge);
  const loveDaePast = loveDaeAll.filter((x) => x.toAge < cur.fromAge);
  const temp = chart.ohaeng.temp;
  const strongest = chart.ohaeng.strongest;
  const missing = chart.ohaeng.missing;
  const curTone = DAEWOON_SIPSUNG[cur.sipsung] || DAEWOON_SIPSUNG.비견;
  // 오늘 기준 앞뒤 월별 인연 타이밍 — 10년 대운은 그대로 두고 아래에 덧붙인다
  const timing = loveMonthTiming(chart, { now });

  return [
    {
      id: 'lf-heart',
      heading: '내 연애 온도',
      kicker: 'HEART',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'kv', v: [
          ['일간', `${chart.dayMaster.ko} · ${il.keyword}`],
          ['속마음 자리', `${chart.pillars.day.branchKo} · ${jj.tone}`],
          ['사주 온도', `${temp}°C · ${tempWord(temp)} 편`],
          ['배우자 자리', bu ? `${bu.branchKo} 자리 · ${buStars.join(' · ') || '공궁'}` : '시간 미상으로 계산 제외'],
        ] },
        { t: 'p', v: `사주 온도 ${temp}°C는 ${tempWord(temp)} 쪽이에요. ${chart.ohaeng.count.화 >= 2 ? '화가 강해 감정이 먼저 올라와요. 좋아하는 마음도 빨리 뜨거워지고 빨리 식습니다.' : chart.ohaeng.count.화 === 0 ? '화가 비어 있어 좋아해도 티가 잘 안 나요. 상대는 당신의 마음을 반쯤만 읽습니다.' : '화와 수의 균형이 무난해, 감정의 온도가 급하게 출렁이지는 않아요.'}` },
        { t: 'bar', v: OHAENG.map((o) => ({ label: `${o}`, value: chart.ohaeng.count[o] || 0, max: 5, note: OHAENG_META[o].keyword })) },
      ],
    },
    {
      id: 'lf-mind',
      heading: '사랑에 빠지면 — 생각, 행동, 그리고 후회',
      kicker: 'MIND',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `${il.love[0]}` },
        { t: 'sub', v: '생각이 행동이 되는 순간' },
        { t: 'li', v: [
          `생각 — ${LOVE_PATTERN[chart.dayMaster.ko][0]}`,
          `행동 — ${LOVE_PATTERN[chart.dayMaster.ko][1]}`,
          `한 번 더 생각하면 — ${LOVE_PATTERN[chart.dayMaster.ko][2]}`,
        ] },
        { t: 'sub', v: '나는 금사빠일까, 금사식일까' },
        { t: 'kv', v: [
          ['내 사랑 속도', LOVE_PACE[chart.dayMaster.ko].type],
          ['왜 그런지', LOVE_PACE[chart.dayMaster.ko].line],
        ] },
        { t: 'q', v: '생각이 행동이 되고, 행동이 후회가 되기 전에 — 한 번 더 생각하고, 한 번은 말해 보세요.' },
      ],
    },
    {
      id: 'lf-drawn',
      heading: '끌리는 사람, 마음이 식는 순간',
      kicker: 'DRAWN',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'sub', v: `속마음 자리 ${chart.pillars.day.branchKo} — ${jj.tone}` },
        { t: 'p', v: jj.line },
        { t: 'sub', v: '어떤 사람에게 끌리나' },
        { t: 'li', v: [
          `끌리는 사람 — 당신에게 강하게 끌리는 쪽은 ${strongest} 기운이 넘치는 사람이에요. ${OHAENG_DETAIL[strongest].excess.split('.')[0]}. 그 사람과 있으면 처음엔 뜨겁지만, 같은 기운끼리 부딪히면 둘 다 지칩니다.`,
          missing.length
            ? `오래 가는 사람 — 당신에게 없는 ${missing.join('·')} 기운을 가진 사람. ${missing.map((o) => OHAENG_DETAIL[o].need).join(' / ')} 같은 결을 가진 사람이 마음을 편하게 만듭니다.`
            : '오래 가는 사람 — 오행이 고르게 있어 어느 쪽과도 시작할 수 있는 사주예요. 대신 상대의 온도에 끌려가지 않으려면 내 기준을 먼저 세워야 해요.',
        ] },
        { t: 'chips', v: [
          `인연의 별 × ${starCount}개`,
          `끌림: ${strongest} 과다`,
          `안정: ${missing.length ? missing.join('·') : '균형'}`,
        ] },
        { t: 'sub', v: '마음이 식는 순간' },
        { t: 'p', v: COOL_TRIGGER[chart.dayMaster.ko] },
        { t: 'p', v: il.love[1] },
        { t: 'q', v: '끌림은 시작이고, 식는 순간을 아는 게 오래 가는 법이에요. 식기 전에 한 번만 말해 보세요.' },
      ],
    },
    {
      id: 'lf-when',
      heading: '인연이 오는 시기',
      kicker: 'TIMING',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `지금은 ${cur.ko} 대운 ${cur.fromAge}~${cur.toAge}세 — ${curTone.title}입니다. ${DAE_LOVE[cur.sipsung] || '관계의 판이 조용히 바뀌는 10년입니다.'}` },
        { t: 'table', head: ['대운', '나이', '기운의 결', '연애 흐름'], rows: chart.daewoon.list.slice(0, 6).map((x) => [`${x.ko}`, `${x.fromAge}~${x.toAge}세`, SIPSUNG_PLAIN[x.sipsung] ?? x.sipsung, DAE_LOVE[x.sipsung] || '—']) },
        { t: 'p', v: loveDae.length
          ? `앞으로 인연의 별이 들어오는 대운은 ${loveDae.map((x) => `${x.fromAge}~${x.toAge}세(${x.ko})`).join(', ')}${withJosa(loveDae[loveDae.length - 1].ko, '이에요', '예요')}. 이 시기에는 만남 자체가 많아지고, 선택의 순간이 옵니다.`
          : loveDaePast.length
            ? `인연의 별이 들어온 대운은 ${loveDaePast.map((x) => `${x.fromAge}~${x.toAge}세(${x.ko})`).join(', ')}${withJosa(loveDaePast[loveDaePast.length - 1].ko, '으로', '로')} 이미 지났어요. 남은 대운에는 그 별이 크게 들어오지 않으니, 운보다 내가 만드는 자리가 중요합니다.`
            : '인연의 별이 대운에 크게 들어오지 않는 사주예요. 그래서 운보다 내가 만드는 자리가 중요해요. 일·취미·배움의 판에서 사람을 만나세요.' },
        { t: 'sub', v: `${timing.fromLabel} ~ ${timing.toLabel} — 달마다의 인연` },
        {
          t: 'p',
          v: `오늘(${timing.basis.label})을 기준으로 석 달 전부터 여섯 달 뒤까지, 열 달의 인연 흐름을 봤습니다. 지난 달들은 그때 누가 스쳐 갔는지 떠올려 보고, 앞으로의 달은 약속을 잡는 데 쓰면 좋습니다.`,
        },
        {
          t: 'kv',
          v: [
            ['가장 문이 열린 달', timing.best ? timing.best.label : '—'],
            [timing.worstLabel, timing.worst ? timing.worst.label : '—'],
            ['열 달', '지난 3개월 + 이번 달 + 앞으로 6개월'],
          ],
        },
        { t: 'bar', v: timing.months.map((m) => ({ label: m.label, value: TIER_SCORE[m.tier] ?? 45, max: 100, note: LOVE_TIERS[m.tier].title, color: TIER_COLOR[m.tier] || '#AEB6C2' })) },
        { t: 'li', v: timing.months.map((m) => `${m.label} — ${LOVE_TIERS[m.tier].title}`) },
        { t: 'p', v: `달이 비켜 가는 때는 운이 아니라 내가 만드는 자리가 먼저예요. ${timing.best ? `가장 문이 열린 ${timing.best.label}에 모임·소개·약속을 몰아 두세요.` : ''}` },
        { t: 'q', v: '인연은 찾아오는 게 아니라, 내가 나가 있는 자리에서 만납니다.' },
      ],
    },
    {
      id: 'lf-bu',
      heading: '배우자 자리 — 어떤 사람이 앉아 있나',
      kicker: 'SPOUSE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: '이 배우자 자리는 사주가 아니라 자미두수에서 읽는 내용입니다. 자미두수는 태어난 시간으로 열두 자리를 배치하고, 그 자리에 앉은 별로 사람의 결을 읽는 별자리 운세입니다.' },
        { t: 'sub', v: '배우자 자리란?' },
        { t: 'p', v: `열두 자리 중 '배우자 자리'는 평생 함께할 사람의 성격과, 내가 어떤 사람을 만나 사랑하게 되는지를 보여 주는 자리입니다. 이 자리에 앉은 별이 곧 당신이 만나게 될 사람의 결을 닮아 있습니다.` },
        { t: 'p', v: bu
          ? `당신의 배우자 자리에는 ${starLine(buStars)}${starJosa(buStars, '이', '가')} 앉아 있습니다.`
          : '태어난 시간을 알면 배우자 자리의 별까지 읽을 수 있습니다. 생년월일을 넣을 때 태어난 시간도 함께 넣으면 이 자리가 열립니다.' },
        { t: 'li', v: [
          buStars.length ? `${buStars[0]}의 결 — ${STAR_LINE[buStars[0]]}` : '공궁 — 상대의 조건보다 내 삶의 형태가 먼저 정해집니다.',
          `띠로 보는 인연 — ${TTI[chart.dii].charm}`,
          '이 사람과 맞는지 볼 때는 첫인상보다 "대화가 끝난 뒤의 피로감"을 보세요.',
        ] },
        { t: 'q', v: '사랑은 온도가 아니라 방향이에요. 같은 곳을 보고 있는지가 먼저입니다.' },
      ],
    },
  ];
}

/* ─────────────── 재회운 ─────────────── */
export function reunionReading(chart, jami, now) {
  const sc = sipsungCount(chart);
  const inCount = (sc['정인'] || 0) + (sc['편인'] || 0);
  const water = chart.ohaeng.count.수 || 0;
  const fire = chart.ohaeng.count.화 || 0;
  const bu = jami ? jami.bucheoPalace : null;
  const rel = bu ? branchRelation(chart.pillars.day.branchKo, bu.branchKo) : null;
  const { cur } = currentDaewoon(chart, now);
  const inDae = cur.sipsung === '정인' || cur.sipsung === '편인';
  const inYear = chart.sewoon.list.some((m) => m.sipsung === '정인' || m.sipsung === '편인');

  const longing = clampN(42 + inCount * 10 + water * 5 + fire * 2, 20, 97);
  const bond = clampN(
    46 + (bu && bu.branch === chart.dayBranch ? 16 : 0) +
      (rel === '육합' ? 14 : rel === '삼합' ? 9 : rel === '충' ? 5 : rel === '원진' ? -5 : 0) + inCount * 3,
    22, 96,
  );
  const timing = clampN(48 + (inDae ? 12 : 0) + inCount * 4 + (inYear ? 6 : 0), 25, 95);
  const score = clampN(longing * 0.4 + bond * 0.35 + timing * 0.25, 30, 95);
  const band = score >= 78
    ? { title: '끈이 아직 살아 있는 사주', line: '마음의 정리가 덜 된 쪽은 당신일 수 있습니다. 잊는 데 오래 걸리는 사주라, 그 시간이 인연의 끈을 붙잡고 있습니다.' }
    : score >= 66
      ? { title: '미련이 오래 남는 사주', line: '기억을 곱씹는 힘이 강합니다. 다시 만나고 싶은 마음과 상처를 피하려는 마음이 동시에 움직입니다.' }
      : score >= 52
        ? { title: '정리가 필요한 사주', line: '끈은 이미 느슨해졌습니다. 지금 남아 있는 건 그 사람이 아니라, 그때의 나를 아끼는 마음일 가능성이 큽니다.' }
        : { title: '이미 문을 닫은 사주', line: '끝을 알면 빨리 정리하는 쪽입니다. 곱씹는 밤이 길어지면, 마음부터 정리하세요.' };
  return { score, longing, bond, timing, rel, bu, buStars: buStarsOf(jami), cur, band, inCount };
}

export function reunionSections(chart, jami, { freeBlocks = 2, now } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const jj = JIJI[chart.pillars.day.branchKo];
  const sc = sipsungCount(chart);
  const r = reunionReading(chart, jami, now);
  // 재회운은 표와 아래 흐름을 같은 창으로 맞춘다 — 오늘부터 열두 달(지난 달은 넣지 않는다)
  const flow = reunionFlow(chart, { now, past: 0, future: 11 });
  const months = flow.months;
  const softMonths = months.filter((m) => m.sipsung === '정인' || m.sipsung === '편인' || m.sipsung === '식신');
  const sharpMonths = months.filter((m) => m.sipsung === '상관' || m.sipsung === '겁재' || m.sipsung === '편관');

  return [
    {
      id: 'rj-temp',
      heading: '재회 온도',
      kicker: 'TEMPERATURE',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'score', value: r.score, label: r.band.title, note: r.band.line },
        { t: 'bar', v: [
          { label: '그리움', value: r.longing, max: 100, note: `배움·사람의 기운 ${r.inCount}개 · 수 ${chart.ohaeng.count.수 || 0}개` },
          { label: '인연의 끈', value: r.bond, max: 100, note: r.rel ? `속마음 자리 ↔ 배우자 자리 ${REL_KIND_PLAIN[r.rel] ?? '서로 비켜 있는'}` : '속마음 자리와 배우자 자리가 비켜 있음' },
          { label: '이어질 시기', value: r.timing, max: 100, note: `지금 ${r.cur.ko} 대운` },
        ] },
        { t: 'kv', v: [
          ['속마음 자리', `${chart.pillars.day.branchKo} · ${jj.tone}`],
          ['배우자 자리', r.bu ? `${r.bu.branchKo} 자리 · ${r.buStars.join(' · ') || '공궁'}` : '—'],
          ['지금 대운', `${r.cur.ko} · ${SIPSUNG_PLAIN[r.cur.sipsung] ?? r.cur.sipsung}`],
          ['재회 온도', `${r.score}점 / 100`],
        ] },
        { t: 'p', v: '재회운은 상대의 사주 없이 내 여덟 글자만으로 읽어요. 그래서 "그 사람이 돌아온다"를 맞히는 표가 아니라, 내가 아직 그 사람에게 묶여 있는지, 다시 만나면 무엇이 반복될지를 보는 지도예요. 상대의 생년월일시를 넣으면 1:1 사주 궁합에서 두 사람의 실제 온도를 따로 볼 수 있어요.' },
      ],
    },
    {
      id: 'rj-why',
      heading: '헤어진 이유의 구조',
      kicker: 'STRUCTURE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `${chart.dayMaster.ko}일간은 '${il.keyword}'의 결이에요. ${il.shadow}` },
        { t: 'sub', v: `속마음 자리 ${chart.pillars.day.branchKo} — ${jj.tone}` },
        { t: 'p', v: jj.line },
        { t: 'li', v: [
          chart.ohaeng.missing.includes('화') ? '감정을 말하지 않고 쌓아 두는 결이에요. 상대는 어느 날 갑자기 끝난 줄 알지만, 당신은 오래전부터 지쳐 있었어요.' : '감정이 올라오면 그 자리에서 다 말하는 편이에요. 그 말이 상대에게는 통보처럼 들렸을 수 있습니다.',
          sc['비견'] || sc['겁재'] ? '자존심이 남아 있어 "먼저 연락하는 것"을 지는 것처럼 느껴요. 그 자존심이 관계의 마지막 문을 닫았을 수 있습니다.' : '상대에게 맞춰 주다가 어느 순간 사라지는 방식으로 끝났을 수 있어요. 그 방식은 상대에게 설명이 없었어요.',
          chart.ohaeng.count.금 >= 2 ? '금이 강해 한번 끊으면 깔끔하게 정리하는 편이에요. 그래서 더 아픈 건 정리되지 않은 쪽입니다.' : '끊는 결단이 느린 사주예요. 그래서 이별 후에도 마음의 정리가 오래 걸립니다.',
        ] },
      ],
    },
    {
      id: 'rj-them',
      heading: '그 사람의 속마음',
      kicker: 'INSIDE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: r.bu && r.buStars.length
          ? `배우자 자리에는 ${starLine(r.buStars)}${starJosa(r.buStars, '이', '가')} 앉아 있습니다. 그 사람의 마음이 완전히 닫힌 구조는 아닙니다.`
          : '배우자 자리가 비어 있어 상대의 모습이 한 가지로 정해지지 않아요. 대신 당신이 어떤 사람에게 마음을 열었는지가 그 사람의 모습을 말해 줍니다.' },
        { t: 'p', v: r.rel
          ? `내 속마음 자리와 배우자 자리는 ${REL_KIND_PLAIN[r.rel] ?? '서로 비켜 있는'} 관계입니다. ${r.rel === '육합' || r.rel === '삼합' ? '끈이 붙어 있는 구조라 다시 이어질 여지가 있습니다.' : r.rel === '충' ? '부딪히는 구조라, 다시 만나도 같은 자리에서 흔들릴 수 있습니다.' : '끈이 느슨한 구조입니다. 이어지려면 새로운 계기가 필요합니다.'}`
          : r.bu
            ? '내 속마음 자리와 배우자 자리는 크게 부딪히지도, 붙지도 않는 관계입니다. 끈이 약한 건 아닙니다. 다만 먼저 다가가는 쪽이 있어야 이어집니다.'
            : '속마음 자리와 배우자 자리의 관계는 시간을 알면 더 정확히 읽을 수 있습니다.' },
        { t: 'q', v: '상대의 마음은 추측할 수 없지만, 내가 아직 그 자리에 서 있는지는 알 수 있어요.' },
      ],
    },
    {
      id: 'rj-when',
      heading: '다시 이어지는 시기',
      kicker: 'TIMING',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `지금 대운은 ${r.cur.ko} — ${DAEWOON_WORK_LINE[r.cur.sipsung] ?? ''}` },
        { t: 'p', v: softMonths.length
          ? `${flow.fromLabel} ~ ${flow.toLabel} 열두 달 중 ${softMonths.map((m) => m.label).join(', ')}에 마음이 물러지는 달이 와요. 이 달의 연락은 예전의 문을 다시 두드립니다.`
          : `${flow.fromLabel} ~ ${flow.toLabel} 열두 달에는 마음이 물러지는 달이 많지 않아요. 연락을 결심한다면 감정이 아니라 용건으로 시작하세요.` },
        { t: 'p', v: sharpMonths.length
          ? `반대로 ${sharpMonths.map((m) => m.label).join(', ')}은 말이 세지고 자존심이 올라오는 달이에요. 이 달에 다시 만나면 대화가 또 싸움이 됩니다.`
          : '이 열두 달에는 크게 부딪히는 달이 적어요. 대화를 다시 시작하기엔 나쁘지 않은 환경입니다.' },
        { t: 'table', head: ['연.월', '기운', '마음의 결'], rows: months.map((m) => [m.short, `${m.ko} · ${SIPSUNG_PLAIN[m.sipsung] ?? m.sipsung}`, reunionMonthNote(m, chart)]) },
        ...flowBlocks(flow, { heading: '달마다의 연락' }),
      ],
    },
    {
      id: 'rj-answer',
      heading: '그래서, 다시 만나는 게 정답일까',
      kicker: 'ANSWER',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: r.score >= 66
          ? '이 사주는 한 번 마음을 준 사람을 오래 기억해요. 그래서 재회가 나쁜 선택은 아니에요. 다만 같은 이유로 또 끝나지 않으려면, 시작 전에 "그때 우리가 피했던 대화"를 먼저 꺼내야 해요.'
          : '지금 이 사주의 결은 앞으로 가는 쪽이에요. 재회를 결론으로 두기보다, 그 사람에게서 배운 것을 다음 인연에서 반복하지 않는 것이 이 사주에 맞는 정답이에요.' },
        { t: 'li', v: [
          '다시 만나고 싶은 이유가 "그 사람"인지 "그때의 나"인지 구분해 보세요. 이 사주는 후자에 오래 머무는 편이에요.',
          '연락은 감정이 아니라 용건으로 시작하세요. 이 사주의 감정 표현은 상대에게 통보처럼 들려요.',
          '한 번 만나서 확인하고, 두 번째는 미루세요. 이 사주는 빠른 결정에 후회가 오래 남아요.',
        ] },
        { t: 'q', v: '재회의 답은 상대가 아니라, 같은 이유로 다시 다치지 않을 준비에 있어요.' },
      ],
    },
    {
      id: 'rj-close',
      heading: '정리하는 법',
      kicker: 'CLOSE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'li', v: [
          `몸으로 정리하기 — ${withJosa(chart.ohaeng.count.수 >= 2 ? '잠과 물, 조용한 산책' : '햇빛과 걷기, 몸을 데우는 일', '으로', '로')} 먼저 채우세요. 이 사주는 몸이 지치면 마음이 더 붙잡습니다.`,
          '기록을 남기세요. 이 사주는 기억을 곱씹는 힘이 강해서, 적어 두면 머릿속이 한 번 비워집니다.',
          '연락을 지우지 말고 보관함으로 옮기세요. 완전히 지우는 결단이 오히려 미련을 키웁니다.',
        ] },
        { t: 'p', v: `이별은 ${chart.ohaeng.count.토 >= 2 ? '시간이 약이 아니라 사람이 약인 사주' : '시간이 지나야 흐려지는 사주'}예요. 억지로 잊으려 하지 말고, 다른 자리를 채우세요.` },
      ],
    },
  ];
}

/* ─────────────── 재물운 ─────────────── */
export function wealthReading(chart) {
  const sc = sipsungCount(chart);
  const jae = (sc['편재'] || 0) + (sc['정재'] || 0);
  const sik = (sc['식신'] || 0) + (sc['상관'] || 0);
  const bi = (sc['비견'] || 0) + (sc['겁재'] || 0);
  const inCount = (sc['정인'] || 0) + (sc['편인'] || 0);
  const missing = chart.ohaeng.missing.length;
  const vessel = clampN(44 + jae * 10 + sik * 6 + Math.min(inCount, 2) * 3 - bi * 3 - missing * 3, 30, 96);
  const band = vessel >= 82
    ? { title: '그릇이 큰 사주', line: '돈이 드나드는 폭이 큽니다. 문제는 벌이가 아니라 지출의 구조입니다.' }
    : vessel >= 68
      ? { title: '쌓아서 키우는 그릇', line: '한 번에 크게 벌기보다 쌓아서 불리는 쪽이 맞습니다. 시간이 당신의 편입니다.' }
      : vessel >= 54
        ? { title: '통로를 만들어야 하는 그릇', line: '재물이 머무는 자리가 좁습니다. 버는 힘보다 새는 곳을 막는 게 먼저입니다.' }
        : { title: '손에 쥐는 연습이 필요한 그릇', line: '돈이 들어와도 머물지 않는 사주. 쥐는 습관을 만드는 게 첫 단추입니다.' };
  const gate = jae >= 2 ? '재성' : sik >= 2 ? '식상' : inCount >= 2 ? '인성' : bi >= 2 ? '비겁' : '관성';
  return { jae, sik, bi, inCount, missing, vessel, band, gate };
}

export function wealthSections(chart, jami, { freeBlocks = 2, now } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const w = wealthReading(chart);
  // 달마다의 돈 — 이번 달부터 7달, 지난 달은 빼고 시간순으로만 읽는다
  const flow = wealthFlow(chart, { now, past: 0, future: 6 });

  return [
    {
      id: 'wt-vessel',
      heading: '재물 그릇',
      kicker: 'VESSEL',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'score', value: w.vessel, label: w.band.title, note: w.band.line },
        { t: 'p', v: il.money[0] },
      ],
    },
    {
      id: 'wt-gate',
      heading: '돈이 들어오는 통로',
      kicker: 'GATE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: CAREER_GATE_LINES[w.gate] },
        { t: 'p', v: il.money[1] },
      ],
    },
    {
      id: 'wt-leak',
      heading: '새는 구멍',
      kicker: 'LEAK',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: w.bi >= 2 ? '사람과 얽히는 기운이 강해서 사람 때문에 돈이 새는 자리가 있습니다. 빌려주는 돈, 같이 쓰는 돈에서 기준을 세우세요.' : w.missing >= 2 ? `비어 있는 기운이 ${w.missing}개라, 돈이 머무는 자리가 좁습니다. 자동이체로 먼저 떼어 두세요.` : '큰 구멍은 없습니다. 기분 상한 날의 소비만 줄이세요. 그게 유일한 새는 곳입니다.' },
        { t: 'p', v: chart.ohaeng.missing.length ? `조금 약한 기운은 ${chart.ohaeng.missing.join('·')} — 이 기운이 약한 달에는 큰 결정을 미루세요.` : '비어 있는 기운은 없습니다. 다섯 기운이 고르게 차 있어서 큰 결정을 미룰 이유가 적습니다. 그래도 감정이 올라온 날의 결정은 하루 미루세요.' },
      ],
    },
    {
      id: 'wt-tide',
      heading: '물 들어올 때 노 젓기',
      kicker: 'TIDE',
      locked: true,
      freeBlocks: 1,
      blocks: monthAppendix(flow),
    },
    {
      id: 'wt-habit',
      heading: '부자 되는 습관 다섯',
      kicker: 'HABIT',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'li', v: [
          '수입이 들어온 날, 저축부터 먼저 떼세요. 남은 돈으로 사는 구조가 이 그릇에 맞습니다.',
          '사람에게 쓰는 돈의 월 한도를 정하세요. 정이 돈으로 새는 걸 막는 유일한 방법입니다.',
          '큰 결정은 기운이 약해지는 달을 피해서 하세요.',
          '한 달에 한 번, 통장 잔고를 숫자로 확인하세요. 피하면 더 무서워집니다.',
          '버는 통로 하나를 더 만드세요. 이 사주는 통로가 늘 때 그릇도 같이 커집니다.',
        ] },
      ],
    },
  ];
}

/* ─────────────── 자미두수 심층 ─────────────── */
export function jamiDeepSections(chart, jami, { freeBlocks = 2 } = {}) {
  if (!jami) {
    return [
      {
        id: 'jm-time',
        heading: '태어난 시간이 필요합니다',
        kicker: 'TIME',
        locked: true,
        freeBlocks,
        blocks: [
          { t: 'p', v: '자미두수는 태어난 시간이 있어야 열두 자리를 정확히 배치합니다. 생년월일 입력에서 태어난 시간을 넣어 주세요.' },
          { t: 'p', v: '태어난 시간을 모르면 일부 풀이가 달라질 수 있어요. 시간을 알면 열두 자리가 정확히 배치됩니다.' },
        ],
      },
    ];
  }
  const palaceItems = jami.palaces.map((p) => ({
    label: PALACE_PLAIN[p.name] ?? p.name,
    value: `${p.branchKo} 자리`,
    text: palaceLifeText(p),
  }));
  const luckyItems = jami.palaces
    .filter((p) => p.lucky.length > 0)
    .map((p) => ({ label: PALACE_PLAIN[p.name] ?? p.name, value: p.lucky.join(' · '), text: p.lucky.map((n) => `${n} — ${LUCKY_MEANING[n] || ''}`).join(' ') }));
  const trapItems = jami.palaces
    .filter((p) => p.sha.length > 0)
    .map((p) => ({ label: PALACE_PLAIN[p.name] ?? p.name, value: p.sha.join(' · '), text: `${PALACE_PLAIN[p.name] ?? p.name}에 조심할 별이 있습니다. 알고 쓰면 오히려 단단해지는 자리입니다.` }));
  const janyeo = jami.palaces.find((p) => p.name === '자녀궁') || jami.bucheoPalace;
  return [
    {
      id: 'jm-myeong',
      heading: '삶의 중심 자리 · 마음의 자리',
      kicker: 'CENTER',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'jami', items: [
          { label: '삶의 중심 자리', value: `${jami.myeongGanji} · ${jami.gukName}`, text: palaceLifeText(jami.myeongPalace) },
          { label: '마음·몸의 자리', value: `${jami.sinBranch} 자리`, text: `삶을 이끄는 별은 ${jami.myeongju}, 몸과 마음을 받쳐 주는 별은 ${jami.sinju}입니다. 두 별이 함께 가면 중심이 흔들리지 않습니다. 바쁠수록 잠과 식사부터 챙기는 게 이 자리를 지키는 법입니다.` },
        ] },
      ],
    },
    { id: 'jm-palaces', heading: '열두 자리 전체 읽기', kicker: 'TWELVE', locked: true, freeBlocks: 1, blocks: [{ t: 'jami', items: palaceItems }] },
    {
      id: 'jm-love',
      heading: '배우자 자리 · 자녀 자리 — 사랑과 인연',
      kicker: 'RELATION',
      locked: true,
      freeBlocks: 1,
      blocks: [{ t: 'jami', items: [
        { label: '배우자 자리', value: `${jami.bucheoPalace.branchKo} 자리`, text: palaceLifeText(jami.bucheoPalace) },
        { label: '자녀 자리', value: `${janyeo.branchKo} 자리`, text: palaceLifeText(janyeo) },
      ] }],
    },
    {
      id: 'jm-money',
      heading: '돈 자리 · 일 자리 — 돈과 일',
      kicker: 'WORK',
      locked: true,
      freeBlocks: 1,
      blocks: [{ t: 'jami', items: [
        { label: '돈 자리', value: `${jami.jaebaekPalace.branchKo} 자리`, text: palaceLifeText(jami.jaebaekPalace) },
        { label: '일 자리', value: `${jami.gwanrokPalace.branchKo} 자리`, text: palaceLifeText(jami.gwanrokPalace) },
      ] }],
    },
    {
      id: 'jm-lucky',
      heading: '도와주는 별 지도',
      kicker: 'LUCKY',
      locked: true,
      freeBlocks: 1,
      blocks: luckyItems.length ? [{ t: 'jami', items: luckyItems }] : [{ t: 'p', v: '두드러지는 도와주는 별은 없습니다. 별의 도움보다 자기 힘으로 가는 사주입니다.' }],
    },
    {
      id: 'jm-trap',
      heading: '함정과 처방',
      kicker: 'TRAP',
      locked: true,
      freeBlocks: 1,
      blocks: trapItems.length ? [{ t: 'jami', items: trapItems }, { t: 'p', v: '조심할 별이 있는 자리는 피하는 게 아니라, 알면서 쓰는 게 처방입니다.' }] : [{ t: 'p', v: '두드러지는 조심할 별은 없습니다. 흐름이 고른 편이라, 방심이 유일한 함정입니다.' }],
    },
  ];
}

/* ─────────────── 직업 · 이직운 ─────────────── */
// 일의 통로 문구는 data.js의 CAREER_GATE_LINES·CAREER_FIELDS·CAREER_CAUTION,
// 대운별 일의 결은 DAEWOON_WORK_LINE, 온도별 일하는 방식은 tempWorkLine을 쓴다.

/** 일의 그릇 · 이직 온도 — 같은 명식이면 언제나 같은 값 */
export function careerReading(chart, jami, now) {
  const sc = sipsungCount(chart);
  const gwan = (sc['편관'] || 0) + (sc['정관'] || 0);
  const sik = (sc['식신'] || 0) + (sc['상관'] || 0);
  const inCount = (sc['정인'] || 0) + (sc['편인'] || 0);
  const bi = (sc['비견'] || 0) + (sc['겁재'] || 0);
  const jae = (sc['편재'] || 0) + (sc['정재'] || 0);
  const fit = clampN(46 + gwan * 8 + sik * 6 + inCount * 5 + jae * 3 - Math.max(0, bi - 2) * 4, 30, 96);
  const band = fit >= 82
    ? { title: '판을 고를 수 있는 사주', line: '일이 안 풀리는 게 아니라, 판이 안 맞았을 때 크게 흔들리는 사주. 자리를 고르는 눈이 곧 실력입니다.' }
    : fit >= 68
      ? { title: '쌓아서 자리를 만드는 사주', line: '한 번에 크게 뛰기보다 한 곳에서 깊어질 때 값이 오르는 사주. 3년을 채우면 다음 문이 열립니다.' }
      : fit >= 54
        ? { title: '환경이 실력을 결정하는 사주', line: '내 힘만으로 밀어붙이기보다 좋은 사람과 좋은 판을 만나야 커집니다. 옮길 때 사람을 먼저 보세요.' }
        : { title: '내 이름으로 서야 풀리는 사주', line: '조직의 문법이 몸에 안 맞는 사주. 작게라도 내 이름이 걸린 일을 만들어야 힘이 살아납니다.' };
  const gate = gwan >= 2 ? '관성' : sik >= 2 ? '식상' : inCount >= 2 ? '인성' : jae >= 2 ? '재성' : bi >= 2 ? '비겁' : '관성';
  const { cur, next } = currentDaewoon(chart, now);
  // 이직 온도의 달 수 세기만 '오늘부터 열두 달' 창을 쓴다 (이직은 앞으로의 문이 더 중요)
  const months = chart.sewoon.list;
  const goodMonths = months.filter((m) => ['정관', '편관', '정인'].includes(m.sipsung));
  const hardMonths = months.filter((m) => ['상관', '겁재', '편인'].includes(m.sipsung));
  const gwanDaeAll = chart.daewoon.list.filter((x) => ['정관', '편관'].includes(x.sipsung));
  const gwanDae = gwanDaeAll.filter((x) => x.toAge >= cur.fromAge);
  const curGwan = ['정관', '편관'].includes(cur.sipsung);
  const curSik = ['식신', '상관'].includes(cur.sipsung);
  const move = clampN(
    44 + (curGwan ? 12 : 0) + (curSik ? 6 : 0) + gwan * 5 + (sc['상관'] || 0) * 3 + goodMonths.length * 2 - (sc['정인'] || 0) * 2,
    25, 95,
  );
  const moveBand = move >= 78
    ? { title: '지금 옮겨도 되는 사주', line: '문이 열려 있는 시기입니다. 다음 자리를 정하고 움직이세요. 그게 더 빠릅니다.' }
    : move >= 64
      ? { title: '준비하고 옮기는 사주', line: '옮기는 힘은 있지만, 지금은 조건을 맞추는 시기. 반년 안에 움직이려면 서류와 실적을 지금 정리하세요.' }
      : move >= 50
        ? { title: '자리를 지키며 힘을 기르는 사주', line: '지금 옮기면 같은 문제를 다른 회사에서 다시 만납니다. 이 자리에서 하나를 끝내는 편이 낫습니다.' }
        : { title: '지금은 옮기지 않는 사주', line: '문이 닫힌 게 아니라 내 안을 채우는 때입니다. 몸과 실력을 채우고 다음 문을 보세요.' };
  const gwanrok = jami ? jami.gwanrokPalace : null;
  const gwanrokStars = gwanrok ? (gwanrok.empty ? gwanrok.borrowed : gwanrok.main) : [];
  return {
    fit, band, gate, gwan, sik, inCount, bi, jae, cur, next, move, moveBand,
    goodMonths, hardMonths, gwanDae, gwanDaeAll, curGwan, gwanrok, gwanrokStars,
  };
}

export function careerSections(chart, jami, { freeBlocks = 2, now } = {}) {
  const c = careerReading(chart, jami, now);
  // 이직 타이밍 — 이번 달부터 7달, 지난 달은 빼고 시간순으로만 읽는다
  const flow = careerFlow(chart, { now, past: 0, future: 6 });

  return [
    {
      id: 'cr-vessel',
      heading: '일의 그릇',
      kicker: 'WORK',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'score', value: c.fit, label: c.band.title, note: c.band.line },
        { t: 'p', v: `자리·조직의 기운 ${c.gwan}개, 만드는 힘 ${c.sik}개, 배움·사람의 기운 ${c.inCount}개, 사고파는 기운 ${c.jae}개, 내 이름으로 서는 기운 ${c.bi}개.` },
      ],
    },
    {
      id: 'cr-field',
      heading: '어떤 판이 맞나',
      kicker: 'FIELD',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: CAREER_GATE_LINES[c.gate] },
        { t: 'chips', v: CAREER_FIELDS[c.gate] },
        { t: 'p', v: tempWorkLine(chart.ohaeng.temp) },
      ],
    },
    {
      id: 'cr-now',
      heading: '지금 회사에서의 내 자리',
      kicker: 'NOW',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `지금은 ${c.cur.ko} 대운(${c.cur.fromAge}–${c.cur.toAge}세)입니다. ${DAEWOON_WORK_LINE[c.cur.sipsung] ?? ''}` },
        { t: 'p', v: c.curGwan ? '관성의 대운이라 자리와 직책이 움직이는 시기입니다. 지금 회사에서 승진과 이동의 기회가 먼저 옵니다.' : '지금 대운은 자리를 옮기기보다 실력을 쌓는 결이 강합니다.' },
        ...(c.gwanrok ? [{ t: 'p', v: `일 자리의 별은 ${c.gwanrokStars.length ? starLine(c.gwanrokStars) : '비어 있습니다'}.` }] : []),
      ],
    },
    {
      id: 'cr-move',
      heading: '이직 타이밍',
      kicker: 'TIMING',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'score', value: c.move, label: c.moveBand.title, note: c.moveBand.line },
        ...(c.gwanDae.length ? [{ t: 'p', v: `자리·조직의 기운이 강한 대운은 ${c.gwanDae.map((d) => `${d.fromAge}–${d.toAge}세(${d.ko})`).join(', ')}. 자리가 잡히는 시기는 이때 옵니다.` }] : []),
        ...monthAppendix(flow),
      ],
    },
    {
      id: 'cr-decide',
      heading: '옮길까, 남을까 — 체크리스트',
      kicker: 'DECIDE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'li', v: [
          '지금 회사가 싫은 건지, 지금 일이 싫은 건지 구분했습니까? 전자면 옮기고, 후자면 역할을 바꾸세요.',
          '다음 자리가 정해졌습니까? 정해지지 않은 이직은 힘이 빠집니다.',
          c.move >= 64 ? '이직 온도가 열려 있습니다. 조건 협상에서는 천천히 가세요.' : '이직 온도가 닫혀 있습니다. 지금은 실적과 서류를 정리할 때입니다.',
          '몸이 보내는 신호를 확인했습니까? 잠과 소화가 무너지면 그게 답입니다.',
          CAREER_CAUTION[c.gate],
        ] },
      ],
    },
  ];
}
