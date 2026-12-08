// 리포트 빌더 — 상품별 섹션 조립
// 블록 타입: p(문단) q(인용) li(목록) kv(표) bar(막대) table(표) score(점수) chips(태그) sub(소제목) jami(자미두수 12궁)

import {
  ILGAN, JIJI, TTI, SIPSUNG_DETAIL, OHAENG_DETAIL, JAMI_STAR_MEANING, DAEWOON_TONE, JAMI_STAR_MEANING as JSM,
} from './data.js';
import { OHAENG, OHAENG_META, SIPSUNG, BRANCHES } from '../engine/constants.js';
import { withRollingMonths } from '../engine/saju.js';
import { computeCompat, compatVerdict, branchRelation, stemRelation, withJosa } from '../engine/compat.js';
import { addMonths, monthPillar } from '../engine/month-pillar.js';
import { todayFortune } from '../engine/today.js';
import { productById } from '../config/products.js';
import {
  loveSections, reunionSections, reunionReading, wealthSections, wealthReading,
  jamiDeepSections, careerSections, careerReading,
} from './report-extra.js';
import { biasSections } from './bias.js';
import { zodiacIljuReading, zodiacIljuSections } from './zodiac-ilju.js';
import { biasReading } from '../engine/bias.js';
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

function sipsungText(key) {
  const c = SIPSUNG[key];
  return c ? `${key}(${c.han}) — ${c.tag}` : key;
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
      { t: 'q', v: `일간은 ${chart.dayMaster.ko}(${chart.dayMaster.han}) — ${il.keyword}. ${il.charm}` },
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
      { t: 'sub', v: `일지 ${chart.pillars.day.branchKo}(${chart.pillars.day.branchHan}) — ${jj.tone}` },
      { t: 'p', v: jj.line },
      { t: 'sub', v: `십성 분포 — ${top ? sipsungText(top[0]) : ''}` },
      { t: 'li', v: Object.entries(sc).map(([k, v]) => `${sipsungText(k)} × ${v}개`).slice(0, 6) },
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
      { t: 'bar', v: OHAENG.map((o) => ({ label: `${o}(${OHAENG_META[o].han})`, value: chart.ohaeng.count[o] || 0, max: 4, note: OHAENG_META[o].keyword })) },
      { t: 'kv', v: [['재성(편재+정재)', `${jae}개`], ['식상(식신+상관)', `${sik}개`], ['비겁(비견+겁재)', `${bi}개`]] },
      { t: 'p', v: `재성이 ${jae}개면 ${jae === 0 ? '스스로 재물을 만들어내는 힘에 비해 재물이 머무는 그릇은 작은 편이에요. 들어오는 길을 의식적으로 만들어야 합니다.' : jae === 1 ? '한 곳에서 새는 구멍을 막는 힘이 좋아요. 크게 벌기보다 안정적으로 모으는 구조가 맞습니다.' : '재물을 다루는 손이 큽니다. 다만 그만큼 새는 곳도 커서, 지출 항목을 나눠두는 것이 중요해요.'}` },
      { t: 'p', v: il.money[1] },
      { t: 'sub', v: '내 사주에서 재물이 새는 지점' },
      { t: 'li', v: [
        lack.includes('토') ? '중심(토)이 비어 있어 충동적인 결제로 새기 쉬워요. 결제 전 하루를 두는 규칙이 약이 됩니다.' : '규칙적인 지출 관리가 잘 되는 편이에요. 고정비 점검만으로도 새는 돈이 막힙니다.',
        bi >= 2 ? '비겁이 강해 사람 때문에 돈이 나가는 구조예요. 보증·대여·동업은 반드시 문서로 남기세요.' : '사람에게 쓰는 돈은 통제가 되는 편이에요.',
        jae >= 2 ? '재성이 많아 기회가 여러 번 오지만, 잘못 고르면 한 번에 크게 잃어요. 손절 기준을 미리 정하세요.' : '한 번 벌면 오래 지키는 결이에요.',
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
      { t: 'kv', v: [['관성(편관+정관)', `${gwan}개`], ['일에 강한 결', gwan >= 2 ? '조직·책임·직책' : '자유도·전문성·기획'], ['빛나는 환경', chart.ohaeng.count.화 >= 2 ? '사람 앞, 무대, 전달하는 자리' : '조용히 깊게 파는 자리']] },
      { t: 'sub', v: '이 사주가 돈이 되는 방식' },
      { t: 'li', v: [
        `${chart.dayMaster.ko}일간의 강점인 "${il.keyword}"를 직업 언어로 옮기면, ${il.job[0].split('—')[0].trim()} 쪽이에요.`,
        sc['식신'] || sc['상관'] ? '식상이 있어 "만들어서 내놓는" 일이 재물로 이어져요. 콘텐츠·기술·손재주를 살리세요.' : '식상이 약한 편이라 직접 만드는 일보다 판을 운영하는 자리가 맞아요.',
        sc['정인'] || sc['편인'] ? '인성이 있어 배움이 곧 실력이 됩니다. 자격·공부에 투자한 만큼 돌아와요.' : '배움보다 실행에서 답을 찾는 사람이에요. 일단 시작하세요.',
      ] },
      { t: 'p', v: `경계할 것 — ${chart.dayMaster.ko}일간은 ${chart.ohaeng.count.금 >= 2 ? '기준이 세서 동료를 지치게 할 수 있어요. 말을 고르는 연습이 필요해요.' : '관계에서 상처받는 걸 두려워해 기회를 미룹니다. 지원하고 실패하는 편이 낫습니다.'}` },
      { t: 'sub', v: '일에서의 재능 — 십성으로 보기' },
      { t: 'li', v: Object.entries(sc).filter(([k]) => ['식신', '상관', '정관', '편관', '정인', '편인', '정재', '편재'].includes(k)).map(([k, v]) => `${k} × ${v} — ${SIPSUNG_DETAIL[k].money}`) },
    ],
  };
}

export function secLove(chart, jami, { freeBlocks = 1, now } = {}) {
  const il = ILGAN[chart.dayMaster.ko];
  const bu = jami ? jami.bucheoPalace : null;
  const buStars = bu ? (bu.empty ? bu.borrowed : bu.main) : [];
  const buText = buStars.map((s) => `${s}(${JSM[s].split('.')[0]})`).join(' · ');
  // 결제일 기준 앞뒤 월별 인연 — 연애운 리포트에 열 달 전체를, 여기서는 한 줄만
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
      bu ? { t: 'sub', v: `자미두수 부처궁 — ${bu.branchKo}(${bu.branchHan}) 자리` } : { t: 'sub', v: '배우자 자리' },
      bu ? { t: 'p', v: `${bu.empty ? `부처궁이 비어 있어 맞은편 ${BRANCHES[(bu.branch + 6) % 12].ko}의 기운을 빌려옵니다. ` : ''}${buText ? `${buText}의 결이 배우자 자리에 앉아요. ` : ''}${buStars.length ? JSM[buStars[0]] : '배우자 자리가 비어 있는 사주는 관계의 형태를 스스로 정하는 힘이 큽니다.'}` } : null,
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
  if (!jami) return null;
  const m = jami.myeongPalace;
  const jae = jami.jaebaekPalace;
  const gwan = jami.gwanrokPalace;
  const stars = (p) => (p.empty ? p.borrowed.map((s) => `${s}(빌려옴)`) : p.main).join(' · ');
  return {
    id: 'jami',
    heading: '자미두수 — 명궁 · 부처궁 · 재백궁',
    kicker: 'ZIWEI',
    locked: true,
    freeBlocks,
    blocks: [
      { t: 'kv', v: [['명궁', `${jami.myeongGanji}(${jami.myeongGanjiHan}) · ${jami.gukName}`], ['신궁', `${jami.sinBranch} 자리`], ['자미성 자리', `${jami.ziweiBranch}`]] },
      { t: 'jami', jami },
      { t: 'sub', v: `명궁 — ${jami.myeongBranch} 자리` },
      { t: 'p', v: `${stars(m)}. ${m.main.length ? JSM[m.main[0]] : m.borrowed.length ? JSM[m.borrowed[0]] : ''}` },
      { t: 'sub', v: `재백궁 — ${jae.branchKo} 자리 (돈을 대하는 방식)` },
      { t: 'p', v: `${stars(jae) || '비어 있음'}. ${jae.main.length ? JSM[jae.main[0]] : '맞은편 기운을 빌려 쓰는 자리라, 재물은 스스로 만드는 쪽에 가깝습니다.'}` },
      { t: 'sub', v: `관록궁 — ${gwan.branchKo} 자리 (일의 방식)` },
      { t: 'p', v: `${stars(gwan) || '비어 있음'}. ${gwan.main.length ? JSM[gwan.main[0]] : ''}` },
      { t: 'q', v: '자미두수는 같은 사주를 다른 각도에서 보는 지도예요. 명궁은 나, 부처궁은 관계, 재백궁은 돈을 다루는 손입니다.' },
    ],
  };
}

/** 앞으로 열두 달 — 온도 점수(십성 보정 + 일지·년지 관계 + 달 자체의 흔들림).
   흔들림은 (연·월)로만 정해져서, 같은 달은 누가 언제 열람해도 같은 온도가 나온다.
   신년 운세(newYearSections)와 평생 종합 리포트(sewoonSections)가 같은 점수를 쓴다. */
