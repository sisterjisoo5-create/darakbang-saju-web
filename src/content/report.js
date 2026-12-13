// 리포트 빌더 — 상품별 섹션 조립
// 블록 타입: p(문단) q(인용) li(목록) kv(표) bar(막대) table(표) score(점수) chips(태그) sub(소제목) jami(자미두수 12궁)

import {
  ILGAN, JIJI, TTI, SIPSUNG_DETAIL, OHAENG_DETAIL, DAEWOON_SIPSUNG, JAMI_STAR_MEANING as JSM,
  SIPSUNG_PLAIN, SIPSUNG_SHORT, GATE_PLAIN, DAEWOON_FARM, DAEWOON_WORK_LINE, CAREER_GATE_LINES, tempWorkLine,
} from './data.js';
import { OHAENG, OHAENG_META, BRANCHES } from '../engine/constants.js';
import { withRollingMonths } from '../engine/saju.js';
import { withJosa } from '../engine/compat.js';
import { todayFortune } from '../engine/today.js';
import { productById } from '../config/products.js';
import {
  loveSections, reunionSections, reunionReading, wealthSections, wealthReading,
  jamiDeepSections, careerSections, careerReading, starLineFor, buStarsOf, currentDaewoon,
} from './report-extra.js';
import { buildPaidReport } from './paid-app.js';
import { zodiacIljuReading } from './zodiac-ilju.js';
import { loveMonthTiming, loveMonthLine } from './love-months.js';
import { lockSections } from './lock-policy.js';

const deg = (t) => `${t}°C`;

function tempWord(t) {
  if (t <= 13) return '얼음장처럼 차가운';
  if (t <= 19) return '서늘한';
  if (t <= 25.5) return '온화한';
  if (t <= 31) return '따뜻한';
  return '뜨거운';
}

function sipsungCount(chart) {
  const list = [
    chart.sipsung.year, chart.sipsung.month, chart.sipsung.hour,
    chart.sipsung.yearBranch, chart.sipsung.monthBranch, chart.sipsung.dayBranch, chart.sipsung.hourBranch,
  ].filter(Boolean);
  const count = {};
  for (const s of list) count[s] = (count[s] || 0) + 1;
  return count;
}

/** ─── 공통 섹션 ─────────────────────────────── */

export function secWonyouk(chart, { free = true } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  return {
    id: 'wonyouk',
    heading: '내 원국 여덟 글자',
    kicker: 'MYEONG',
    locked: !free,
    freeBlocks: free ? 99 : 0,
    blocks: [
      /* 무료 원국(#/free)과 같은 4기둥 카드 — 년주·월주·일주·시주 + 결 */
      { t: 'ming', chart },
      /* 사주 온도 · 띠×일주 · 절기를 카드 바로 아래 한 줄로 */
      { t: 'oneline', v: [
        `${deg(chart.ohaeng.temp)} · ${tempWord(chart.ohaeng.temp)} 사주`,
        `${chart.dii}띠 × ${chart.iljuAnimal}`,
        `${chart.monthTerm.ko} 이후`,
      ] },
      { t: 'q', v: `일간은 ${chart.dayMaster.ko} — ${il.keyword}. ${il.charm}` },
    ],
  };
}

