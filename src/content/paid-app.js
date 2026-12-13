// 운세 12종 리포트 — 앱 정본 빌더(webreport-app.js, 다락방 앱 webreport.ts +
// products.ts 신년운세 이식본)로 만드는 경로. 웹사이트 엔진이 이미 계산한 chart/jami를 앱의 WChart/WJami
// 모양으로 바꾸는 어댑터 + 앱 WBlock을 웹사이트 블록({ t, v }) 모양으로
// 바꾸는 변환기만 여기에 둔다. 엔진 계산·점수는 일절 건드리지 않는다.
//
// 시간 미상 게이트: 웹사이트 computeJami는 시간을 모르면 자시(hi=0)로
// 가정해 12궁을 채우고 timeUnknown 플래그만 단다. 앱은 그 경우 자미두수를
// null로 보고 게이트 안내만 낸다 — toWJami가 timeUnknown이면 null을
// 돌려줘 앱과 같은 게이트가 뜬다. (love/reunion/career의 자미 기반 줄도
// 함께 사라진다.)

import { buildWebSections, buildNewYearReport, compatScore, compatBand } from './webreport-app.js';
import { setKstToday } from './webreport-shim.js';
import { formatBirthLabel } from '../engine/saju.js';
import { BRANCHES } from '../engine/constants.js';

const pad2 = (n) => String(n).padStart(2, '0');

/** 온도 구간 이름 — 앱 tempWord와 같은 긴 형태. 웹사이트 chart.ohaeng.label은
    짧은 형태('온화'·'따뜻')라 그대로 쓰면 앱 문구('온화한 사주')와 달라진다.
    온도 수치 자체는 건드리지 않고 라벨만 앱 형태로 맞춘다. */
function tempWord(t) {
  if (t <= 13) return '얼음장처럼 차가운';
  if (t <= 19) return '서늘한';
  if (t <= 25.5) return '온화한';
  if (t <= 31) return '따뜻한';
  return '뜨거운';
}

function toWPillar(p) {
  if (!p) return null;
  return {
    ko: p.ko,
    stemKo: p.stemKo,
    branchKo: p.branchKo,
    branchHan: p.branchHan,
    han: p.han,
    full: p.full,
    stem: p.stem,
    branch: p.branch,
  };
}

/** 웹사이트 chart → 앱 WChart. 이미 계산된 값만 옮긴다. */
export function toWChart(chart) {
  const sewoonList = chart.sewoon.list.map((m) => ({
    year: m.year,
    month: m.month,
    label: m.label,
    short: m.short,
    ko: m.ko,
    han: m.han,
    stem: m.stem,
    branch: m.branch,
    branchKo: BRANCHES[m.branch].ko,
    stemOhaeng: m.stemOhaeng,
    branchOhaeng: m.branchOhaeng,
    sipsung: m.sipsung,
    sajuYear: m.sajuYear,
  }));
  const byKey = new Map(sewoonList.map((m) => [`${m.year}-${pad2(m.month)}`, m]));
  const groups = chart.sewoon.groups.map((g) => ({
    ko: g.ko,
    han: g.han,
    count: g.count,
    from: byKey.get(`${g.from.year}-${pad2(g.from.month)}`),
  }));
  const weakest = Object.entries(chart.ohaeng.count).sort((a, b) => a[1] - b[1])[0][0];
  return {
    pillars: {
      year: toWPillar(chart.pillars.year),
      month: toWPillar(chart.pillars.month),
      day: toWPillar(chart.pillars.day),
      hour: toWPillar(chart.pillars.hour),
    },
    hourKnown: !!chart.pillars.hour,
    dayStem: chart.dayStem,
    dayBranch: chart.dayBranch,
    yearBranch: chart.yearBranch,
    dayMaster: { ko: chart.dayMaster.ko, han: chart.dayMaster.han, ohaeng: chart.dayMaster.ohaeng },
    ohaeng: {
      count: chart.ohaeng.count,
      temp: chart.ohaeng.temp,
      missing: chart.ohaeng.missing,
      strongest: chart.ohaeng.strongest,
      weakest,
      label: tempWord(chart.ohaeng.temp),
    },
    sipsung: chart.sipsung,
    dii: chart.dii,
    iljuAnimal: chart.iljuAnimal,
    monthTerm: { ko: chart.monthTerm.ko },
    // "양력 1992.10.15 07:33 · 여 · 음력 1992.09.20" — 앱 summaryLine과 같은 형식
    summary: formatBirthLabel(chart),
    input: { gender: chart.input.gender },
    solarYear: chart.solarYear,
    daewoon: {
      forward: chart.daewoon.forward,
      startAge: chart.daewoon.startAge,
      startRemain: chart.daewoon.startRemain,
      daysToJie: chart.daewoon.daysToJie,
      list: chart.daewoon.list.map((p) => ({
        order: p.order,
        ko: p.ko,
        han: p.han,
        fromAge: p.fromAge,
        toAge: p.toAge,
        fromYear: p.fromYear,
        toYear: p.toYear,
        sipsung: p.sipsung,
      })),
    },
    sewoon: {
      basis: { label: chart.sewoon.basis.label },
      fromLabel: chart.sewoon.fromLabel,
      toLabel: chart.sewoon.toLabel,
      groups,
      list: sewoonList,
    },
  };
}

/** 웹사이트 jami → 앱 WJami. 시간 미상이면 null(게이트 안내만 렌더링). */
export function toWJami(jami) {
  if (!jami || jami.timeUnknown) return null;
  return jami;
}

/** 앱 WBlock → 웹사이트 블록. 대조 토큰이 같아지도록 값을 맞춘다.
    재물운 점수 블록은 앱처럼 숫자·점수 라벨을 숨기고 그릇 이름(밴드)과 설명만 남긴다. */