function sewoonScores(chart) {
  const sw = chart.sewoon;
  const scores = sw.list.map((m) => {
    let s = 62;
    const key = m.sipsung;
    const bonus = { 식신: 8, 정재: 10, 정관: 8, 정인: 7, 편재: 5, 비견: 2, 겁재: -3, 상관: -4, 편관: -6, 편인: -2 }[key] || 0;
    s += bonus;
    if (m.branch === chart.dayBranch) s += 5;
    if (m.branch === (chart.dayBranch + 6) % 12) s -= 8;
    if (m.branch === chart.yearBranch) s += 4;
    s += ((m.year * 12 + m.month) * 7 + chart.dayStem * 3) % 7 - 3;
    const relation = branchRelation(m.branchKo, chart.pillars.day.branchKo);
    return { ...m, relation, score: Math.max(45, Math.min(95, s)) };
  });
  const byDate = (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month);
  const worst = [...scores].sort((a, b) => a.score - b.score || byDate(a, b)).slice(0, 3).sort(byDate);
  const best = [...scores].sort((a, b) => b.score - a.score || byDate(a, b)).slice(0, 3).sort(byDate);
  return { scores, best, worst };
}

/** 신년 운세 전용 열두 달 — 최애톡 앱(server/src/products.ts buildNewYearDetail)과 같은 문구.
   앱 원본을 그대로 가져온 것이며, 문구를 새로 짓지 않았다.
   점수·절기·오행·십성 계산은 sewoonScores(웹사이트 식 그대로)를 쓰고, 문구·표시만 바꾼다.
   본문·월별 풀이 어디에도 월건·십성 같은 명리 용어와 오행 이름(목·화·토·금·수)을 직접 쓰지 않는다. */