export function secPersonality(chart, { freeBlocks = 1 } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const jj = JIJI[chart.pillars.day.branchKo];
  const sc = sipsungCount(chart);
  const top = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
  return {
    id: 'personality',
    heading: '타고난 성격',
    kicker: 'NATURE',
    locked: true,
    freeBlocks,
    blocks: [
      { t: 'p', v: il.personality[0] },
      { t: 'sub', v: `${chart.dayMaster.ko}일간의 결` },
      { t: 'p', v: il.personality[1] },
      { t: 'p', v: il.personality[2] },
      { t: 'sub', v: `속마음 자리 ${chart.pillars.day.branchKo} — ${jj.tone}` },
      { t: 'p', v: jj.line },
      { t: 'sub', v: `기운 분포 — ${top ? (SIPSUNG_PLAIN[top[0]] ?? top[0]) : ''}` },
      { t: 'li', v: Object.entries(sc).map(([k, v]) => `${SIPSUNG_PLAIN[k] ?? k} × ${v}개`).slice(0, 6) },
      { t: 'q', v: `${chart.dayMaster.ko}일간이 놓인 자리는 ${top && SIPSUNG_DETAIL[top[0]] ? SIPSUNG_DETAIL[top[0]].line : '고른 기운'}입니다. ${top && SIPSUNG_DETAIL[top[0]] ? SIPSUNG_DETAIL[top[0]].love : ''}` },
      { t: 'sub', v: `오행으로 보는 기질 — ${chart.ohaeng.strongest} ${chart.ohaeng.count[chart.ohaeng.strongest]}개` },
      { t: 'p', v: OHAENG_DETAIL[chart.ohaeng.strongest].excess },
      chart.ohaeng.missing.length
        ? { t: 'p', v: `${chart.ohaeng.missing.map((o) => OHAENG_DETAIL[o].lack).join(' ')}` }
        : { t: 'p', v: '다섯 기운이 모두 있는 사주예요. 극단으로 치우치지 않는 대신, 스스로 균형을 만들어야 하는 결입니다. 컨디션이 흔들릴 때 어느 기운이 과해졌는지 살펴보면 원인이 보여요.' },
      { t: 'p', v: `그림자: ${il.shadow}` },
      { t: 'chips', v: [`보완이 필요한 기운: ${chart.ohaeng.missing.length ? chart.ohaeng.missing.join(' · ') : '균형 유지'}`, `처방: ${chart.ohaeng.missing.length ? OHAENG_DETAIL[chart.ohaeng.missing[0]].need : OHAENG_DETAIL[chart.ohaeng.strongest].need}`] },
    ],
  };
}

export function secMoney(chart, { freeBlocks = 1 } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const sc = sipsungCount(chart);
  const jae = (sc['편재'] || 0) + (sc['정재'] || 0);
  const sik = (sc['식신'] || 0) + (sc['상관'] || 0);
  const bi = (sc['비견'] || 0) + (sc['겁재'] || 0);
  const lack = chart.ohaeng.missing;
  return {
    id: 'money',
    heading: '재물 그릇',
    kicker: 'MONEY',
    locked: true,
    freeBlocks,
    blocks: [
      { t: 'p', v: il.money[0] },
      { t: 'bar', v: OHAENG.map((o) => ({ label: `${o}`, value: chart.ohaeng.count[o] || 0, max: 4, note: OHAENG_META[o].keyword })) },
      { t: 'kv', v: [[GATE_PLAIN.재성, `${jae}개`], [GATE_PLAIN.식상, `${sik}개`], [GATE_PLAIN.비겁, `${bi}개`]] },
      { t: 'p', v: `돈의 기운이 ${jae}개면 ${jae === 0 ? '스스로 재물을 만들어내는 힘에 비해 재물이 머무는 그릇은 작은 편이에요. 들어오는 길을 의식적으로 만들어야 합니다.' : jae === 1 ? '한 곳에서 새는 구멍을 막는 힘이 좋아요. 크게 벌기보다 안정적으로 모으는 구조가 맞습니다.' : '재물을 다루는 손이 큽니다. 다만 그만큼 새는 곳도 커서, 지출 항목을 나눠두는 것이 중요해요.'}` },
      { t: 'p', v: il.money[1] },
      { t: 'sub', v: '내 사주에서 재물이 새는 지점' },
      { t: 'li', v: [
        lack.includes('토') ? '중심(토)이 비어 있어 충동적인 결제로 새기 쉬워요. 결제 전 하루를 두는 규칙이 약이 됩니다.' : '규칙적인 지출 관리가 잘 되는 편이에요. 고정비 점검만으로도 새는 돈이 막힙니다.',
        bi >= 2 ? '사람과 돈이 얽히는 기운이 강해 사람 때문에 돈이 나가는 구조예요. 보증·대여·동업은 반드시 문서로 남기세요.' : '사람에게 쓰는 돈은 통제가 되는 편이에요.',
        jae >= 2 ? '돈의 기운이 많아 기회가 여러 번 오지만, 잘못 고르면 한 번에 크게 잃어요. 손절 기준을 미리 정하세요.' : '한 번 벌면 오래 지키는 결이에요.',
      ] },
      { t: 'q', v: '돈은 "버는 힘"보다 "머무는 그릇"이 먼저예요. 그릇은 습관으로 커집니다.' },
    ],
  };
}