export function mapAppBlock(b, chart, productId = '') {
  switch (b.type) {
    case 'p': return { t: 'p', v: b.text };
    case 'q': return { t: 'q', v: b.text };
    case 'oneline': return { t: 'oneline', v: [b.text] };
    case 'lead': return { t: 'lead', head: b.head, v: b.text };
    case 'sub': return { t: 'sub', v: b.text };
    case 'kv': return { t: 'kv', v: [[b.label, b.value, b.text ?? '']] };
    case 'li': return { t: 'li', v: b.items };
    case 'bar': return { t: 'bar', v: [{ label: b.label, value: b.pct, max: 100, note: b.note ?? '' }] };
    case 'table': return { t: 'table', head: b.head, rows: b.rows };
    case 'chips': return { t: 'chips', v: b.items };
    case 'score':
      if (productId === 'wealth') return { t: 'score', hideValue: true, label: b.band || '', note: b.note ?? '' };
      return { t: 'score', value: b.score, label: b.band ? `${b.label} · ${b.band}` : b.label, note: b.note ?? '' };
    case 'ming': return { t: 'ming', chart };
    case 'jami': return { t: 'jami', items: b.items, note: b.note };
    case 'box': return { t: 'box', title: b.title, sub: b.sub, v: b.lines || [], items: b.items };
    default: return { t: 'p', v: b.text ?? '' };
  }
}

/** 운세 12종 리포트 — 앱 정본과 같은 제목·부제·요약·섹션으로 조립한다.
    productId 'zodiac-ilju'는 앱 id 'zodiac'으로 바꾼다.
    신년 운세(newyear)는 앱 products.ts 경로(buildNewYearReport)로 만들고,
    원국 섹션은 report.js가 웹사이트 secWonyouk를 앞에 붙인다. */
export function buildPaidReport(productId, chart, extras = {}) {
  // 앱 빌더가 쓰는 '오늘'은 호출자가 준 now(결제·열람 시점)로 맞춘다.
  if (extras.now) setKstToday(extras.now);
  const me = toWChart(chart);
  const partner = extras.partner ? toWChart(extras.partner) : extras.bias ? toWChart(extras.bias) : null;
  const myJami = toWJami(extras.jami);
  const partnerJami = toWJami(extras.partnerJami);
  const id = productId === 'zodiac-ilju' ? 'zodiac' : productId;
  const out = id === 'newyear'
    ? buildNewYearReport(me)
    : buildWebSections(id, me, {
        partner,
        partnerName: extras.biasName || extras.partnerName || '상대',
        partnerRelation: extras.relation || 'none',
        myJami,
        partnerJami,
      });
  if (id === 'compat' && partner) {
    // 앱은 궁합 총점을 상단 점수 카드로 따로 보여 주고 섹션 안에는 밴드 문장만
    // 남긴다. 웹사이트에는 상단 점수 카드가 없어, 같은 계산(compatScore)으로
    // 점수 블록을 궁합 점수 섹션 맨 앞에 붙인다 — 점수 로직 변경 없음.
    const r = compatScore(me, partner, myJami, partnerJami);
    const scoreSection = out.sections.find((s) => s.id === 'cp-score');
    if (scoreSection) {
      scoreSection.blocks.unshift({ type: 'score', label: '궁합 점수', score: r.overall, band: compatBand(r.overall).title });
    }
  }
  // 정통 사주 해설(saju)·평생 종합(lifetime) 부제에서는 성별 표기를 빼고, 나머지는 그대로 둔다 (앱과 동일)
  const subtitle = id === 'saju' || id === 'lifetime' ? out.subtitle.replace(/ · (남|여)(?= · |$)/, '') : out.subtitle;
  /* 신년 섹션 제목은 앱 NewYearReportView 표기 그대로 — 총운은 '앞으로 열두 달의 문'만,
     다섯 가지 올해 운세는 분야 나열(애정·재물·직장·학업·건강) 없이 제목만 남긴다
     (2026-12-13 시연 님 지시). 본문 섹션 자체는 앱과 같이 그대로 둔다. */
  const headingOf = (sec) => {
    if (id !== 'newyear') return sec.heading;
    if (sec.id === 'ny-open') return '앞으로 열두 달의 문';
    if (sec.id === 'ny-five') return '다섯 가지 올해 운세';
    return sec.heading;
  };
  return {
    title: out.title,
    subtitle,
    summary: out.summary ?? null,
    sections: out.sections.map((s, i) => {
      /* 12띠 × 일주동물 첫 장(zi-face) — 상단 배너 카드(겉·속 원형 + 「별명」 +
         겉은 ○○, 속은 ○○.)가 같은 말을 먼저 하므로, 번들에 남아 있는
         '처음 보이는 모습은 …, 오래 보면 드러나는 결은 …' 한 줄(headline)은
         렌더에서 뺀다. 키커(✦ ○○띠 × ○○ 일주)도 배너로 대체돼 비운다.
         번들(webreport-app.js)은 재생성하지 않고 이 변환 단계에서만 차단한다
         (2026-12-13 시연 님 지시). */
      const isZodiacFace = id === 'zodiac' && s.id === 'zi-face';
      const blocks = isZodiacFace
        ? s.blocks.filter((b) => !(b.type === 'oneline' && String(b.text || '').startsWith('처음 보이는 모습은')))
        : s.blocks;
      return {
        id: s.id,
        heading: headingOf(s),
        kicker: isZodiacFace ? '' : s.kicker,
        locked: true,
        freeBlocks: i === 0 ? 2 : 1,
        blocks: blocks.map((b) => mapAppBlock(b, chart, id)),
      };
    }),
  };
}