function newYearSections(chart, { freeBlocks = 2 } = {}) {
  const sw = chart.sewoon;
  const { scores, best, worst } = sewoonScores(chart);
  // 화면에는 월건(경자 등)을 노출하지 않고 "2026년 12월"처럼만 적는다.
  const fmt = (m) => m.label;

  // 달 묶음 — 내부 십성·관계 계산으로만 나누고, 화면 문구에는 전문 용어를 쓰지 않는다.
  // 지지 관계는 월지의 인덱스(m.branch)에서 구한다. sewoonScores가 달고 오는 m.relation은
  // 월건 표에 없는 branchKo를 넘겨 늘 null이라, 신년 운세에서는 여기서 직접 계산한다
  // (평생 종합 리포트의 sewoonSections는 기존 동작 그대로 둔다).
  const relationOf = (m) => branchRelation(BRANCHES[m.branch].ko, chart.pillars.day.branchKo);
  const moneyMonths = scores.filter((m) => ['정재', '편재'].includes(m.sipsung));
  const leakMonths = scores.filter((m) => ['상관', '겁재', '편인'].includes(m.sipsung));
  const hapMonths = scores.filter((m) => { const r = relationOf(m); return r === '육합' || r === '삼합'; });
  const clashMonths = scores.filter((m) => { const r = relationOf(m); return r != null && ['충', '형', '파', '원진'].includes(r); });
  const studyMonths = scores.filter((m) => ['정인', '편인'].includes(m.sipsung));
  const workMonths = scores.filter((m) => ['정관', '편관'].includes(m.sipsung));
  const prevOf = (m) => {
    const { year, month } = addMonths(m.year, m.month, -1);
    const p = monthPillar(year, month);
    return `${year}년 ${p.month}월`;
  };
  // 가장 좋은 달이 열두 달의 첫 달이면 그 앞 달은 이미 지난 달이라 준비 시기로 권할 수 없다. (앱 bestIsFirst 분기)
  const first = scores[0];
  const bestIsFirst = best[0].year === first.year && best[0].month === first.month;

  // 점수가 낮은 달의 행동·주의 문구 — 저점 달마다 같은 2줄이 반복되지 않게 달(절대 월) 기준으로 돌려 쓴다. (앱 LOW_MONTH_ACTIONS·LOW_MONTH_CAUTIONS 그대로)
  const LOW_MONTH_ACTIONS = [
    '새 일보다 정리와 복습에 쓰세요. 지금 있는 걸 다지는 게 다음 달의 힘이 돼요.',
    '새로 벌이기보다 미뤄 둔 마무리를 해두세요. 빈칸을 채우는 달이 다음 달을 가볍게 해요.',
    '계획을 세우기보다 하루 루틴을 다잡는 데 쓰세요. 작은 정리가 큰 여유를 만들어요.',
    '밖으로 나서기보다 집과 마음을 정리하는 달이에요. 비워 둘수록 다음이 잘 보여요.',
    '무언가를 더하기보다 빼는 데 집중하세요. 내려놓은 만큼 가벼워지는 달이에요.',
  ];
  const LOW_MONTH_CAUTIONS = [
    '에너지가 안쪽으로 도는 달이에요. 새 일보다 정리와 휴식에 쓰세요.',
    '기운이 조용히 가라앉는 달이에요. 무리한 약속은 줄이고, 몸이 원하는 대로 쉬어 주세요.',
    '마음이 쉽게 지치는 달이에요. 큰 결정은 다음 달로 넘기고, 오늘은 가벼운 일만 하세요.',
    '속도가 나지 않는 달이에요. 남들과 비교하지 말고 내 페이스대로 천천히 가세요.',
    '생각이 많아지는 달이에요. 머릿속을 글로 정리해 두면 마음이 한결 가벼워져요.',
  ];
  const lowIdx = (m) => (m.year * 12 + m.month) % LOW_MONTH_ACTIONS.length;

  // 열두 달에 가장 많이 들어오는 오행 (천간+지지 오행 합산, 동률은 목·화·토·금·수 순)
  const ohaengCount = {};
  for (const m of scores) {
    ohaengCount[m.stemOhaeng] = (ohaengCount[m.stemOhaeng] || 0) + 1;
    ohaengCount[m.branchOhaeng] = (ohaengCount[m.branchOhaeng] || 0) + 1;
  }
  const top2 = Object.entries(ohaengCount).sort(
    (a, b) => b[1] - a[1] || OHAENG.indexOf(a[0]) - OHAENG.indexOf(b[0]),
  );
  const topElem = top2[0][0];
  const keyword = ILGAN[chart.dayMaster.ko].keyword;

  // 올해 들어오는 기운을 쉬운 말로 푼다. 오행 이름(목·화·토·금·수)은 화면 문구에 직접 쓰지 않는다.
  const elemWord = {
    목: '쑥쑥 자라는 기운',
    화: '활활 타오르는 기운',
    토: '차곡차곡 다지는 기운',
    금: '단단하게 벼리는 기운',
    수: '유연하게 흐르는 기운',
  };
  // 올해 첫 비유 — 일간(타고난 기질) 10종 × 올해 가장 많이 들어오는 기운 5종 조합표.
  // 같은 올해 기운이어도 일간이 다르면 다른 비유가 뜬다. (최애톡 앱 server/src/products.ts METAPHOR_BY_DAYSTEM 그대로)
  const METAPHOR_BY_DAYSTEM = {
    갑: {
      목: '곧게 자라던 나무에 봄비가 내리는 해예요.',
      화: '큰 나무 아래 등불이 켜지는 해예요.',
      토: '큰 나무가 단단한 땅에 뿌리를 내리는 해예요.',
      금: '큰 나무가 가지치기를 거쳐 더 곧게 자라는 해예요.',
      수: '큰 나무가 시냇물을 만나 더 깊게 뿌리를 내리는 해예요.',
    },
    을: {
      목: '덩굴이 기댈 나무를 만나 위로 뻗는 해예요.',
      화: '덩굴 끝에 작은 꽃불이 피어나는 해예요.',
      토: '덩굴이 마당 한가운데 자리를 잡는 해예요.',
      금: '덩굴이 가위를 만나 모양을 다듬는 해예요.',
      수: '덩굴이 빗물을 먹고 잎을 넓히는 해예요.',
    },
    병: {
      목: '태양 아래 새싹이 하루가 다르게 자라는 해예요.',
      화: '태양이 구름을 뚫고 한낮처럼 빛나는 해예요.',
      토: '태양이 마른 땅을 데워 씨앗이 트는 해예요.',
      금: '태양이 거울처럼 빛을 되돌려 주는 해예요.',
      수: '태양이 호수 위에 금빛 길을 내는 해예요.',
    },
    정: {
      목: '촛불 곁에 새순이 돋아 방이 환해지는 해예요.',
      화: '촛불이 두 개가 되어 방이 한결 밝아지는 해예요.',
      토: '촛불 아래 탁자가 단단히 놓이는 해예요.',
      금: '촛불이 보석에 닿아 반짝이는 해예요.',
      수: '촛불이 물결에 비쳐 잔잔히 퍼지는 해예요.',
    },
    무: {
      목: '산에 나무가 자라 풍경이 완성되는 해예요.',
      화: '산 정상에 해가 떠서 길이 보이는 해예요.',
      토: '산이 더 단단해져 흔들리지 않는 해예요.',
      금: '산에서 원석이 나와 빛을 보기 시작하는 해예요.',
      수: '산에서 샘물이 흘러내려 골짜기가 살아나는 해예요.',
    },
    기: {
      목: '밭에 씨앗이 돋아 초록이 번지는 해예요.',
      화: '밭에 햇살이 들어 곡식이 익어가는 해예요.',
      토: '밭이 고르게 갈려 심을 준비가 되는 해예요.',
      금: '밭에서 거둔 곡식을 자루에 담는 해예요.',
      수: '밭에 단비가 내려 흙이 촉촉해지는 해예요.',
    },
    경: {
      목: '원석 곁에 싹이 돋아 단단함이 부드러워지는 해예요.',
      화: '원석이 불에 달궈져 빛을 품기 시작하는 해예요.',
      토: '원석이 땅에 박혀 흔들리지 않는 해예요.',
      금: '원석이 깎여 보석이 되기 시작하는 해예요.',
      수: '원석이 물에 씻겨 본빛을 드러내는 해예요.',
    },
    신: {
      목: '보석 옆에 작은 나무가 자라 반짝임이 더해지는 해예요.',
      화: '보석이 불빛을 받아 반짝이는 해예요.',
      토: '보석이 상자에 단정히 놓이는 해예요.',
      금: '보석이 세공을 만나 더 선명해지는 해예요.',
      수: '보석이 물 위에 떠서 빛을 나누는 해예요.',
    },
    임: {
      목: '큰 물가에 나무가 자라 강이 풍성해지는 해예요.',
      화: '큰 물 위에 햇살이 비쳐 반짝이는 해예요.',
      토: '큰 물이 땅을 만나 논밭을 적시는 해예요.',
      금: '큰 물이 바위를 만나 방향을 바꾸는 해예요.',
      수: '큰 물이 바다로 흘러 더 넓어지는 해예요.',
    },
    계: {
      목: '이슬비가 내려 마른 싹이 살아나는 해예요.',
      화: '이슬비 뒤에 무지개가 뜨는 해예요.',
      토: '이슬비가 흙을 적셔 씨앗이 트는 해예요.',
      금: '이슬비가 보석을 씻어 빛나게 하는 해예요.',
      수: '이슬비가 시냇물이 되어 흘러가는 해예요.',
    },
  };
  const metaphor =
    METAPHOR_BY_DAYSTEM[chart.dayMaster.ko]?.[topElem] ?? `올해는 ${elemWord[topElem]}이 가장 많이 들어오는 해예요.`;
  const paceWord =
    chart.ohaeng.temp >= 31
      ? '올해는 유난히 움직임이 많고 빠른 해예요.'
      : chart.ohaeng.temp >= 25.5
        ? '올해는 할 일이 꾸준히 들어오는 바쁜 해예요.'
        : chart.ohaeng.temp >= 19
          ? '올해는 무리 없이 흘러가는 무난한 해예요.'
          : '올해는 조용히 흘러가는 차분한 해예요.';

  // 올해 총운 3문단 (총 15문장) — ① 전체 흐름 ② 대인관계·협력 ③ 조심할 점과 태도.
  // 결제일·온도 같은 시스템 설명은 넣지 않고, 존댓말·해요체로 쓴다.
  const openLines = [
    `올해는 ${elemWord[topElem]}이 가장 많이 들어오는 해예요. ${paceWord} 당신은 원래 ${keyword} 같은 사람이라, 올해 기운과 만나면 미뤄 두던 일에 손이 먼저 가요. 가장 좋은 달은 ${best[0].label}이에요. 미뤄 둔 결정이 있다면 이 달에 하세요.`,
    [
      '올해는 사람과의 거리에서 운이 갈리는 해예요. 혼자서 모든 걸 해내려 하기보다 곁에 있는 사람의 손을 빌려 보세요.',
      '같은 일을 해도 둘이 하면 속도와 기분이 달라집니다. 고마운 마음은 미루지 말고 그 자리에서 전하세요.',
      '작은 다정함이 쌓여 올해의 가장 큰 힘이 됩니다.',
    ].join(' '),
    [
      '올해 조심할 건 속도예요. 남들과 비교하며 서두르면 내 리듬부터 잃습니다.',
      '마음이 급해질수록 결정을 하루만 미루세요. 조급함을 내려놓는 만큼 올해는 당신 편으로 흘러갑니다.',
    ].join(' '),
  ];
  const openKv = [
    { label: '가장 좋은 달', value: best.map(fmt).join(', ') },
    { label: '힘을 빼야 할 달', value: worst.map(fmt).join(', ') },
  ];
  const monthsSub = `${sw.fromLabel} – ${sw.toLabel}. 점수가 높을수록 기운이 잘 붙는 달이에요.`;

  const cautionLineNy = (m) =>
    m.branch === (chart.dayBranch + 6) % 12
      ? '마음이 맞는 사람과도 말이 부딪히기 쉬운 달이에요. 말다툼과 계약 변경은 천천히 하세요.'
      : m.sipsung === '편관'
        ? '압박이 커지기 쉬운 달이에요. 몸이 보내는 신호를 먼저 확인하고, 무리한 약속은 줄이세요.'
        : m.sipsung === '상관'
          ? '말이 세지기 쉬운 달이에요. 맞는 말도 부드럽게 전하세요.'
          : m.sipsung === '겁재'
            ? '사람과 돈이 얽히는 달이에요. 보증과 대여는 피하세요.'
            : LOW_MONTH_CAUTIONS[lowIdx(m)];
  const cautionLines = worst.map((m) => `${m.label} — ${cautionLineNy(m)}`);
  const cautionNote =
    '이 달들은 "안 좋은 달"이 아니에요. 에너지가 새기 쉬운 달일 뿐이에요. 큰 결제와 큰 말, 큰 결심만 미뤄 두세요.';

  // 다섯 가지 올해 운세 — 각 5~6줄. 타고난 평생 사주가 아니라 올해 1년의 흐름과 행동 팁만 쓴다
  // (990원 유료 상품인 평생 재물·연애·이직운과 겹치지 않게, 시기와 행동 위주로만).
  const fiveAreas = [
    {
      sub: '애정·대인운',
      lines: [
        hapMonths.length
          ? `마음이 맞는 사람과 가까워지기 좋은 달이 있어요. ${hapMonths.map(fmt).join(', ')}에는 먼저 연락해 보세요.`
          : '올해는 운이 문을 열어주기보다 당신이 먼저 다가가야 하는 해예요. 먼저 안부를 묻는 사람이 관계를 만들어요.',
        `새로운 사람을 만나고 싶다면 ${best[0].label}쯤에 모임이나 소개 자리에 나가보세요. 거창한 만남보다 가벼운 자리가 잘 맞아요.`,
        clashMonths.length
          ? `짝이 있는 분은 ${clashMonths.map(fmt).join(', ')}에는 확인하고 통보하는 말을 피하세요. 서운한 건 그날 바로 풀지 말고, 하루 자고 이야기하세요.`
          : '짝이 있는 분은 서운한 걸 쌓아두지 말고 그날 가볍게 이야기하세요. 미뤄 둔 대화가 커지기 전에 풀어요.',
        '바쁜 와중에도 고마운 사람에게 짧게라도 연락해 보세요. 작은 인사가 관계를 지켜줘요.',
        chart.ohaeng.count.화 === 0
          ? '올해는 사람의 온기가 유난히 절실해지는 해예요. 가까운 사람과 밥 한 끼 먹는 것만으로도 마음이 풀려요.'
          : '혼자 끙끙대지 말고, 마음이 무거울 땐 가까운 사람에게 먼저 말을 꺼내 보세요.',
        '한 달에 한 번, 먼저 연락할 사람을 정해두세요. 관계는 거창한 이벤트보다 꾸준한 안부에서 자라요.',
      ],
    },
    {
      sub: '재물운',
      lines: [
        moneyMonths.length
          ? `이 열두 달 중 돈이 도는 달은 ${moneyMonths.map(fmt).join(', ')}이에요. 미뤄 둔 정산과 청구는 이 달로 모으세요.`
          : '돈이 크게 들어오는 달이 적어요. 벌이보다 새는 곳을 막는 쪽이 이득인 해예요.',
        leakMonths.length
          ? `반대로 ${leakMonths.map(fmt).join(', ')}에는 돈이 새기 쉬워요. 큰 결제는 한 번 자고 결정하세요.`
          : '크게 돈이 새는 달은 없어요. 그래도 감정이 올라온 날의 결제는 피하세요.',
        `큰 결제나 계약은 ${best[0].label}에, 정리는 ${worst[0].label}에 배치하세요. 좋은 달에 벌고, 조용한 달에 다잡는 게 올해 돈의 리듬이에요.`,
        chart.ohaeng.count.금 >= 2
          ? '지출 결단이 빠른 편이에요. 사고 싶은 게 생기면 장바구니에 하루만 담아두세요. 다음 날도 갖고 싶으면 그때 사도 늦지 않아요.'
          : '구독과 고정비를 한 번 정리하면 체감이 커요. 쓰지 않는 구독 하나만 끊어도 한 달이 가벼워져요.',
        '돈이 들어오는 달에는 들어온 만큼 일부를 따로 떼어두세요. 통장을 나누는 것만으로도 새는 돈을 줄일 수 있어요.',
        "올해 재물운의 핵심은 '버는 속도'가 아니라 '새지 않게 지키는 습관'이에요. 작은 습관 하나가 연말에 큰 차이가 돼요.",
      ],
    },
    {
      sub: '직장·일운',
      lines: [
        bestIsFirst
          ? `제안이나 지원, 발표처럼 앞에 나서는 일은 ${best[0].label}에 배치하세요. 이번 달이 시작부터 좋은 달이니, 서류와 실적은 지금 바로 정리해 두세요.`
          : `제안이나 지원, 발표처럼 앞에 나서는 일은 ${best[0].label}에 배치하세요. 그 앞 달인 ${prevOf(best[0])}에 서류와 실적을 정리해 두면 수월해요.`,
        best[1]
          ? `${best[1].label}도 같은 결이에요. 두 달 중 하나를 고르면 돼요.`
          : '좋은 달이 하나뿐인 해예요. 그 달에 힘을 모으세요.',
        workMonths.length
          ? `일과 관련된 움직임이 커지는 달이 있어요. ${workMonths.map(fmt).join(', ')}에는 맡은 일을 끝까지 밀어붙여 보세요.`
          : '일에서 큰 변화가 몰리는 달은 적어요. 지금 하는 일을 깊게 다지는 해예요.',
        clashMonths.length
          ? `${clashMonths.map(fmt).join(', ')}에는 보고나 전달할 말이 꼬이기 쉬워요. 중요한 이야기는 글로 정리해서 전하세요.`
          : '동료나 상사와 크게 부딪히는 달은 없어요. 평소대로 대하면 무난히 흘러가요.',
        '옮기거나 새로 시작하는 건 점수가 높은 달에 움직이세요. 점수가 낮은 달에는 준비만 하고, 결정은 미뤄두는 게 좋아요.',
        '아침 10분, 오늘 할 일 세 가지만 적어보세요. 올해 일운은 거창한 계획보다 작은 루틴에서 올라와요.',
      ],
    },
    {
      sub: '학업·시험운',
      lines: [
        studyMonths.length
          ? `배움이 잘 붙는 달이 있어요. ${studyMonths.map(fmt).join(', ')}에는 시험이나 면접 준비, 새로운 배움을 시작해 보세요.`
          : '배움이 몰아치는 달은 적지만, 꾸준히 하면 붙는 해예요. 매일 조금씩이 답이에요.',
        `시험이나 면접, 발표가 있다면 ${best[0].label}에 맞추세요. 그 달에는 준비한 만큼 결과가 따라와요.`,
        `집중이 안 되는 달에는 양을 줄이고 복습 위주로 가세요. ${worst[0].label}에는 새 진도보다 지금까지 한 걸 다지는 게 좋아요.`,
        "공부할 땐 '짧게, 자주'가 좋아요. 30분 집중하고 10분 쉬는 걸 세 번만 해도 하루 분량이 돼요.",
        '배운 걸 누군가에게 설명하듯 정리해 보세요. 말로 풀어보는 게 외우는 것보다 오래 남아요.',
        "올해는 '잘하는 것'보다 '꾸준히 하는 것'이 점수가 되는 해예요. 하루 빠졌다고 포기하지 말고, 다음 날 다시 앉으면 돼요.",
      ],
    },
    {
      sub: '건강·컨디션운',
      lines: [
        chart.ohaeng.temp >= 31
          ? '올해는 움직임이 많고 빠른 해라 체력 관리가 관건이에요. 바쁘다고 잠을 줄이면 바로 몸에 티가 나요.'
          : chart.ohaeng.temp >= 25.5
            ? '올해는 할 일이 꾸준히 들어오는 해예요. 체력이 받쳐줘야 일이 따라오니, 컨디션을 먼저 챙기세요.'
            : chart.ohaeng.temp >= 19
              ? '올해는 무리 없이 흘러가는 해예요. 컨디션도 무난하지만, 무기력해지기 쉬우니 몸을 조금씩 움직여 주세요.'
              : '올해는 조용히 흘러가는 해예요. 겉으로 티는 안 나도 피로가 쌓이기 쉬우니, 쉬는 날을 일부러 만들어두세요.',
        `조심할 달은 ${worst.map(fmt).join(', ')}이에요. 이 달에는 무리한 약속을 줄이고, 잠자는 시간을 먼저 지키세요.`,
        '가벼운 걷기나 스트레칭을 하루 20분만 넣어보세요. 거창한 운동보다 매일 하는 작은 움직임이 컨디션을 지켜줘요.',
        '계절이 바뀌는 달에는 컨디션이 흔들리기 쉬워요. 잠, 물, 햇빛 세 가지만 챙겨도 반은 해결돼요.',
        '마음이 무거울 땐 혼자 끙끙대지 말고 가까운 사람과 이야기하세요. 말로 꺼내는 것만으로도 마음이 가벼워져요.',
        "올해 건강운의 핵심은 '버티는 체력'이 아니라 '회복하는 리듬'이에요. 잘 쉬는 것도 실력이에요.",
      ],
    },
  ];

  // 월별 풀이 — 달마다 4줄 (그 달의 기운 + 해야 할 일 + 조심할 일 + 계절 팁).
  const monthTheme = (m) =>
    ['정재', '편재'].includes(m.sipsung)
      ? 'money'
      : ['정관', '편관'].includes(m.sipsung)
        ? 'work'
        : ['정인', '편인'].includes(m.sipsung)
          ? 'study'
          : ['식신', '상관'].includes(m.sipsung)
            ? 'express'
            : 'people';
  const monthSeasonTip = {
    1: '새해 첫 달이에요. 거창한 계획보다 이번 달 지킬 약속 하나만 정하세요.',
    2: '겨울의 끝자락이에요. 미뤄 둔 정리와 마무리를 해두면 봄이 가벼워요.',
    3: '새로 시작하는 게 많은 달이에요. 욕심내지 말고 하나씩 하세요.',
    4: '날이 풀리는 시기예요. 몸을 움직이면 마음도 같이 풀려요.',
    5: '모임이 많아지는 달이에요. 사람 만나는 일정에 체력을 조금 남겨두세요.',
    6: '상반기를 돌아보기 좋은 달이에요. 잘한 일 세 가지를 적어보세요.',
    7: '더위와 함께 지치기 쉬운 달이에요. 물 자주 마시고, 잠자는 시간을 지키세요.',
    8: '휴가와 쉼이 필요한 달이에요. 아무것도 안 하는 하루를 일정에 넣어두세요.',
    9: '선선해지면서 마음이 정리되는 달이에요. 하반기 목표를 한 번 다시 정하세요.',
    10: '결실의 시기예요. 올해 해낸 일을 스스로에게 칭찬해 주세요.',
    11: '연말이 다가오는 달이에요. 미뤄 둔 약속과 정산을 미리 챙기세요.',
    12: '한 해를 마무리하는 달이에요. 고마웠던 사람들에게 먼저 연락하세요.',
  };
  /** 십성별 월 한 줄 제목 — 앱 monthOneLineNy 그대로. 월별 카드 상단에 보여 준다. */
  const monthOneLineNy = (sipsung) => ({
    식신: '편안하게 결과가 나오는 달',
    상관: '말과 재주가 빛나지만 마찰도 있는 달',
    편재: '돈이 크게 도는 달',
    정재: '성실함이 남는 달',
    편관: '압박이 있지만 실력이 증명되는 달',
    정관: '자리가 잡히는 달',
    편인: '혼자 깊어지는 달',
    정인: '배움과 도움이 오는 달',
    비견: '내 힘으로 서는 달',
    겁재: '경쟁과 비교가 많은 달',
  }[sipsung] || '흐름을 정리하는 달');
  const monthDetail = (m) => {
    const theme = monthTheme(m);
    const isBest = m.short === best[0].short;
    const isWorst = m.short === worst[0].short;
    const energy =
      // 가장 좋은 달이 75점 미만이면 "올해 가장 좋은 달" + "무난하게 흐르는 달"이 한 카드에 같이 뜨는
      // 모순을 피한다 — 상대 순위만 말하고 점수 구간 라벨은 붙이지 않는다. (앱 monthDetail energy 분기)
      (isBest && m.score >= 75 ? '올해 가장 좋은 달이에요. 미뤄 둔 결정을 이 달에 하세요. ' : '') +
      (m.score >= 85
        ? '기운이 크게 트이는 달이에요. 미뤄 둔 일을 꺼내기 좋아요.'
        : m.score >= 75
          ? '기운이 잘 붙는 달이에요. 미뤄 둔 일을 꺼내기 좋아요.'
          : isBest
            ? '열두 달 가운데 가장 기운이 잘 붙는 달이에요. 미뤄 둔 일을 꺼내기 좋아요.'
            : m.score >= 60
              ? '무난하게 흐르는 달이에요. 일상을 차근차근 쌓기 좋아요.'
              : '속도를 조금 줄이고 쉬어 가면 좋은 달이에요.') +
      ' ' +
      {
        money: '돈과 관련된 움직임이 커지는 달이에요.',
        work: '일과 관련된 움직임이 커지는 달이에요.',
        study: '배움과 관련된 움직임이 커지는 달이에요.',
        express: '말과 표현이 빛나는 달이에요.',
        people: '사람들과의 관계가 활발해지는 달이에요.',
      }[theme];
    const action =
      m.score < 60
        ? LOW_MONTH_ACTIONS[lowIdx(m)]
        : {
            money: '정산, 청구, 저축 점검을 이 달에 몰아서 하세요. 들어올 돈이 있다면 먼저 챙기세요.',
            work: '제안, 지원, 발표처럼 앞에 나서는 일은 이 달에 배치하세요.',
            study: '시험이나 면접 준비, 새로운 배움은 이 달에 시작하면 힘이 덜 들어요.',
            express: '글, 말, 작품으로 나를 보여주는 일을 해보세요. 생각만 하던 걸 밖으로 꺼내기 좋은 달이에요.',
            people: '먼저 연락하고, 고마운 사람에게 밥 한 끼 사세요. 관계가 일보다 먼저 풀리는 달이에요.',
          }[theme];
    const caution =
      isWorst
        ? '올해 가장 힘을 빼야 하는 달이에요. 큰 결제, 큰 말, 큰 결심은 미뤄두세요.'
        : m.branch === (chart.dayBranch + 6) % 12
          ? '마음이 맞는 사람과도 말이 부딪히기 쉬운 달이에요. 확인하고 통보하는 말은 한 번 더 생각하고 하세요.'
          : m.sipsung === '겁재'
            ? '사람과 돈이 얽히기 쉬운 달이에요. 보증, 대여, 함께하는 돈거래는 피하세요.'
            : m.sipsung === '상관'
              ? '말이 세지기 쉬운 달이에요. 맞는 말도 부드럽게 전하세요.'
              : m.sipsung === '편관'
                ? '압박이 커지기 쉬운 달이에요. 몸이 보내는 신호를 먼저 확인하고, 무리한 약속은 줄이세요.'
                : m.sipsung === '편재'
                  ? '돈이 크게 돌지만 나갈 곳도 많아요. 큰 결제는 한 번 자고 결정하세요.'
                  : LOW_MONTH_CAUTIONS[lowIdx(m)];
    return [energy, action, caution, monthSeasonTip[m.month] || ''].filter(Boolean);
  };

  return [
    {
      id: 'ny-open',
      heading: '앞으로 열두 달의 문',
      kicker: 'TWELVE',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'q', v: metaphor },
        { t: 'p', v: openLines[0] },
        { t: 'p', v: openLines[1] },
        { t: 'kv', v: openKv.map((kv) => [kv.label, kv.value]) },
        { t: 'p', v: openLines[2] },
      ],
    },
    {
      id: 'ny-months',
      heading: '월별 흐름 12개',
      kicker: 'MONTHLY',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'sub', v: monthsSub },
        { t: 'bar', v: scores.map((m) => ({ label: m.short, value: m.score, max: 100 })) },
        ...scores.map((m) => ({ t: 'box', title: `${m.label} — ${m.score}점`, sub: monthOneLineNy(m.sipsung), v: monthDetail(m) })),
      ],
    },
    {
      id: 'ny-caution',
      heading: '주의할 달 3곳',
      kicker: 'CAUTION',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'li', v: cautionLines },
        { t: 'p', v: cautionNote },
      ],
    },
    {
      id: 'ny-five',
      heading: '다섯 가지 올해 운세',
      kicker: 'FIVE',
      locked: true,
      freeBlocks: 2,
      blocks: fiveAreas.flatMap((a) => [{ t: 'sub', v: a.sub }, ...a.lines.map((line) => ({ t: 'p', v: line }))]),
    },
  ];
}