export function secJob(chart, { freeBlocks = 1 } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const sc = sipsungCount(chart);
  const gwan = (sc['편관'] || 0) + (sc['정관'] || 0);
  return {
    id: 'job',
    heading: '일과 직업',
    kicker: 'WORK',
    locked: true,
    freeBlocks,
    blocks: [
      { t: 'p', v: il.job[0] },
      { t: 'p', v: il.job[1] },
      { t: 'kv', v: [['자리·조직의 기운', `${gwan}개`], ['일에 강한 결', gwan >= 2 ? '조직·책임·직책' : '자유도·전문성·기획'], ['빛나는 환경', chart.ohaeng.count.화 >= 2 ? '사람 앞, 무대, 전달하는 자리' : '조용히 깊게 파는 자리']] },
      { t: 'sub', v: '이 사주가 돈이 되는 방식' },
      { t: 'li', v: [
        `${chart.dayMaster.ko}일간의 강점인 "${il.keyword}"를 직업 언어로 옮기면, ${il.job[0].split('—')[0].trim()} 쪽이에요.`,
        sc['식신'] || sc['상관'] ? '만드는 힘이 있어 "만들어서 내놓는" 일이 재물로 이어져요. 콘텐츠·기술·손재주를 살리세요.' : '만드는 힘이 약한 편이라 직접 만드는 일보다 판을 운영하는 자리가 맞아요.',
        sc['정인'] || sc['편인'] ? '배움·사람의 기운이 있어 배움이 곧 실력이 됩니다. 자격·공부에 투자한 만큼 돌아와요.' : '배움보다 실행에서 답을 찾는 사람이에요. 일단 시작하세요.',
      ] },
      { t: 'p', v: `경계할 것 — ${chart.dayMaster.ko}일간은 ${chart.ohaeng.count.금 >= 2 ? '기준이 세서 동료를 지치게 할 수 있어요. 말을 고르는 연습이 필요해요.' : '관계에서 상처받는 걸 두려워해 기회를 미룹니다. 지원하고 실패하는 편이 낫습니다.'}` },
      { t: 'sub', v: '일에서의 재능 — 기운으로 보기' },
      { t: 'li', v: Object.entries(sc).filter(([k]) => ['식신', '상관', '정관', '편관', '정인', '편인', '정재', '편재'].includes(k)).map(([k, v]) => `${SIPSUNG_PLAIN[k] ?? k} × ${v} — ${SIPSUNG_DETAIL[k].money}`) },
    ],
  };
}

export function secLove(chart, jami, { freeBlocks = 1, now } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const bu = jami ? jami.bucheoPalace : null;
  const buStars = bu ? (bu.empty ? bu.borrowed : bu.main) : [];
  const buText = buStars.map((s) => `${s}(${JSM[s].split('.')[0]})`).join(' · ');
  // 오늘 기준 앞뒤 월별 인연 — 연애운 리포트에 열 달 전체를, 여기서는 한 줄만
  const monthLine = loveMonthLine(loveMonthTiming(chart, { now }));
  return {
    id: 'love',
    heading: '연애와 배우자',
    kicker: 'LOVE',
    locked: true,
    freeBlocks,
    blocks: [
      { t: 'p', v: il.love[0] },
      { t: 'p', v: il.love[1] },
      bu ? { t: 'sub', v: `자미두수 배우자 자리 — ${bu.branchKo} 자리` } : { t: 'sub', v: '배우자 자리' },
      bu ? { t: 'p', v: `${bu.empty ? `배우자 자리가 비어 있어 맞은편 ${BRANCHES[(bu.branch + 6) % 12].ko}의 기운을 빌려옵니다. ` : ''}${buText ? `${buText}의 결이 배우자 자리에 앉아요. ` : ''}${buStars.length ? JSM[buStars[0]] : '배우자 자리가 비어 있는 사주는 관계의 형태를 스스로 정하는 힘이 큽니다.'}` } : null,
      { t: 'p', v: `그래서 당신에게 맞는 사람은 ${chart.ohaeng.missing.length ? `당신에게 없는 ${chart.ohaeng.missing.join('·')} 기운을 가진 사람` : '당신의 온도를 이해하는 사람'}이에요. ${chart.ohaeng.missing.length ? `${withJosa(chart.ohaeng.missing.join('·'), '이', '가')} 강한 사람과 만나면 마음이 편안해지고, 반대로 같은 기운만 많은 사람과는 편하지만 설렘이 오래가지 않아요.` : ''}` },
      monthLine ? { t: 'p', v: monthLine } : null,
      { t: 'q', v: '배우자 자리는 "어떤 사람이 오는가"가 아니라 "내가 어떤 사람에게 문을 여는가"를 보여주는 자리예요.' },
    ].filter(Boolean),
  };
}

/** 오늘의 다락방 처방 — 2026-11-22 시연 님 지시로 유료 리포트 구성에서 뺐다.
 *  (무료 원국·앱 위젯에서 따로 쓰실 예정이라 계산·문구는 여기에 보관한다.) */
export function secToday(chart, now) {
  const f = todayFortune(chart, now);
  return {
    id: 'today',
    heading: '오늘의 다락방 처방',
    kicker: 'TODAY',
    locked: false,
    freeBlocks: 99,
    blocks: [
      { t: 'kv', v: [['오늘의 일진', `${f.ganji}(${f.ganjiHan}) · ${f.dateLabel}`], ['오늘의 온도', `${f.score}점`], ['행운의 색 · 숫자', `${f.lucky.color} · ${f.lucky.number}`], ['좋은 시간', f.lucky.time]] },
      { t: 'p', v: f.line },
      { t: 'li', v: f.notes },
    ],
  };
}

export function secJami(chart, jami, { freeBlocks = 1 } = {}) {
  if (!jami) {
    return {
      id: 'jami',
      heading: '자미두수 — 삶의 중심 · 배우자 · 돈 자리',
      kicker: 'ZIWEI',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'p', v: '태어난 시간을 알면 삶의 중심 자리·배우자 자리·돈 자리의 별 배치를 읽을 수 있습니다. 시간을 입력하면 이 섹션이 열립니다.' },
      ],
    };
  }
  return {
    id: 'jami',
    heading: '자미두수 — 삶의 중심 · 배우자 · 돈 자리',
    kicker: 'ZIWEI',
    locked: true,
    freeBlocks,
    blocks: [
      { t: 'jami', items: [
        { label: '삶의 중심 자리', value: `${jami.myeongGanji} · ${jami.gukName}`, text: starLineFor(jami.myeongPalace) },
        { label: '배우자 자리', value: `${jami.bucheoPalace.branchKo} 자리`, text: starLineFor(jami.bucheoPalace) },
        { label: '돈 자리', value: `${jami.jaebaekPalace.branchKo} 자리`, text: starLineFor(jami.jaebaekPalace) },
      ] },
      { t: 'p', v: `삶의 중심 자리는 ${jami.myeongGanji}, ${jami.gukName}의 기운을 품고 있습니다.` },
      { t: 'p', v: '삶의 중심 자리의 별은 삶의 기본 결을, 배우자 자리는 함께할 사람과의 결을, 돈 자리는 돈이 드나드는 결을 보여 줍니다.' },
    ],
  };
}