/** 앞으로 열두 달 — 결제일(서울 오늘) 기준 월별 운세. 평생 종합 리포트가 쓴다. */
function sewoonSections(chart, { freeBlocks = 2 } = {}) {
  const sw = chart.sewoon;
  const { scores, best, worst } = sewoonScores(chart);
  const tag = (m) => `${m.short}(${m.ko})`;
  /** '26.11(을해)'처럼 괄호로 끝나는 달 목록 뒤에 붙일 조사 — 괄호가 아니라 마지막 달의 소리(간지)를 따른다 */
  const tagJosa = (list, withBatchim, withoutBatchim) => withJosa(list[list.length - 1].ko, withBatchim, withoutBatchim);

  /* 열두 달에 실제로 들어오는 오행 — 가장 잦은 두 기운 */
  const inflow = {};
  for (const m of scores) {
    inflow[m.stemOhaeng] = (inflow[m.stemOhaeng] || 0) + 1;
    inflow[m.branchOhaeng] = (inflow[m.branchOhaeng] || 0) + 1;
  }
  const topOhaeng = Object.entries(inflow).sort((a, b) => b[1] - a[1] || OHAENG.indexOf(a[0]) - OHAENG.indexOf(b[0]));
  const inflowText = `${topOhaeng[0][0]}·${topOhaeng[1][0]}`;

  const moneyMonths = scores.filter((m) => ['정재', '편재'].includes(m.sipsung));
  const leakMonths = scores.filter((m) => ['상관', '겁재', '편인'].includes(m.sipsung));
  const harmony = scores.filter((m) => ['육합', '삼합'].includes(m.relation));
  const clash = scores.filter((m) => ['충', '형', '파', '원진'].includes(m.relation));
  const prevOf = (m) => {
    const { year, month } = addMonths(m.year, m.month, -1);
    const p = monthPillar(year, month);
    return `${year}년 ${p.month}월`;
  };

  /* 세운 문장 — 열두 달이 한 해를 넘으면 어디서 바뀌는지 */
  const sewoonLine = sw.groups.length === 1
    ? `이 열두 달은 모두 ${sw.groups[0].ko}(${sw.groups[0].han})년 세운 안에 있어요. 세운이 바뀌지 않으니 달마다 월건만 읽으면 돼요.`
    : `이 열두 달은 ${sw.groups.map((g) => `${g.ko}(${g.han})년 ${g.count}달`).join(' → ')}로 세운이 한 번 바뀝니다. 세운이 바뀌는 ${sw.groups[1].from.label}부터는 판의 기운 자체가 달라지니, 그 앞뒤 두 달은 결정을 나눠 두세요.`;

  return [
    {
      id: 'ny-open',
      heading: '앞으로 열두 달의 문',
      kicker: 'TWELVE',
      locked: true,
      freeBlocks,
      blocks: [
        {
          t: 'p',
          v: `결제일(${sw.basis.label})을 기준으로 이번 달부터 열두 달 — ${sw.fromLabel}에서 ${sw.toLabel}까지의 월건을 세웠어요. 한 해를 미리 박아 두는 표가 아니라, 오늘 문을 연 사람의 오늘부터 이어지는 열두 달입니다.`,
        },
        {
          t: 'p',
          v: `${sewoonLine} 당신의 일간 ${chart.dayMaster.ko}(${chart.dayMaster.han})에게 이 기간에 가장 많이 들어오는 기운은 ${withJosa(inflowText, '이에요', '예요')}. ${chart.ohaeng.label} 사주라 ${chart.ohaeng.count.화 >= 2 ? `${inflowText.includes('화') ? '이미 뜨거운 온도에 불이 더해지는 달' : '온도를 식히는 수·금의 달'}이 섞여 있습니다` : chart.ohaeng.count.화 === 0 ? '비어 있던 불의 온기가 들어오는 달이 섞여 있어 사람을 만나고 몸을 움직이기 좋아요' : '다섯 기운이 고르게 도는 구간이라 리듬만 잡으면 어느 달이든 쓸 수 있어요'}.`,
        },
        {
          t: 'kv',
          v: [
            ['가장 좋은 달', best.map(tag).join(', ')],
            ['힘을 빼야 할 달', worst.map(tag).join(', ')],
            ['기준일', `${sw.basis.label} 결제·열람`],
          ],
        },
        {
          t: 'p',
          v: `가장 좋은 달은 ${best[0].label}(${best[0].ko})이에요. 이 달에는 미뤄 둔 결정을 미루지 마세요. 반대로 ${worst[0].label}(${worst[0].ko})은 새 일을 벌이기보다 정리하는 달로 쓰면 손해가 적습니다.`,
        },
      ],
    },
    {
      id: 'ny-months',
      heading: '월별 흐름 12개',
      kicker: 'MONTHLY',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'sub', v: `${sw.fromLabel} ~ ${sw.toLabel} — 연·월이 바뀌는 자리를 눈여겨보세요` },
        { t: 'bar', v: scores.map((m) => ({ label: m.short, value: m.score, max: 100, note: `${m.ko} · ${m.sipsung}` })) },
        { t: 'table', head: ['연.월', '월건', '십성', '온도', '한 줄'], rows: scores.map((m) => [m.short, m.ko, m.sipsung, `${m.score}`, monthLine(m)]) },
      ],
    },
    {
      id: 'ny-caution',
      heading: '주의할 달 3곳',
      kicker: 'CAUTION',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'li', v: worst.map((w) => `${w.label}(${w.ko}) — ${cautionLine(w, chart)}`) },
        { t: 'p', v: '이 달들은 "안 좋은 달"이 아니라 "에너지가 밖으로 새기 쉬운 달"이에요. 큰 결제, 큰 말, 큰 결심을 이 달에 몰아두지 않으면 오히려 해가 돼요.' },
      ],
    },
    {
      id: 'ny-points',
      heading: '재물 · 관계 · 일',
      kicker: 'POINT',
      locked: true,
      freeBlocks: 2,
      blocks: [
        { t: 'sub', v: '재물' },
        {
          t: 'p',
          v: `${moneyMonths.length ? `이 열두 달 중 재물이 도는 달은 ${moneyMonths.map(tag).join(', ')}${tagJosa(moneyMonths, '이에요', '예요')}. 미뤄 둔 정산·청구·계약을 이 달로 모아 두세요.` : '이 열두 달에는 재성이 크게 들어오는 달이 적어요. 벌이보다 새는 곳을 막는 쪽이 이득이에요.'} ${leakMonths.length ? `반대로 ${leakMonths.map(tag).join(', ')}${tagJosa(leakMonths, '은', '는')} 새는 달이니 큰 결제를 미루세요.` : '큰 지출이 몰리는 달은 없어요.'} ${chart.ohaeng.count.금 >= 2 ? '금이 강한 사주라 지출 결단이 빨라져요 — 좋은 결단이지만 감정이 올라온 날의 결제는 피하세요.' : '구독·고정비를 한 번 정리하면 체감이 커요.'}`,
        },
        { t: 'sub', v: '관계' },
        {
          t: 'p',
          v: [
            harmony.length
              ? `일지와 합을 이루는 달 — ${harmony.map(tag).join(', ')}. 이 달에는 먼저 연락하는 쪽이 되어 보세요.`
              : '이 열두 달에는 일지와 맞물리는 달이 적어요. 관계는 운보다 내가 여는 자리에서 생깁니다.',
            clash.length
              ? `${clash.map(tag).join(', ')}${tagJosa(clash, '은', '는')} 말이 세지고 부딪히기 쉬운 달이에요. 확인과 통보는 이 달을 피하세요.`
              : '크게 부딪히는 달은 없어요.',
            chart.ohaeng.count.화 === 0 ? '화가 비어 있는 사주라, 이 기간에는 사람의 온기가 특히 절실해져요.' : '',
          ].filter(Boolean).join(' '),
        },
        { t: 'sub', v: '일' },
        {
          t: 'p',
          v: `제안·지원·발표는 ${best[0].label}(${best[0].ko})에 배치하세요. 그 앞 달인 ${prevOf(best[0])}에 서류와 실적을 정리해 두면 훨씬 수월합니다. ${best[1] ? `${best[1].label}도 같은 결이라 두 달 중 하나를 골라 쓰면 됩니다.` : ''} ${worst[0].label}에는 새 일을 벌이지 말고, 지난 일을 닫는 데 쓰세요.`,
        },
      ],
    },
  ];
}