/** 대운 — 앱 secDaewoon 그대로. 지금 대운부터 앞으로만, 나이대 블록 포함. */
function daewoonSections(chart, { freeBlocks = 2, now } = {}) {
  const d = chart.daewoon;
  const { age, cur, next } = currentDaewoon(chart, now);
  const curInfo = DAEWOON_SIPSUNG[cur.sipsung] || DAEWOON_SIPSUNG.비견;
  const curFarm = DAEWOON_FARM[cur.sipsung] || DAEWOON_FARM.비견;
  const upcoming = d.list.filter((p) => p.toAge >= cur.fromAge);
  const list = upcoming.length ? upcoming : d.list.slice(-1);
  const rows = list.map((p) => [
    `${p.fromAge}–${p.toAge}세`,
    p.ko,
    `${SIPSUNG_SHORT[p.sipsung] ?? p.sipsung} — ${DAEWOON_WORK_LINE[p.sipsung] ?? ''}`,
  ]);
  const farmRows = list.map((p) => {
    const f = DAEWOON_FARM[p.sipsung] || DAEWOON_FARM.비견;
    return [`${p.fromAge}–${p.toAge}세`, `${p.ko} · ${SIPSUNG_SHORT[p.sipsung] ?? p.sipsung}`, `${f.farm} — 거두는 것: ${f.harvest}`];
  });
  const calRows = list.slice(0, 5).map((p) => {
    const f = DAEWOON_FARM[p.sipsung] || DAEWOON_FARM.비견;
    return [`${p.fromYear}–${p.toYear}년`, `${p.ko} 대운`, f.harvest];
  });
  const decadeItems = [20, 30, 40, 50].flatMap((dec) => {
    const mid = dec + 5;
    const p = d.list.find((x) => mid >= x.fromAge && mid <= x.toAge);
    if (!p) return [];
    const f = DAEWOON_FARM[p.sipsung] || DAEWOON_FARM.비견;
    const isNow = age >= dec && age < dec + 10;
    return [{ label: isNow ? `${dec}대 · 지금` : `${dec}대`, value: `${p.ko} · ${SIPSUNG_SHORT[p.sipsung] ?? p.sipsung}`, text: `${f.farm} — 거두는 것: ${f.harvest}` }];
  });
  const nowDecade = Math.floor(age / 10) * 10;
  return [
    {
      id: 'dw-open',
      heading: '대운의 방향과 시작',
      kicker: 'DAEWOON',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'p', v: `대운은 10년 단위로 흐르는 큰 흐름입니다. 첫 대운은 ${d.startAge}세부터 시작했고, 지금은 ${age}세, ${cur.ko} 대운(${cur.fromAge}–${cur.toAge}세) 안에 있습니다. ${curInfo.up}` },
        next ? { t: 'p', v: `다음 대운은 ${next.fromAge}세부터 ${next.ko} — ${(DAEWOON_SIPSUNG[next.sipsung] || DAEWOON_SIPSUNG.비견).title}` } : null,
      ].filter(Boolean),
    },
    {
      id: 'dw-decades',
      heading: '나이대별 대운',
      kicker: 'DECADES',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `지금 당신은 ${age}세, ${nowDecade}대에 있습니다. 나이대마다 맡은 농사가 다릅니다. 지금 이 나이대의 대운부터 읽어 보세요.` },
        { t: 'jami', items: decadeItems },
      ],
    },
    {
      id: 'dw-table',
      heading: '앞으로의 대운 표',
      kicker: 'TIMELINE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'table', head: ['나이', '대운', '기운 · 일의 결'], rows },
      ],
    },
    {
      id: 'dw-now',
      heading: '지금 이 대운의 의미',
      kicker: 'NOW',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'sub', v: `${cur.ko} 대운 — ${curInfo.title}` },
        { t: 'p', v: curInfo.up },
        { t: 'p', v: curInfo.down },
        { t: 'p', v: `이 시기의 농사는 '${curFarm.farm}'입니다. 거두는 건 ${curFarm.harvest}입니다.` },
      ],
    },
    {
      id: 'dw-farm',
      heading: '농사 시간표',
      kicker: 'SEASON',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'table', head: ['나이', '대운 · 기운', '농사 · 수확'], rows: farmRows },
      ],
    },
    {
      id: 'dw-calendar',
      heading: '10년 실행 캘린더',
      kicker: 'PLAN',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'table', head: ['연도', '대운', '거둘 것'], rows: calRows },
        { t: 'p', v: '대운은 10년의 날씨입니다. 날씨를 바꾸려 하지 말고, 그 날씨에 맞는 농사를 짓는 게 이기는 법입니다.' },
      ],
    },
  ];
}