function monthLine(m) {
  const map = {
    식신: '편안하게 결과가 나오는 달', 상관: '말과 재주가 빛나지만 마찰도 있는 달',
    편재: '돈이 크게 도는 달', 정재: '성실함이 남는 달',
    편관: '압박이 있지만 실력이 증명되는 달', 정관: '자리가 잡히는 달',
    편인: '혼자 깊어지는 달', 정인: '배움과 도움이 오는 달',
    비견: '내 힘으로 서는 달', 겁재: '경쟁과 비교가 많은 달',
  };
  return map[m.sipsung] || '흐름을 정리하는 달';
}

function cautionLine(m, chart) {
  if (m.branch === (chart.dayBranch + 6) % 12) return '일지와 충하는 달이에요. 가까운 사람과의 말다툼, 계약 변경을 조심하세요.';
  if (m.sipsung === '편관') return '압박이 커지는 달이에요. 몸의 신호를 먼저 확인하고 무리한 약속을 줄이세요.';
  if (m.sipsung === '상관') return '말이 세지는 달이에요. 맞는 말도 한 번 더 부드럽게.';
  if (m.sipsung === '겁재') return '사람과 돈이 얽히는 달이에요. 보증과 대여는 피하세요.';
  return '에너지가 안쪽으로 도는 달이에요. 새 일을 벌이기보다 정리와 점검에 쓰세요.';
}

function farmSeasonFor(sipsung) {
  if (sipsung === '비견' || sipsung === '겁재') {
    return {
      heading: '농사 시간표 · 청귤의 비유',
      stage: '씨를 뿌리고 밭을 일구는 시기',
      intro: '대운은 농사와 닮았어요. 씨를 뿌리는 때, 가지를 키우는 때, 거두는 때, 곳간을 채우는 때가 따로 있습니다. 지금 대운은 내 힘으로 새 판을 열고 첫 씨앗을 심는 봄이에요.',
      metaphor: '청귤도 처음엔 시고 작아요. 그런데 나무가 겨울을 견디고 봄을 지나면 같은 열매가 다른 맛이 됩니다. 지금 당장 결과가 작아 보이는 건 계절이 아직 봄이기 때문이에요.',
      quote: '봄에 밭을 갈아 두어야 다음 계절에 싹이 틉니다. 조급함보다 내 리듬을 지키는 게 먼저예요.',
      plan: [
        '1년 차 — 남의 기준 걷어내고 내 이름·내 방식의 판 하나 세우기',
        '2~3년 차 — 작은 결과라도 끝까지 완주해 내 몫의 경험치 쌓기',
        '4~5년 차 — 결이 맞는 동료·파트너와 역할 나누고 무리한 경쟁 피하기',
        '6~7년 차 — 시행착오에서 남은 핵심 기술·무기 한 가지에 집중하기',
        '8~9년 차 — 번아웃 전에 체력·현금 흐름 점검하며 속도 조절하기',
        '10년 차 — 쌓아 올린 기반을 정리해 다음 계절에 뻗어 나갈 발판 만들기',
      ],
    };
  }
  if (sipsung === '식신' || sipsung === '상관') {
    return {
      heading: '농사 시간표 · 여름 뙤약볕의 비유',
      stage: '줄기를 키우고 김을 매는 시기',
      intro: '대운은 농사와 닮았어요. 지금 대운은 심어 둔 씨앗이 잎을 뻗고 뙤약볕 아래서 부지런히 손이 가야 하는 한여름입니다.',
      metaphor: '여름 밭은 잡초도 빨리 자라고 할 일도 많아요. 하지만 이 시기에 땀 흘려 가지를 쳐 주고 내 것을 밖으로 꺼내 놓을수록 가을 열매가 굵어집니다.',
      quote: '머릿속에만 두면 자라지 않아요. 서툴더라도 밖으로 내놓는 만큼 결실이 커집니다.',
      plan: [
        '1년 차 — 손에 익은 재능 하나를 밖으로 꺼내 작품·상품·콘텐츠로 만들기',
        '2~3년 차 — 만든 것에 이름 붙이고 대외 활동·발표로 사람 앞에 세우기',
        '4~5년 차 — 반응 좋은 한 가지를 남기고 잡다한 가지 쳐내기',
        '6~7년 차 — 표현력·기술에 가격과 시스템을 붙여 수익 통로 넓히기',
        '8~9년 차 — 말·체력 소모가 큰 시기이므로 쉬는 루틴을 일정에 먼저 박기',
        '10년 차 — 대표작·포트폴리오를 문서화해 다음 수확철로 넘기기',
      ],
    };
  }
  if (sipsung === '편재' || sipsung === '정재') {
    return {
      heading: '농사 시간표 · 황금 들녘의 비유',
      stage: '익은 열매를 거두어들이는 시기',
      intro: '대운은 농사와 닮았어요. 지금 대운은 그동안 뿌리고 가꾼 일이 현실의 성과와 숫자로 돌아오는 가을 수확철입니다.',
      metaphor: '익은 곡식은 제때 낫을 대야 내 것이 됩니다. 망설이다 시기를 놓치지 않도록, 벌리는 일보다 실제로 거두고 지키는 데 힘을 모아야 해요.',
      quote: '수확철에는 욕심보다 선별이 중요해요. 내 그릇에 맞는 열매부터 야무지게 챙기세요.',
      plan: [
        '1년 차 — 새는 돈·시간부터 막고 들어오는 현금 흐름 투명하게 정리하기',
        '2~3년 차 — 본업·주력 거래처의 단가와 신뢰를 올려 안정적인 몫 키우기',
        '4~5년 차 — 혼자 다 쥐지 말고 믿을 수 있는 사람·도구에 실무 나누기',
        '6~7년 차 — 고정 수입원 외에 무리 없는 두 번째 수익 파이프 붙이기',
        '8~9년 차 — 확장보다 자산·계약·세금 점검하며 거둔 것 단단히 지키기',
        '10년 차 — 곳간 정산 끝내고 다음 대운에 쓸 종잣돈·기반 분리하기',
      ],
    };
  }
  if (sipsung === '편관' || sipsung === '정관') {
    return {
      heading: '농사 시간표 · 비바람 버티는 뿌리의 비유',
      stage: '자리를 굳히고 바람을 견디는 시기',
      intro: '대운은 농사와 닮았어요. 지금 대운은 겉으로 가지를 넓히기보다 책임과 기준을 세우며 땅속 뿌리를 깊게 박는 시기입니다.',
      metaphor: '바람이 불수록 나무는 뿌리를 더 단단히 내립니다. 부담이나 압박이 커 보여도, 이 시기를 버텨 낸 자리가 다음 10년의 가장 든든한 기둥이 됩니다.',
      quote: '지금의 무게는 나를 꺾으려는 게 아니라, 더 큰 열매를 매달 수 있게 줄기를 단단하게 만드는 과정이에요.',
      plan: [
        '1년 차 — 내 일의 기준·규칙·책임 범위를 분명히 선 그어 두기',
        '2~3년 차 — 자리·직책·자격 같은 공식적인 신뢰의 증거 하나 확보하기',
        '4~5년 차 — 압박이 큰 과제도 정면으로 돌파해 대체 불가한 평판 쌓기',
        '6~7년 차 — 윗사람·조직·고객과의 약속 관리로 오래 가는 자리 굳히기',
        '8~9년 차 — 과도한 책임감으로 몸 상하기 쉬우니 건강·스트레스 먼저 챙기기',
        '10년 차 — 버텨 낸 경력과 이름을 정리해 다음 계절의 주도권 쥐기',
      ],
    };
  }
  return {
    heading: '농사 시간표 · 겨울 곳간의 비유',
    stage: '배움과 체력을 곳간에 채우는 시기',
    intro: '대운은 농사와 닮았어요. 지금 대운은 바깥의 소란을 줄이고, 다음 봄을 위해 경험과 지혜·체력을 곳간에 차곡차곡 쌓아 두는 겨울입니다.',
    metaphor: '눈 아래서도 씨앗은 조용히 다음 봄을 준비합니다. 무리하게 판을 벌이기보다 공부·자격·휴식으로 내실을 채울수록 다음 대운이 크게 열려요.',
    quote: '겨울을 잘 넘긴 나무가 봄에 가장 먼저 꽃을 피웁니다. 지금 채운 깊이가 다음 계절의 힘이에요.',
    plan: [
      '1년 차 — 바깥 확장 속도 줄이고 지금 필요한 공부·자격·건강 루틴 잡기',
      '2~3년 차 — 독서·강의·전문 지식을 내 언어로 기록하고 아카이브 쌓기',
      '4~5년 차 — 나를 돕는 멘토·귀인·조용한 조력자와의 인연 깊게 유지하기',
      '6~7년 차 — 쌓아 둔 지혜와 문서를 바탕으로 작은 시범 프로젝트 열어 보기',
      '8~9년 차 — 몸과 마음의 회복에 집중하며 다음 봄에 쓸 에너지 비축하기',
      '10년 차 — 10년간 모은 기록·자격·인연을 묶어 새 출발 목록 완성하기',
    ],
  };
}