/** 평생 종합 — 앱 secLifetimeOverview 그대로.
    한 사람의 평생 흐름으로 이어서 읽는 전용 문단. 대표 점수는 '평생 종합 점수'
    (돈의 그릇 점수와 일의 그릇 점수의 평균)이다. */
function lifetimeOverview(chart, jami, { freeBlocks = 1, now } = {}) {
  const v = wealthReading(chart);
  const ci = careerReading(chart, jami, now);
  const il = ILGAN[chart.dayMaster.ko];
  const stars = buStarsOf(jami);
  const score = Math.round((v.vessel + ci.fit) / 2);
  const band = score >= 80
    ? { title: '탄탄하게 이어지는 평생', line: '돈의 그릇과 일의 그릇이 함께 단단한 편입니다. 흐름이 끊기지 않고 이어지는 사주라, 한 번 잡은 리듬을 오래 가져가면 됩니다.' }
    : score >= 65
      ? { title: '차곡차곡 쌓이는 평생', line: '돈의 그릇과 일의 그릇이 무난하게 맞물립니다. 크게 한 번에 뛰기보다 차곡차곡 쌓는 쪽이 이 사주에 맞습니다.' }
      : score >= 50
        ? { title: '흐름을 타면 커지는 평생', line: '돈의 그릇과 일의 그릇 중 한쪽이 먼저 커져야 다른 한쪽도 따라옵니다. 잘되는 쪽을 먼저 키우는 게 순서입니다.' }
        : { title: '자기 속도로 가는 평생', line: '돈의 그릇과 일의 그릇이 아직 자리를 잡는 중입니다. 남과 비교하지 말고 내 속도로 한 가지를 끝내는 게 먼저입니다.' };
  const buLine = stars.map((s) => `${s}(${JSM[s].split('.')[0]})`).join(' · ');
  const buLast = stars.length ? JSM[stars[stars.length - 1]].split('.')[0] : '';
  return [
    {
      id: 'lt-overview',
      heading: '평생 총평',
      kicker: 'OVERVIEW',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'score', value: score, label: `평생 종합 점수 · ${band.title}`, note: `${band.line} 돈의 그릇 점수와 일의 그릇 점수를 함께 본 종합 점수입니다.` },
        { t: 'q', v: `${withJosa(chart.dayMaster.ko, '은', '는')} '${il.keyword}' — ${il.charm}` },
        { t: 'p', v: il.personality[0] },
        { t: 'p', v: `돈의 그릇은 ${v.vessel}점입니다. ${v.band.line} 돈이 들어오는 통로는 ${GATE_PLAIN[v.gate]}입니다. ${CAREER_GATE_LINES[v.gate]}` },
        { t: 'p', v: `일에서는 ${ci.band.line} ${tempWorkLine(chart.ohaeng.temp)}` },
        { t: 'p', v: `사랑에서는 ${il.love[0]} ${il.love[1]}` },
        jami && stars.length
          ? { t: 'p', v: `배우자 자리에는 ${buLine}${withJosa(buLast, '이', '가').slice(-1)} 앉아 있습니다. 그 사람의 결이 곧 당신이 만나게 될 사람의 결을 닮아 있습니다.` }
          : { t: 'p', v: '태어난 시간을 알면 배우자 자리의 별까지 읽을 수 있습니다. 생년월일을 넣을 때 태어난 시간도 함께 넣으면 이 자리가 열립니다.' },
        { t: 'p', v: '이 리포트는 성격·재물·일·연애를 따로 읽지 않고, 한 사람의 평생 흐름으로 이어서 읽습니다. 아래 열두 달의 문과 대운에서 그 흐름이 어떻게 이어지는지 보세요.' },
      ],
    },
    {
      id: 'lt-flow',
      heading: '돈 · 일 · 사랑이 이어지는 방식',
      kicker: 'FLOW',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'p', v: `돈의 그릇이 ${v.vessel}점, 일의 그릇이 ${ci.fit}점입니다. ${v.vessel >= ci.fit ? '돈이 머무는 힘이 일보다 한 발 앞서 있습니다. 버는 통로를 늘리기보다 들어온 돈을 지키는 습관이 먼저입니다.' : '일의 그릇이 돈의 그릇보다 한 발 앞서 있습니다. 실력이 돈으로 바뀌는 데 시간이 걸리는 사주라, 통로를 넓히는 게 먼저입니다.'}` },
        { t: 'p', v: `직장·일운의 온도는 ${ci.move}점입니다. ${ci.moveBand.line} 일에서 인정받는 시기에는 사람과의 관계도 함께 풀리고, 마음이 흔들리는 시기에는 일도 같이 흔들립니다. 한쪽이 흔들릴 때 다른 한쪽을 붙잡는 게 이 사주의 요령입니다.` },
        { t: 'p', v: `사랑에서는 ${il.love[1]} 돈이 새는 자리는 대개 사람과의 관계에서 생깁니다. 빌려주는 돈, 같이 쓰는 돈에서 기준을 세우면 사랑도 돈도 함께 지켜집니다.` },
      ],
    },
  ];
}