/** 대운 섹션 */
function daewoonSections(chart, { freeBlocks = 2 } = {}) {
  const d = chart.daewoon;
  const nowAge = 2026 - chart.solarYear;
  const current = d.list.find((x) => nowAge >= x.fromAge && nowAge <= x.toAge) || d.list[0];
  const tone = DAEWOON_TONE[current.sipsung] || DAEWOON_TONE.비견;
  const farm = farmSeasonFor(current.sipsung);
  const next1 = d.list[current.order];
  const next2 = d.list[current.order + 1];
  return [
    {
      id: 'dw-open',
      heading: '대운의 방향과 시작',
      kicker: 'DAEWOON',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'p', v: `대운은 10년마다 바뀌는 큰 계절이에요. ${chart.input.gender === 'male' ? '남' : '여'}자 · ${chart.pillars.year.ko}년생인 당신의 대운은 ${d.forward ? '앞으로 흐르는 순행' : '뒤로 흐르는 역행'}이고, ${d.startAge}세${d.startRemain ? ` ${d.startRemain}개월` : ''}에 첫 대운이 열렸어요.` },
        { t: 'p', v: `대운수는 태어난 때와 절기 사이의 거리로 정해져요. 그래서 사람마다 10년의 시작점이 조금씩 다릅니다. 당신은 ${d.daysToJie}일 → ${d.startAge}세로 계산됐어요.` },
        { t: 'kv', v: [['지금 나이', `만 ${nowAge}세`], ['현재 대운', `${current.ko}(${current.han}) · ${current.fromAge}~${current.toAge}세`], ['다음 대운', `${d.list[current.order] ? d.list[current.order].ko : '—'} · ${d.list[current.order] ? `${d.list[current.order].fromAge}세부터` : ''}`]] },
      ],
    },
    {
      id: 'dw-table',
      heading: '앞으로의 대운 표',
      kicker: 'TIMELINE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'table', head: ['대운', '간지', '나이', '연도', '십성'], rows: d.list.map((x) => [`${x.order}번째`, `${x.ko}(${x.han})`, `${x.fromAge}~${x.toAge}세`, `${x.fromYear}~${x.toYear}`, x.sipsung]) },
        { t: 'bar', v: d.list.map((x) => ({ label: `${x.ko} ${x.fromAge}세`, value: x.sipsung === current.sipsung ? 88 : 60 + ((x.order * 13 + chart.dayStem * 7) % 25), max: 100, note: x.sipsung })) },
      ],
    },
    {
      id: 'dw-now',
      heading: '지금 이 대운의 의미',
      kicker: 'NOW',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'sub', v: `${current.ko} · ${tone.title}` },
        { t: 'p', v: `${tone.up} ${tone.down}` },
        { t: 'p', v: `당신의 대운 ${withJosa(current.ko, '은', '는')} 일간 ${chart.dayMaster.ko}에게 ${current.sipsung}의 결로 들어옵니다. ${SIPSUNG_DETAIL[current.sipsung] ? SIPSUNG_DETAIL[current.sipsung].money : ''}` },
        { t: 'p', v: `이 10년의 숙제는 "${current.sipsung === '편관' || current.sipsung === '정관' ? '버티는 힘' : current.sipsung === '편재' || current.sipsung === '정재' ? '그릇을 키우는 일' : current.sipsung === '식신' || current.sipsung === '상관' ? '내 것을 내놓는 일' : '내 중심을 세우는 일'}"이에요.` },
      ],
    },
    {
      id: 'dw-farm',
      heading: farm.heading,
      kicker: 'SEASON',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'p', v: farm.intro },
        { t: 'p', v: farm.metaphor },
        { t: 'li', v: [
          `${current.fromAge}세~${current.toAge}세: ${tone.title} — ${farm.stage}`,
          `${next1 ? `${next1.fromAge}세~${next1.toAge}세: ${next1.ko} — ${farmSeasonFor(next1.sipsung).stage}` : '다음 대운: 다음 계절을 준비하는 시기'}`,
          `${next2 ? `${next2.fromAge}세~${next2.toAge}세: ${next2.ko} — ${farmSeasonFor(next2.sipsung).stage}` : '그다음 대운: 이어지는 흐름을 다듬는 시기'}`,
        ] },
        { t: 'q', v: farm.quote },
      ],
    },
    {
      id: 'dw-calendar',
      heading: '10년 실행 캘린더',
      kicker: 'PLAN',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'li', v: farm.plan },
        { t: 'p', v: `이 캘린더는 ${current.ko} 대운의 성격(${tone.title})에 맞춰 조정한 것이에요. 대운이 바뀌면 같은 계획도 순서가 달라져요.` },
      ],
    },
  ];
}

/** 궁합 섹션 — 관계 선택 시 앱 COMPAT_RELATION_LINES 문구를 맨 앞에 붙인다. */
const COMPAT_RELATIONS = [
  { id: 'none', label: '선택 안 함' },
  { id: 'lover', label: '연인·썸' },
  { id: 'friend', label: '친구' },
  { id: 'family', label: '가족' },
  { id: 'work', label: '직장·동료' },
];
/** 관계별 궁합 풀이 — 최애톡 앱 server/src/webreport.ts COMPAT_RELATION_LINES 그대로. */
const COMPAT_RELATION_LINES = {
  lover: {
    heading: '연인·썸으로 보는 궁합',
    lines: [
      '지금은 서로를 알아가는 단계예요. 마음을 확인하기보다 함께 보내는 시간을 먼저 늘려 보세요.',
      '서운한 건 쌓아 두지 말고 그날 가볍게 이야기하세요. 미뤄 둔 대화가 커지기 전에 푸는 게 이 관계의 요령이에요.',
      '상대의 속도를 재촉하지 마세요. 이 궁합은 천천히 가까워질수록 오래 갑니다.',
    ],
  },
  friend: {
    heading: '친구로 보는 궁합',
    lines: [
      '오래 볼수록 편해지는 사이예요. 거창한 약속보다 자주 안부를 묻는 게 이 관계를 키워요.',
      '서로 다른 점이 많아도 그 다름이 대화의 재료가 됩니다. 맞는 말만 하려 하지 말고, 다른 생각을 나누는 게 좋아요.',
      '바쁠 때는 연락이 뜸해져도 괜찮아요. 다시 만났을 때 어색하지 않은 게 이 궁합의 강점이에요.',
    ],
  },
  family: {
    heading: '가족으로 보는 궁합',
    lines: [
      '가장 가깝지만 말은 가장 조심스러운 사이예요. 익숙하다는 이유로 툭 던진 말이 오래 남습니다.',
      '서로에게 바라는 게 많아질수록 고마움은 말로 꺼내세요. 가족 사이일수록 표현이 관계를 지켜요.',
      '의견이 갈릴 때는 누가 옳은지보다 어떻게 지낼지를 먼저 정하세요. 그게 이 궁합이 오래 가는 방법이에요.',
    ],
  },
  work: {
    heading: '직장·동료로 보는 궁합',
    lines: [
      '일에서는 서로의 빈자리를 채워 주는 사이예요. 잘하는 일을 나누면 일이 훨씬 수월해집니다.',
      '말이 부딪힐 때는 감정보다 일정과 역할을 먼저 확인하세요. 일의 규칙이 정해지면 관계도 편해져요.',
      '칭찬은 아끼지 말고, 지적은 따로 조용히 전하세요. 이 궁합은 배려가 쌓일수록 신뢰가 됩니다.',
    ],
  },
};
/** 오행 이름을 쉬운 기운 말로 푼다. (앱 ELEM_PLAIN 그대로 — 궁합 온도 막대 라벨에 쓴다) */
const ELEM_PLAIN = { 목: '자라는 기운', 화: '따뜻한 기운', 토: '다지는 기운', 금: '단단한 기운', 수: '흐르는 기운' };

function compatSections(chart, partner, jamiA, jamiB, { freeBlocks = 1, relation = 'none' } = {}) {
  const c = computeCompat(chart, partner, jamiA, jamiB);
  const v = compatVerdict(c.overall);
  const relSection = COMPAT_RELATION_LINES[relation];
  return [
    ...(relSection
      ? [{
          id: 'cp-relation',
          heading: relSection.heading,
          kicker: 'RELATION',
          locked: true,
          freeBlocks,
          blocks: relSection.lines.map((line) => ({ t: 'p', v: line })),
        }]
      : []),
    {
      id: 'cp-temp',
      heading: '두 사람의 사주 온도',
      kicker: 'TEMPERATURE',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'kv', v: [
          ['나', `${chart.pillars.day.ko} · ${deg(chart.ohaeng.temp)} (${tempWord(chart.ohaeng.temp)})`],
          ['상대', `${partner.pillars.day.ko} · ${deg(partner.ohaeng.temp)} (${tempWord(partner.ohaeng.temp)})`],
          ['온도 차', `${c.tempGap}도`],
        ] },
        { t: 'bar', v: OHAENG.map((o) => ({ label: ELEM_PLAIN[o] || o, color: OHAENG_META[o].hex, value: chart.ohaeng.count[o] || 0, max: 6, note: `나 ${chart.ohaeng.count[o] || 0} · 상대 ${partner.ohaeng.count[o] || 0}` })) },
        { t: 'p', v: `두 사람의 온도 차이는 ${c.tempGap}도예요. ${c.tempGap <= 3 ? '온도가 비슷해 함께 있을 때 리듬이 편해요. 다만 둘 다 같은 자리에서 식으면 누가 불을 지필지가 문제예요.' : c.tempGap <= 7 ? '한 사람이 다른 사람의 온도를 채워주는 관계예요. 서로의 계절이 다르다는 걸 인정하면 오히려 오래가요.' : '온도 차가 커서 초반에 강하게 끌리지만, 생활에서 체감 차이가 커요. 서로의 속도를 존중하는 규칙이 필요해요.'}` },
      ],
    },
    {
      id: 'cp-score',
      heading: '궁합 점수',
      kicker: 'SCORE',
      locked: true,
      freeBlocks: 1,
      blocks: [
        { t: 'score', value: c.overall, label: v.title, note: v.line },
        { t: 'bar', v: c.axes.map((a) => ({ label: a.label, value: a.value, max: 100, note: '' })) },
        { t: 'p', v: `네 축의 평균이 ${c.overall}점이에요. 점수는 "좋다/나쁘다"가 아니라 "어디를 손보면 좋아지는지"를 보는 지표예요.` },
      ],
    },
    {
      id: 'cp-relations',
      heading: '어디서 잘 맞고 어디서 부딪히나',
      kicker: 'EVIDENCE',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'li', v: c.evidence },
        { t: 'table', head: ['구분', '나', '상대'], rows: [['타고난 결', `${c.stems.a}`, `${c.stems.b}`], ['속마음 자리', `${c.branches.a}`, `${c.branches.b}`], ['사주 온도', `${chart.ohaeng.temp}°C`, `${partner.ohaeng.temp}°C`]] },
        { t: 'p', v: `${(branchRelation(chart.pillars.day.branchKo, partner.pillars.day.branchKo) === '충' || stemRelation(chart.dayStem, partner.dayStem).kind === '충') ? '정면으로 부딪히는 지점이 있는 관계는 편하지 않지만, 그 긴장이 관계를 오래 살아 있게 만들기도 해요. 문제는 부딪히는 지점이 아니라 부딪히는 지점을 다루는 방식이에요.' : '크게 부딪히는 지점이 없는 관계예요. 편안함이 강점이고, 그 편안함에 기대어 노력을 멈추는 것이 유일한 위험이에요.'}` },
      ],
    },
    {
      id: 'cp-mind',
      heading: '속마음 — 상대는 나를 어떻게 보고 있는가',
      kicker: 'INSIDE',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'p', v: `${partner.pillars.day.ko}의 시선으로 보면, ${chart.pillars.day.ko}의 결을 가진 당신은 ${ILGAN[partner.dayMaster.ko].love[0]}` },
        { t: 'p', v: `자미두수로 보면 ${jamiA && jamiB ? (jamiA.bucheoPalace.branch === jamiB.myeong ? '내 배우자 자리에 상대가 들어와 있어요. 상대는 나를 "가족 같은 사람"으로 먼저 느껴요.' : jamiB.bucheoPalace.branch === jamiA.myeong ? '상대의 배우자 자리에 내가 들어와 있어요. 상대는 나를 보며 미래를 상상해요.' : '두 사람의 배우자 자리가 서로 비켜 있어요. 그래서 끌림은 있지만 "이 사람이다"라는 확신은 시간이 필요해요.') : '배우자 자리 비교는 상대의 생년월일시가 모두 입력되어야 계산돼요.'}` },
        { t: 'q', v: '상대의 말이 아니라 상대의 사주를 보면, 그가 왜 그렇게 말했는지가 보입니다.' },
      ],
    },
    {
      id: 'cp-guide',
      heading: '이 관계를 오래 가게 하는 3가지',
      kicker: 'GUIDE',
      locked: true,
      freeBlocks,
      blocks: [
        { t: 'li', v: [
          c.axes.find((a) => a.key === 'talk' && a.value < 65) ? '말이 부딪히는 지점이 있어요. 화가 난 날에는 결론을 말하지 않는 규칙을 만드세요.' : '대화가 잘 통하는 편이에요. 그 통함을 당연하게 여기지 말고 한 달에 한 번은 깊은 대화를 예약하세요.',
          c.axes.find((a) => a.key === 'energy' && a.value < 70) ? '서로의 온도가 달라요. 한 사람이 추우면 다른 사람이 먼저 손을 내미는 역할을 정해두세요.' : '서로의 온도를 잘 채워줘요. 함께하는 취미 하나를 정해두면 관계가 단단해집니다.',
          '돈과 시간을 함께 쓰는 자리를 정해두세요. 애매한 것이 관계를 가장 많이 상하게 합니다.',
        ] },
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

  if (productId === 'saju') {
    return {
      product,
      title: `${chart.dayMaster.ko}일간 · ${chart.iljuAnimal}`,
      subtitle: `${chart.summary} — ${tempWord(chart.ohaeng.temp)} ${chart.ohaeng.temp}°C 사주`,
      summary: `${il.keyword}. ${il.charm}`,
      sections: [
        secWonyouk(chart, { free: true }),
        secPersonality(chart, { freeBlocks: 1 }),
        secMoney(chart, { freeBlocks: 1 }),
        secJob(chart, { freeBlocks: 1 }),
        secLove(chart, jami, { freeBlocks: 1, now }),
      ],
    };
  }

  if (productId === 'compat') {
    const partner = extras.partner;
    if (!partner) return { product, needPartner: true, title: '궁합', subtitle: '상대방의 생년월일시가 필요해요', sections: [] };
    return {
      product,
      title: `${chart.pillars.day.ko} × ${partner.pillars.day.ko}`,
      subtitle: `${chart.iljuAnimal} · ${partner.iljuAnimal} — 두 사람의 온도`,
      summary: compatVerdict(computeCompat(chart, partner, jami, extras.partnerJami).overall).line,
      sections: compatSections(chart, partner, jami, extras.partnerJami, { freeBlocks: 1, relation: extras.relation || 'none' }),
    };
  }

  if (productId === 'newyear') {
    const sw = chart.sewoon;
    return {
      product,
      title: product.name,
      subtitle: `${chart.pillars.day.ko}일간 · ${chart.dii}띠 — ${sw.fromLabel} – ${sw.toLabel}`,
      summary: '지금부터 열두 달, 어느 달에 문이 열리고 어느 달에 힘을 빼야 하는지 담았어요.',
      sections: [
        secWonyouk(chart, { free: true }),
        ...newYearSections(chart, { freeBlocks: 2 }),
      ],
    };
  }

  if (productId === 'daewoon') {
    return {
      product,
      title: '10년 대운 풀이',
      subtitle: `${chart.daewoon.forward ? '순행' : '역행'} · ${chart.daewoon.startAge}세 시작`,
      summary: '인생의 계절을 농사로 읽습니다. 지금이 심는 시기인지, 거두는 시기인지.',
      sections: [
        secWonyouk(chart, { free: true }),
        ...daewoonSections(chart, { freeBlocks: 2 }),
      ],
    };
  }

  if (productId === 'lifetime') {
    return {
      product,
      title: '평생 종합 리포트',
      subtitle: `${chart.summary} · ${chart.dii}띠 ${chart.iljuAnimal}`,
      summary: `${il.keyword} — 성격·재물·일·연애·자미두수·앞으로 열두 달·대운을 한 권에 담았습니다.`,
      sections: [
        secWonyouk(chart, { free: true }),
        secPersonality(chart, { freeBlocks: 1 }),
        secMoney(chart, { freeBlocks: 1 }),
        secJob(chart, { freeBlocks: 1 }),
        secLove(chart, jami, { freeBlocks: 1, now }),
        secJami(chart, jami, { freeBlocks: 1 }),
        ...sewoonSections(chart, { freeBlocks: 1 }),
        ...daewoonSections(chart, { freeBlocks: 1 }),
      ].filter(Boolean),
    };
  }

  if (productId === 'love') {
    return {
      product,
      title: '연애운 · 사랑운',
      subtitle: `${chart.pillars.day.ko}일간 · ${chart.dii}띠의 사랑 지도`,
      summary: `${il.love[0].split('.')[0]}. 인연의 별이 언제 들어오는지 담았습니다.`,
      sections: loveSections(chart, jami, { freeBlocks: 2, now }),
    };
  }

  if (productId === 'reunion') {
    const r = reunionReading(chart, jami);
    return {
      product,
      title: '재회운',
      subtitle: `${chart.pillars.day.ko}일간 · ${chart.dii}띠 — 헤어진 그 사람과의 거리`,
      summary: `재회 온도 ${r.score}점 · ${r.band.title}`,
      sections: reunionSections(chart, jami, { freeBlocks: 2, now }),
    };
  }

  if (productId === 'wealth') {
    const w = wealthReading(chart);
    return {
      product,
      title: '재물운',
      subtitle: `${chart.pillars.day.ko}일간 · 재물 그릇 ${w.vessel}점`,
      summary: `${w.band.title} — ${il.money[0].split('.')[0]}.`,
      sections: wealthSections(chart, jami, { freeBlocks: 2, now }),
    };
  }

  if (productId === 'career') {
    const c = careerReading(chart, jami);
    return {
      product,
      title: '직업 · 이직운',
      subtitle: `${chart.pillars.day.ko}일간 · ${chart.dii}띠 — 지금 일의 자리 읽기`,
      summary: `일의 그릇 ${c.fit}점 · 이직 온도 ${c.move}점 — ${c.moveBand.title}`,
      sections: careerSections(chart, jami, { freeBlocks: 2, now }),
    };
  }

  if (productId === 'bias') {
    const bias = extras.bias;
    const biasName = String(extras.biasName || '최애').trim() || '최애';
    if (!bias) return { product, needBias: true, title: '최애궁합', subtitle: '최애의 생년월일이 필요해요', sections: [] };
    const reading = biasReading(chart, bias);
    return {
      product,
      title: `${biasName} × 나`,
      subtitle: `${bias.pillars.day.ko}일주 · ${bias.dii}띠 — 삼주육자로 읽는 그 사람, 그리고 우리의 첫 만남`,
      summary: `${withJosa(biasName, '과', '와')} ${reading.band.title} · ${reading.score}점 — ${reading.band.short}`,
      sections: biasSections(chart, bias, biasName, now, { freeBlocks: 2 }),
    };
  }

  if (productId === 'zodiac-ilju') {
    const zi = zodiacIljuReading(chart);
    if (!zi) return null;
    return {
      product,
      title: zi.title,
      subtitle: `${zi.headline} — ${zi.subtitle}`,
      summary: zi.oneLine,
      sections: zodiacIljuSections(chart, { freeBlocks: 2 }),
    };
  }

  if (productId === 'jami') {
    if (!jami) {
      return { product, needTime: true, title: '자미두수 심층', subtitle: '태어난 시간이 있어야 12궁을 그립니다', sections: [] };
    }
    return {
      product,
      title: '자미두수 심층',
      subtitle: `명궁 ${jami.myeongBranch} · 신궁 ${jami.sinBranch} · ${jami.gukName}`,
      summary: `사주로 풀리지 않던 것을 12궁의 배치로 다시 읽습니다.`,
      sections: jamiDeepSections(chart, jami, { freeBlocks: 2 }),
    };
  }

  return null;
}

export function ohaengNeedFor(chart) {
  const weak = [...OHAENG].sort((a, b) => (chart.ohaeng.count[a] || 0) - (chart.ohaeng.count[b] || 0))[0];
  return { ohaeng: weak, text: OHAENG_DETAIL[weak].need };
}

export { TTI, OHAENG_DETAIL };