/** 상품별 리포트 조립 */
/* 미결제 공개 정책은 src/content/lock-policy.js 하나가 정한다.
   각 빌더의 freeBlocks 값은 '첫 카드에서 몇 블록까지 보여 줄 의도였는지'로만 쓰이고
   (최대 2, 표·리스트·차트 같은 통째 블록은 제외), 두 번째 카드부터는 0으로 확정된다. */
export function buildReport(productId, chartInput, extras = {}) {
  const report = buildReportRaw(productId, chartInput, extras);
  if (!report || !Array.isArray(report.sections)) return report;
  return { ...report, sections: lockSections(report.sections) };
}

function buildReportRaw(productId, chartInput, extras = {}) {
  const now = extras.now || new Date();
  /* 신년 카드의 이름·띠는 열람한 달(서울)에 따라 바뀐다 — 11~2월 `2027 신년 운세`, 3~10월 `일년 운세` */
  const product = productById(productId, now);
  const jami = extras.jami || null;
  // 월별 창은 결제·열람 시점(now)의 서울 날짜로 다시 세운다 — 명식 자체는 그대로
  const chart = withRollingMonths(chartInput, now);
  const il = ILGAN[chart.dayMaster.ko];

  if (!product) return null;

  // 정통 사주 해설 — 앱 정본 빌더(paid-app.js)로 만든다 (제목·부제·요약·섹션 모두 앱과 동일)
  if (productId === 'saju') {
    const paid = buildPaidReport('saju', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  if (productId === 'compat') {
    const partner = extras.partner;
    if (!partner) return { product, needPartner: true, title: '궁합', subtitle: '상대방의 생년월일시가 필요해요', sections: [] };
    // 1:1 사주 궁합 — 앱 정본 빌더로 만든다 (제목·부제·섹션 모두 앱과 동일)
    const paid = buildPaidReport('compat', chart, { partner, partnerJami: extras.partnerJami, jami, relation: extras.relation || 'none', now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  if (productId === 'newyear') {
    // 신년 운세 — 앱 정본 빌더(products.ts 경로)로 만든다. 원국 섹션만 웹사이트 카드로 앞에 붙인다
    const paid = buildPaidReport('newyear', chart, { jami, now });
    return {
      product,
      title: paid.title,
      subtitle: paid.subtitle,
      summary: paid.summary,
      sections: [
        secWonyouk(chart, { free: true }),
        ...paid.sections,
      ],
    };
  }

  // 10년 대운 풀이 — 앱 정본 빌더로 만든다 (원국 섹션 포함)
  if (productId === 'daewoon') {
    const paid = buildPaidReport('daewoon', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  // 평생 종합 리포트 — 앱 정본 빌더로 만든다 (원국·평생 총평·자미·열두 달 1줄 축약·재물·관계·일·대운)
  if (productId === 'lifetime') {
    const paid = buildPaidReport('lifetime', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  // 연애운 — 앱 정본 빌더로 만든다
  if (productId === 'love') {
    const paid = buildPaidReport('love', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  // 재회운 — 앱 정본 빌더로 만든다. 상대 생년월일이 필수라(앱 v241) 상대가 없으면
  // 결과 리포트를 만들지 않고 게이트 신호만 돌려준다.
  if (productId === 'reunion') {
    const partner = extras.partner;
    if (!partner) return { product, needPartner: true, title: '재회운', subtitle: '재회운을 볼 상대의 생년월일을 넣어 주세요', sections: [] };
    const paid = buildPaidReport('reunion', chart, { partner, partnerJami: extras.partnerJami, jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  // 재물운 — 앱 정본 빌더로 만든다
  if (productId === 'wealth') {
    const paid = buildPaidReport('wealth', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  // 직업·이직운 — 앱 정본 빌더로 만든다
  if (productId === 'career') {
    const paid = buildPaidReport('career', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  if (productId === 'bias') {
    const bias = extras.bias;
    const biasName = String(extras.biasName || '최애').trim() || '최애';
    if (!bias) return { product, needBias: true, title: '최애궁합', subtitle: '최애의 생년월일이 필요해요', sections: [] };
    // 최애궁합 — 앱 정본 빌더로 만든다 (제목 '최애궁합', 요약 없음)
    const paid = buildPaidReport('bias', chart, { bias, biasName, jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  if (productId === 'zodiac-ilju') {
    const zi = zodiacIljuReading(chart);
    if (!zi) return null;
    // 12띠 × 일주동물 — 앱 정본 빌더로 만든다 (6섹션 합쇼체 구성)
    const paid = buildPaidReport('zodiac-ilju', chart, { jami, now });
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: paid.sections };
  }

  if (productId === 'jami') {
    // 자미두수 심층 — 앱 정본 빌더로 만든다. 시간 미상이면 게이트 안내 1섹션만
    // (자시 가정 12자리 풀이를 렌더링하지 않는다).
    // 시간을 알면 앱처럼 섹션 앞에 12궁 명반 격자를 먼저 둔다. 명반은 통째 블록이라
    // 미결제 맛보기에는 열리지 않는다(freeBlocks 0).
    const paid = buildPaidReport('jami', chart, { jami, now });
    const board = jami && !jami.timeUnknown
      ? [{
          id: 'jm-board',
          heading: '열두 자리 명반',
          kicker: '12궁 명반',
          locked: true,
          freeBlocks: 0,
          blocks: [{ t: 'jami-board', jami }],
        }]
      : [];
    return { product, title: paid.title, subtitle: paid.subtitle, summary: paid.summary, sections: [...board, ...paid.sections] };
  }

  return null;
}

export function ohaengNeedFor(chart) {
  const weak = [...OHAENG].sort((a, b) => (chart.ohaeng.count[a] || 0) - (chart.ohaeng.count[b] || 0))[0];
  return { ohaeng: weak, text: OHAENG_DETAIL[weak].need };
}

export { TTI, OHAENG_DETAIL };
