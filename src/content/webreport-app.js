// 다락방 웹사이트 유료 리포트 빌더 — 최애톡 앱 server/src/webreport.ts 정본과
// products.ts 신년운세(buildNewYearDetail)를 타입만 벗겨 옮긴 것이다.
// 문구는 여기서 직접 고치지 말 것. 앱에서 바뀌면 다시 생성한다.
// 생성: 앱 webreport.ts import를 ./webreport-shim.js로 바꾸고 products.ts 신년 구간과
// play.ts branchRelation을 합쳐 타입만 벗긴다 (2026-12-16 점검 반영 재생성, 앱 main 2816da0 기준).
import {
  BRANCHES,
  STEMS,
  computeDaewoon,
  dayIndexFromDate,
  jamiBirthBasis,
  kstToday,
  lunarToSolar,
  sipsungOf
} from "./webreport-shim.js";
export const STEM_HAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
export const BRANCH_HAN = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const STEM_EL = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];
const BRANCH_EL = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"];
const BRANCH_ANIMAL = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
const BRANCH_SEASON = ["겨울", "겨울", "봄", "봄", "봄", "여름", "여름", "여름", "가을", "가을", "가을", "겨울"];
const S0 = ["목", "화", "토", "금", "수"];
const GEN = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
const CTL = { 목: "토", 토: "수", 수: "화", 화: "금", 금: "목" };
const L0 = {
  목: { han: "木", keyword: "뻗어 나가는 성장" },
  화: { han: "火", keyword: "드러나게 빛나는 열기" },
  토: { han: "土", keyword: "담아내고 버티는 중심" },
  금: { han: "金", keyword: "잘라내고 정돈하는 결단" },
  수: { han: "水", keyword: "스며들어 흐르는 지혜" }
};
const pad2 = (n) => String(n).padStart(2, "0");
export function h0(word, withBatchim, withoutBatchim) {
  let jong = 0;
  for (let i = word.length - 1;i >= 0; i--) {
    const code = word.charCodeAt(i);
    if (code >= 44032 && code <= 55203) {
      jong = (code - 44032) % 28;
      break;
    }
  }
  if (jong === 8 && withBatchim === "으로")
    return `${word}${withoutBatchim}`;
  return `${word}${jong !== 0 ? withBatchim : withoutBatchim}`;
}
const particle = (word, withB, withoutB) => h0(word, withB, withoutB).slice(word.length);
const ke = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
function tempWord(temp) {
  return temp <= 13 ? "얼음장처럼 차가운" : temp <= 19 ? "서늘한" : temp <= 25.5 ? "온화한" : temp <= 31 ? "따뜻한" : "뜨거운";
}
function solarOfBirth(birth) {
  if (birth.calendar === "lunar") {
    return lunarToSolar(birth.year, birth.month, birth.day, birth.leap ?? false) ?? { y: birth.year, m: birth.month, d: birth.day };
  }
  return { y: birth.year, m: birth.month, d: birth.day };
}
function monthPillarXt(year, month) {
  const order = month === 1 ? 11 : month - 2;
  const sajuYear = month === 1 ? year - 1 : year;
  const yearStem = ((sajuYear - 4) % 10 + 10) % 10;
  const stem = ([2, 4, 6, 8, 0][yearStem % 5] + order) % 10;
  const branch = (2 + order) % 12;
  return {
    year,
    month,
    label: `${year}년 ${month}월`,
    ko: `${STEMS[stem]}${BRANCHES[branch]}`,
    han: `${STEM_HAN[stem]}${BRANCH_HAN[branch]}`,
    stem,
    branch,
    branchKo: BRANCHES[branch],
    stemOhaeng: STEM_EL[stem],
    branchOhaeng: BRANCH_EL[branch],
    sajuYear
  };
}
function shiftMonth(year, month, delta) {
  const a = year * 12 + (month - 1) + delta;
  return { year: Math.floor(a / 12), month: a % 12 + 1 };
}
function monthList(year, month, count) {
  const out = [];
  for (let i = 0;i < count; i++) {
    const { year: y, month: m } = shiftMonth(year, month, i);
    out.push(monthPillarXt(y, m));
  }
  return out;
}
function toWPillar(p) {
  return {
    ko: p.label,
    stemKo: p.stemChar,
    branchKo: p.branchChar,
    branchHan: BRANCH_HAN[p.branch],
    han: p.han,
    full: p.full,
    stem: p.stem,
    branch: p.branch
  };
}
export function toWebChart(chart, birth) {
  const solar = solarOfBirth(birth);
  const dw = computeDaewoon(birth, chart, kstToday().key);
  const list = dw.periods.map((p) => ({
    order: p.index,
    ko: p.label,
    han: `${STEM_HAN[STEMS.indexOf(p.stemChar)] ?? ""}${BRANCH_HAN[BRANCHES.indexOf(p.branchChar)] ?? ""}`,
    fromAge: p.startAge,
    toAge: p.endAge,
    fromYear: solar.y + p.startAge,
    toYear: solar.y + p.endAge,
    sipsung: p.sipsung
  }));
  const t = kstToday();
  const swList = monthList(t.y, t.m, 12).map((b) => ({
    ...b,
    short: `${String(b.year).slice(-2)}.${pad2(b.month)}`,
    sipsung: sipsungOf(chart.dayStem, b.stem)
  }));
  const groups = [];
  for (const m of swList) {
    const sy = m.sajuYear;
    const ko = `${STEMS[((sy - 4) % 10 + 10) % 10]}${BRANCHES[((sy - 4) % 12 + 12) % 12]}`;
    const g = groups[groups.length - 1];
    if (g && g.ko === ko)
      g.count += 1;
    else
      groups.push({ ko, han: `${STEM_HAN[((sy - 4) % 10 + 10) % 10]}${BRANCH_HAN[((sy - 4) % 12 + 12) % 12]}`, count: 1, from: m });
  }
  const weakest = Object.entries(chart.counts).sort((a, b) => a[1] - b[1])[0]?.[0] ?? "토";
  return {
    pillars: {
      year: toWPillar(chart.pillars.year),
      month: toWPillar(chart.pillars.month),
      day: toWPillar(chart.pillars.day),
      hour: chart.pillars.hour ? toWPillar(chart.pillars.hour) : null
    },
    hourKnown: !!chart.pillars.hour,
    dayStem: chart.dayStem,
    dayBranch: chart.dayBranch,
    yearBranch: chart.pillars.year.branch,
    dayMaster: {
      ko: STEMS[chart.dayStem],
      han: STEM_HAN[chart.dayStem],
      ohaeng: chart.dayStemElement
    },
    ohaeng: {
      count: chart.counts,
      temp: chart.temperature,
      missing: chart.missing,
      strongest: chart.strongest,
      weakest,
      label: tempWord(chart.temperature)
    },
    sipsung: chart.sipsung,
    dii: chart.yearAnimal,
    iljuAnimal: chart.iljuAnimalText,
    monthTerm: { ko: chart.monthTermKo },
    summary: chart.summaryLine,
    input: { gender: birth.gender },
    solarYear: solar.y,
    solarBirth: solar,
    daewoon: {
      forward: dw.forward,
      startAge: dw.startAgeYears,
      startRemain: dw.startAgeMonths,
      daysToJie: dw.daysToJie,
      list
    },
    sewoon: {
      basis: { label: `${t.y}년 ${t.m}월` },
      fromLabel: swList[0].label,
      toLabel: swList[swList.length - 1].label,
      groups,
      list: swList
    }
  };
}
const pairKey = (a, b) => a <= b ? `${a}-${b}` : `${b}-${a}`;
const YUKHAP = new Set(["0-1", "2-11", "3-10", "4-9", "5-8", "6-7"]);
const CHUNG = new Set(["0-6", "1-7", "2-8", "3-9", "4-10", "5-11"]);
const HYEONG = new Set(["2-5", "5-8", "2-8", "1-10", "7-10", "1-7", "0-3"]);
const WONJIN = new Set(["0-7", "1-6", "2-9", "3-8", "4-11", "5-10"]);
const PA = new Set(["0-9", "1-4", "2-11", "3-6", "5-8", "7-10"]);
const SAMHAP_GROUPS = [
  { idx: [8, 0, 4], label: "신자진" },
  { idx: [11, 3, 7], label: "해묘미" },
  { idx: [2, 6, 10], label: "인오술" },
  { idx: [5, 9, 1], label: "사유축" }
];
export function branchRelName(a, b) {
  if (a === b)
    return null;
  const k = pairKey(a, b);
  if (YUKHAP.has(k))
    return "육합";
  for (const g of SAMHAP_GROUPS)
    if (g.idx.includes(a) && g.idx.includes(b))
      return "삼합";
  if (CHUNG.has(k))
    return "충";
  if (HYEONG.has(k))
    return "형";
  if (WONJIN.has(k))
    return "원진";
  if (PA.has(k))
    return "파";
  return null;
}
const STEM_HAP = new Set(["0-5", "1-6", "2-7", "3-8", "4-9"]);
const STEM_CHUNG = new Set(["0-6", "1-7", "2-8", "3-9"]);
export function stemRelOf(a, b) {
  const ka = STEMS[a];
  const kb = STEMS[b];
  const k = pairKey(a, b);
  if (STEM_HAP.has(k))
    return { kind: "합", label: `잘 맞는 결 — ${ka}${kb}` };
  if (STEM_CHUNG.has(k))
    return { kind: "충", label: `부딪히는 결 — ${ka}${kb}` };
  const ea = STEM_EL[a];
  const eb = STEM_EL[b];
  if (ea === eb)
    return { kind: "같음", label: `같은 ${ea} 기운 — 쓰는 언어가 같습니다` };
  if (GEN[ea] === eb)
    return { kind: "상생", label: `${ka} → ${kb} 상생 — 한쪽이 자연스럽게 힘이 됩니다` };
  if (GEN[eb] === ea)
    return { kind: "상생", label: `${kb} → ${ka} 상생 — 한쪽이 자연스럽게 힘이 됩니다` };
  if (CTL[ea] === eb)
    return { kind: "극", label: `${ka} → ${kb} 상극 — 상대의 기운이 나를 조입니다` };
  if (CTL[eb] === ea)
    return { kind: "극", label: `${kb} → ${ka} 상극 — 상대의 기운이 나를 조입니다` };
  return { kind: "무관", label: "결이 서로 엇갈립니다" };
}
export function sipsungCountsW(c) {
  const arr = [c.sipsung.year, c.sipsung.month, c.sipsung.hour, c.sipsung.yearBranch, c.sipsung.monthBranch, c.sipsung.dayBranch, c.sipsung.hourBranch].filter((x) => !!x);
  const out = {};
  for (const x of arr)
    out[x] = (out[x] ?? 0) + 1;
  return out;
}
const HARD_RELS = ["충", "형", "파", "원진"];
const SOFT_RELS = ["육합", "삼합"];
const REL_LINE = {
  육합: "그 달의 기운이 내 속마음 자리와 잘 붙어 있어서,",
  삼합: "그 달의 기운이 내 속마음 자리와 같은 방향을 보고 있어서,",
  충: "그 달의 기운이 내 속마음 자리와 정면으로 부딪혀서,",
  형: "그 달의 기운이 내 속마음 자리와 같은 실수를 되풀이하게 해서,",
  파: "그 달의 기운이 내 속마음 자리와 마무리가 어긋나서,",
  원진: "그 달의 기운이 내 속마음 자리와 이유 없이 서운해지게 해서,"
};
const REL_NONE = ["그 달의 기운이 내 속마음 자리와 붙지도 부딪히지도 않아서,", "속마음 자리와 이렇다 할 인연도 마찰도 없어서,", "속마음 자리와는 서로 비켜 가 있어서,"];
function pairHead(pair, list, c) {
  const missing = c.ohaeng.missing;
  const strongest = c.ohaeng.strongest;
  if (list.every((s) => missing.includes(s)))
    return `비어 있던 자리에 ${pair} 기운이 스며드는 달이라, 오랜만에 마음이 채워지는 느낌이 드실 겁니다.`;
  if (list.every((s) => s === strongest))
    return `${pair} 기운이 유난히 또렷해지는 달이라, 그 결이 하루하루 생활에서 먼저 느껴지실 겁니다.`;
  return `${pair} 기운이 스며드는 달이라, 겉으로는 평온해도 속에서는 그 결대로 마음이 움직이실 겁니다.`;
}
export function monthWindow(c, past = 3, future = 6) {
  const t = kstToday();
  const start = shiftMonth(t.y, t.m, -past);
  const base = monthList(start.year, start.month, past + 1 + future);
  const dayBranchKo = BRANCHES[c.dayBranch];
  const months = base.map((b, o) => {
    const relation = branchRelName(b.branch, c.dayBranch);
    const pair = b.stemOhaeng === b.branchOhaeng ? b.stemOhaeng : `${b.stemOhaeng}·${b.branchOhaeng}`;
    return {
      year: b.year,
      month: b.month,
      label: b.label,
      short: `${String(b.year).slice(-2)}.${pad2(b.month)}`,
      ko: b.ko,
      stem: b.stem,
      branch: b.branch,
      sipsung: sipsungOf(c.dayStem, b.stem),
      relation,
      hard: relation != null && HARD_RELS.includes(relation),
      soft: relation != null && SOFT_RELS.includes(relation),
      ohaengPair: pair,
      ohaengList: [b.stemOhaeng, b.branchOhaeng],
      relLine: relation && REL_LINE[relation] || REL_NONE[o % REL_NONE.length],
      head: pairHead(pair, [b.stemOhaeng, b.branchOhaeng], c),
      phase: o < past ? "past" : o === past ? "now" : "future"
    };
  });
  return {
    basis: { label: `${t.y}년 ${t.m}월` },
    past,
    future,
    count: months.length,
    fromLabel: months[0].label,
    toLabel: months[months.length - 1].label,
    dayBranchKo,
    months
  };
}
function windowPhrase(w) {
  return w.past === 0 ? w.future === 11 ? "이번 달부터 열두 달" : `이번 달부터 ${w.future + 1}달` : "석 달 전부터 여섯 달 뒤까지";
}
function monthText(m, head, tail, sep = " — ", withGanji = true) {
  return `${m.label}${withGanji ? ` · ${m.ko}월` : ""}${sep}${head} ${m.relLine} ${tail}`;
}
function pickTier(order, futurePool, all) {
  for (const t of order) {
    const f = futurePool.find((m) => m.tier === t);
    if (f)
      return f;
  }
  for (const t of order) {
    const f = all.find((m) => m.tier === t);
    if (f)
      return f;
  }
  return null;
}
const REUNION_TIER_TITLE = { open: "연락이 닿는 달", mixed: "열렸다 닫히는 달", sharp: "말이 세지는 달", shut: "문이 닫히는 달", wait: "조용히 지나가는 달" };
const REUNION_TIER_LINES = {
  open: ["먼저 보낸 안부가 답으로 돌아오기 쉬운 달이라, 길게 쓰지 말고 한 줄로 시작해 보시면 좋습니다. 용건이 있으면 그 한 줄에 살짝 얹는 게 더 자연스럽죠.", "예전 대화가 문득 떠오르는 달인데, 그 사람 이름이 머릿속에 맴돌면 그때 연락해 보시면 좋습니다. 답은 대개 따뜻하게 돌아오거든요."],
  mixed: ["연락은 닿는데 만나면 어긋나기 쉬운 달이라, 문자로 안부만 나누고 약속은 다음 달로 미루시는 편이 좋습니다.", "먼저 연락은 하되 기대는 살짝 접어 두시는 편이 좋습니다. 이 달의 답은 늦거나 짧게 오는 편이거든요."],
  sharp: ["다시 만나도 대화가 부딪히기 쉬운 달이라, 약속을 잡더라도 짧게, 술은 빼고 만나시는 편이 좋습니다.", "답을 재촉하면 관계가 한 칸 더 멀어지기 쉬운데, 확인보다 기다림이 낫습니다. 기다리는 동안 내 마음부터 가라앉히면 말도 부드러워지거든요."],
  shut: ["연락을 끊은 채로 두는 편이 나은 달이거든요. 이 달에 보낸 메시지는 오해로 읽히기 쉬우니, 보내고 싶은 말은 메모장에만 적어 두는 편이 좋습니다.", "만나면 서운한 말이 먼저 나오기 쉬운데, 거리를 두고 내 마음부터 먼저 정리하시면 좋습니다."],
  wait: ["연락이 오갈 일이 적은 달이라, 내 생활의 리듬부터 되찾으시면 좋습니다. 일상이 단단해지면 대화의 재료도 저절로 생기거든요.", "재회를 서두르지 않으시는 편이 좋습니다. 이 달에 쌓은 일상이 다음 달 대화의 재료가 되니까요."]
};
export function reunionMonths(c) {
  const w = monthWindow(c, 0, 11);
  const months = w.months.map((m, u) => {
    const p = ["정인", "편인", "식신"].includes(m.sipsung);
    const y = ["상관", "겁재", "편관"].includes(m.sipsung);
    const tier = p ? m.hard ? "mixed" : "open" : y ? "sharp" : m.soft ? "open" : m.hard ? "shut" : "wait";
    return { ...m, tier, title: REUNION_TIER_TITLE[tier], text: monthText(m, m.head, REUNION_TIER_LINES[tier][u % 2]) };
  });
  const futurePool = months.filter((m) => m.phase !== "past");
  const best = pickTier(["open", "mixed", "wait", "sharp", "shut"], futurePool, months);
  const worst = pickTier(["shut", "sharp", "mixed", "wait", "open"], futurePool.filter((m) => m.tier !== "open"), months);
  return {
    ...w,
    months,
    best,
    worst,
    heading: "달마다의 연락",
    intro: `오늘(${w.basis.label})을 기준으로 ${windowPhrase(w)}의 그 달 기운을 세웠습니다. 앞으로의 달은 그 달에 맞춰 움직이면 됩니다.`,
    summary: [
      ["연락이 닿는 달", best ? `${best.label}(${best.ko}월)` : "—"],
      ["말을 아낄 달", worst ? `${worst.label}(${worst.ko}월)` : "—"],
      ["내 속마음 자리", BRANCH_ANIMAL[BRANCHES.indexOf(w.dayBranchKo)] ?? w.dayBranchKo]
    ],
    closing: worst ? `재회는 감정이 아니라 타이밍에서 갈립니다. ${best ? `${best.label}에는 먼저 안부를,` : ""} ${worst.label}에는 한 걸음 물러나시는 편이 좋습니다.` : "재회는 감정이 아니라 타이밍에서 갈립니다. 열 달 중에 문이 열리는 달을 골라 움직이는 편이 좋습니다. 감정이 아니라 타이밍이 갈라놓는 자리인 셈이죠."
  };
}
const byTime = (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month);
function careerClosing(best, worst) {
  const head = "판을 바꾸는 일은 감정이 아니라 조건으로 결정할 때 마음이 편하죠. ";
  if (best && worst) {
    return byTime(best, worst) <= 0 ? `${head}${best.label}에 움직이고, ${worst.label}에는 결정을 하루 미루면 손해가 줄어듭니다.` : `${head}${worst.label}에는 결정을 하루 미루고, ${best.label}에 움직이면 손해가 줄어듭니다.`;
  }
  if (best)
    return `${head}${best.label}에 움직이면 손해가 줄어듭니다.`;
  if (worst)
    return `${head}${worst.label}에는 결정을 하루 미루면 손해가 줄어듭니다.`;
  return `${head}좋은 달에 움직이면 손해가 줄어듭니다.`;
}
function wealthClosing(best, worst) {
  const head = "돈은 버는 힘보다 머무는 그릇이 먼저죠. ";
  const short = (m) => m.label.replace(/^20/, "");
  if (best && worst) {
    return byTime(best, worst) <= 0 ? `${head}${short(best)}에 들어온 돈을 ${short(worst)}에 지키면 그릇이 커집니다.` : `${head}${short(worst)}에는 지출을 조이고, ${short(best)}에 들어온 돈을 지키면 그릇이 커집니다.`;
  }
  if (best)
    return `${head}${short(best)}에 들어온 돈을 지키면 그릇이 커집니다.`;
  if (worst)
    return `${head}들어온 돈을 ${short(worst)}에 지키면 그릇이 커집니다.`;
  return `${head}들어온 돈을 다음 달에 지키면 그릇이 커집니다.`;
}
const CAREER_TIER_TITLE = { offer: "제안·계약이 붙는 달", move: "자리가 움직이는 달", build: "실력을 쌓는 달", risk: "큰 결정을 미룰 달", hold: "정리하며 버티는 달" };
const CAREER_TIER_LINES = {
  offer: [
    "제안과 소식이 닿기 쉬운 달입니다. 회사라면 이력서와 면접을 잡기 좋고, 내 일을 한다면 새 거래처에 먼저 연락할 때죠.",
    "직함과 조건, 단가 이야기가 오가기 좋은 달입니다. 협상은 이 달에 꺼내고 문서로 남기십시오.",
    "문이 열리는 달입니다. 미뤄 둔 제안과 견적을 이 달에 내보내십시오."
  ],
  move: [
    "자리가 부드럽게 움직이는 달입니다. 사내 이동이나 부서 변경 제안이 오면 대화부터 시작하십시오.",
    "사람을 통해 기회가 닿는 달입니다. 연락이 끊겼던 전 직장과 동료, 거래처에 소식을 물어보십시오.",
    "판이 부드럽게 옮겨지는 달입니다. 자리를 넓히는 협의를 꺼내고 일정을 잡으십시오."
  ],
  build: [
    "배우고 정리하는 쪽이 이득인 달입니다. 자격증과 포트폴리오를 이 달에 마무리하십시오.",
    "당장 옮기기보다 실력을 쌓는 달입니다. 지난 성과를 숫자로 정리해 두면 다음 제안이 쉬워지죠.",
    "안을 채우는 달입니다. 미뤄 둔 공부와 정리에 손을 대십시오."
  ],
  risk: [
    "판이 답답하게 느껴지는 달입니다. 이 달의 사표와 계약 해지는 후회로 남기 쉽죠. 감정이 아니라 조건으로 판단하십시오.",
    "말이 세지고 비교가 많아지는 달입니다. 상사나 거래처에 할 말은 하루 묵혔다가 문서로 정리해 전하십시오.",
    "결정을 서두르면 흔들리는 달입니다. 큰 계약과 큰 말은 다음 달로 넘기고, 이 달은 정리와 확인에 쓰십시오."
  ],
  hold: [
    "크게 오르내리지 않는 달입니다. 미뤄 둔 일을 정리하고 다음 제안을 준비하는 편이 좋죠.",
    "일이 조용히 흐르는 달입니다. 이력서와 소개서를 고치고, 다음에 움직일 곳을 정해 두십시오.",
    "잔잔한 달입니다. 서류와 숫자를 맞춰 두십시오. 지금 해 둔 정리가 다음 달의 속도를 만듭니다."
  ]
};
export function careerMonths(c) {
  const w = monthWindow(c, 0, 6);
  const tierUse = {};
  const months = w.months.map((m) => {
    const p = ["정관", "편관"].includes(m.sipsung);
    const y = ["정인", "편인"].includes(m.sipsung);
    const tier = m.sipsung === "상관" || m.hard && !p ? "risk" : p ? "offer" : m.soft || m.sipsung === "편재" ? "move" : y || m.sipsung === "식신" ? "build" : "hold";
    const lines = CAREER_TIER_LINES[tier];
    const turned = tierUse[tier] ?? 0;
    tierUse[tier] = turned + 1;
    return { ...m, tier, title: CAREER_TIER_TITLE[tier], text: monthText(m, m.head, lines[turned % lines.length], " · ", false) };
  });
  const futurePool = months.filter((m) => m.phase !== "past");
  const best = pickTier(["offer", "move", "build", "hold", "risk"], futurePool, months);
  const worst = pickTier(["risk", "hold", "build", "move", "offer"], futurePool.filter((m) => m.tier !== "offer"), months);
  return {
    ...w,
    months,
    best,
    worst,
    heading: "달마다의 일",
    intro: `오늘 ${w.basis.label.replace(/^20/, "")}을 기준으로 앞으로의 달 기운을 세워 면접·제안·계약의 문을 짚었습니다. 서류는 좋은 달의 앞 한 달에 준비해 두면 수월하죠.`,
    summary: [
      ["제안이 붙는 달", best ? best.label : "다음 흐름"],
      ["큰 결정을 미룰 달", worst ? worst.label : "다음 흐름"],
      ["내 속마음 자리", BRANCH_ANIMAL[BRANCHES.indexOf(w.dayBranchKo)] ?? w.dayBranchKo]
    ],
    closing: careerClosing(best, worst)
  };
}
const WEALTH_TIER_TITLE = { inflow: "수입이 들어오는 달", contract: "계약·문서를 볼 달", leak: "새는 달, 큰 결제 금지", share: "사람과 돈이 얽히는 달", hold: "지키는 달" };
const KO_MONTH_SPAN = { 1: "한 달", 2: "두 달", 3: "세 달", 4: "네 달", 5: "다섯 달", 6: "여섯 달", 7: "일곱 달", 8: "여덟 달", 9: "아홉 달", 10: "열 달", 11: "열한 달", 12: "열두 달" };
const WEALTH_TIER_LINES = {
  inflow: [
    "돈이 들어오는 길이 열리는 달이라, 미뤄 둔 청구와 정산, 부수입을 이 달에 챙기면 실제로 손에 들어옵니다.",
    "들어오는 물이 있는 달입니다. 매출과 급여, 정산 확인에 좋고, 받을 돈은 이 달 안에 정리해 두십시오.",
    "돈이 들어오는 길이 열리는 달이라, 새로 시작한 일의 첫 수입이 이 달에 붙는 경우가 많죠.",
    "들어올 돈이 보이는 달입니다. 받을 것을 다음 달로 미루지 말고 이 달에 확인해 두십시오."
  ],
  contract: [
    "문서가 힘을 받는 달이라 계약서와 약관이 눈에 잘 들어옵니다. 애매했던 조항은 이 달에 서면으로 확정해 두십시오.",
    "재물의 규칙을 정하기 좋은 달입니다. 고정비와 구독을 하나씩 정리하고, 큰 계약은 검토까지만 해 두면 무리가 없죠.",
    "숫자와 조건이 또렷해지는 달이라, 미뤄 둔 갱신이나 재계약을 이 달에 꺼내기 좋습니다.",
    "문서로 남기는 일이 잘 풀리는 달입니다. 말로만 정해 둔 돈 약속이 있다면 이 달에 글로 남기십시오."
  ],
  leak: [
    "지출이 새기 쉬운 달이라 큰 결제와 보증은 다음 달로 넘기십시오.",
    "감정이 올라온 날의 결제가 오래 남는 달입니다. 장바구니에 담아 두고 하루만 재우면 절반은 걸러지죠.",
    "돈이 조용히 빠져나가는 달이라, 정기 결제 목록을 한 번 훑어보면 새는 곳이 보입니다.",
    "새는 달입니다. 큰 지출은 하루 미루고, 작은 지출은 미리 정해 둔 한도 안에서만 쓰십시오."
  ],
  share: [
    "사람 때문에 돈이 나가는 달이라, 대여와 보증, 동업은 문서로 남기십시오.",
    "모임과 경조사로 지출이 몰리는 달입니다. 쓸 돈을 미리 정해 두면 마음도 지갑도 편하죠.",
    "정이 돈으로 바뀌기 쉬운 달이라, 빌려준 돈은 잊지 않게 따로 적어 두십시오.",
    "사람과 돈이 얽히는 달입니다. 함께 쓰는 돈이 얼마까지인지 먼저 말해 두면 서운할 일이 줄어들죠."
  ],
  hold: [
    "크게 들어오지도 나가지도 않는 달이라 저축과 자동이체를 점검하기 좋습니다.",
    "조용한 달입니다. 투자보다 현금 흐름을 정리하고, 다음 달 쓸 돈을 미리 떼어 두십시오.",
    "잔잔한 달이라 돈의 구조를 다듬기에 알맞습니다. 통장 역할만 정리해도 한 달이 편해지죠.",
    "큰 변화가 없는 달이라, 미뤄 둔 정기 점검을 해 두면 다음 달이 수월합니다."
  ]
};
export function wealthMonths(c) {
  const w = monthWindow(c, 0, 6);
  const tierUse = {};
  const months = w.months.map((m) => {
    const p = ["정재", "편재"].includes(m.sipsung);
    const y = ["비견", "겁재"].includes(m.sipsung);
    const tier = p ? "inflow" : m.sipsung === "상관" || m.hard ? "leak" : m.sipsung === "정관" ? "contract" : y ? "share" : "hold";
    const shortLabel = m.label.replace(/^20/, "");
    const lines = WEALTH_TIER_LINES[tier];
    const turned = tierUse[tier] ?? 0;
    tierUse[tier] = turned + 1;
    return { ...m, tier, title: WEALTH_TIER_TITLE[tier], text: `${shortLabel} · ${lines[turned % lines.length]}` };
  });
  const futurePool = months.filter((m) => m.phase !== "past");
  const best = pickTier(["inflow", "contract", "hold", "share", "leak"], futurePool, months);
  const worst = pickTier(["leak", "share", "hold", "contract", "inflow"], futurePool.filter((m) => m.tier !== "inflow"), months);
  return {
    ...w,
    months,
    best,
    worst,
    heading: "달마다의 돈",
    intro: `오늘 ${w.basis.label.replace(/^20/, "")}을 기준으로 이번 달부터 ${KO_MONTH_SPAN[w.count] ?? `${w.count}개월`}치 돈 흐름을 짚어 봤습니다. 달마다 들어오는 돈과 새는 돈을 갈라 두었으니, 큰 결제는 돈이 들어오는 달로, 계약 검토는 문서의 달로 옮기면 손해가 줄어들죠.`,
    summary: [
      ["돈이 들어오는 달", best ? `${best.label}(${best.ko}월)` : "—"],
      ["큰 결제를 피할 달", worst ? `${worst.label}(${worst.ko}월)` : "—"],
      ["내 속마음 자리", BRANCH_ANIMAL[BRANCHES.indexOf(w.dayBranchKo)] ?? w.dayBranchKo]
    ],
    closing: wealthClosing(best, worst)
  };
}
function spouseStars(gender) {
  return gender === "male" ? ["정재", "편재"] : ["정관", "편관"];
}
const LOVE_TIER = {
  open: { title: "인연의 문이 열리는 달", tone: "open" },
  mixed: { title: "인연이 오지만 흔들리는 달", tone: "mixed" },
  shake: { title: "관계가 흔들리며 자리를 바꾸는 달", tone: "hard" },
  rival: { title: "사람은 많지만 겹치는 달", tone: "hard" },
  guard: { title: "말과 비교가 마음을 긁는 달", tone: "hard" },
  link: { title: "묵은 인연이 다시 이어지는 달", tone: "soft" },
  quiet: { title: "마음이 안으로 향하는 달", tone: "calm" },
  warm: { title: "편안한 자리에서 스며드는 달", tone: "soft" },
  real: { title: "현실이 사람을 데려오는 달", tone: "plain" },
  daily: { title: "조용히 흐르는 달", tone: "plain" }
};
const LOVE_TIER_LINES = {
  open: ["새로운 만남이 생기거나 마음에 두던 사람과 대화가 한 칸 가까워지는 달이라, 이 달의 약속은 미루지 않는 편이 좋습니다. 문이 열리는 달인 셈이죠.", "먼저 말을 거는 쪽이 이깁니다. 소개나 모임에서 눈에 들어온 사람에게 이 달 안에 인사하시면 좋습니다."],
  mixed: ["새 사람이 들어오는 문은 열립니다. 그런데 말이 세지면 그 인연도 흔들립니다. 고백은 이 달 끝으로 미루고 대화부터 쌓으시면 좋습니다.", "끌림은 분명한데 확인하려 들면 어긋납니다. 상대의 말보다 행동을 보고, 판단은 다음 달로 넘기시면 좋습니다."],
  shake: ["연락이 뜸해지고 사소한 말에 다투기 쉽습니다. 이 달의 이별 통보는 후회로 돌아오니 하루만 미루는 편이 좋습니다. 연락이 뜸해지는 달일수록, 결정은 하루 뒤로 미루는 게 오래 가는 비결이거든요.", "오해가 생기면 그 자리에서 풀지 말고 하루 뒤에 만나 이야기하시면 좋습니다. 감정이 올라온 밤의 메시지는 보내지 않으시는 편이 좋습니다."],
  rival: ["소개 자리마다 비슷한 사람이 겹쳐 마음이 갈립니다. 마음에 드는 사람이 생기면 친한 사람에게 먼저 말해 두시면 좋습니다.", "친구와 같은 사람을 마음에 두기 쉬운 달입니다. 비교보다 내가 편한 사람을 고르시면 좋습니다."],
  guard: ["답을 재촉하거나 상대를 고치려 하면 관계가 식습니다. 마음을 정리하기보다 말을 고르는 달로 쓰는 편이 좋습니다. 답을 재촉하면 관계가 식는 달이니까요.", "농담이 지적이 되기 쉬운 달입니다. 말하기 전에 한 번 더 생각하고, 잘한 점을 먼저 말하시면 좋습니다."],
  link: ["오래 끊겼던 연락이 닿거나, 아는 사람의 소개로 만남이 이뤄집니다. 먼저 안부를 물어보시면 좋습니다.", "잊고 있던 사람이 떠오르는 달인데, 그 이름이 떠오르면 그때 연락해 보시면 좋습니다. 답이 오는 편이거든요."],
  quiet: ["혼자 정리하는 시간이 필요한 달입니다. 마음까지 닫지는 않는 편이 좋습니다. 다음 인연은 열린 문으로 들어오는 셈이죠.", "생각이 많아지는 달이라 혼자 결론을 내리기 쉽습니다. 마음이 정리되면 그때 밖으로 나오시면 좋습니다."],
  warm: ["모임과 취미, 동호회 같은 편한 자리에서 대화가 이어집니다. 설렘보다 편안함을 기준으로 보시면 좋습니다.", "웃는 얼굴이 그대로 매력이 되는 달입니다. 소개받은 자리에서 한 번 더 만나 보시면 좋습니다."],
  real: ["일과 거래, 약속으로 만나는 사람 중에 오래 갈 인연이 섞여 있습니다. 첫인상보다 약속을 지키는지 보시면 좋습니다.", "생활 반경이 넓어지는 달이라 자연스러운 만남이 생깁니다. 소개보다 함께 하는 일에서 인연을 찾으시면 좋습니다."],
  daily: ["크게 오르내리지 않는 달이라, 운이 사람을 데려다주지는 않습니다. 내가 나가 있는 자리에서 인연이 시작되거든요.", "조용한 달입니다. 미뤄 둔 연락을 정리하고, 다음 달에 만날 사람을 미리 정해 두시면 좋습니다."]
};
function loveTierOf(sipsung, relation, isSpouse) {
  const hard = relation != null && HARD_RELS.includes(relation);
  const soft = relation != null && SOFT_RELS.includes(relation);
  if (isSpouse)
    return hard ? "mixed" : "open";
  if (hard)
    return "shake";
  if (sipsung === "겁재")
    return "rival";
  if (sipsung === "상관")
    return "guard";
  if (soft)
    return "link";
  if (sipsung === "정인" || sipsung === "편인")
    return "quiet";
  if (sipsung === "식신" || sipsung === "비견")
    return "warm";
  if (sipsung === "정재" || sipsung === "편재")
    return "real";
  return "daily";
}
export function loveMonths(c) {
  const stars = spouseStars(c.input.gender);
  const w = monthWindow(c);
  const months = w.months.map((m, idx) => {
    const isSpouse = stars.includes(m.sipsung);
    const tier = loveTierOf(m.sipsung, m.relation, isSpouse);
    const head = isSpouse ? `${m.ohaengPair} 기운 위로 인연의 별이 들어오는 달.` : pairHead(m.ohaengPair, m.ohaengList, c);
    const meta = LOVE_TIER[tier];
    return {
      ...m,
      isSpouseStar: isSpouse,
      tier,
      title: meta.title,
      tone: meta.tone,
      text: monthText(m, head, LOVE_TIER_LINES[tier][idx % LOVE_TIER_LINES[tier].length]),
      short: `${m.label}(${m.ko}월) — ${meta.title}`
    };
  });
  const bestOrder = ["open", "mixed", "link", "warm", "real", "daily", "quiet", "guard", "rival", "shake"];
  const worstOrder = ["shake", "guard", "rival", "mixed", "quiet"];
  const pickFrom = (order, pool) => {
    for (const t of order) {
      const f = pool.find((m) => m.tier === t);
      if (f)
        return f;
    }
    return null;
  };
  const futurePool = months.filter((m) => m.phase !== "past");
  const best = pickFrom(bestOrder, futurePool) ?? pickFrom(bestOrder, months);
  const worst = pickFrom(worstOrder, futurePool.filter((m) => m.tier !== "open" && m.tier !== "mixed")) ?? pickFrom(worstOrder, futurePool) ?? pickFrom(worstOrder, months);
  const worstHard = worst ? ["hard", "mixed"].includes(worst.tone) : false;
  return {
    ...w,
    months,
    best,
    worst,
    worstLabel: worstHard ? "말을 고를 달" : "힘을 빼야 할 달",
    worstAdvice: worstHard ? "말을 고르는 편이 좋습니다" : "무리하지 않으시는 편이 좋습니다",
    spouseStars: stars,
    openMonths: months.filter((m) => m.tier === "open" || m.tier === "mixed")
  };
}
export function loveSummaryLine(w) {
  const open = w.openMonths.filter((m) => m.tier === "open");
  const a = `${w.basis.label} 기준 ${w.fromLabel}부터 ${w.toLabel}까지 열 달을 보면,`;
  const i = open.length ? `${open.map((m) => m.label).join(", ")}에 인연의 별이 또렷해지는 달이 있습니다.` : "인연의 별이 또렷해지는 달은 보이지 않습니다.";
  const s = w.best ? ` 가장 문이 열린 달은 ${w.best.label}(${w.best.ko}월)이고,` : "";
  const r = w.worst ? `${w.worst.label}(${w.worst.ko}월)은 ${w.worst.title}이라 ${w.worstAdvice}.` : "";
  return `${a} ${i}${s} ${r}`.replace(/\s+/g, " ").trim();
}
const GR_SOFT = { 정인: "툭 치면 답이 오는 달", 편인: "한밤중에 생각나는 달", 식신: "밥 한 끼로 말 트는 달" };
const GR_SHARP = { 상관: "말이 칼이 되는 달", 겁재: "자존심이 먼저 나서는 달", 편관: "재촉하면 멀어지는 달" };
const GR_PLAIN = { 비견: "내가 먼저 정리하는 달", 정관: "용건으로 만나는 달", 편재: "바깥일로 마주치는 달", 정재: "생활 접점에서 스치는 달" };
const GR_REL = { 육합: "손잡으면 풀리는 달", 삼합: "같은 방향을 보는 달", 충: "만나면 또 부딪히는 달", 형: "같은 말로 또 다투는 달", 파: "약속이 어긋나는 달", 원진: "이유 없이 서운한 달" };
export function reunionMindLine(m, c) {
  const t = m.sipsung;
  if (GR_SOFT[t] || GR_SHARP[t])
    return GR_SOFT[t] ?? GR_SHARP[t];
  const rel = branchRelName(m.branch, c.dayBranch);
  if (rel && GR_REL[rel])
    return GR_REL[rel];
  return GR_PLAIN[t] ?? "조용히 지나가는 달";
}
export function monthAppendix(w, opts = {}) {
  const upcoming = w.months.filter((m) => m.phase !== "past");
  const shown = upcoming.length ? upcoming : w.months;
  const shortLabel = (label) => opts.shortDateLabels ? label.replace(/^20/, "") : label;
  return [
    ...opts.hideSub ? [] : [{ type: "sub", text: `${shortLabel(shown[0].label)} – ${shortLabel(shown[shown.length - 1].label)}. ${w.heading}` }],
    { type: "p", text: w.intro },
    ...opts.hideSummary ? [] : w.summary.map(([label, value]) => ({ type: "kv", label, value })),
    { type: "li", items: shown.map((m) => m.text) },
    { type: "p", text: w.closing }
  ];
}
const NAPEUM_EL = [
  "금",
  "금",
  "화",
  "화",
  "목",
  "목",
  "토",
  "토",
  "금",
  "금",
  "화",
  "화",
  "수",
  "수",
  "토",
  "토",
  "금",
  "금",
  "목",
  "목",
  "수",
  "수",
  "토",
  "토",
  "화",
  "화",
  "목",
  "목",
  "수",
  "수",
  "금",
  "금",
  "화",
  "화",
  "목",
  "목",
  "토",
  "토",
  "금",
  "금",
  "화",
  "화",
  "수",
  "수",
  "토",
  "토",
  "금",
  "금",
  "목",
  "목",
  "수",
  "수",
  "토",
  "토",
  "화",
  "화",
  "목",
  "목",
  "수",
  "수"
];
const NAPEUM_NAME = [
  "해중금",
  "해중금",
  "노중화",
  "노중화",
  "대림목",
  "대림목",
  "노방토",
  "노방토",
  "검봉금",
  "검봉금",
  "산두화",
  "산두화",
  "간하수",
  "간하수",
  "성두토",
  "성두토",
  "백랍금",
  "백랍금",
  "양류목",
  "양류목",
  "천중수",
  "천중수",
  "옥상토",
  "옥상토",
  "벽력화",
  "벽력화",
  "송백목",
  "송백목",
  "장류수",
  "장류수",
  "사중금",
  "사중금",
  "산하화",
  "산하화",
  "평지목",
  "평지목",
  "벽상토",
  "벽상토",
  "금박금",
  "금박금",
  "복등화",
  "복등화",
  "천하수",
  "천하수",
  "대역토",
  "대역토",
  "채천금",
  "채천금",
  "상자목",
  "상자목",
  "대계수",
  "대계수",
  "사중토",
  "사중토",
  "천상화",
  "천상화",
  "석류목",
  "석류목",
  "대해수",
  "대해수"
];
const GUK_NAME = { 2: "물 기운", 3: "나무 기운", 4: "쇠 기운", 5: "흙 기운", 6: "불 기운" };
const GUK_HAN = { 2: "水二局", 3: "木三局", 4: "金四局", 5: "土五局", 6: "火六局" };
const GUK_NUM = { 수: 2, 목: 3, 금: 4, 토: 5, 화: 6 };
const PALACE_NAMES = ["명궁", "형제궁", "부처궁", "자녀궁", "재백궁", "질액궁", "천이궁", "노복궁", "관록궁", "전택궁", "복덕궁", "부모궁"];
const MYEONGJU = ["탐랑", "거문", "녹존", "문곡", "염정", "무곡", "파군", "무곡", "염정", "문곡", "녹존", "거문"];
const SINJU = ["화성", "천상", "천량", "천동", "문창", "천기", "화성", "천상", "천량", "천동", "문창", "천기"];
const SAHUA_STARS = {
  갑: ["염정", "파군", "무곡", "태양"],
  을: ["천기", "천량", "자미", "태음"],
  병: ["천동", "천기", "문창", "염정"],
  정: ["태음", "천동", "천기", "거문"],
  무: ["탐랑", "태음", "우필", "천기"],
  기: ["무곡", "탐랑", "천량", "문곡"],
  경: ["태양", "무곡", "태음", "천동"],
  신: ["거문", "태양", "문곡", "문창"],
  임: ["천량", "자미", "좌보", "무곡"],
  계: ["파군", "거문", "태음", "탐랑"]
};
const SAHUA_TYPES = ["록", "권", "과", "기"];
const KUI_BY_STEM = [1, 0, 11, 11, 1, 0, 1, 6, 3, 3];
const YUE_BY_STEM = [7, 8, 9, 9, 7, 8, 7, 2, 5, 5];
const NOK_BY_STEM = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
function sixtyIndex(stem, branch) {
  for (let t = 0;t < 60; t++)
    if (t % 10 === stem && t % 12 === branch)
      return t;
  return 0;
}
function palaceStem(yearStem, branch) {
  const t = ((branch - 2) % 12 + 12) % 12;
  return ([2, 4, 6, 8, 0][yearStem % 5] + t) % 10;
}
function ziweiBranch(guk, lunarDay) {
  const q = Math.ceil(lunarDay / guk);
  const rest = (guk - lunarDay % guk) % guk;
  let i = (2 + (q - 1)) % 12;
  if (rest > 0)
    i = ((i + (rest % 2 === 0 ? rest : -rest)) % 12 + 12) % 12;
  return i;
}
export function computeWebJami(chart, birth) {
  if (birth.timeUnknown || !chart.pillars.hour)
    return null;
  const basis = jamiBirthBasis(birth);
  const lunar = basis.lunar;
  if (!lunar)
    return null;
  const hourIndex = chart.pillars.hour.branch;
  const yearStem = chart.pillars.year.stem;
  const myeong = ((2 + basis.monthStep - hourIndex) % 12 + 12) % 12;
  const sin = ((2 + basis.monthStep + hourIndex) % 12 + 12) % 12;
  const mStem = palaceStem(yearStem, myeong);
  const idx60 = sixtyIndex(mStem, myeong);
  const naeumEl = NAPEUM_EL[idx60];
  const guk = GUK_NUM[naeumEl];
  const ziwei = ziweiBranch(guk, lunar.d);
  const stars = new Map;
  const put = (name, branch, group = "main") => {
    const b = (branch % 12 + 12) % 12;
    const arr = stars.get(b) ?? [];
    arr.push({ name, group });
    stars.set(b, arr);
  };
  put("자미", ziwei);
  put("천기", ziwei - 1);
  put("태양", ziwei - 3);
  put("무곡", ziwei - 4);
  put("천동", ziwei - 5);
  put("염정", ziwei - 8);
  const cheonbu = ((4 - ziwei) % 12 + 12) % 12;
  put("천부", cheonbu);
  put("태음", cheonbu + 1);
  put("탐랑", cheonbu + 2);
  put("거문", cheonbu + 3);
  put("천상", cheonbu + 4);
  put("천량", cheonbu + 5);
  put("칠살", cheonbu + 6);
  put("파군", cheonbu + 10);
  put("문창", 10 - hourIndex, "lucky");
  put("문곡", 4 + hourIndex, "lucky");
  put("좌보", 4 + basis.monthStep, "lucky");
  put("우필", 10 - basis.monthStep, "lucky");
  put("천괴", KUI_BY_STEM[yearStem], "lucky");
  put("천월", YUE_BY_STEM[yearStem], "lucky");
  const nok = NOK_BY_STEM[yearStem];
  put("녹존", nok, "lucky");
  put("천양", nok + 1, "sha");
  put("타라", nok - 1, "sha");
  const sahuaList = (SAHUA_STARS[STEMS[yearStem]] ?? []).map((star, i) => ({ type: SAHUA_TYPES[i], star })).filter((v) => v.star);
  const sahuaMap = {};
  for (const v of sahuaList)
    sahuaMap[v.star] = v.type;
  const palaces = PALACE_NAMES.map((name, e2i) => {
    const branch = ((myeong - e2i) % 12 + 12) % 12;
    const here = stars.get(branch) ?? [];
    const main = here.filter((j) => j.group === "main").map((j) => j.name);
    const lucky = here.filter((j) => j.group === "lucky").map((j) => j.name);
    const sha = here.filter((j) => j.group === "sha").map((j) => j.name);
    const opp = stars.get((branch + 6) % 12) ?? [];
    const borrowed = main.length === 0 ? opp.filter((j) => j.group === "main").map((j) => j.name) : [];
    return {
      name,
      branch,
      branchKo: BRANCHES[branch],
      branchHan: BRANCH_HAN[branch],
      stem: palaceStem(yearStem, branch),
      main,
      lucky,
      sha,
      empty: main.length === 0,
      borrowed,
      sahua: [...main, ...lucky, ...sha].filter((j) => sahuaMap[j]).map((j) => ({ star: j, type: sahuaMap[j] })),
      isMyeong: branch === myeong,
      isSin: branch === sin
    };
  });
  const find = (name) => palaces.find((p) => p.name === name) ?? palaces[0];
  const yearBranchIdx = ((basis.lunarYear - 1984) % 12 + 12) % 12;
  return {
    myeong,
    sin,
    myeongBranch: BRANCHES[myeong],
    sinBranch: BRANCHES[sin],
    myeongPalace: find("명궁"),
    bucheoPalace: find("부처궁"),
    jaebaekPalace: find("재백궁"),
    gwanrokPalace: find("관록궁"),
    bokdeokPalace: find("복덕궁"),
    guk,
    gukName: GUK_NAME[guk],
    gukHan: GUK_HAN[guk],
    myeongju: MYEONGJU[myeong],
    sinju: SINJU[yearBranchIdx],
    yearGanji: `${STEMS[chart.pillars.year.stem]}${BRANCHES[chart.pillars.year.branch]}`,
    myeongGanji: `${STEMS[mStem]}${BRANCHES[myeong]}`,
    myeongGanjiHan: `${STEM_HAN[mStem]}${BRANCH_HAN[myeong]}`,
    ziweiBranch: BRANCHES[ziwei],
    naeum: naeumEl,
    naeumName: NAPEUM_NAME[idx60],
    palaces,
    sahuaMap
  };
}
export const DAY_MASTER = {
  갑: {
    keyword: "곧게 자라는 큰 나무",
    charm: "한번 마음먹으면 끝까지 가는 단단함이, 곁 사람을 안심시킵니다.",
    personality: [
      "갑목은 겨울을 이기고 제일 먼저 하늘로 뻗는 나무라서, 눈앞의 이익보다 “이게 오래 갈 일인가”를 먼저 따집니다. 아니면 손해를 보더라도 손을 떼는 편입니다.",
      "할 말은 정면으로 하는 편이라 가끔 오해를 사기도 하지만, 뒤에서 다르게 말하지는 않으니 사람들은 그 한결같음에 결국 기대게 됩니다.",
      "뿌리보다 줄기가 먼저 자라다 보니 혼자 다 짊어지려 하는 것이 습관이 되었습니다. 도움을 청하는 연습이, 그래서 숙제입니다."
    ],
    money: [
      "돈은 크게 한 번에 벌기보다 오래 쌓는 쪽으로 열려 있습니다. 처음에는 느리게 보이지만, 10년 뒤에는 곡선이 가팔라지는 편입니다.",
      "씀씀이가 사람에게 향하는 편인데, “내 돈은 씨앗”이라는 감각만 잡아 두면 재물은 새지 않습니다."
    ],
    job: [
      "기획·설계·교육·브랜딩처럼 처음부터 끝까지 심는 일이 잘 맞고, 혼자 판을 그리는 일도 잘 맞습니다.",
      "남이 만든 판에 끼어 눈치 보는 자리는 오래 못 가는 편입니다. 내 이름이 걸린 일에서 힘이 납니다."
    ],
    love: [
      "먼저 고백하는 쪽인데, 서운할 때는 참지 말고 말해 보는 편이 좋습니다. 말해야 마음이 식지 않습니다.",
      "필요한 사람은 말을 예쁘게 받아 주는 사람이 아니라, 말하지 않아도 “지금 서운하지?” 하고 먼저 물어봐 주는 사람입니다."
    ],
    shadow: "혼자 다 하려다 보면 몸과 마음이 건조해지기 쉬우니, 물과 사람을 함께 채워 주시는 편이 좋습니다.",
    need: "수 — 쉬는 시간, 물, 밤의 대화"
  },
  을: {
    keyword: "바람을 타고 오르는 덩굴",
    charm: "어디서든 살아남는 유연함 덕분에, 곁 사람이 편안함을 느낍니다.",
    personality: [
      "을목은 큰 나무에 기대어도 담벼락에 붙어도 끝내 꽃을 피우는데, 그 힘은 꺾이지 않는 방식에 있습니다. 정면으로 부딪히지 않고 돌아가서 이기는 편입니다.",
      "사람의 기분을 먼저 읽고 말을 맞추다 보니 모임에 없으면 안 되는 사람이 되는데, 정작 자기 속은 잘 말하지 않는 편입니다.",
      "결정을 미루는 습관만 줄이면 좋은데, 그 망설임은 신중함이 아니라 “상처받기 싫어서”인 경우가 많습니다."
    ],
    money: [
      "작은 돈이 여러 갈래로 들어오는 편이라, 한 곳에 크게 걸기보다 작은 물길 여러 개를 만드는 쪽이 잘 맞습니다.",
      "받는 것보다 주는 것이 편한데, 그래서 값어치를 매기는 연습이 필요합니다. 공짜로 베푼 시간이 내 몸값을 깎습니다."
    ],
    job: [
      "조율·실무·서비스·기획 보조처럼 사람 사이를 잇는 일에서 강합니다.",
      "혼자 큰 이름을 걸고 서는 자리보다, 좋은 팀과 판 안에서 실력을 쌓을 때 두 배로 커지는 편입니다."
    ],
    love: [
      "상대 기분을 먼저 맞추다가 내가 원하는 것을 잃어버리기 쉬우니, “나는 이게 좋아”라는 말은 아끼지 않는 편이 좋습니다. 원하는 걸 말하지 않으면, 상대는 알 길이 없습니다.",
      "한번 정이 들면 쉽게 못 끊어서 애매한 관계에 오래 머무르게 되는데, 그 애매함이 당신을 소모시킵니다."
    ],
    shadow: "맞춰 주다 지치면 어느 날 갑자기 사라져 버리는데, 그것이 관계를 끝내는 방식이 되곤 합니다.",
    need: "목 — 새로 시작하는 작은 취미, 나만의 자리"
  },
  병: {
    keyword: "한낮의 태양",
    charm: "어두운 자리도 밝히는 사람이라, 당신이 들어오면 공기의 온도까지 올라갑니다.",
    personality: [
      "병화는 가리는 것 없이 비추는 태양이라 생각을 오래 숨기지 못합니다. 좋으면 좋다고 말하니까, 사람들이 믿게 되는 것입니다.",
      "시작이 빠르고 열정이 큰데, 대신 불꽃이 꺼지는 것도 빨라서 꾸준함이 진짜 무기가 됩니다.",
      "인정받고 싶은 마음이 큰데, 그 마음이 당신을 밝게 만들기도 하지만 칭찬에 목말라 무리한 약속을 하게 만들기도 합니다."
    ],
    money: [
      "돈이 들어오는 만큼 밝게 나가는 편인데, 씀씀이가 큰 것이 문제가 아니라 새는 곳을 정하지 않은 것이 문제입니다.",
      "사람에게 쓰는 돈은 복이 되는데 체면에 쓰는 돈은 연기처럼 사라지니, 이 둘만 구분해도 재물이 남습니다."
    ],
    job: [
      "영업·방송·콘텐츠·강의처럼 사람 앞에 서서 열을 전하는 일이 잘 맞습니다.",
      "혼자 조용히 파고드는 일은 답답한 편이라, 무대가 있고 반응이 바로 오는 일을 하는 쪽이 훨씬 편합니다."
    ],
    love: [
      "표현이 과감하고 고백도 빠른데, 상대의 속도에 한 번만 맞춰 보면 서운함이 훨씬 줄어듭니다.",
      "필요한 것은 박수만 쳐 주는 사람이 아니라, 지칠 때 조명을 잠깐 꺼 줄 수 있는 사람입니다."
    ],
    shadow: "감정이 식으면 갑자기 차가워지는데, 그 온도차가 상대에게 상처로 남습니다.",
    need: "수 — 조용한 밤, 혼자 있는 시간"
  },
  정: {
    keyword: "어둠을 견디는 촛불",
    charm: "한 사람에게 깊게 빛나는 집중력이, 관계를 데웁니다.",
    personality: [
      "정화는 어둠 속에서도 꺼지지 않는 촛불이라 조용하지만 온도가 높고, 좋아하는 것에는 누구보다 진심입니다.",
      "섬세하고 관찰이 깊어서 상대가 말하지 않은 것도 눈치로 알아채는데, 그 능력이 다정하게도 예민하게도 만듭니다.",
      "생각이 많아 밤에 혼자 정리하는 시간이 필요한데, 그 시간을 빼앗기면 쉽게 지치는 편입니다."
    ],
    money: [
      "작게 시작해 꾸준히 모으는 편인데, 정화는 쌓는 재물에 강해서 적립·구독·소액투자처럼 반복되는 구조가 잘 맞습니다.",
      "좋아하는 사람과 물건 앞에서 지갑이 열리는 것은 약점이 아니라 취향이니, 예산 안에서만 즐기시면 됩니다."
    ],
    job: [
      "전문직·디자인·의료·연구처럼 디테일이 실력이 되는 일이 잘 맞습니다.",
      "사람을 깊게 상대하는 일도 잘 맞는데, 상담·기획·큐레이션 같은 일이 그렇습니다."
    ],
    love: [
      "한 사람에게 깊게 빠지는 편인데, 시작은 느리지만 시작하면 오래갑니다.",
      "질투와 집착으로 번지는 순간이 있는데, 그것은 사랑이 아니라 “나를 덜 사랑하면 어쩌지” 하는 두려움입니다."
    ],
    shadow: "혼자 상상하며 상처받기 쉬우니, 확인하지 않은 것을 사실처럼 믿지 않는 편이 좋습니다.",
    need: "목 — 바깥 활동, 햇빛 아래 산책"
  },
  무: {
    keyword: "움직이지 않는 산",
    charm: "흔들리지 않는 사람이라, 당신이 버티는 동안 옆 사람이 자랍니다.",
    personality: [
      "무토는 쉽게 움직이지 않는 산이라 말도 행동도 느린 편인데, 대신 한번 마음을 정하면 배신하지 않습니다.",
      "사람들이 당신에게 기대는 것이 익숙해서인지, 힘들다는 말을 잘 못 하는 편입니다.",
      "변화가 두려워 이미 끝난 판에 오래 머무르게 되는데, 그 인내가 미덕일 때와 미련일 때를 구분해 보시는 편이 좋습니다."
    ],
    money: [
      "재물은 부동산·저축·실물처럼 만져지는 것으로 모이는 편이라, 화려한 수익보다 안전한 축적이 잘 맞습니다.",
      "보증이나 말뿐인 약속에는 돈을 걸지 않는 편이 좋습니다. 신용은 당신이 지키는 것입니다."
    ],
    job: [
      "관리·운영·부동산·건설·공공처럼 오래 쌓여야 빛나는 일이 잘 맞습니다.",
      "빨리 바뀌는 판보다 구조가 잡힌 판에서 힘을 내는 편입니다."
    ],
    love: [
      "사랑은 행동으로 보여 주는 편인데, 그래도 한 달에 한 번은 말로 전해 보시는 편이 좋습니다. 그 한마디가 오래갑니다.",
      "무뚝뚝함이 매력이긴 한데 무관심과 구분이 안 될 때가 있으니, 그 경계는 스스로 관리해 주시는 편이 좋습니다."
    ],
    shadow: "괜찮은 척하다가 어느 날 몸이 먼저 신호를 보내기도 합니다.",
    need: "목 — 새로운 시도, 가벼운 여행"
  },
  기: {
    keyword: "곡식을 키우는 밭",
    charm: "챙기는 사람이라, 곁에 있으면 생활이 조용히 정돈됩니다.",
    personality: [
      "기토는 무엇이든 받아 키우는 밭이라, 사람을 챙기고 상황을 정리하는 데 재능이 있습니다.",
      "실속을 아는 편이라 겉으로 티는 내지 않지만 손해 보는 일은 잘 안 합니다. 그 균형 감각이 오래가게 해 줍니다.",
      "서운함을 쌓아 두는 편이라 작을 때 바로 말해 보시는 편이 좋습니다. 그것이 서로 덜 서운한 길입니다."
    ],
    money: [
      "알뜰하고 현실적이라 작은 돈도 의미 있게 쓰는데, 고정비 정리와 구독 점검이 잘 맞습니다.",
      "“이 정도면 괜찮다”는 기준이 낮은 편이라 내 시간과 노동을 싸게 팔 때가 있으니, 값을 올려 보시는 편이 좋습니다."
    ],
    job: [
      "서비스·유통·회계·총무처럼 사람과 살림을 함께 관리하는 일이 잘 맞습니다.",
      "눈에 안 띄는 자리에서 판을 굴리는 편이라, 그 힘을 인정받는 자리를 고르는 편이 좋습니다."
    ],
    love: [
      "헌신적으로 챙기며 상대의 생활을 편하게 만드는 것이, 당신의 사랑 표현입니다.",
      "그러다 상대가 당신을 “편한 사람”으로만 보게 되는데, 설렘은 챙김에서 오지 않으니 가끔은 챙기지 않는 날도 만들어 보시면 좋습니다."
    ],
    shadow: "참다가 한 번에 폭발하는 편인데, 그 방식이 관계를 가장 많이 다치게 합니다.",
    need: "금 — 경계 세우기, 정리와 거절"
  },
  경: {
    keyword: "담금질을 기다리는 원석",
    charm: "결단이 빠른 사람이라, 위기에서 제일 먼저 몸이 움직입니다.",
    personality: [
      "경금은 불에 달궈져야 칼이 되는 원석이라, 시련을 겪을수록 강해집니다. 편할 때보다 어려울 때 실력이 드러나는 편입니다.",
      "직진하는 힘이 있어서 돌아가는 말보다 결론을 좋아하는데, 그 결단이 사람을 끌고 갑니다.",
      "직진이 빠른 편이라 맞는 말도 상대가 들을 준비가 되었을 때 하는 편이 좋습니다. 그래야 말에 힘이 실립니다."
    ],
    money: [
      "큰 승부에 강한 편이라 “여기까지”만 먼저 정해 두면 승률이 확 올라갑니다.",
      "실행력이 곧 재물이라, 미루는 것만 없애도 돈이 붙는 편입니다."
    ],
    job: [
      "영업·개발·스포츠·법·제조처럼 결과가 숫자로 남는 일이 잘 맞습니다.",
      "판을 새로 여는 일이나 구조를 바꾸는 일에서 강한 편입니다."
    ],
    love: [
      "직진하는 고백을 하는 편인데, 대신 표현이 짧아서 상대가 사랑받는 느낌을 못 받을 때가 있습니다.",
      "말 한마디를 아끼지 않는 편이 좋습니다. 당신의 세 글자가 상대에게는 한 계절입니다."
    ],
    shadow: "이미 식은 관계를 결단하지 못해 끌고 가는 경우가 있는데, 그것은 의리가 아니라 습관인 경우가 많습니다.",
    need: "화 — 따뜻한 말, 사람의 온기"
  },
  신: {
    keyword: "깎여야 빛나는 보석",
    charm: "취향이 분명한 사람이라, 그 기준이 공간과 사람을 세련되게 만듭니다.",
    personality: [
      "신금은 깎고 다듬어야 빛이 나는 보석이라 미감이 좋아서, 무엇이 촌스러운지 본능적으로 알아챕니다.",
      "예민한 대신 정확해서 말투와 표정에서 진심을 읽어내는데, 그 감각이 좋은 판단자로 만들어 줍니다.",
      "완벽하지 않으면 시작을 못 하는 편이라, 80%에서 일단 내놓는 연습이 필요합니다."
    ],
    money: [
      "가치 있는 것에 돈을 쓰는 편이라 싸구려 여럿보다 좋은 하나를 사는데, 그 기준이 재물에도 적용되면 자산이 됩니다.",
      "기분이 상하면 지갑이 열리는 편이라 결제 전 하루만 두는 편이 좋습니다. 다음 날에는 마음이 달라져 있습니다."
    ],
    job: [
      "디자인·뷰티·의료·감정·편집처럼 정확함이 결과인 일이 잘 맞습니다.",
      "사람을 가르치거나 다듬는 일에도 재능이 있습니다."
    ],
    love: [
      "취향이 안 맞으면 마음이 잘 안 열리는 편인데, 시작은 느리지만 한번 열리면 깊어집니다.",
      "서운함을 말로 하지 않고 표정으로만 하는 경우가 있는데, 그것은 상대에게 시험이 됩니다."
    ],
    shadow: "자기 검열이 심해서 좋은 기회를 스스로 미루는 경우가 있습니다.",
    need: "토 — 기반 다지기, 루틴"
  },
  임: {
    keyword: "넓게 흐르는 큰 물",
    charm: "큰 그림을 보는 사람이라, 함께 이야기하면 시야가 넓어집니다.",
    personality: [
      "임수는 바다로 흐르는 큰 물이라 지금의 작은 일보다 몇 수 앞을 보는데, 그 시야가 사람을 편하게 해 줍니다.",
      "겉은 유연한데 속은 단단해서, 하고 싶은 것을 정하면 조용히 다 준비해 두고 결정은 마지막에 하는 편입니다.",
      "속을 잘 안 보여 줘서 가까운 사람도 당신이 지금 어떤지 모를 때가 있습니다."
    ],
    money: [
      "돈이 여러 갈래로 흐르는 편이라, 하나에 몰빵하기보다 파이프를 여러 개 두는 방식이 잘 맞습니다.",
      "“언젠가 크게”라는 계획에 지출이 앞서기 쉬우니, 준비와 씀씀이는 오늘부터 구분해 보시는 편이 좋습니다."
    ],
    job: [
      "전략·기획·해외·무역·IT처럼 판이 큰 일이 잘 맞습니다.",
      "물이 흐르듯 사람과 정보를 잇는 일에서 강한 편입니다."
    ],
    love: [
      "자유를 중요하게 여기는 편이라, 구속받는 느낌이 들면 조용히 멀어지곤 합니다.",
      "속마음을 말하지 않으니 상대가 추측하게 되는데, 한 문장이라도 먼저 열어 주면 훨씬 편해집니다."
    ],
    shadow: "도망치는 방식이 조용해서, 상대는 끝까지 이유를 모른 채 남곤 합니다.",
    need: "토 — 약속, 루틴, 몸의 감각"
  },
  계: {
    keyword: "조용히 스며드는 이슬비",
    charm: "섬세한 감각의 사람이라, 말하지 않아도 분위기를 읽습니다.",
    personality: [
      "계수는 땅속으로 스며드는 이슬비라 조용하고 부드러운데, 한번 스며든 사람은 오래 기억합니다.",
      "직관이 좋아서 논리보다 먼저 느낌으로 답을 아는데, 그 감각을 무시하면 나중에 후회하게 됩니다.",
      "상상이 많아 혼자 관계를 만들어 두고 혼자 상처받기 쉬우니, 확인하는 습관이 약이 됩니다."
    ],
    money: [
      "작은 수입이 여러 개 있는 편이라, 부수입·콘텐츠·소액 적립이 잘 맞습니다.",
      "감정 기복이 지출로 이어지는 편이라, 기분이 가라앉을 때의 결제 습관을 점검해 보시는 편이 좋습니다."
    ],
    job: [
      "연구·상담·글쓰기·콘텐츠·교육처럼 조용히 깊어지는 일이 잘 맞습니다.",
      "사람을 관찰하고 기록하는 일에서 강점이 드러나는 편입니다."
    ],
    love: [
      "좋아하면 상대의 모든 것을 기억하는데, 그 디테일이 사랑의 증거입니다.",
      "확인 없이 혼자 결론을 내리는 편이라 먼저 물어보시는 편이 좋습니다. 그 한 번이 관계를 살립니다."
    ],
    shadow: "조용히 참다가 조용히 멀어지는 편인데, 그 침묵이 상대에게는 벽이 됩니다.",
    need: "화 — 표현, 사람들 앞에 서기"
  }
};
const SAJU_DAY_MASTER = {
  갑: {
    keyword: "곧게 자라는 큰 나무",
    charm: "한번 마음먹으면 끝까지 가는 단단함이, 곁 사람을 안심시킵니다.",
    personality: [
      "갑목은 겨울을 이기고 제일 먼저 하늘로 뻗는 나무라서, 눈앞의 이익보다 “이게 오래 갈 일인가”를 먼저 따집니다. 아니면 손해를 보더라도 손을 떼는 편입니다.",
      "할 말은 정면으로 하는 편이라 가끔 오해를 사기도 하지만, 뒤에서 다르게 말하지는 않으니 사람들은 그 한결같음에 결국 기대게 됩니다.",
      "뿌리보다 줄기가 먼저 자라다 보니 혼자 다 짊어지려 하는 것이 습관이 되었습니다. 도움을 청하는 연습이, 그래서 숙제입니다."
    ],
    money: [
      "돈은 크게 한 번에 벌기보다 오래 쌓는 쪽으로 열려 있습니다. 처음에는 느리게 보이지만, 10년 뒤에는 곡선이 가팔라지는 편입니다.",
      "씀씀이가 사람에게 향하는 편인데, “내 돈은 씨앗”이라는 감각만 잡아 두면 재물은 새지 않습니다."
    ],
    job: [
      "기획·설계·교육·브랜딩처럼 처음부터 끝까지 심는 일이 잘 맞고, 혼자 판을 그리는 일도 잘 맞습니다.",
      "남이 만든 판에 끼어 눈치 보는 자리는 오래 못 가는 편입니다. 내 이름이 걸린 일에서 힘이 납니다."
    ],
    love: [
      "먼저 고백하는 쪽인데, 서운할 때는 참지 말고 말해 보시는 편이 좋습니다. 말해야 마음이 식지 않습니다.",
      "필요한 사람은 말을 예쁘게 받아 주는 사람이 아니라, 말하지 않아도 “지금 서운하지?” 하고 먼저 물어봐 주는 사람입니다."
    ],
    shadow: "혼자 다 하려다 보면 몸과 마음이 건조해지기 쉬우니, 물과 사람을 함께 채워 주시는 편이 좋습니다.",
    need: "수 — 쉬는 시간, 물, 밤의 대화"
  },
  을: {
    keyword: "바람을 타고 오르는 덩굴",
    charm: "어디서든 살아남는 유연함 덕분에, 곁 사람이 편안함을 느낍니다.",
    personality: [
      "을목은 큰 나무에 기대어도 담벼락에 붙어도 끝내 꽃을 피우는데, 그 힘은 꺾이지 않는 방식에 있습니다. 정면으로 부딪히지 않고 돌아가서 이기는 편입니다.",
      "사람의 기분을 먼저 읽고 말을 맞추다 보니 모임에 없으면 안 되는 사람이 되는데, 정작 자기 속은 잘 말하지 않는 편입니다.",
      "결정을 미루는 습관만 줄이면 좋은데, 그 망설임은 신중함이 아니라 “상처받기 싫어서”인 경우가 많습니다."
    ],
    money: [
      "작은 돈이 여러 갈래로 들어오는 편이라, 한 곳에 크게 걸기보다 작은 물길 여러 개를 만드는 쪽이 잘 맞습니다.",
      "받는 것보다 주는 것이 편한데, 그래서 값어치를 매기는 연습이 필요합니다. 공짜로 베푼 시간이 내 몸값을 깎습니다."
    ],
    job: [
      "조율·실무·서비스·기획 보조처럼 사람 사이를 잇는 일에서 강합니다.",
      "혼자 큰 이름을 걸고 서는 자리보다, 좋은 팀과 판 안에서 실력을 쌓을 때 두 배로 커지는 편입니다."
    ],
    love: [
      "상대 기분을 먼저 맞추다가 내가 원하는 것을 잃어버리기 쉬우니, “나는 이게 좋아”라는 말은 아끼지 않는 편이 좋습니다. 원하는 걸 말하지 않으면, 상대는 알 길이 없습니다.",
      "한번 정이 들면 쉽게 못 끊어서 애매한 관계에 오래 머무르게 되는데, 그 애매함이 당신을 소모시킵니다."
    ],
    shadow: "맞춰 주다 지치면 어느 날 갑자기 사라져 버리는데, 그것이 관계를 끝내는 방식이 되곤 합니다.",
    need: "목 — 새로 시작하는 작은 취미, 나만의 자리"
  },
  병: {
    keyword: "한낮의 태양",
    charm: "어두운 자리도 밝히는 사람이라, 당신이 들어오면 공기의 온도까지 올라갑니다.",
    personality: [
      "병화는 가리는 것 없이 비추는 태양이라 생각을 오래 숨기지 못합니다. 좋으면 좋다고 말하니까, 사람들이 믿게 되는 것입니다.",
      "시작이 빠르고 열정이 큰데, 대신 불꽃이 꺼지는 것도 빨라서 꾸준함이 진짜 무기가 됩니다.",
      "인정받고 싶은 마음이 큰데, 그 마음이 당신을 밝게 만들기도 하지만 칭찬에 목말라 무리한 약속을 하게 만들기도 합니다."
    ],
    money: [
      "돈이 들어오는 만큼 밝게 나가는 편인데, 씀씀이가 큰 것이 문제가 아니라 새는 곳을 정하지 않은 것이 문제입니다.",
      "사람에게 쓰는 돈은 복이 되는데 체면에 쓰는 돈은 연기처럼 사라지니, 이 둘만 구분해도 재물이 남습니다."
    ],
    job: [
      "영업·방송·콘텐츠·강의처럼 사람 앞에 서서 열을 전하는 일이 잘 맞습니다.",
      "혼자 조용히 파고드는 일은 답답한 편이라, 무대가 있고 반응이 바로 오는 일을 하는 쪽이 훨씬 편합니다."
    ],
    love: [
      "표현이 과감하고 고백도 빠른데, 상대의 속도에 한 번만 맞춰 보면 서운함이 훨씬 줄어듭니다.",
      "필요한 것은 박수만 쳐 주는 사람이 아니라, 지칠 때 조명을 잠깐 꺼 줄 수 있는 사람입니다."
    ],
    shadow: "감정이 식으면 갑자기 차가워지는데, 그 온도차가 상대에게 상처로 남습니다.",
    need: "수 — 조용한 밤, 혼자 있는 시간"
  },
  정: {
    keyword: "어둠을 견디는 촛불",
    charm: "한 사람에게 깊게 빛나는 집중력이, 관계를 데웁니다.",
    personality: [
      "정화는 어둠 속에서도 꺼지지 않는 촛불이라 조용하지만 온도가 높고, 좋아하는 것에는 누구보다 진심입니다.",
      "섬세하고 관찰이 깊어서 상대가 말하지 않은 것도 눈치로 알아채는데, 그 능력이 다정하게도 예민하게도 만듭니다.",
      "생각이 많아 밤에 혼자 정리하는 시간이 필요한데, 그 시간을 빼앗기면 쉽게 지치는 편입니다."
    ],
    money: [
      "작게 시작해 꾸준히 모으는 편인데, 정화는 쌓는 재물에 강해서 적립·구독·소액투자처럼 반복되는 구조가 잘 맞습니다.",
      "좋아하는 사람과 물건 앞에서 지갑이 열리는 것은 약점이 아니라 취향이니, 예산 안에서만 즐기시면 됩니다."
    ],
    job: [
      "전문직·디자인·의료·연구처럼 디테일이 실력이 되는 일이 잘 맞습니다.",
      "사람을 깊게 상대하는 일도 잘 맞는데, 상담·기획·큐레이션 같은 일이 그렇습니다."
    ],
    love: [
      "한 사람에게 깊게 빠지는 편인데, 시작은 느리지만 시작하면 오래갑니다.",
      "질투와 집착으로 번지는 순간이 있는데, 그것은 사랑이 아니라 “나를 덜 사랑하면 어쩌지” 하는 두려움입니다."
    ],
    shadow: "혼자 상상하며 상처받기 쉬우니, 확인하지 않은 것을 사실처럼 믿지 않는 편이 좋습니다.",
    need: "목 — 바깥 활동, 햇빛 아래 산책"
  },
  무: {
    keyword: "움직이지 않는 산",
    charm: "흔들리지 않는 사람이라, 당신이 버티는 동안 옆 사람이 자랍니다.",
    personality: [
      "무토는 쉽게 움직이지 않는 산이라 말도 행동도 느린 편인데, 대신 한번 마음을 정하면 배신하지 않습니다.",
      "사람들이 당신에게 기대는 것이 익숙해서인지, 힘들다는 말을 잘 못 하는 편입니다.",
      "변화가 두려워 이미 끝난 판에 오래 머무르게 되는데, 그 인내가 미덕일 때와 미련일 때를 구분해 보시는 편이 좋습니다."
    ],
    money: [
      "재물은 부동산·저축·실물처럼 만져지는 것으로 모이는 편이라, 화려한 수익보다 안전한 축적이 잘 맞습니다.",
      "보증이나 말뿐인 약속에는 돈을 걸지 않는 편이 좋습니다. 신용은 당신이 지키는 것입니다."
    ],
    job: [
      "관리·운영·부동산·건설·공공처럼 오래 쌓여야 빛나는 일이 잘 맞습니다.",
      "빨리 바뀌는 판보다 구조가 잡힌 판에서 힘을 내는 편입니다."
    ],
    love: [
      "사랑은 행동으로 보여 주는 편인데, 그래도 한 달에 한 번은 말로 전해 보시는 편이 좋습니다. 그 한마디가 오래갑니다.",
      "무뚝뚝함이 매력이긴 한데 무관심과 구분이 안 될 때가 있으니, 그 경계는 스스로 관리해 주시는 편이 좋습니다."
    ],
    shadow: "괜찮은 척하다가 어느 날 몸이 먼저 신호를 보내기도 합니다.",
    need: "목 — 새로운 시도, 가벼운 여행"
  },
  기: {
    keyword: "곡식을 키우는 밭",
    charm: "챙기는 사람이라, 곁에 있으면 생활이 조용히 정돈됩니다.",
    personality: [
      "기토는 무엇이든 받아 키우는 밭이라, 사람을 챙기고 상황을 정리하는 데 재능이 있습니다.",
      "실속을 아는 편이라 겉으로 티는 내지 않지만 손해 보는 일은 잘 안 합니다. 그 균형 감각이 오래가게 해 줍니다.",
      "서운함을 쌓아 두는 편이라 작을 때 바로 말해 보시는 편이 좋습니다. 그것이 서로 덜 서운한 길입니다."
    ],
    money: [
      "알뜰하고 현실적이라 작은 돈도 의미 있게 쓰는데, 고정비 정리와 구독 점검이 잘 맞습니다.",
      "“이 정도면 괜찮다”는 기준이 낮은 편이라 내 시간과 노동을 싸게 팔 때가 있으니, 값을 올려 보시는 편이 좋습니다."
    ],
    job: [
      "서비스·유통·회계·총무처럼 사람과 살림을 함께 관리하는 일이 잘 맞습니다.",
      "눈에 안 띄는 자리에서 판을 굴리는 편이라, 그 힘을 인정받는 자리를 고르는 편이 좋습니다."
    ],
    love: [
      "헌신적으로 챙기며 상대의 생활을 편하게 만드는 것이, 당신의 사랑 표현입니다.",
      "그러다 상대가 당신을 “편한 사람”으로만 보게 되는데, 설렘은 챙김에서 오지 않으니 가끔은 챙기지 않는 날도 만들어 보시면 좋습니다."
    ],
    shadow: "참다가 한 번에 폭발하는 편인데, 그 방식이 관계를 가장 많이 다치게 합니다.",
    need: "금 — 경계 세우기, 정리와 거절"
  },
  경: {
    keyword: "담금질을 기다리는 원석",
    charm: "결단이 빠른 사람이라, 위기에서 제일 먼저 몸이 움직입니다.",
    personality: [
      "경금은 불에 달궈져야 칼이 되는 원석이라, 시련을 겪을수록 강해집니다. 편할 때보다 어려울 때 실력이 드러나는 편입니다.",
      "직진하는 힘이 있어서 돌아가는 말보다 결론을 좋아하는데, 그 결단이 사람을 끌고 갑니다.",
      "직진이 빠른 편이라 맞는 말도 상대가 들을 준비가 되었을 때 하는 편이 좋습니다. 그래야 말에 힘이 실립니다."
    ],
    money: [
      "큰 승부에 강한 편이라 “여기까지”만 먼저 정해 두면 승률이 확 올라갑니다.",
      "실행력이 곧 재물이라, 미루는 것만 없애도 돈이 붙는 편입니다."
    ],
    job: [
      "영업·개발·스포츠·법·제조처럼 결과가 숫자로 남는 일이 잘 맞습니다.",
      "판을 새로 여는 일이나 구조를 바꾸는 일에서 강한 편입니다."
    ],
    love: [
      "직진하는 고백을 하는 편인데, 대신 표현이 짧아서 상대가 사랑받는 느낌을 못 받을 때가 있습니다.",
      "말 한마디를 아끼지 않는 편이 좋죠. 당신의 세 글자가 상대에게는 한 계절입니다."
    ],
    shadow: "이미 식은 관계를 결단하지 못해 끌고 가는 경우가 있는데, 그것은 의리가 아니라 습관인 경우가 많습니다.",
    need: "화 — 따뜻한 말, 사람의 온기"
  },
  신: {
    keyword: "깎여야 빛나는 보석",
    charm: "취향이 분명한 사람이라, 그 기준이 공간과 사람을 세련되게 만듭니다.",
    personality: [
      "신금은 깎고 다듬어야 빛이 나는 보석이라 미감이 좋아서, 무엇이 촌스러운지 본능적으로 알아챕니다.",
      "예민한 대신 정확해서 말투와 표정에서 진심을 읽어내는데, 그 감각이 좋은 판단자로 만들어 줍니다.",
      "완벽하지 않으면 시작을 못 하는 편이라, 80%에서 일단 내놓는 연습이 필요합니다."
    ],
    money: [
      "가치 있는 것에 돈을 쓰는 편이라 싸구려 여럿보다 좋은 하나를 사는데, 그 기준이 재물에도 적용되면 자산이 됩니다.",
      "기분이 상하면 지갑이 열리는 편이라 결제 전 하루만 두는 편이 좋습니다. 다음 날에는 마음이 달라져 있습니다."
    ],
    job: [
      "디자인·뷰티·의료·감정·편집처럼 정확함이 결과인 일이 잘 맞습니다.",
      "사람을 가르치거나 다듬는 일에도 재능이 있습니다."
    ],
    love: [
      "취향이 안 맞으면 마음이 잘 안 열리는 편인데, 시작은 느리지만 한번 열리면 깊어집니다.",
      "서운함을 말로 하지 않고 표정으로만 하는 경우가 있는데, 그것은 상대에게 시험이 됩니다."
    ],
    shadow: "자기 검열이 심해서 좋은 기회를 스스로 미루는 경우가 있습니다.",
    need: "토 — 기반 다지기, 루틴"
  },
  임: {
    keyword: "넓게 흐르는 큰 물",
    charm: "큰 그림을 보는 사람이라, 함께 이야기하면 시야가 넓어집니다.",
    personality: [
      "임수는 바다로 흐르는 큰 물이라 지금의 작은 일보다 몇 수 앞을 보는데, 그 시야가 사람을 편하게 해 줍니다.",
      "겉은 유연한데 속은 단단해서, 하고 싶은 것을 정하면 조용히 다 준비해 두고 결정은 마지막에 하는 편입니다.",
      "속을 잘 안 보여 줘서 가까운 사람도 당신이 지금 어떤지 모를 때가 있습니다."
    ],
    money: [
      "돈이 여러 갈래로 흐르는 편이라, 하나에 몰빵하기보다 파이프를 여러 개 두는 방식이 잘 맞습니다.",
      "“언젠가 크게”라는 계획에 지출이 앞서기 쉬우니, 준비와 씀씀이는 오늘부터 구분해 보시는 편이 좋습니다."
    ],
    job: [
      "전략·기획·해외·무역·IT처럼 판이 큰 일이 잘 맞습니다.",
      "물이 흐르듯 사람과 정보를 잇는 일에서 강한 편입니다."
    ],
    love: [
      "자유를 중요하게 여기는 편이라, 구속받는 느낌이 들면 조용히 멀어지곤 합니다.",
      "속마음을 말하지 않으니 상대가 추측하게 되는데, 한 문장이라도 먼저 열어 주면 훨씬 편해집니다."
    ],
    shadow: "도망치는 방식이 조용해서, 상대는 끝까지 이유를 모른 채 남곤 합니다.",
    need: "토 — 약속, 루틴, 몸의 감각"
  },
  계: {
    keyword: "조용히 스며드는 이슬비",
    charm: "섬세한 감각의 사람이라, 말하지 않아도 분위기를 읽습니다.",
    personality: [
      "계수는 땅속으로 스며드는 이슬비라 조용하고 부드러운데, 한번 스며든 사람은 오래 기억합니다.",
      "직관이 좋아서 논리보다 먼저 느낌으로 답을 아는데, 그 감각을 무시하면 나중에 후회하게 됩니다.",
      "상상이 많아 혼자 관계를 만들어 두고 혼자 상처받기 쉬우니, 확인하는 습관이 약이 됩니다."
    ],
    money: [
      "작은 수입이 여러 개 있는 편이라, 부수입·콘텐츠·소액 적립이 잘 맞습니다.",
      "감정 기복이 지출로 이어지는 편이라, 기분이 가라앉을 때의 결제 습관을 점검해 보시는 편이 좋습니다."
    ],
    job: [
      "연구·상담·글쓰기·콘텐츠·교육처럼 조용히 깊어지는 일이 잘 맞습니다.",
      "사람을 관찰하고 기록하는 일에서 강점이 드러나는 편입니다."
    ],
    love: [
      "좋아하면 상대의 모든 것을 기억하는데, 그 디테일이 사랑의 증거입니다.",
      "확인 없이 혼자 결론을 내리는 편이라 먼저 물어보시는 편이 좋습니다. 그 한 번이 관계를 살립니다."
    ],
    shadow: "조용히 참다가 조용히 멀어지는 편인데, 그 침묵이 상대에게는 벽이 됩니다.",
    need: "화 — 표현, 사람들 앞에 서기"
  }
};
export const BRANCH_TONE = {
  자: { tone: "밤의 시작", line: "혼자만의 시간이 곧 충전이라, 감정을 안에 쌓아 두는 편이니 말로 꺼내는 연습이 필요합니다." },
  축: { tone: "겨울의 창고", line: "참고 쌓는 힘이 있는데, 결심이 느린 편이라 결정을 미루는 사이 기회가 지나가곤 합니다." },
  인: { tone: "새벽에 열리는 문", line: "시작하는 힘이 강해서, 물음표가 생기면 일단 문을 열고 보는 편입니다." },
  묘: { tone: "봄의 새싹", line: "감수성이 예민해서 작은 말 한마디에 하루가 바뀌곤 합니다. 그래서 회복 루틴이 중요합니다." },
  진: { tone: "물을 머금은 흙", line: "포용력이 커서 사람을 담아내다가, 정작 자기 감정은 뒤로 미루게 됩니다." },
  사: { tone: "여름의 불꽃", line: "열정과 계산이 함께 있어서, 말솜씨가 좋아 사람을 움직이는 편입니다." },
  오: { tone: "한낮의 해", line: "화려하고 빠른 편이라 감정이 올라오면 멈추기 어려운데, 그만큼 추진력이 셉니다." },
  미: { tone: "늦여름의 흙", line: "정리와 배려의 결이라, 끝난 일은 오래 곱씹지 않는 편이 좋습니다." },
  신: { tone: "가을의 칼날", line: "재치와 순발력이 좋아서 판을 읽는 속도가 빠른데, 그래서 위기에서 강한 편입니다." },
  유: { tone: "결실과 칼날", line: "정확하고 깔끔한 편이라 기준이 높아서, 자기 것도 남의 것도 쉽게 못 넘기곤 합니다." },
  술: { tone: "저녁의 산", line: "책임감과 의리가 강한데, 반대로 고집이 세서 한번 닫으면 잘 안 열리는 편입니다." },
  해: { tone: "깊은 물", line: "통찰이 깊어서 물러서서 보는 힘이 있는데, 그만큼 먼저 나서기는 어려운 편입니다." }
};
const SAJU_BRANCH_TONE = {
  자: { tone: "밤의 시작", line: "혼자만의 시간이 곧 충전이라, 감정을 안에 쌓아 두는 편이니 말로 꺼내는 연습이 필요합니다." },
  축: { tone: "겨울의 창고", line: "참고 쌓는 힘이 있는데, 결심이 느린 편이라 결정을 미루는 사이 기회가 지나가곤 합니다." },
  인: { tone: "새벽에 열리는 문", line: "시작하는 힘이 강해서, 물음표가 생기면 일단 문을 열고 보는 편입니다." },
  묘: { tone: "봄의 새싹", line: "감수성이 예민해서 작은 말 한마디에 하루가 바뀌곤 합니다. 그래서 회복 루틴이 중요합니다." },
  진: { tone: "물을 머금은 흙", line: "포용력이 커서 사람을 담아내다가, 정작 자기 감정은 뒤로 미루게 됩니다." },
  사: { tone: "여름의 불꽃", line: "열정과 계산이 함께 있어서, 말솜씨가 좋아 사람을 움직이는 편입니다." },
  오: { tone: "한낮의 해", line: "화려하고 빠른 편이라 감정이 올라오면 멈추기 어려운데, 그만큼 추진력이 셉니다." },
  미: { tone: "늦여름의 흙", line: "정리와 배려의 결이라, 끝난 일은 오래 곱씹지 않는 편이 좋습니다." },
  신: { tone: "가을의 칼날", line: "재치와 순발력이 좋아서 판을 읽는 속도가 빠른데, 그래서 위기에서 강한 편입니다." },
  유: { tone: "결실과 칼날", line: "정확하고 깔끔한 편이라 기준이 높아서, 자기 것도 남의 것도 쉽게 못 넘기곤 합니다." },
  술: { tone: "저녁의 산", line: "책임감과 의리가 강한데, 반대로 고집이 세서 한번 닫으면 잘 안 열리는 편입니다." },
  해: { tone: "깊은 물", line: "통찰이 깊어서 물러서서 보는 힘이 있는데, 그만큼 먼저 나서기는 어려운 편입니다." }
};
export const SIPSUNG_INFO = {
  비견: { line: "내 힘으로 서는 기운", money: "내 이름으로 버는 돈이 잘 붙는 편이라, 동업할 때는 계산을 문서로 남기시는 편이 좋습니다.", love: "자존심이 관계의 걸림돌이 되는데, 한 발 먼저 물러서면 풀리는 편입니다." },
  겁재: { line: "경쟁으로 커지는 기운", money: "사람 때문에 돈이 나가기 쉬우니, 보증과 대여에는 선을 긋는 편이 좋습니다.", love: "끌림이 강한 대신 소유욕이 올라오기도 해서, 확인과 신뢰를 나눠 두시면 마음이 편해집니다." },
  식신: { line: "내가 낳는 편안한 기운", money: "만들어서 파는 재능이 있어서, 콘텐츠·요리·손기술이 돈이 되는 편입니다.", love: "표현이 자연스러워 호감을 얻는데, 편안함 속에서도 설렘은 챙기시면 좋습니다." },
  상관: { line: "내가 낳는 날카로운 기운", money: "재주가 많아 여러 일이 가능한데 버는 힘은 좋은 편이라, 모으는 그릇을 키우시면 됩니다.", love: "말이 세서 상대에게 상처가 되기도 하니, 맞는 말도 부드럽게 하시는 편이 좋습니다." },
  편재: { line: "크게 도는 유동 재물", money: "사업·투자·영업에 강한 편인데, 들어오는 돈이 큰 만큼 새는 곳도 커집니다.", love: "인기가 많고 관계가 넓은 편이라, 중심을 잡아 두시면 오래갑니다." },
  정재: { line: "쌓이는 고정 재물", money: "성실하게 모으는 편이라 월급과 고정 수입에 강한데, 큰 승부는 약한 편입니다.", love: "책임감이 강해서 신뢰를 주는데, 표현만 조금 더하시면 훨씬 따뜻해집니다." },
  편관: { line: "나를 누르는 강한 기운", money: "압박을 이겨내는 힘이 돈이 되는데, 무리하지 않는 선에서 달리시면 됩니다.", love: "강한 사람에게 끌려서 나도 강해지려 하는데, 가끔은 힘을 빼시는 편이 좋습니다." },
  정관: { line: "나를 다스리는 반듯한 기운", money: "조직·자격·직책이 재물의 통로라, 규칙 안에서 강해지는 편입니다.", love: "책임 있는 관계를 원하는 편이라, 형식보다 마음을 먼저 챙기시면 됩니다." },
  편인: { line: "나를 낳는 직관의 기운", money: "전문성·기술·자격이 돈이 되는데, 남들이 못 보는 틈을 보는 편입니다.", love: "혼자 있는 시간이 필요한 편이라, 그 필요를 상대에게 설명해 주시면 좋습니다." },
  정인: { line: "나를 낳는 배움의 기운", money: "배움과 사람의 도움으로 재물이 오는 편이라, 공부가 곧 자산이 됩니다.", love: "보호받고 싶은 마음이 큰 편이라, 기대는 것과 사랑을 구분해 보시면 좋습니다." }
};
export const ELEM_INFO = {
  목: { excess: "목이 넘치면 계획이 행동보다 앞서서, 시작은 많은데 끝이 적은 편입니다. 하나를 끝내는 규칙 하나만 정해 두시면 약이 됩니다.", lack: "목이 비면 새로 시작하는 힘이 약해서, 하고 싶은 게 뭔지 물으면 대답이 늦어지곤 합니다. 그래서 남이 정해준 길을 걷기 쉬운데, 작은 시작을 자주 만드시면 좋습니다.", need: "나무, 산책, 아침 햇빛, 새 프로젝트 하나" },
  화: { excess: "화가 넘치면 감정의 온도가 먼저 올라가는데, 열정은 강한데 식을 때 낙차가 커서 식히는 시간을 일부러 만드시면 좋습니다.", lack: "화가 비면 표현이 늦어서, 좋아해도 티가 안 나고 서운해도 말이 안 나오는 편이라 따뜻한 말 한마디를 연습해 보시면 좋습니다.", need: "햇빛, 따뜻한 사람, 붉은색 소품, 사람들 앞에 서기" },
  토: { excess: "토가 넘치면 버티는 힘은 좋은데, 변화가 어려워서 익숙한 것을 놓지 못해 기회를 흘려보내곤 합니다.", lack: "토가 비면 중심이 흔들려서, 계획은 세우는데 지키는 힘이 약해지고 생활 리듬이 쉽게 무너집니다. 정해진 시간과 공간을 먼저 정해 두시면 약이 됩니다.", need: "규칙적인 식사, 흙·산·화분, 정리된 공간" },
  금: { excess: "금이 넘치면 기준이 칼처럼 서서, 옳고 그름은 분명한데 사람을 베는 말이 나갈 때가 있어서 부드러운 표현을 의식해 보시면 좋습니다.", lack: "금이 비면 끊는 힘이 약해서, 끝내야 할 관계와 일을 오래 끌고 가곤 합니다. “여기까지”를 먼저 정해 두시면 좋습니다.", need: "정리, 버리기, 하얀색, 결단의 연습" },
  수: { excess: "수가 넘치면 생각이 깊어지는데, 우울로도 흐르기 쉬워서 혼자 있는 시간이 길수록 감정이 가라앉곤 합니다.", lack: "수가 비면 쉬는 법을 몰라서 쉽게 지치고 잠도 얕아지곤 합니다. 물과 수면, 조용한 시간을 챙기시면 좋습니다.", need: "물, 충분한 수면, 밤의 산책, 조용한 음악" }
};
export const DAEWOON_SIPSUNG = {
  비견: { title: "내 힘으로 서는 10년", up: "내 이름을 걸고 시작하기 좋은 시간이라, 미뤄 둔 일이 있다면 이 10년에 꺼내 보시면 좋습니다.", down: "경쟁과 비교가 많아지는 시간인데, 남과 비교하지 말고 내 속도만 지키시면 됩니다." },
  겁재: { title: "사람과 돈이 얽히는 10년", up: "사람을 통해 판이 열리는 시간이라, 동업과 소개가 기회가 됩니다.", down: "동료와 친구 사이에 금전 문제가 생기기 쉬운 시간이라, 돈 이야기는 문서로 남기시는 편이 좋습니다." },
  식신: { title: "만들어서 먹고사는 10년", up: "재능이 돈이 되는 시기라, 콘텐츠와 기술을 키우시면 좋습니다.", down: "편안함이 늘고 활동 반경이 좁아지기 쉬운데, 일부러 밖으로 나가시면 좋습니다." },
  상관: { title: "재주가 터지는 10년", up: "표현과 기술이 빛나는 시간이라, 이름을 알리기 좋습니다.", down: "말과 감정이 앞서며 마찰이 늘기 쉬운데, 싸움에서 이기는 게 목표는 아니니까요." },
  편재: { title: "돈이 크게 도는 10년", up: "사업·투자·영업에 기회가 오는 시간이라, 새는 곳만 막으면 확실히 남습니다.", down: "지출이 커지고 계산이 흐려지기 쉬운데, 큰 결제 전에는 하루를 두시는 편이 좋습니다." },
  정재: { title: "쌓고 지키는 10년", up: "성실함이 자산이 되는 시기라, 고정 수입을 키우시면 좋습니다.", down: "현실적인 계산이 많아지는 시간인데, 지루함을 견디면 남는 편입니다." },
  편관: { title: "압박을 이겨내는 10년", up: "어려운 일을 맡아 실력을 증명하는 시간이라, 몸 관리가 먼저입니다.", down: "스트레스와 건강 신호가 먼저 오는 시간이라, 무리한 약속은 줄이시는 편이 좋습니다." },
  정관: { title: "자리가 잡히는 10년", up: "조직·자격·직책이 재물의 통로가 되는 시간이라, 승진과 시험에 유리합니다.", down: "규칙과 책임이 무거워지는 시간인데, 형식보다 사람을 먼저 보시면 좋습니다." },
  편인: { title: "깊어지는 10년", up: "전문성·기술·직관이 돈이 되는 시기라, 공부를 미루지 않으시는 편이 좋습니다.", down: "생각이 많아지고 관계가 좁아지기 쉬운데, 혼자 있되 밖과의 연결은 끊지 않으시는 편이 좋습니다." },
  정인: { title: "배움이 재물이 되는 10년", up: "배움과 사람의 도움이 재물이 되는 시기라, 스승과 스터디를 가까이 하시면 좋습니다.", down: "기대는 마음이 커지기 쉬운데, 스스로 결정하는 근육을 키우시면 좋습니다." }
};
export const STAR_LINE = {
  자미: "왕좌에 앉은 사람처럼 중심을 잡고 사람을 이끄는 기운이라, 곁에 있는 사람들이 먼저 기대게 되거든요. 하지만 중심에 선다는 건 늘 보이는 자리에 선다는 뜻이기도 하니까요, 자존심이 상한 날에는 괜히 더 단단한 척을 하게 되는 편이에요. 결국 이 별이 오래 빛나는 건 남을 누르는 힘이 아니라, 흔들리는 날에도 자리를 지키는 힘이거든요.",
  천기: "머리가 빠르고 계획을 세우는 데 능한 지략가의 기운이라, 한 발 앞서 내다보는 눈이 있거든요. 하지만 앞을 내다보는 눈이 밝을수록 지금 이 순간의 결정은 자꾸 뒤로 미뤄지기 쉬운 편이에요. 결국 생각은 짧게, 결정은 빠르게 — 그 한 박자가 이 별의 지략을 현실로 바꾸는 셈이죠.",
  태양: "환하게 빛을 뻗는 한낮의 해처럼 밝고 당당한 기운이지만, 그 안에는 인정받고 싶은 마음이 함께 자리하거든요. 빛이 환할수록 그림자도 짙어지는 법이라, 알아봐 주지 않는 날에는 괜히 마음이 먼저 식는 편이에요. 결국 이 별은 남의 박수보다 스스로의 빛을 믿을 때 가장 오래 타오르는 셈이죠.",
  무곡: "말보다 결과로 보여 주는 실행과 결단의 기운이라, 일을 끝내는 힘은 누구보다 단단하거든요. 하지만 앞만 보고 달리다 보면 옆에 있는 사람의 속도는 놓치기 쉬우니까요, 가끔은 한 박자 늦춰 둘러보는 게 이 기운을 오래 쓰는 법이죠. 결국 끝까지 해내는 사람이라는 말 한마디가 이 별의 가장 큰 보상이거든요.",
  천동: "어려움 속에서도 웃음을 찾는 복과 낙천의 기운이라, 곁에 있는 사람까지 가볍게 만드는 편이죠. 하지만 편안함이 익숙해지면 그 자리에 오래 머물고 싶어지는 법이라, 성장은 한 걸음 더 나아갈 때 찾아오는 셈이죠. 결국 이 별의 복은 웃음 뒤에 숨은 작은 용기에서 자라나는 편이에요.",
  염정: "감정의 불꽃처럼 추진력과 매력이 함께 있는 기운이라, 끌리는 대로 밀고 나가는 힘이 있거든요. 하지만 불꽃은 타오를 때 아름답고, 감정이 올라온 날의 결정은 자칫 후회로 남기 쉬운 편이에요. 결국 하루만 묵혀 두면 불꽃은 식지 않고, 말은 훨씬 부드러워지는 셈이죠.",
  천부: "창고처럼 모으고 관리하는 힘이 있는 기운이라, 차곡차곡 쌓아 두는 데에는 누구보다 믿음직하거든요. 하지만 안정을 중시하다 보니 변화 앞에서는 발걸음이 느려지기 쉬운 편이에요. 결국 새로운 기회가 왔을 때 한 번만 들여다봐 주는 것, 그 작은 호기심이 이 별의 창고를 더 크게 만드는 셈이죠.",
  태음: "달빛처럼 섬세하고 감성적인 기운이라, 정리하고 관리하는 데에는 누구보다 꼼꼼하거든요. 하지만 감정을 안으로 삭이는 편이라, 서운한 건 쌓이다가 어느 날 조용히 터지기 쉬운 편이에요. 결국 쌓기 전에 한 문장으로 꺼내 보는 것, 그 짧은 한마디가 이 별의 달빛을 오래 지키는 법이거든요.",
  탐랑: "사람을 끌어당기는 매력과 사교성이 있는 기운이라, 어디에 가든 분위기를 먼저 밝히는 편이죠. 하지만 하고 싶은 것에 대한 집착이 커지면 해야 할 일의 시간까지 가져가 버리기 쉬우니까요, 하고 싶은 일과 해야 할 일의 시간을 나눠 두는 게 이 기운을 오래 즐기는 법이죠. 결국 매력은 나누는 데서, 실속은 지키는 데서 자라는 셈이에요.",
  거문: "말과 논리로 따져보는 힘이 있는 기운이라, 의심하고 확인하는 눈이 예리하거든요. 하지만 말로 사람을 얻기도 하고 잃기도 하니까요, 다툴 때 말의 온도만 한 번 낮춰 보면 같은 말도 전혀 다르게 닿는 편이에요. 결국 예리한 눈과 부드러운 말이 함께 갈 때 이 별은 가장 빛나는 셈이죠.",
  천상: "균형을 잡고 조율하고 중재하는 기운이라, 사람 사이를 이어 주는 데에는 누구보다 능하거든요. 하지만 결정을 남에게 미루면 내 자리는 자꾸만 좁아지기 쉬운 편이에요. 결국 중요한 말은 내 이름으로 하는 것, 그 한마디가 이 별의 균형을 단단하게 만드는 셈이죠.",
  천량: "스스로 세운 원칙을 지키려는 단단한 고집이 있어, 남들 보기엔 책임감 있고 의연해 보여도 정작 내 기준이 흔들릴 때는 손해를 감수하면서까지 끝까지 버티려 애쓰는 편이죠. 하지만 버티는 게 늘 답은 아니니까요, 한 번은 멈춰 서서 이 고집이 나를 지키는 건지, 나를 가두는 건지 물어보는 게 이 별을 오래 쓰는 법이거든요.",
  칠살: "위기에서 강해지는 돌파의 기운이라, 남이 피하는 어려운 일도 정면으로 뚫는 힘이 있거든요. 하지만 혼자 짊어지는 고독이 쌓이면 뚫는 힘보다 지치는 속도가 먼저 빨라지는 편이에요. 결국 힘들 때 손을 내미는 것, 그게 약해지는 게 아니라 이 기운을 오래 쓰는 법이거든요.",
  파군: "낡은 것을 부수고 새로 시작하는 혁신의 기운이라, 바꾸는 일에는 누구보다 과감하거든요. 하지만 관계 정리만큼은 서두르면 상처가 남기 쉬우니까요, 천천히 정리하는 쪽이 마음이 편해지는 편이죠. 결국 부수는 건 판이지 사람이 아니라는 것, 그 구분이 이 별의 과감함을 오래 빛나게 하는 셈이에요."
};
const SAJU_STAR_LINE = {
  자미: "왕좌에 앉은 사람처럼 중심을 잡고 사람을 이끄는 기운이라, 곁에 있는 사람들이 먼저 기대게 되거든요. 하지만 중심에 선다는 건 늘 보이는 자리에 선다는 뜻이기도 하니까요, 자존심이 상한 날에는 괜히 더 단단한 척을 하게 되는 편이에요. 결국 이 별이 오래 빛나는 건 남을 누르는 힘이 아니라, 흔들리는 날에도 자리를 지키는 힘이거든요.",
  천기: "머리가 빠르고 계획을 세우는 데 능한 지략가의 기운이라, 한 발 앞서 내다보는 눈이 있거든요. 하지만 앞을 내다보는 눈이 밝을수록 지금 이 순간의 결정은 자꾸 뒤로 미뤄지기 쉬운 편이에요. 결국 생각은 짧게, 결정은 빠르게 — 그 한 박자가 이 별의 지략을 현실로 바꾸는 셈이죠.",
  태양: "환하게 빛을 뻗는 한낮의 해처럼 밝고 당당한 기운이지만, 그 안에는 인정받고 싶은 마음이 함께 자리하거든요. 빛이 환할수록 그림자도 짙어지는 법이라, 알아봐 주지 않는 날에는 괜히 마음이 먼저 식는 편이에요. 결국 이 별은 남의 박수보다 스스로의 빛을 믿을 때 가장 오래 타오르는 셈이죠.",
  무곡: "말보다 결과로 보여 주는 실행과 결단의 기운이라, 일을 끝내는 힘은 누구보다 단단하거든요. 하지만 앞만 보고 달리다 보면 옆에 있는 사람의 속도는 놓치기 쉬우니까요, 가끔은 한 박자 늦춰 둘러보는 게 이 기운을 오래 쓰는 법이죠. 결국 끝까지 해내는 사람이라는 말 한마디가 이 별의 가장 큰 보상이거든요.",
  천동: "어려움 속에서도 웃음을 찾는 복과 낙천의 기운이라, 곁에 있는 사람까지 가볍게 만드는 편이죠. 하지만 편안함이 익숙해지면 그 자리에 오래 머물고 싶어지는 법이라, 성장은 한 걸음 더 나아갈 때 찾아오는 셈이죠. 결국 이 별의 복은 웃음 뒤에 숨은 작은 용기에서 자라나는 편이에요.",
  염정: "감정의 불꽃처럼 추진력과 매력이 함께 있는 기운이라, 끌리는 대로 밀고 나가는 힘이 있거든요. 하지만 불꽃은 타오를 때 아름답고, 감정이 올라온 날의 결정은 자칫 후회로 남기 쉬운 편이에요. 결국 하루만 묵혀 두면 불꽃은 식지 않고, 말은 훨씬 부드러워지는 셈이죠.",
  천부: "창고처럼 모으고 관리하는 힘이 있는 기운이라, 차곡차곡 쌓아 두는 데에는 누구보다 믿음직하거든요. 하지만 안정을 중시하다 보니 변화 앞에서는 발걸음이 느려지기 쉬운 편이에요. 결국 새로운 기회가 왔을 때 한 번만 들여다봐 주는 것, 그 작은 호기심이 이 별의 창고를 더 크게 만드는 셈이죠.",
  태음: "달빛처럼 섬세하고 감성적인 기운이라, 정리하고 관리하는 데에는 누구보다 꼼꼼하거든요. 하지만 감정을 안으로 삭이는 편이라, 서운한 건 쌓이다가 어느 날 조용히 터지기 쉬운 편이에요. 결국 쌓기 전에 한 문장으로 꺼내 보는 것, 그 짧은 한마디가 이 별의 달빛을 오래 지키는 법이거든요.",
  탐랑: "사람을 끌어당기는 매력과 사교성이 있는 기운이라, 어디에 가든 분위기를 먼저 밝히는 편이죠. 하지만 하고 싶은 것에 대한 집착이 커지면 해야 할 일의 시간까지 가져가 버리기 쉬우니까요, 하고 싶은 일과 해야 할 일의 시간을 나눠 두는 게 이 기운을 오래 즐기는 법이죠. 결국 매력은 나누는 데서, 실속은 지키는 데서 자라는 셈이에요.",
  거문: "말과 논리로 따져보는 힘이 있는 기운이라, 의심하고 확인하는 눈이 예리하거든요. 하지만 말로 사람을 얻기도 하고 잃기도 하니까요, 다툴 때 말의 온도만 한 번 낮춰 보면 같은 말도 전혀 다르게 닿는 편이에요. 결국 예리한 눈과 부드러운 말이 함께 갈 때 이 별은 가장 빛나는 셈이죠.",
  천상: "균형을 잡고 조율하고 중재하는 기운이라, 사람 사이를 이어 주는 데에는 누구보다 능하거든요. 하지만 결정을 남에게 미루면 내 자리는 자꾸만 좁아지기 쉬운 편이에요. 결국 중요한 말은 내 이름으로 하는 것, 그 한마디가 이 별의 균형을 단단하게 만드는 셈이죠.",
  천량: "스스로 세운 원칙을 지키려는 단단한 고집이 있어, 남들 보기엔 책임감 있고 의연해 보여도 정작 내 기준이 흔들릴 때는 손해를 감수하면서까지 끝까지 버티려 애쓰는 편이죠. 하지만 버티는 게 늘 답은 아니니까요, 한 번은 멈춰 서서 이 고집이 나를 지키는 건지, 나를 가두는 건지 물어보는 게 이 별을 오래 쓰는 법이거든요.",
  칠살: "위기에서 강해지는 돌파의 기운이라, 남이 피하는 어려운 일도 정면으로 뚫는 힘이 있거든요. 하지만 혼자 짊어지는 고독이 쌓이면 뚫는 힘보다 지치는 속도가 먼저 빨라지는 편이에요. 결국 힘들 때 손을 내미는 것, 그게 약해지는 게 아니라 이 기운을 오래 쓰는 법이거든요.",
  파군: "낡은 것을 부수고 새로 시작하는 혁신의 기운이라, 바꾸는 일에는 누구보다 과감하거든요. 하지만 관계 정리만큼은 서두르면 상처가 남기 쉬우니까요, 천천히 정리하는 쪽이 마음이 편해지는 편이죠. 결국 부수는 건 판이지 사람이 아니라는 것, 그 구분이 이 별의 과감함을 오래 빛나게 하는 셈이에요."
};
export const LUCKY_STAR_INFO = {
  좌보: "옆에서 밀어주는 사람 — 귀인·도움",
  우필: "뒤에서 받쳐주는 사람 — 협력·보좌",
  문창: "배움과 문서의 별 — 시험·공부·계약",
  문곡: "말과 표현의 별 — 언변·예술·설득",
  천괴: "막힌 것을 뚫는 별 — 구원·기회",
  천월: "치료와 위로의 별 — 회복·돌봄",
  녹존: "재물과 안정의 별 — 봉급·복",
  천양: "급한 일을 정면으로 받는 별",
  타라: "막힘과 지체를 만드는 별"
};
const LUCKY_STAR_PLAIN = {
  좌보: "옆에서 밀어주는 귀인운, 혼자가 아닐 때 열리는 힘",
  우필: "뒤에서 받쳐주는 협력의 힘, 함께 설 때 단단해지는 기운",
  문창: "배움과 문서에서 빛나는 기운, 책상 위에서 문이 열리는 힘",
  문곡: "말과 표현으로 마음을 얻는 기운, 한마디에 온기가 실리는 힘",
  천괴: "막힌 일을 뚫어 주는 도움의 기운, 닫힌 문 앞에서 열리는 작은 틈",
  천월: "지친 마음을 회복시키는 돌봄의 기운, 마른 마음에 내리는 비 같은 힘",
  녹존: "재물과 안정을 지켜주는 기운, 창고에 곡식이 쌓이는 듯한 힘"
};
export const ANIMAL_CHARM = {
  쥐: "쟁여두는 재주와 눈치가 있어서, 위기에서 살아남는 감각이 매력입니다.",
  소: "묵묵함이 만드는 신뢰라, 말보다 결과로 증명하는 편입니다.",
  호랑이: "카리스마와 결단이 있어서, 사람들이 당신의 등을 보고 따라옵니다.",
  토끼: "다정함과 부드러움이 있어서, 당신 곁은 사람들이 숨을 고르는 자리가 됩니다.",
  용: "스케일과 기세가 있어서, 큰일을 벌이는 사람만 가진 공기가 느껴집니다.",
  뱀: "지적인 매혹이 있어서, 말하지 않아도 분위기를 장악하는 편입니다.",
  말: "활기와 자유가 있어서, 당신과 있으면 시간이 빨리 가는 편입니다.",
  양: "따뜻한 공감이 있어서, 상대의 감정을 정확히 짚어 주는 편입니다.",
  원숭이: "재치와 유연함이 있어서, 어떤 판에서도 답을 찾아내는 편입니다.",
  닭: "세련된 기준이 있어서, 당신이 손대면 무엇이든 정돈돼 보입니다.",
  개: "의리와 진심이 있어서, 한번 정하면 끝까지 가는 편입니다.",
  돼지: "복과 여유가 있어서, 당신 곁에 있으면 이상하게 일이 잘 풀리는 편입니다."
};
export const YEAR_FACE_FULL = {
  자: { animal: "쥐", face: "야무진 관찰자", look: "처음 만나는 자리에서 말수는 적은데 시선이 먼저 움직이는 사람으로 보입니다. 상대의 말버릇과 표정을 조용히 모아 두는 동안에도 어색함이 없어서, 첫인상은 '차분하고 영리한 사람' 쪽으로 남죠. 자리를 마칠 때쯤 사람들은 이 사람이 판을 이미 다 읽었다는 걸 알아차리고, 무심코 다음 약속을 잡게 됩니다.", appeal: "눈치가 빠르고 손이 야무진 점이 첫인상에 남습니다. 이성은 이 사람과 함께 있으면 생활이 한결 편해지겠다는 감각을 먼저 받습니다." },
  축: { animal: "소", face: "묵직한 신뢰", look: "말보다 표정이 먼저 도착하는 사람으로 보입니다. 처음 몇 마디는 무뚝뚝한 인상을 주지만, 약속 하나를 조용히 지키고 끝까지 자리를 비우지 않는 모습이 그 인상을 금세 지우죠. 함께 일해 본 사람은 이 이름을 '믿을 수 있는 사람'으로 기억하고, 급한 일이 생기면 가장 먼저 떠올리고, 일이 끝난 뒤에도 이 이름을 오래 이야기합니다.", appeal: "흔들리지 않는 자리가 매력입니다. 불안한 날 문득 돌아보게 되는 사람으로 오래 기억되십니다." },
  인: { animal: "호랑이", face: "당당한 직진", look: "문을 열고 들어서는 순간 방의 공기가 바뀌는 사람으로 보입니다. 눈을 피하지 않고 하고 싶은 말을 정면으로 꺼내는데, 그 태도가 두렵다기보다 시원해서 사람들은 끌리면서도 잠깐 긴장하죠. 처음 만난 자리에서 이미 '이 사람과는 일이 빨리 굴러가겠다'는 기대를 남기고, 결정이 필요한 순간에 이름이 먼저 불립니다.", appeal: "'이 사람은 나를 심심하게 두지 않겠다'는 확신이 첫인상에서 옵니다. 그래서 설렘이 남들보다 먼저 시작됩니다." },
  묘: { animal: "토끼", face: "다정한 공기", look: "목소리가 낮고 말이 부드러워서, 처음 마주친 사람이 어깨의 힘을 먼저 내려놓는 쪽입니다. 상대의 기분을 살피고 불편한 자리를 소리 없이 정리해 두는데, 그 배려가 크게 드러나지 않아 오히려 '함께 있으면 편한 사람'으로 남죠. 새로 만난 사람도 이 앞에서는 말이 많아지고, 헤어진 뒤에야 왜 그랬는지 궁금해합니다.", appeal: "곁에 있으면 숨이 편해지는 다정함이 매력입니다. 이성은 이 사람에게 약한 모습을 보여도 괜찮겠다고 느낍니다." },
  진: { animal: "용", face: "큰 스케일", look: "사소한 이야기에서도 금세 큰 그림으로 넘어가는 사람으로 보입니다. 야망과 자신감이 말투에 실려 있어, 처음 만난 자리에서도 '이 사람은 뭔가 다르다'는 공기가 돌죠. 그 기세에 사람들은 기대를 걸고, 이 사람이 꾸린 판이라면 따라가 보겠다는 마음을 먼저 품습니다. 처음 만난 날의 이 인상은 오래 남아서, 나중에 이 사람을 소개할 때도 '큰일 하는 사람'이라는 말이 붙습니다.", appeal: "판을 키우는 자신감이 매력입니다. 이성은 이 사람과 함께라면 내 인생도 조금 커질 것 같다고 상상합니다." },
  사: { animal: "뱀", face: "은근한 아우라", look: "말은 아끼는데 눈은 이미 다 보고 있다는 인상을 주는 쪽입니다. 웃는 얼굴 뒤에 계산이 있어도 그 계산이 사람을 다치게 하지 않아서, 처음 만난 사람은 경계보다 호기심을 먼저 느끼죠. '알 듯 말 듯해 더 궁금한 사람'으로 남고, 자리를 뜬 뒤에도 그 표정이 문득 떠오릅니다. 처음 인사를 나눈 사람은 이 사람의 말보다 침묵을 더 오래 기억하는 쪽입니다.", appeal: "말하지 않아도 흐르는 긴장감이 매력입니다. 이성은 더 알아보고 싶어서 먼저 다가오게 됩니다." },
  오: { animal: "말", face: "시원한 에너지", look: "빠르고 밝고 솔직한 사람으로 보입니다. 좋으면 좋다, 싫으면 싫다가 얼굴에 그대로 써 있어서, 처음 만난 사람은 이 곁에서 답답함을 느낄 틈이 없죠. 인사가 끝나기도 전에 자리의 온도가 한 단계 올라가고, 사람들은 '이 사람과 있으면 하루가 짧아지겠다'는 기대를 품고, 다음 약속을 이 사람 일정에 먼저 맞춰 옵니다.", appeal: "함께 있으면 하루가 빨라지는 활기가 매력입니다. 이성은 이 사람과 있으면 심심할 일이 없다고 느낍니다." },
  미: { animal: "양", face: "포근한 공감", look: "남의 서운함을 나보다 먼저 알아채는 사람으로 보입니다. 처음 만난 자리에서도 상대가 말끝을 흐리면 그 자리를 조용히 눅여 주는데, 그 솜씨가 자연스러워서 '원래 마음이 넓은 사람'이라는 인상을 남기죠. 그래서 처음 만난 사람도 이 앞에서는 속얘기를 꺼내게 되고, 이야기가 끝나면 마음이 한결 가벼워집니다.", appeal: "나를 알아봐 주는 공감이 매력입니다. 이성은 이 사람에게 마음을 열어도 되겠다는 안도를 먼저 받습니다." },
  신: { animal: "원숭이", face: "재빠른 재치", look: "말이 빠르고 임기응변이 좋아서, 어색한 자리를 한마디로 뒤집는 사람으로 보입니다. 처음 만난 사람은 이 재치에 먼저 웃고, 그다음에 '머리도 좋구나' 하고 알아차리죠. 어떤 판에 들어놔도 답을 찾아내는 사람이라는 인상이 남아서, '같이 있으면 심심하지 않은 사람'으로 오래 기억되고, 모임이 끝난 뒤에도 이 사람이 한 말이 웃음거리로 남습니다.", appeal: "웃기면서도 똑똑한 대화가 매력입니다. 이성은 이 사람과의 대화가 끝나지 않겠다고 느낍니다." },
  유: { animal: "닭", face: "반듯한 기준", look: "옷차림과 말투, 시간 약속 하나까지 흐트러짐이 없는 사람으로 보입니다. 손대는 일마다 정돈돼 있어서 첫인상은 '자기 관리가 확실한 사람'이고, 그 반듯함이 상대의 태도까지 조금 정돈시키죠. 처음 만난 사람은 이 앞에서 무심코 말을 고르게 되고, 맡긴 일은 제대로 돌아올 것이라는 믿음을 먼저 갖습니다.", appeal: "자기를 게을리하지 않는 단정함이 매력입니다. 이성은 이 사람에게 안심하고 신뢰를 맡깁니다." },
  술: { animal: "개", face: "한결같은 의리", look: "처음에는 조금 거칠어 보이는 사람입니다. 말투가 직설적이라 첫인상이 무뚝뚝한데, 정이 들면 끝까지 가는 사람이라 약속을 어기는 쪽을 그 자리에서 알아채죠. 한 번 편든 사람은 오래 챙긴다는 걸 몇 번 겪은 사람들이 먼저 알아보고, 이 곁에 자기 편을 데려옵니다. 처음엔 무섭다던 사람도 두 번째 만남에서는 말을 편하게 놓습니다.", appeal: "배신하지 않을 것 같은 눈빛이 매력입니다. 이성은 이 사람이면 나를 두고 가지 않겠다고 느낍니다." },
  해: { animal: "돼지", face: "넉넉한 복", look: "느긋하고 웃음이 많아서, 처음 만난 사람이 이 곁에서 긴장을 풉니다. 크게 따지지 않고 먼저 양보하는데, 이상하게 좋은 사람과 좋은 일이 이쪽으로 모여들어 '복 많은 사람'이라는 말을 자주 듣죠. 처음 인사만 나눠도 다음에 또 보고 싶은 사람으로 남고, 사람들은 이 이름을 좋은 소식과 함께 기억합니다.", appeal: "함께 있으면 일이 풀리는 여유가 매력입니다. 이성은 이 곁에서 긴장을 내려놓게 됩니다." }
};
export const DAY_HEART_FULL = {
  자: { animal: "쥐", name: "몰래 계산하는 승부사", heart: "사람들 속에서 오래 보면, 이 사람이 늘 조용히 점수를 매기고 있다는 게 드러납니다. 상대의 말과 행동을 하나하나 저장해 두고 '이 사람이 나를 진짜 아끼는가'를 소리 없이 시험하죠. 혼자 있을 때는 그 장부를 다시 펼쳐 마음을 정리하고, 손해 보는 선택을 결국 하지 않는 쪽입니다. 그래서 깊이 사귄 사람은 이 다정함이 계산 끝에 나온 것임을 알고 더 믿습니다.", love: "좋아하면 상대의 생활 패턴을 다 외워 두고 필요한 것만 챙기십니다. 다정함이 크게 보이지 않아 오해를 받기도 하는데, 그 챙김이 이 사람의 애정 표현입니다.", appeal: "아무도 모르게 챙겨 주는 디테일이 매력입니다. 그 챙김을 알아차린 사람만 이쪽에 깊이 빠져들죠." },
  축: { animal: "소", name: "끝까지 가는 고집", heart: "여러 사람 사이에 오래 두고 보면, 말로는 답답해 보이는데 그 안에서 앞날을 오래 계산하고 있다는 게 드러납니다. 연애든 일이든 시작까지 시간이 걸리고, 시작하면 좀처럼 손을 떼지 않죠. 혼자 있을 때는 정한 방향을 몇 번이고 다시 확인하고, 그 확인이 끝나야 마음이 놓입니다. 그래서 이 느림은 망설임이 아니라 끝까지 가겠다는 준비임을, 오래 곁에 있어 본 사람만 압니다.", love: "기념일보다 매일의 약속을 지키십니다. 싸우면 먼저 사과를 못 해 손해를 보지만, 정말 떠날 수 없는 자리에서는 반드시 돌아오는 편입니다.", appeal: "느리지만 흔들리지 않는 마음이 매력입니다. 한 번 내 사람이 되면 끝까지 지킨다는 확신을 주죠." },
  인: { animal: "호랑이", name: "숨기지 못하는 직진", heart: "몇 번이고 마주치고 나면, 말과 표정보다 마음의 온도가 훨씬 높다는 게 드러납니다. 좋아지면 바로 티가 나고 질투도 숨기지 못해서, '나 지금 좀 서운해요'가 얼굴에 그대로 쓰여 있죠. 혼자 있을 때는 그 뜨거움을 식히느라 애쓰고, 다음에 만나면 조금 더 확실한 말로 마음을 보여 줍니다. 깊이 사귄 사람은 이 사람이 애매하게 굴지 않는다는 걸 가장 잘 압니다.", love: "밀당을 못 하는 게 아니라 하지 않으십니다. 마음을 숨기다 지치느니 먼저 고백하는 쪽이고, 상대가 흔들리면 오히려 더 확실하게 밀어붙입니다.", appeal: "애매하게 굴지 않는 확신이 매력입니다. 이 사람이 나를 좋아한다는 것을 의심할 틈이 없죠." },
  묘: { animal: "토끼", name: "조용한 눈치꾼", heart: "가까운 사이에서 몇 달을 보내면, 부드러운 태도 뒤에서 상대의 말 한마디를 오래 곱씹고 있다는 게 드러납니다. 좋아하는 사람 앞에서만 조심스러워지고, 먼저 다가가기보다 상대가 오기를 기다리는 쪽이죠. 혼자 있을 때는 그날의 대화를 떠올리며 서운한 지점을 정리하고, 정리가 끝나면 조용히 거리를 둡니다. 곁에 오래 있어 본 사람은 이 침묵이 화가 아니라 확인의 시간임을 압니다.", love: "연애에서는 다정함이 먼저입니다. 다만 서운한 것을 쌓아 두면 마음이 먼저 멀어지니, 그날그날 말로 꺼내 두시는 편이 좋겠습니다.", appeal: "나를 먼저 알아봐 주길 바라는 눈빛이 매력입니다. 그 눈빛을 읽은 사람은 깊이 빠져들죠." },
  진: { animal: "용", name: "숨은 자존심", heart: "사람들 속에서 오래 보면, 대범한 태도 아래에서 인정받고 싶은 마음이 크게 움직인다는 게 드러납니다. '내가 이 사람에게 어떤 사람인가'를 살피고, 그 자리가 흔들리면 자존심이 먼저 반응하죠. 혼자 있을 때는 스스로에게 그날의 판정을 내리고, 다음 자리에서는 더 잘해 보이려 준비합니다. 깊이 사귄 사람은 이 자존심이 허세가 아니라 자기 자신을 지키는 방식이라는 걸 압니다.", love: "표현이 화려하지는 않습니다. 대신 상대를 자랑하고 지키는 데는 진심이라, 존중이 확인되면 가장 든든한 사람이 되십니다.", appeal: "자기 사람을 확실하게 띄워 주는 다정함이 매력입니다. 이성은 이 곁에 있으면 나도 커 보인다고 느끼죠." },
  사: { animal: "뱀", name: "조용한 열정", heart: "오래 곁에 두고 보면, 차분한 표정 아래에서 마음에 든 사람을 오래 바라보고 있다는 게 드러납니다. 감정을 드러내지 않은 채 상대의 관심을 정확히 읽어 내고, 말은 필요한 순간에만 겁니다. 혼자 있을 때는 그 마음을 몇 번이고 되감아 보며 결론을 미루고, 확신이 서야 움직이죠. 곁에 오래 있어 본 사람은 이 조용함이 무관심이 아니라 오래 가는 집중이라는 걸 압니다.", love: "연애의 주도권을 자연스럽게 쥐십니다. 질투를 표현하는 방식이 은근해서, 상대는 한참 뒤에야 '이 사람이 나를 많이 좋아했구나'를 압니다.", appeal: "알 듯 말 듯 다가오는 집중이 매력입니다. 이성은 이 사람을 먼저 확인하고 싶어 하죠." },
  오: { animal: "말", name: "멈추기 힘든 열정", heart: "사람들 속에서 오래 보면, 표정과 마음의 온도 차가 거의 없다는 게 드러납니다. 굳이 다르다면 마음이 더 뜨거운 정도고, 한 번 빠지면 하루에도 몇 번씩 연락하죠. 혼자 있을 때는 답장을 기다리며 조바심을 달래고, 그 조바심을 감추지 못해 다음 연락이 조금 더 길어집니다. 깊이 사귄 사람은 이 속도가 계산이 아니라 진심의 크기라는 걸 압니다.", love: "답장이 느리거나 반응이 시원찮으면 마음이 먼저 식을까 조바심이 납니다. 그래서 다정해지시는데, 상대 입장에서는 그 속도가 무섭게 느껴질 수 있습니다.", appeal: "좋아하면 숨기지 못하는 뜨거움이 매력입니다. 이성은 이 마음을 의심할 필요가 없다고 느끼죠." },
  미: { animal: "양", name: "정 많은 늦인연", heart: "여러 사람 사이에 오래 두고 보면, 정이 많고 잘 잊지 못한다는 게 드러납니다. 끝난 일도 오래 곱씹고, 곁에 있는 사람이 서운해한 말을 몇 달 뒤에도 기억하죠. 혼자 있을 때는 그 기억을 하나씩 꺼내 보며 미안한 마음을 다시 정리하고, 다음에 만나면 말 대신 챙김으로 내놓습니다. 곁에 오래 있어 본 사람은 이 기억이 집착이 아니라 애정의 방식이라는 걸 압니다.", love: "배려를 먼저 준비하십니다. 다만 '나 먼저 바라봐 줘'라는 말은 좀처럼 못 꺼내시니, 한 번쯤은 입 밖으로 내 보시면 좋겠습니다.", appeal: "사소한 것까지 기억하는 정이 매력입니다. 이성은 이 사람이 나를 오래 좋아하겠다고 안심하죠." },
  신: { animal: "원숭이", name: "재치 있는 줄다리기", heart: "몇 번이고 마주치고 나면, 즐거운 사람인데 마음의 거리를 정교하게 조절하고 있다는 게 드러납니다. 좋아한다는 걸 다 보이면서도 결정적인 한 칸은 쉽게 내주지 않죠. 혼자 있을 때는 그날의 대화를 되짚으며 어디까지 보여 줬는지 확인하고, 다음에는 한 발 더 나갔다가 한 발 물러섭니다. 곁에 오래 있어 본 사람은 이 줄다리기가 밀당이 아니라 마음을 지키는 방식이라는 걸 압니다.", love: "말로 하는 밀당에 능하십니다. 상대를 웃게 만들다가도 진지한 순간에는 한 발 물러서서, '이 사람은 나를 어떻게 생각하지' 하는 의문을 남깁니다.", appeal: "웃고 있다가도 어느 순간 앞서가는 말재주가 매력입니다. 이 사람과의 대화는 지루할 틈이 없죠." },
  유: { animal: "닭", name: "완벽주의 연인", heart: "가까운 사이에서 몇 달을 보내면, 정갈한 태도 뒤에서 아주 꼼꼼하게 기억하고 있다는 게 드러납니다. 좋아하는 사람의 말투와 습관, 약속 시간 하나까지 저장해 두고, 기준에 어긋나면 서운함을 조용히 쌓아 두죠. 혼자 있을 때는 그 목록을 다시 정리하고, 다음 자리를 더 완벽하게 준비합니다. 깊이 사귄 사람은 이 깐깐함이 무례가 아니라 정성을 지키는 방식이라는 걸 압니다.", love: "표현은 정갈합니다. '정성스럽게 좋아한다'는 느낌을 주시는데, 완벽을 기대하는 만큼 실망도 정확하게 옵니다. 그 간격을 말로 푸는 것이 숙제입니다.", appeal: "세심하게 준비된 다정함이 매력입니다. 이성은 이 사람이 나를 대충 대하지 않는다고 느끼죠." },
  술: { animal: "개", name: "한 번이면 끝인 마음", heart: "오래 곁에 두고 보면, 거친 말투 아래에서 정직함이 훨씬 크다는 게 드러납니다. 좋아하는 사람에게 애정을 아끼지 않고, 싫은 것은 끝까지 싫어하죠. 뒤끝이 긴 게 아니라 기준이 단단한 쪽이고, 혼자 있을 때는 내 편인 사람들을 하나씩 떠올리며 마음을 다잡습니다. 곁에 오래 있어 본 사람은 이 사람이 한 번 정한 편을 배신하지 않는다는 걸 압니다.", love: "상대를 지키는 일에 서툰 적이 없습니다. 의심이 생겨도 확인보다 먼저 믿는 쪽을 골라 보시면, 관계가 그만큼 단단해집니다.", appeal: "내 사람을 향한 확실한 편들기가 매력입니다. 이성은 이 사람이 내 편이 되어 줄 것 같다고 느끼죠." },
  해: { animal: "돼지", name: "다 주고 싶은 마음", heart: "사람들 속에서 오래 보면, 푹신한 태도 아래에 계산 없는 베풂이 있다는 게 드러납니다. 좋아하는 사람에게 아끼지 않고 다 주고 싶어 해서, 그 마음이 지나쳐 상대를 부담스럽게 할 때도 있죠. 혼자 있을 때는 준 것과 받은 것을 세어 보지 않고 넘기고, 다음에도 또 내놓습니다. 곁에 오래 있어 본 사람은 이 넉넉함이 손해를 모르는 게 아니라 알면서도 주는 것임을 압니다.", love: "연애에서 계산이 느슨해 손해를 많이 보십니다. 그래도 미움이 오래가지 않아서, 헤어진 뒤에도 상대가 좋게 기억합니다.", appeal: "받은 것보다 더 돌려주는 넉넉함이 매력입니다. 이성은 이 곁에서 마음이 풍족해진다고 느끼죠." }
};
export const YEAR_TRAIT = {
  자: { drive: "머리가 먼저 도는 기질입니다. 상황을 빠르게 읽고, 손해 보지 않는 쪽으로 몸을 옮기시죠.", strength: "눈치가 빠르고 준비성이 좋아서, 어떤 자리에서도 빈틈을 먼저 메웁니다.", weakness: "계산이 습관이 되어 마음을 편히 맡기지 못합니다. 의심이 먼저 올라와 좋은 기회를 놓치기도 하죠.", stress: "스트레스를 받으면 오히려 더 바빠집니다. 잔일을 붙잡고 경우의 수를 돌리다 보면 몸은 이미 지쳐 있는 쪽입니다." },
  축: { drive: "한 번 정하면 끝까지 가는 기질입니다. 느려도 방향은 흔들리지 않습니다.", strength: "꾸준함과 책임감이 강해서, 맡은 일은 누가 보지 않아도 끝까지 해냅니다.", weakness: "변화에 적응하는 데 시간이 오래 걸립니다. 아닌 걸 알면서도 고집으로 버티다 손해를 봅니다.", stress: "지치면 말수가 줄고 혼자 삭히십니다. 몸이 신호를 보내도 '조금만 더'를 반복하다가 한 번에 무너지는 편입니다." },
  인: { drive: "앞으로 나서는 기질입니다. 판이 답답하면 먼저 깨고 나가시죠.", strength: "결단력과 추진력이 강해서, 분위기를 주도하고 사람을 끌어당깁니다.", weakness: "속도가 빨라 주변의 느린 걸음이 답답하게 느껴집니다. 말이 직선적이라 본의 아니게 상처를 주기도 하죠.", stress: "스트레스가 쌓이면 예민해지고 혼자 있고 싶어집니다. 몸을 움직이거나 자리를 벗어나야 풀립니다." },
  묘: { drive: "부드럽게 조율하는 기질입니다. 부딪히기보다 돌아가서 풀어 내시죠.", strength: "공감과 배려가 몸에 배어 있어서, 상대의 기분을 읽고 자리를 편하게 만듭니다.", weakness: "거절을 못 해 남의 일까지 떠안습니다. 갈등을 피하다 보면 내 마음이 뒤로 밀리죠.", stress: "지치면 조용히 거리를 둡니다. 연락이 줄고 혼자만의 자리로 들어가서 회복합니다." },
  진: { drive: "크게 보는 기질입니다. 작은 일보다 판 전체를 움직이고 싶어 하시죠.", strength: "자신감과 포부가 커서, 목표를 크게 잡고 사람을 설득합니다.", weakness: "자존심이 세서 지적을 받아들이는 데 시간이 걸립니다. 시작은 큰데 마무리가 흐려질 때가 있죠.", stress: "스트레스를 받으면 더 큰 목표를 꺼내십니다. 쉬는 것을 패배처럼 느껴서 몸의 신호를 늦게 알아챕니다." },
  사: { drive: "조용히 읽는 기질입니다. 말보다 관찰이 먼저고, 판단은 정확한 편입니다.", strength: "통찰과 집중이 뛰어나서, 사람의 마음과 상황의 흐름을 읽어 냅니다.", weakness: "마음을 잘 보여 주지 않아 오해를 삽니다. 한 번 실망하면 마음을 닫는 속도가 빠르죠.", stress: "지치면 접촉을 줄이고 조용한 곳으로 숨습니다. 혼자 정리하는 시간이 있어야 다시 사람을 만날 힘이 납니다." },
  오: { drive: "달리는 기질입니다. 생각보다 행동이 빠르고, 답답한 것을 못 견디시죠.", strength: "활력과 솔직함이 넘쳐서, 분위기를 띄우고 일을 빠르게 굴립니다.", weakness: "흥미가 식는 순간 집중도 함께 식습니다. 말을 먼저 뱉고 뒤에 수습할 때가 있죠.", stress: "스트레스를 받으면 가만히 있지를 못합니다. 밖에 나가 움직이고 사람을 만나야 풀립니다." },
  미: { drive: "품는 기질입니다. 내 사람부터 챙기고 분위기를 부드럽게 만드시죠.", strength: "다정함과 인내가 깊어서, 상대의 서운함을 먼저 알아채고 오래 곁을 지킵니다.", weakness: "마음이 여려 남의 감정에 같이 흔들립니다. 결정 앞에서 오래 망설이는 편이죠.", stress: "지치면 걱정이 꼬리를 뭅니다. 믿는 사람에게 기대어 말로 풀어야 가벼워집니다." },
  신: { drive: "돌려서 푸는 기질입니다. 막힌 길에서도 다른 길을 찾아내시죠.", strength: "재치와 임기응변이 좋아서, 어떤 자리에서도 웃음과 답을 만들어 냅니다.", weakness: "잔꾀가 습관이 되어 진심이 가려집니다. 한 가지에 오래 머무는 것을 지루해하죠.", stress: "스트레스를 받으면 농담이 늘어납니다. 웃으면서 넘기다가 혼자 있을 때 피로가 몰려오는 쪽입니다." },
  유: { drive: "기준을 세우는 기질입니다. 흐트러진 것을 보면 바로잡고 싶어 하시죠.", strength: "꼼꼼함과 자기 관리가 철저해서, 완성도가 높고 약속에 정확합니다.", weakness: "기준이 높아 자신에게도 남에게도 엄격합니다. 사소한 흠이 오래 마음에 남죠.", stress: "지치면 더 정리하고 더 확인합니다. 완벽하게 하려다 지치는 악순환이 되풀이되는 셈입니다." },
  술: { drive: "지키는 기질입니다. 내 편이라고 정한 사람과 약속은 끝까지 가시죠.", strength: "의리와 책임감이 강해서, 위기에서 도망가지 않고 자리를 지킵니다.", weakness: "경계심이 강해 마음을 여는 데 시간이 걸립니다. 배신감은 오래 머무는 편이죠.", stress: "스트레스를 받으면 주변을 예민하게 살핍니다. 믿는 사람 곁에서 쉬어야 회복이 빠릅니다." },
  해: { drive: "넉넉하게 받는 기질입니다. 크게 따지지 않고 흐름에 몸을 맡기시죠.", strength: "여유와 낙천성이 커서, 곁 사람을 편하게 하고 좋은 일을 끌어당깁니다.", weakness: "좋은 게 좋은 거라며 손해를 넘길 때가 있습니다. 거절을 못 해 부탁을 다 받는 편이죠.", stress: "지치면 먹고 자는 쪽으로 풉니다. 쉬는 건 잘하지만 생활 리듬이 흐트러지면 회복이 더뎌집니다." }
};
export const DAY_TRAIT = {
  자: { drive: "승부사 기질입니다. 드러나지 않아도 속에서는 하나하나 점수를 매기시죠.", strength: "위기 감각과 준비성이 뛰어나서, 남들이 놓친 위험을 먼저 알아챕니다.", weakness: "혼자서만 계산하다 지칩니다. 사람을 믿는 데 시간이 오래 걸리죠.", stress: "지치면 더 조용히 혼자 정리합니다. 계산이 멈추지 않아 잠이 얕아지죠." },
  축: { drive: "뚝심이 본성입니다. 한 번 믿은 것은 끝까지 놓지 않으시죠.", strength: "인내와 성실이 깊어서, 오래 걸리는 일일수록 진가가 납니다.", weakness: "마음을 말로 꺼내는 게 서툽니다. 참다가 한 번에 터지죠.", stress: "스트레스를 받으면 몸으로 버팁니다. 쉬어야 한다는 신호를 제일 늦게 받아들입니다." },
  인: { drive: "뜨거운 직진이 본성입니다. 좋아하면 숨기지 못하시죠.", strength: "솔직함과 용기가 커서, 마음먹은 일에 몸이 먼저 움직입니다.", weakness: "자존심이 상한 뒤 회복이 오래 걸립니다. 감정의 오르내림도 큰 편입니다.", stress: "지치면 혼자만의 시간이 꼭 필요합니다. 아무에게도 기대지 않고 스스로 식힙니다." },
  묘: { drive: "조심스러운 눈치꾼 기질입니다. 말 한마디를 오래 곱씹으시죠.", strength: "섬세함과 배려가 뛰어나서, 상대가 말하지 않은 서운함까지 알아챕니다.", weakness: "상처를 안에 쌓아 둡니다. 어느 날 조용히 멀어지는 것이 이 사람의 이별 방식이죠.", stress: "스트레스를 받으면 안전한 자리로 숨습니다. 혼자 충분히 쉰 뒤에야 다시 나옵니다." },
  진: { drive: "인정 욕구가 큰 본성입니다. '나를 제일로 봐 주는가'를 중요하게 여기시죠.", strength: "스스로를 믿는 힘이 커서, 큰일을 맡을수록 눈이 빛납니다.", weakness: "무시당했다는 느낌에 크게 흔들립니다. 인정받고 싶은 마음이 그만큼 큰 탓이죠.", stress: "지치면 자존심 때문에 약한 모습을 보여 주지 못합니다. 믿는 한 사람에게만 털어놓습니다." },
  사: { drive: "조용한 열정이 본성입니다. 감정을 드러내지 않아도 속에서는 뜨겁게 타고 있죠.", strength: "집중력과 직감이 뛰어나서, 한 번 마음에 둔 것은 오래 가져갑니다.", weakness: "질투와 의심을 혼자 키우기 쉽습니다. 묻지 않은 채 마음속에서 답을 먼저 정해 버리죠.", stress: "스트레스를 받으면 접촉을 끊고 생각에 잠깁니다. 정리되지 않은 감정을 안고 잠들기 쉽습니다." },
  오: { drive: "멈추기 힘든 열정이 본성입니다. 드러나는 모습과 마음의 온도 차가 작으시죠.", strength: "표현력과 추진력이 강해서, 마음이 정해지면 망설임이 없습니다.", weakness: "답이 늦으면 마음이 먼저 식을까 조바심이 들고, 그 조급함이 말투로 새어 나옵니다.", stress: "지치면 몸을 움직여야 풀립니다. 가만히 쉬는 것이 오히려 더 답답합니다." },
  미: { drive: "정이 많은 본성입니다. 끝난 일도 오래 기억하시죠.", strength: "기억력과 다정함이 좋아서, 사소한 것까지 챙깁니다.", weakness: "확인받고 싶은 마음이 커서 서운함을 쌓기 쉽습니다. '나 먼저 바라봐 줘'를 말로 못 하시죠.", stress: "스트레스를 받으면 걱정이 머리 안에서 맴돕니다. 곁에서 들어주는 사람이 있으면 빨리 풀리죠." },
  신: { drive: "거리 조절의 달인입니다. 마음의 마지막 한 칸은 쉽게 내주지 않으시죠.", strength: "상황 판단과 유머가 좋아서, 어색한 공기를 푸는 재주가 있습니다.", weakness: "진지한 순간에 한 발 물러섭니다. 마음을 보여 주는 것을 어려워하죠.", stress: "지치면 더 가볍게 굽니다. 웃음으로 덮다가 혼자 있을 때 진이 빠집니다." },
  유: { drive: "완벽주의가 본성입니다. 좋아하는 사람의 습관 하나까지 기억하시죠.", strength: "세심함과 정성이 깊어서, 대충이 없는 사랑과 일을 합니다.", weakness: "기준에 어긋날 때 서운함을 정확히 쌓습니다. 실망을 말로 푸는 것이 숙제죠.", stress: "스트레스를 받으면 확인하고 또 확인합니다. 체크리스트가 늘면서 더 지칩니다." },
  술: { drive: "한 번이면 끝인 마음입니다. 좋아하면 아낌없이, 싫으면 끝까지 가시죠.", strength: "충성심과 정직이 강해서, 내 사람을 향한 편들기가 확실합니다.", weakness: "의심이 생길 때 확인부터 합니다. 그 확인이 상대에게는 추궁처럼 들릴 때가 있습니다.", stress: "지치면 믿는 사람 곁을 찾습니다. 혼자보다 내 편 옆에서 회복이 빠르죠." },
  해: { drive: "다 주고 싶은 마음이 본성입니다. 계산 없이 베푸는 쪽이시죠.", strength: "넉넉함과 포용이 커서, 받은 것보다 더 돌려줍니다.", weakness: "관계에서 계산이 느슨해 손해를 많이 봅니다. 미움이 오래가지 않아 같은 실수를 반복하죠.", stress: "스트레스를 받으면 잘 먹고 잘 자는 쪽으로 풉니다. 아무 계획 없이 쉬는 시간이 가장 효과적입니다." }
};
const ZI_LOVE_FACE = {
  자: { approach: "연락을 자주 하지는 않지만, 필요할 때는 정확한 타이밍에 나타나 챙기십니다. 좋아한다는 말보다 행동이 먼저라서, 상대는 어느 날 문득 그 다정함을 알아보게 되죠.", caution: "마음이 있어도 티를 잘 내지 않으니, 상대가 '관심이 없는 건가' 하고 먼저 지칠 수 있습니다. 확신이 섰다면 말 한마디로 마음을 보여 주시면 좋겠습니다." },
  축: { approach: "천천히 다가가되, 한 번 잡은 약속은 오래 지키십니다. 만남의 간격을 조금씩 좁히면서 상대가 편해지기를 기다리는 쪽이죠.", caution: "표현이 적어 무뚝뚝해 보일 수 있습니다. 다정함이 말보다 행동에 실려 있으니, 초반에는 그 마음이 잘 보이지 않을 뿐입니다." },
  인: { approach: "마음이 생기면 먼저 말하고, 연락도 만남도 앞장서서 잡으십니다. 좋아한다는 마음을 숨기지 않으니, 상대는 이 확신을 금방 알아봅니다.", caution: "속도가 빨라 상대가 부담을 느낄 수 있습니다. 재촉이 아니라 확신이라는 것만 한 번 말해 주시면, 상대도 그 속도에 안심하고 올라탑니다." },
  묘: { approach: "먼저 다가가기보다 기다리시는 쪽입니다. 그사이 상대의 기분을 세심하게 살피고, 불편한 자리는 조용히 정리해 두시죠.", caution: "기다리는 사이에 마음이 식은 것처럼 보일 수 있습니다. 호감이 있다는 신호만 한 번씩 분명하게 보여 주시면 충분합니다." },
  진: { approach: "마음에 들면 규모 있게 표현하십니다. 좋은 자리를 골라 함께 가고, 앞으로의 계획까지 이야기하면서 상대의 하루를 넓혀 주시죠.", caution: "'나를 제일로 봐 주는가'를 일찍부터 중요하게 여기시면 상대가 부담을 느낍니다. 그 기대는 조금 늦게 꺼내시는 쪽이 낫습니다." },
  사: { approach: "거리를 두고 지켜보다가 결정적인 순간에만 다가갑니다. 말수는 적지만 상대가 좋아하는 것은 정확히 기억하고 챙기시죠.", caution: "알 듯 말 듯한 태도가 매력이자 오해의 원인입니다. 마음이 있다는 사실은 한 번 분명하게 말해 주시면 좋겠습니다." },
  오: { approach: "좋으면 바로 표현하십니다. 연락이 잦고 함께할 일을 먼저 만들어서, 상대의 하루를 빠르게 채워 가죠.", caution: "답이 느리면 조급해져서 재촉하게 됩니다. 사람마다 속도가 다르다는 것만 기억하시면, 그 조급함도 다정함으로 바뀝니다." },
  미: { approach: "상대를 먼저 배려하고, 좋아하는 것을 기억해 조용히 챙기십니다. 마음이 깊어도 표현은 은근해서, 상대는 천천히 이 따뜻함을 알아봅니다.", caution: "서운함을 말로 꺼내지 않으니 상대는 눈치채지 못합니다. 한 번은 말로 알려 주시면, 그 서운함이 쌓이지 않습니다." },
  신: { approach: "말과 웃음으로 분위기를 만드십니다. 상대를 웃게 하는 사이에 거리가 자연스럽게 좁혀지죠.", caution: "가볍게 보일 수 있습니다. 진지한 마음은 진지한 표정으로 한 번 전해 주시면 좋겠고, 그 한 번이 관계의 깊이를 정합니다." },
  유: { approach: "호감이 생기면 정성으로 보여 주십니다. 시간을 정확히 지키고 준비한 것을 세심하게 챙겨서, 상대에게 '대충 대하지 않는 사람'이라는 인상을 남기죠.", caution: "기준이 높아 상대가 긴장할 수 있습니다. 작은 흠은 넘기는 연습을 하시면, 상대도 이 앞에서 편해집니다." },
  술: { approach: "한 번 마음을 정하면 오래 가십니다. 표현이 거칠어도 진심은 분명해서, 상대는 시간이 지날수록 이 마음을 믿게 됩니다.", caution: "경계심이 강해 초반에는 벽이 느껴질 수 있습니다. 마음을 여는 데 시간이 걸리는 만큼 오래 간다고 알려 주시면 좋겠습니다." },
  해: { approach: "넉넉하게 대하고 잘 웃으시며 크게 따지지 않으니, 상대가 편하게 다가옵니다. 함께 있으면 마음이 놓이는 사람이죠.", caution: "좋은 게 좋은 거라 넘기다 보면 진짜 마음이 전해지지 않을 때가 있습니다. 좋아한다는 말은 한 번쯤 분명하게 해 주시면 좋겠습니다." }
};
const ZI_LOVE_HEART = {
  자: { express: "상대의 생활 리듬을 외워 두고 필요한 것을 미리 준비해 두십니다. 말보다 셈이 앞서는 다정함이라, 상대는 어느 날 문득 '이 사람이 나를 이렇게까지 챙겼구나'를 알아차리죠.", hurt: "마음이 확인되지 않으면 서운함을 혼자 계산하고, 말 대신 거리를 둡니다. 상대는 이유를 모른 채 멀어지는 느낌만 받게 되죠." },
  축: { express: "기념일보다 평범한 날의 자리를 지키십니다. 매일 같은 약속을 지키는 것으로 마음을 증명하니, 상대는 그 반복을 신뢰로 받아들입니다.", hurt: "표현이 없다는 말을 들으면 미안하다는 말 대신 더 버티게 됩니다. 사과가 늦어지는 지점에서 서로가 상하니, 그럴 때는 말 한마디가 먼저입니다." },
  인: { express: "마음이 깊어질수록 표현도 커집니다. 상대를 자랑하고 앞장서서 지키려 하니, 상대는 이 사랑을 의심할 틈이 없죠.", hurt: "상대가 흔들리면 서운함보다 화가 먼저 나옵니다. 사랑이 커서 생기는 반응인데 상대는 세게 느끼니, 화가 가라앉은 뒤에 마음을 전하시면 좋겠습니다." },
  묘: { express: "다정함이 생활에 배어 있습니다. 말없이 챙기고 상대의 기분을 먼저 살피니, 상대는 이 곁에서 마음이 편해집니다.", hurt: "서운한 일을 그때 말하지 않고 모아 두십니다. 그러다 어느 날 조용히 멀어지는데, 상대는 그 이유를 한참 뒤에 알게 되죠. 서운함은 그날 한 문장으로 꺼내 두시면 한결 수월할 겁니다." },
  진: { express: "상대를 내 사람으로 확실히 띄워 주십니다. 소개하고 자랑하고 지키는 데 진심이라, 상대는 이 곁에서 자기 인생도 커지는 것 같다고 느낍니다.", hurt: "무시당했다고 느끼면 크게 흔들리고, 존중이 확인되지 않으면 마음이 먼저 닫힙니다. 그럴 때는 '나는 존중받고 싶어'라고 알려 주시는 것이 낫습니다." },
  사: { express: "말보다 시선과 자리로 표현하십니다. 상대가 힘들 때 조용히 옆에 있어 주는 쪽이라, 상대는 나중에야 이 마음을 알아봅니다.", hurt: "의심이 한 번 생기면 확인하지 않고 혼자 결론을 내립니다. 그 침묵이 상대에게는 냉정으로 보이니, 의심이 들 때는 확인하는 말이 먼저입니다." },
  오: { express: "표현이 뜨겁습니다. 좋아하는 마음을 숨기지 않고 하루의 대부분을 상대와 나누고 싶어 하니, 상대는 이 마음을 의심할 필요가 없죠.", hurt: "반응이 시원찮으면 마음이 먼저 식을까 조바심이 납니다. 그래서 확인을 재촉하게 되니, 상대의 속도도 존중해 주시면 좋겠습니다." },
  미: { express: "챙기는 쪽이 먼저입니다. 상대가 말하기 전에 필요한 것을 알아채고 조용히 준비해 두니, 상대는 이 곁에서 오래가는 다정함을 느낍니다.", hurt: "나는 이만큼 기억하는데 상대는 잊었다는 생각이 들 때 서운합니다. 말하지 않으면 오래 마음에 남으니, 그럴 때는 기억해 달라고 한 번 말해 두는 편이 낫습니다." },
  신: { express: "대화로 사랑하십니다. 웃고 떠들다가 결정적인 순간에 진심을 꺼내니, 상대는 이 말에 담긴 마음을 뒤늦게 알아봅니다.", hurt: "진지한 순간에 한 발 물러서다 보니, 상대가 '나를 진짜 좋아하나' 하고 의심하게 됩니다. 진심을 전할 때는 물러서지 말고 마주 보시면 좋겠습니다." },
  유: { express: "정성으로 준비하십니다. 말보다 준비된 것으로 마음을 보여 주는 쪽이라, 상대는 나중에야 그 정성을 알아보고 감동하죠.", hurt: "실망이 생기면 그 자리에서 말하기보다 마음에 담아 둡니다. 그러면 표정이 먼저 식어서 상대가 이유를 묻게 되니, 실망은 그날 가볍게 꺼내 두시는 게 좋습니다." },
  술: { express: "내 사람을 확실히 편드십니다. 다른 사람 앞에서도 상대를 먼저 챙기니, 상대는 이 사람이 내 편이 되어 줄 사람이라고 믿습니다.", hurt: "의심이 생기면 확인부터 하다 보니, 그 확인이 상대에게는 추궁으로 들립니다. 확인하기 전에 믿는 쪽을 한 번 골라 보시면 좋겠습니다." },
  해: { express: "표현이 단순하십니다. 함께 먹고 웃는 일상으로 마음을 보여 주고, 상대가 힘들 때 가장 먼저 달려가니, 상대는 이 마음을 어렵지 않게 알아봅니다.", hurt: "받은 것보다 더 줬다는 마음이 들 때 서운합니다. 그런데 미움은 오래가지 않으니, 서운함은 그날 말로 풀고 넘기시면 됩니다." }
};
const ZI_WORK = {
  자: { style: "일이 들어오면 먼저 판을 읽고, 손해 볼 일을 걸러 낸 뒤 요구 사항을 정확히 정리해 두십니다. 준비가 끝난 뒤에 움직이니 마감이 다가올수록 강해지죠.", team: "회의에서는 말수가 적지만 결정적인 한마디를 하십니다. 준비된 사람이라는 인상이 남아서, 팀은 이 말을 귀담아듣습니다." },
  축: { style: "속도보다 완성도를 보십니다. 한 번 맡으면 중간에 손을 떼지 않고 끝까지 가니, 맡긴 일은 믿고 기다려도 됩니다.", team: "말보다 결과로 보여 주는 편이라 조용하지만, 자리를 비우지 않으니 팀이 기대는 부분이 큽니다." },
  인: { style: "방향이 정해지면 앞장서서 밀고 나가고, 답답한 판은 먼저 깨고 보십니다. 결단력이 강해 멈춰 있던 일을 움직이게 만듭니다.", team: "추진력이 강해 판을 끌고 가지만, 주변의 속도를 기다리는 데는 시간이 걸립니다. 한 번씩 뒤를 돌아봐 주시면 팀이 더 잘 따라옵니다." },
  묘: { style: "사람 사이의 결을 맞추며 일하고, 갈등이 생기면 정면보다 돌아서 푸십니다. 그래서 부서진 관계를 다시 잇는 데 강합니다.", team: "분위기를 부드럽게 만들고 말하지 않은 불만을 먼저 알아챕니다. 다만 거절을 못 해 일이 몰리니, 한 번씩 선을 그어 주시면 좋겠습니다." },
  진: { style: "큰 그림부터 잡고 목표를 크게 세운 뒤 사람을 설득해 끌어오십니다. 판을 키우는 데는 이만한 사람이 없습니다.", team: "판을 키우는 쪽이지만 세부와 마무리는 다른 손을 빌릴 때가 있습니다. 마무리 파트너를 곁에 두면 훨씬 멀리 갑니다." },
  사: { style: "조용히 지켜보다가 정확한 순간에 움직이십니다. 말보다 타이밍으로 승부하니, 남들이 놓친 기회를 잡아내죠.", team: "말수가 적어 마음을 알기 어렵지만 맡은 부분은 빈틈이 없습니다. 신뢰가 쌓이면 가장 든든한 사람이 됩니다." },
  오: { style: "빠르게 시작하고 크게 움직이십니다. 답답한 절차를 오래 견디지 못하지만, 멈춰 있던 일을 단번에 굴리는 데 강하죠.", team: "분위기를 띄우고 일을 빠르게 굴리지만, 마무리와 확인이 느슨해질 때가 있습니다. 끝날 때 한 번만 되짚어 보시면 좋겠습니다." },
  미: { style: "맡은 사람을 챙기며 일하십니다. 혼자 잘하기보다 함께 잘하는 쪽이라, 팀의 속도보다 팀의 온도를 올리죠.", team: "팀의 분위기를 부드럽게 만들고 힘든 사람을 먼저 봅니다. 다만 결정을 미루다 일이 밀리니, 정할 일은 시간을 정해 두고 정하시면 됩니다." },
  신: { style: "막힌 길에서 다른 길을 찾으십니다. 임기응변이 빨라서 예상 밖의 상황에서도 답을 만들어 내죠.", team: "어색한 자리를 웃음으로 풀고 회의를 굴리는 재주가 있습니다. 다만 한 가지에 오래 머무는 일을 지루해하니, 변화를 섞어 주시면 좋겠습니다." },
  유: { style: "기준을 세우고 정확하게 마무리하십니다. 흐트러진 것을 그냥 두지 못해서, 이 손을 거친 일은 정돈돼 보이죠.", team: "자료와 일정이 이 손을 거치면 정돈됩니다. 다만 기준이 높아 함께 일하는 사람이 긴장하니, 잘한 부분은 먼저 말해 주시면 좋겠습니다." },
  술: { style: "맡은 일은 조용히 지키고, 위기에서 자리를 비우지 않으십니다. 흔들리는 순간에 가장 믿을 수 있는 사람이죠.", team: "내 편과 남의 편을 확실히 나누고, 한 번 신뢰하면 끝까지 함께합니다. 그 믿음이 팀을 단단하게 만듭니다." },
  해: { style: "넉넉하게 일하고 크게 따지지 않으시며 흐름에 몸을 맡깁니다. 그래서 무거운 일도 가볍게 풀어내죠.", team: "분위기를 편하게 만들고 부탁을 잘 받아 주지만, 일이 한쪽으로 몰릴 수 있습니다. 몰리기 전에 나눠 달라고 말해 주시면 됩니다." }
};
const ZI_MONEY = {
  자: { money: "새는 돈을 싫어해서 작은 지출도 기억하시고, 쓸 곳과 아낄 곳을 정확히 나누십니다. 그래서 통장은 조용히 불어나죠.", decide: "큰 결정 앞에서는 경우의 수를 여러 개 돌려보고, 손해 볼 가능성을 먼저 확인한 뒤에 움직입니다. 그 신중함이 손해를 막아 주는 셈입니다." },
  축: { money: "크게 쓰기보다 오래 모으시고, 한 번 정한 소비 습관을 오래 유지합니다. 그래서 돈이 새는 구멍이 적죠.", decide: "결정이 느린 대신 한 번 정하면 흔들리지 않습니다. 그 뚝심이 큰일에서 빛을 발합니다." },
  인: { money: "마음에 들면 크게 쓰시고, 아끼는 데는 인색하지 않습니다. 돈은 쓰는 만큼의 즐거움을 준다고 믿으시죠.", decide: "결정이 빠릅니다. 고민이 길어지면 답답해서 먼저 지르시니, 그 속도만큼 결과도 빨리 확인하게 됩니다." },
  묘: { money: "안전한 쪽을 고르고, 충동구매보다 필요한 것만 사십니다. 그래서 돈이 새는 일이 적죠.", decide: "사람과의 관계를 먼저 생각해서, 이 결정으로 누가 상처받는지를 살핀 뒤에 정하십니다. 그 배려가 오래가는 관계를 만듭니다." },
  진: { money: "체면과 규모에 쓰는 편이라 있어 보이는 쪽에 약하십니다. 그래서 지출이 커 보이지만, 그만큼 사람을 끌어오죠.", decide: "크게 보고 결정해서 작은 손해는 넘기고 큰 방향을 택하십니다. 그 시야가 큰 판에서 빛을 발합니다." },
  사: { money: "말수는 적지만 지출 기록은 정확하십니다. 어디에 얼마를 썼는지 늘 알고 계시죠.", decide: "혼자 오래 생각하고 확신이 서면 조용히 움직입니다. 그 확신은 흔들리지 않으니, 결정을 내린 뒤에는 뒤를 돌아보지 않으셔도 좋습니다." },
  오: { money: "지금의 기분에 쓰셔서 갖고 싶으면 먼저 사고 보는 편입니다. 그래서 즐거움은 크지만 통장은 가벼워지기 쉽죠.", decide: "빠르게 정하시고, 길게 고민하는 자리를 견디지 못합니다. 그 속도만큼 결과도 빨리 배우게 되죠." },
  미: { money: "사람에게 쓰는 편이라 나보다 곁 사람에게 먼저 지출하십니다. 그 마음이 관계를 두텁게 만듭니다.", decide: "여러 사람의 형편을 저울질하다 보니 마음이 약한 쪽으로 기우십니다. 그럴 때는 내 형편도 함께 놓고 보시면 좋겠습니다." },
  신: { money: "요령 있게 써서 같은 것을 더 싸게 사는 재주가 있습니다. 그래서 적은 돈으로도 알뜰하게 누리시죠.", decide: "여러 안을 비교하며 유리한 쪽을 찾지만, 계산만 늘다 결정이 늦어질 때가 있습니다. 비교는 세 가지 안에서 멈추시는 것이 좋습니다." },
  유: { money: "기준이 분명해서 값보다 품질을 보십니다. 비싸도 오래 쓸 것은 사고, 싸다고 금방 버릴 것은 사지 않죠.", decide: "숫자와 조건을 꼼꼼히 확인한 뒤에 결정하십니다. 그 꼼꼼함이 손해를 막아 줍니다." },
  술: { money: "의리에 써서 내 사람 일에는 아끼지 않으시고, 모르는 사람에게는 신중합니다. 그 기준이 돈을 지켜 주죠.", decide: "한 번 믿은 쪽을 따르지만, 의심이 생기면 결정을 미룹니다. 의심이 들 때는 기준을 다시 확인해 보시면 좋겠습니다." },
  해: { money: "흐름대로 쓰셔서 좋은 게 좋아 베푸는 지출이 많습니다. 그 넉넉함이 좋은 인연을 불러오죠.", decide: "복과 인연을 믿고 계산보다 '될 것 같다'는 감각으로 정하십니다. 그 감각이 통할 때가 많지만, 큰돈 앞에서는 한 번만 숫자를 확인해 보시면 좋겠습니다." }
};
const ZI_LOVE_GENDER = {
  male: {
    자: "남성이라면 이 승부사 기질이 연애에서 '조용한 책임감'으로 드러납니다. 좋아하는 사람의 생활 패턴을 외워 두고 필요한 것을 미리 마련해 두지만, 그 과정을 말로 설명하지 않죠. 상대는 한참 뒤에야 그 준비를 알아차리고, 그때부터 이 사람을 오래 믿을 사람으로 봅니다. 다만 확신이 설 때까지 말을 아끼면 상대가 먼저 지치니, 마음이 정한 날에는 짧게라도 알려 주는 편이 낫습니다.",
    축: "남성이라면 이 뚝심이 연애에서 '흔들리지 않는 자리'로 드러납니다. 좋아한다는 말보다 매일 같은 시간에 연락하고 약속을 지키는 쪽이라, 상대는 이 사람의 자리가 비지 않는다는 것만으로 안심합니다. 다만 무뚝뚝한 말투가 무관심으로 읽히기 쉬우니, 마음이 있다는 사실은 한 달에 한 번이라도 말로 꺼내 두시면 좋겠습니다.",
    인: "남성이라면 이 직진이 연애에서 '확신을 주는 추진력'으로 드러납니다. 마음이 생기면 먼저 고백하고 만남의 자리도 앞장서서 잡아서, 상대는 이 마음을 의심할 틈이 없죠. 다만 그 속도가 상대에게는 재촉으로 느껴질 수 있으니, 밀어붙이는 대신 기다리는 자리도 한 번씩 만들어 두시면 관계가 더 오래 갑니다.",
    묘: "남성이라면 이 섬세함이 연애에서 '말없이 맞춰 주는 배려'로 드러납니다. 상대가 불편해하는 자리를 조용히 치우고, 좋아하는 것을 다음 만남에 미리 준비해 두죠. 다만 그 배려를 설명하지 않아 무심한 사람으로 보이기 쉬우니, 한 번씩 '네가 좋아할 것 같아서'라는 말을 붙여 주시면 마음이 훨씬 잘 전해집니다.",
    진: "남성이라면 이 자존심이 연애에서 '큰 약속을 지키는 힘'으로 드러납니다. 앞으로의 계획을 구체적으로 그려 말하고, 그 계획에 상대를 당당히 넣어 두죠. 그래서 상대는 이 사람과 함께면 내 인생도 넓어지겠다는 기대를 품습니다. 다만 존중이 확인되지 않으면 마음이 빨리 닫히니, 서운한 지점은 자존심으로 덮지 말고 그날 말해 두는 편이 낫습니다.",
    사: "남성이라면 이 열정이 연애에서 '한 사람에게만 쏟는 집중'으로 드러납니다. 다른 사람에게는 무심한데 마음에 든 사람의 일은 정확히 기억하고, 결정적인 순간에만 말을 거죠. 그래서 상대는 이 사람의 관심을 확인하고 싶어 자꾸 다가옵니다. 다만 의심을 혼자 키우면 이유 없이 차가워지니, 확인되지 않은 일은 결론 내리지 말고 물어보시는 편이 낫습니다.",
    오: "남성이라면 이 열정이 연애에서 '빠르게 깊어지는 온도'로 드러납니다. 좋아하면 연락과 만남의 간격을 확 줄이고, 상대의 하루에 먼저 들어가려 하죠. 그래서 관계가 시작되는 속도가 남들보다 빠른 편입니다. 다만 상대가 속도를 못 따라오면 답답함이 말투로 나가니, 하루에 한 번은 연락을 미뤄 두고 상대의 리듬을 기다려 보시면 좋습니다.",
    미: "남성이라면 이 정이 연애에서 '말없이 오래 챙기는 힘'으로 드러납니다. 기념일보다 평소에 필요한 것을 먼저 챙기고, 상대의 가족과 친구 이야기까지 기억해 두죠. 다만 자기 서운함은 잘 말하지 않아 상대가 알아채지 못하니, '나도 이 부분은 서운했어'를 한 번쯤 꺼내 두시면 관계가 한결 편해집니다.",
    신: "남성이라면 이 재치가 연애에서 '웃다가 빠져드는 대화'로 드러납니다. 상대를 웃게 만들다가도 결정적인 순간에 진심을 꺼내서, 그 낙차가 매력으로 남죠. 다만 진지한 자리에서 한 발 물러서면 상대가 이 사람의 속을 가늠하다 지치니, 진심을 전할 때만큼은 물러서지 마시면 좋겠습니다.",
    유: "남성이라면 이 꼼꼼함이 연애에서 '대충 하지 않는 정성'으로 드러납니다. 약속 시간을 정확히 지키고, 준비한 것을 말보다 먼저 내놓아서 상대는 이 사람에게 신뢰를 맡깁니다. 다만 어긋난 것을 지적부터 하면 상대가 굳어 버리니, 먼저 고마웠던 일을 꺼내고 아쉬운 것은 그 뒤에 말해 주시면 좋습니다.",
    술: "남성이라면 이 의리가 연애에서 '내 사람을 지키는 편'으로 드러납니다. 상대가 곤란한 자리에 있으면 이유를 묻기 전에 먼저 나서고, 그 뒤로도 그 일을 오래 기억하죠. 다만 의심이 생기면 물음이 추궁처럼 들리니, 확인하기 전에 마음이 어디로 기우는지 먼저 보시면 관계가 더 단단해집니다.",
    해: "남성이라면 이 넉넉함이 연애에서 '받아 주는 그릇'으로 드러납니다. 상대의 서툰 말과 실수를 크게 따지지 않고 넘겨서, 이 곁에서는 긴장을 내려놓게 되죠. 다만 좋은 게 좋은 거라 넘기다 보면 정작 자기 마음이 전해지지 않으니, 좋아한다는 말과 서운한 말은 따로 한 번씩 꺼내 주시면 좋겠습니다."
  },
  female: {
    자: "여성이라면 이 승부사 기질이 연애에서 '먼저 알아채는 눈'으로 드러납니다. 상대가 말하지 않은 서운함을 표정에서 읽고, 필요한 것을 소리 없이 준비해 두죠. 그래서 상대는 이 사람에게 자기 이야기를 먼저 꺼내게 되고, '나를 이렇게까지 알아주는 사람'으로 오래 기억합니다. 다만 그 챙김이 당연해지면 확인받고 싶은 마음이 쌓이니, 서운한 날에는 그 자리에서 한 문장 꺼내 두는 편이 낫습니다.",
    축: "여성이라면 이 뚝심이 연애에서 '기다릴 줄 아는 마음'으로 드러납니다. 상대가 서두르지 않아도 자기 자리를 지키며 매일 같은 시간에 연락하고, 그 반복으로 신뢰를 쌓죠. 그래서 상대는 이 사람 앞에서 약속을 가볍게 말하지 않게 됩니다. 다만 참아 둔 서운함을 마지막에 한꺼번에 꺼내면 상대가 놀라니, 작은 서운함은 그날 짧게 말해 두시는 편이 관계를 지킵니다.",
    인: "여성이라면 이 직진이 연애에서 '숨기지 않는 설렘'으로 드러납니다. 좋아한다는 마음이 말과 표정에 그대로 실려서, 상대는 언제 이 사람이 마음을 열었는지 정확히 알게 되죠. 밀당을 하지 않으니 관계가 빨리 깊어지고, 그 속도가 오히려 안심을 줍니다. 다만 서운함이 얼굴에 먼저 올라오면 상대가 위축되니, 화가 가라앉은 뒤에 말을 꺼내는 편이 낫습니다.",
    묘: "여성이라면 이 섬세함이 연애에서 '말하지 않아도 통하는 다정함'으로 드러납니다. 상대의 목소리 톤만 달라져도 알아채고, 그날의 대화를 곱씹어 다음 만남에서 조용히 챙기죠. 그래서 상대는 이 사람에게 약한 모습을 보여도 괜찮다고 느낍니다. 다만 서운함을 안에 쌓아 두면 어느 날 조용히 멀어지게 되니, 그날 한 문장으로 꺼내 두시는 편이 훨씬 낫습니다.",
    진: "여성이라면 이 자존심이 연애에서 '사람을 세워 주는 힘'으로 드러납니다. 상대의 장점을 정확히 짚어 말해 주고, 그 사람이 더 크게 보이도록 자리를 만들어 주죠. 그래서 상대는 이 곁에서 자기가 나아진 것 같은 기분을 받습니다. 다만 존중받지 못한다고 느끼면 마음이 빠르게 닫히니, 그 순간만큼은 참지 말고 무엇이 서운했는지 말해 두시면 좋습니다.",
    사: "여성이라면 이 집중이 연애에서 '은근한 다가감'으로 드러납니다. 좋아하는 사람의 취향과 습관을 조용히 모아 두고, 결정적인 순간에만 그 마음을 내보이죠. 그래서 상대는 이 사람의 관심을 확인하고 싶어 자꾸 다가오게 됩니다. 다만 확인되지 않은 일을 혼자 결론 내리면 관계가 이유 없이 식으니, 의심이 들 때는 짐작 대신 한 번 물어보는 편이 낫습니다.",
    오: "여성이라면 이 열정이 연애에서 '기분 좋은 솔직함'으로 드러납니다. 좋아하는 마음을 아끼지 않고 말하며, 함께할 일을 먼저 만들어서 상대의 하루에 자연스럽게 들어가죠. 그래서 상대는 이 사람 앞에서 눈치를 볼 일이 없습니다. 다만 답이 늦으면 조급함이 말투로 새어 나가니, 기다리는 시간을 정해 두고 그 안에서는 연락을 미뤄 두는 편이 낫습니다.",
    미: "여성이라면 이 정이 연애에서 '오래 기억하는 다정함'으로 드러납니다. 상대가 좋아하는 것과 싫어한 것을 몇 달 뒤에도 기억하고, 말없이 준비해 두죠. 그래서 상대는 이 사람에게 자기 이야기를 반복해서 하지 않아도 됩니다. 다만 참고 참다 서운함이 한 번에 터지면 상대는 영문을 모르니, 기억하고 있다는 것과 서운하다는 것을 그때그때 나눠 말해 두시면 좋습니다.",
    신: "여성이라면 이 재치가 연애에서 '지루할 틈 없는 대화'로 드러납니다. 상대의 말을 받아 웃기면서도, 마음의 결정적인 한 칸은 쉽게 내주지 않아 호기심을 남기죠. 그래서 상대는 이 사람과의 대화가 끝나지 않기를 바랍니다. 다만 가벼운 말투가 진심까지 가볍게 보이게 하니, 마음이 깊어진 순간에는 웃지 않고 한 번 진지하게 전해 보시면 좋습니다.",
    유: "여성이라면 이 꼼꼼함이 연애에서 '정성스러운 배려'로 드러납니다. 상대의 일정과 컨디션을 기억해 두고 미리 챙기며, 준비한 것을 조용히 내놓죠. 그래서 상대는 이 사람에게 대충 대하지 않는다는 인상을 받습니다. 다만 기준에 어긋난 일이 쌓이면 표정이 먼저 식으니, 실망은 그날 가볍게 말해 두는 편이 관계를 오래 지킵니다.",
    술: "여성이라면 이 의리가 연애에서 '한결같은 편들기'로 드러납니다. 사람들 앞에서 상대를 먼저 세워 주고, 뒤에서는 그 사람 이야기를 함부로 하지 않죠. 그래서 상대는 이 사람이 내 편이라는 확신을 갖습니다. 다만 의심이 올라오면 물음이 추궁처럼 들리기 쉬우니, 그날은 혼자 삭히지 말고 마음을 먼저 꺼내 두시면 좋습니다.",
    해: "여성이라면 이 넉넉함이 연애에서 '받은 것보다 더 주는 마음'으로 드러납니다. 상대가 힘들다는 말을 꺼내기 전에 먼저 알아채고, 먹을 것과 시간을 아끼지 않죠. 그래서 상대는 이 곁에서 마음이 풍족해진다고 느낍니다. 다만 계산 없이 주다 보면 정작 자기 마음은 뒤로 밀리니, 오늘은 내가 어떤지 한 번쯤 말해 두시면 좋습니다."
  }
};
const ZI_TRAIT_GENDER = {
  male: {
    자: "남성이라면 이 승부사 기질이 '위기를 먼저 재는 판단력'으로 강점을 냅니다. 일이 커지기 전에 손해 볼 부분을 계산해 걸러 내고, 대안을 미리 준비해 두죠. 그래서 이 사람이 들어간 일은 큰 사고 없이 굴러갑니다. 다만 혼자 계산하고 혼자 결정하다 지치기 쉬우니, 판단의 근거를 한 번씩 꺼내 팀에 맡겨 두시면 좋습니다.",
    축: "남성이라면 이 뚝심이 '버티는 힘'으로 강점을 냅니다. 남들이 포기하는 지점에서도 자리를 지키고, 끝까지 해내서 결과를 만들어 내죠. 그래서 어려운 일을 맡길 사람을 찾을 때 이 이름이 먼저 나옵니다. 다만 혼자 버티는 데 익숙해 도움을 청하지 않으니, 힘든 시기에는 먼저 손을 내미는 연습을 해 두시면 오래 갑니다.",
    인: "남성이라면 이 직진이 '결정을 끊는 힘'으로 강점을 냅니다. 방향이 정해지면 망설임 없이 밀고 나가고, 그 결단으로 흔들리던 판을 정리하죠. 그래서 이 사람이 앞에 서면 일의 속도가 달라집니다. 다만 속도가 빠른 만큼 주변의 느린 걸음을 놓칠 때가 있으니, 결정 전에 곁의 속도를 한 번 확인해 주시면 팀이 오래 따라옵니다.",
    묘: "남성이라면 이 섬세함이 '조용히 조율하는 힘'으로 강점을 냅니다. 부딪히는 자리에서 정면으로 나서기보다 돌아서서 풀 길을 찾고, 그 사이에 상처받은 사람을 먼저 챙기죠. 그래서 이 사람이 중간에 있으면 갈등이 길어지지 않습니다. 다만 속마음을 잘 말하지 않아 무심해 보이니, 생각을 한 줄로 정리해 말해 두시면 신뢰가 더 빨리 쌓입니다.",
    진: "남성이라면 이 자존심이 '큰 판을 여는 힘'으로 강점을 냅니다. 목표를 크게 잡고 사람을 설득해 함께 갈 방향을 만들어서, 이 사람이 맡으면 일의 규모가 달라집니다. 다만 지적을 자존심 문제로 받아들이면 성장이 늦어지니, 틀린 부분은 인정하고 고칠 것만 골라 들어 보시면 판이 더 커집니다.",
    사: "남성이라면 이 조용한 열정이 '한 우물을 파는 집중'으로 강점을 냅니다. 말수는 적지만 맡은 부분은 빈틈없이 끝내고, 남들이 놓친 흐름을 읽어 내죠. 그래서 이 사람이 붙은 일은 완성도가 높습니다. 다만 의심을 오래 붙들면 판단이 흐려지니, 사실을 확인한 뒤에 마음을 정하시면 좋습니다.",
    오: "남성이라면 이 열정이 '일을 빨리 굴리는 힘'으로 강점을 냅니다. 망설이는 자리에서 먼저 시작하고, 몸으로 뛰어 주변을 끌어당기죠. 그래서 멈춰 있던 일이 이 사람을 만나면 다시 움직입니다. 다만 마무리와 확인이 느슨해지기 쉬우니, 끝날 때 한 번만 처음으로 돌아가 점검해 보시면 좋습니다.",
    미: "남성이라면 이 정이 '사람을 오래 챙기는 힘'으로 강점을 냅니다. 말보다 먼저 나서서 힘든 사람을 돌보고, 그 일을 오래 기억해 두죠. 그래서 이 사람 곁에는 어려울 때 도움을 받은 사람이 남습니다. 다만 남의 일을 먼저 챙기다 자기 몫을 뒤로 미루니, 오늘 할 일 중 하나만 내 것으로 정해 두시면 좋습니다.",
    신: "남성이라면 이 재치가 '돌파구를 만드는 순발력'으로 강점을 냅니다. 정해진 길이 막히면 다른 길을 즉석에서 만들어 내고, 어색한 자리도 웃음으로 풀죠. 그래서 이 사람이 들어간 판은 예상 밖의 답을 얻습니다. 다만 매일 같은 일이 반복되면 흥미가 빨리 식으니, 중요한 일에는 마감과 중간 점검을 붙여 두시면 좋습니다.",
    유: "남성이라면 이 꼼꼼함이 '기준을 지키는 힘'으로 강점을 냅니다. 일의 순서와 규칙을 분명히 세우고, 그 기준으로 결과의 질을 지켜 내죠. 그래서 이 사람이 맡은 일은 다시 손볼 일이 적습니다. 다만 기준이 높아 곁의 사람이 위축되기 쉬우니, 잘한 것을 먼저 짚어 주고 아쉬운 것은 나중에 말해 주시면 좋습니다.",
    술: "남성이라면 이 의리가 '위기에서 자리를 지키는 힘'으로 강점을 냅니다. 어려운 순간에 도망가지 않고, 한 번 맡은 사람과 약속을 끝까지 지키죠. 그래서 팀이 흔들릴 때 이 이름이 가장 먼저 불립니다. 다만 경계심이 강해 새 사람을 받아들이는 데 시간이 걸리니, 첫 만남에서 한 번만 먼저 문을 열어 주시면 훨씬 빨리 신뢰가 쌓입니다.",
    해: "남성이라면 이 넉넉함이 '무거운 일을 가볍게 푸는 힘'으로 강점을 냅니다. 큰 실수도 크게 따지지 않고 넘겨서, 팀이 실패를 두려워하지 않게 되죠. 그래서 어려운 시기에 이 사람이 있으면 판이 무너지지 않습니다. 다만 부탁을 다 받아 주다 일이 한쪽으로 몰리니, 몰리기 전에 나눠 달라는 말을 먼저 꺼내 주시면 좋습니다."
  },
  female: {
    자: "여성이라면 이 승부사 기질이 '먼저 눈치채는 준비성'으로 강점을 냅니다. 일이 터지기 전에 위험한 신호를 알아채고, 회의에서 말하지 않은 반대 의견을 따로 정리해 두죠. 그래서 팀은 이 사람이 조용히 메워 둔 빈틈 위에서 일하게 됩니다. 다만 혼자 계산하고 혼자 정리하다 지치기 쉬우니, 확인한 것을 한 번씩 말로 꺼내 두시면 힘이 덜 듭니다.",
    축: "여성이라면 이 뚝심이 '끝까지 붙잡는 성실함'으로 강점을 냅니다. 남들이 중간에 손을 떼는 일도 이 사람 손에 들어오면 마무리까지 가고, 그 과정을 크게 자랑하지 않죠. 그래서 이 사람이 맡은 파트는 조용히 완성돼 있습니다. 다만 해낸 일을 말하지 않으면 평가에서 밀리니, 끝낸 일은 결과와 함께 한 줄로 남겨 두시면 좋습니다.",
    인: "여성이라면 이 직진이 '자리에서 바로 나서는 용기'로 강점을 냅니다. 답답한 회의에서 먼저 말을 꺼내고, 미뤄 둔 결정을 그 자리에서 정리해 내죠. 그래서 팀이 오래 맴돌던 일이 이 사람 한마디로 앞으로 나갑니다. 다만 강한 말투가 지적처럼 들릴 때가 있으니, 결론 전에 상대의 이야기를 한 번 받아 주시면 같은 말이 훨씬 잘 들어갑니다.",
    묘: "여성이라면 이 섬세함이 '사람 사이를 잇는 힘'으로 강점을 냅니다. 말하지 않은 불만을 먼저 읽고, 부딪힌 두 사람 사이에 조용히 다리를 놓죠. 그래서 이 사람이 들어간 자리는 갈등이 오래가지 않습니다. 다만 거절을 못 해 일이 몰리기 쉬우니, 맡을 수 없는 부탁은 그 자리에서 한 번 선을 그어 두시면 좋습니다.",
    진: "여성이라면 이 자존심이 '판을 키워 보는 눈'으로 강점을 냅니다. 작은 일에서도 목표를 크게 잡고, 사람을 설득해 함께 갈 방향을 만들어 내죠. 그래서 이 사람이 맡으면 일의 크기가 달라집니다. 다만 세부와 마무리가 흐려질 때가 있으니, 마무리 담당을 곁에 두고 큰 그림에 집중하시면 훨씬 멀리 갑니다.",
    사: "여성이라면 이 조용한 열정이 '깊게 파고드는 집중'으로 강점을 냅니다. 한 번 맡은 일은 겉으로 떠들지 않고 끝까지 물고 늘어져서, 남들이 놓친 부분까지 잡아냅니다. 그래서 이 사람 손을 거친 결과물은 완성도가 높습니다. 다만 의심을 오래 붙들면 판단이 흐려지니, 사실을 확인한 뒤에 마음을 정하시면 좋습니다.",
    오: "여성이라면 이 열정이 '분위기를 끌어올리는 추진력'으로 강점을 냅니다. 망설이는 자리에서 먼저 시작하고, 몸으로 뛰어 사람들을 움직이죠. 그래서 정체된 일이 이 사람을 만나면 다시 굴러갑니다. 다만 흥미가 식으면 마무리가 느슨해지니, 끝내야 할 일은 시작할 때 마감일을 함께 정해 두시면 좋습니다.",
    미: "여성이라면 이 정이 '사람을 오래 기억하는 힘'으로 강점을 냅니다. 동료가 말한 사정을 기억해 두고, 힘든 시기에 먼저 챙기는 쪽이죠. 그래서 이 사람 곁에는 오래된 사람이 남습니다. 다만 남의 감정을 함께 받다 보면 자기 결정이 늦어지니, 정할 일에는 기한을 먼저 정해 두시면 마음이 덜 무겁습니다.",
    신: "여성이라면 이 재치가 '막힌 자리를 푸는 순발력'으로 강점을 냅니다. 어색한 회의를 한마디로 풀고, 예상 밖의 상황에서 다른 길을 찾아내죠. 그래서 이 사람이 있으면 팀이 답답해할 시간이 줄어듭니다. 다만 농담으로 넘기다 보면 진짜 의견이 묻히니, 중요한 자리에서는 웃음을 한 번 내려놓고 말해 두시면 좋습니다.",
    유: "여성이라면 이 꼼꼼함이 '틀리지 않는 마무리'로 강점을 냅니다. 자료 하나와 일정 하나까지 확인하고, 남들이 흘린 오류를 조용히 잡아내죠. 그래서 이 사람 손을 거친 일은 다시 손볼 일이 적습니다. 다만 기준이 높아 곁의 사람이 위축되기 쉬우니, 잘된 부분을 먼저 말해 주시면 팀이 더 편하게 따라옵니다.",
    술: "여성이라면 이 의리가 '사람을 지키는 책임감'으로 강점을 냅니다. 어려운 자리에서 먼저 나서고, 약속한 사람을 뒤에서 함부로 말하지 않죠. 그래서 이 사람이 있는 팀은 배신이 없다는 말을 듣습니다. 다만 경계심이 강해 마음을 열기까지 시간이 걸리니, 새로 온 사람에게 먼저 한 번 말을 걸어 주시면 훨씬 빨리 편해집니다.",
    해: "여성이라면 이 넉넉함이 '사람을 편하게 하는 힘'으로 강점을 냅니다. 부탁을 잘 받아 주고, 실수도 크게 따지지 않아서 사람들이 이 곁으로 모여듭니다. 그래서 어려운 자리에도 이 사람이 있으면 분위기가 눅눅해지지 않습니다. 다만 부탁이 한쪽으로 몰리기 쉬우니, 몰리기 전에 나눠 달라는 말을 먼저 꺼내 주시면 좋습니다."
  }
};
const ZI_RECOVER_YEAR = {
  자: "할 일을 전부 종이에 적어 내려놓는 것부터 시작해 두시면 좋습니다. 생각의 목록이 종이로 옮겨 가면 밤에 덜 깨어 있게 됩니다.",
  축: "하루 일정을 평소의 절반으로 줄여 보시면 좋습니다. 잠을 먼저 채우고, 미뤄도 되는 일은 미루는 편이 낫죠.",
  인: "숨이 찰 정도로 몸을 쓰는 시간을 잡아 두시면 좋습니다. 걷기나 계단처럼 짧고 센 쪽이 머리를 비워 줍니다.",
  묘: "아무 약속 없는 저녁을 하나 만들어 두시죠. 그 시간에는 연락을 확인하지 않아도 괜찮습니다.",
  진: "손에 잡히는 작은 일 하나를 끝내 보시면 좋습니다. 큰 목표는 잠시 덮어 두고 그 일부터 정리하는 편이 낫죠.",
  사: "사람을 만나지 않는 시간을 하루 정도 확보해 두시죠. 혼자 걷는 시간이 생각을 풀어 줍니다.",
  오: "몸을 먼저 움직이시면 좋습니다. 짧게라도 걷고 나면 판단이 다시 가벼워지죠.",
  미: "걱정이 꼬리를 물 때 손으로 적어 보시면 좋습니다. 적어 둔 걱정은 크기가 줄어듭니다.",
  신: "일정 사이에 빈칸을 하나 남겨 두시죠. 쉬는 시간을 미리 정해 두어야 실제로 쉬게 됩니다.",
  유: "일정에 여백을 두시면 좋습니다. 빈 시간이 없으면 지치는 속도만 빨라지죠.",
  술: "혼자 판단하지 않아도 되는 자리를 만드시면 좋습니다. 편한 사람과 밥을 먹는 정도로 충분합니다.",
  해: "자는 시간을 먼저 정상으로 돌려놓으시죠. 먹는 것은 그다음에 맞추어도 늦지 않습니다."
};
const ZI_RECOVER_DAY = {
  자: "잠들기 전에 내일 할 일을 한 줄 적고 불을 끄시면 좋습니다. 생각의 목록을 종이에 두고 자는 쪽이 잠이 깊죠.",
  축: "참고 있던 말을 한 번 꺼내 놓으시죠. 몸이 먼저 아프기 전에 말로 푸는 쪽이 낫습니다.",
  인: "혼자 조용히 있는 시간을 꼭 확보해 두시면 좋습니다. 그 시간이 지나면 자존심의 무게가 한결 가벼워집니다.",
  묘: "마음이 정리될 때까지 결론을 미루시는 게 좋습니다. 안전한 자리에서 하루만 쉬어도 판단이 달라집니다.",
  진: "잘한 일을 스스로 한 번 인정해 주시죠. 인정은 남에게 받기 전에 내게 먼저 필요한 것입니다.",
  사: "생각이 한 방향으로만 돌 때는 자리를 바꿔 보시면 좋습니다. 짧게 걸으면 시선이 풀립니다.",
  오: "마음이 급할수록 속도를 한 단계 낮춰 두시면 좋습니다. 답장을 하루 미루는 것만으로도 조바심이 가라앉습니다.",
  미: "서운함을 그날 한 문장으로 말해 두시면 좋습니다. 쌓이지 않으면 관계가 훨씬 가볍습니다.",
  신: "농담으로 넘기고 싶은 순간에 한 번만 진지하게 말해 보시면 좋습니다. 그 한 번이 피로를 덜어 주죠.",
  유: "확인할 수 없는 일은 내일로 넘기시죠. 기준을 조금 낮춘 날이 오히려 오래 갑니다.",
  술: "의심이 올라올 때는 바로 확인하지 마시고 하루를 두시면 좋습니다. 그 하루가 관계를 지킵니다.",
  해: "쉬는 날에는 새로운 일을 벌이지 마시죠. 아무 계획 없는 하루가 이 기질에는 약이 되어 주죠."
};
const ZI_MEET = {
  상생: "태어난 해의 기운이 태어난 날의 기운을 밀어 주는 자리라, 사람들 앞에서 보이는 모습이 안쪽에서 원하는 것을 자연스럽게 도와줍니다. 그래서 두 모습이 따로 놀지 않죠.",
  상극: "태어난 해의 기운이 태어난 날의 기운을 누르는 자리입니다. 처음 보이는 인상과 마음 깊은 곳에서 원하는 것이 달라서, 스스로도 '내가 왜 이랬지' 싶은 순간이 생기죠.",
  같음: "좋아하는 것과 싫어하는 것이 분명해서 취향이 흔들리지 않고, 한 번 꽂힌 것은 오래 가는 자리입니다."
};
const ZI_SYNERGY = {
  same: "두 동물의 기운이 같은 방향이라 강점이 두 배로 보입니다. 한 번 마음먹은 일은 흔들리지 않고 밀고 갑니다.",
  육합: "두 기질의 강점이 서로를 밀어 줍니다. 사람을 대하는 방식과 끝까지 가는 힘이 겹쳐서, 주변에서 믿을 만한 사람이라는 말을 듣죠.",
  삼합: "두 동물이 같은 방향을 봅니다. 목표가 정해지면 두 기질의 힘이 한쪽으로 모여 집중력이 크게 올라가죠.",
  충: "강점이 서로 다른 방향이라 한쪽이 막히면 다른 쪽이 나섭니다. 판단과 실행이 번갈아 나와서 결과가 단단해지는 셈입니다.",
  형: "닮은 강점이 겹칩니다. 한 번 잘하면 그 방식이 오래 가는데, 같은 지점에서 함께 지칠 수 있으니 쉬는 타이밍도 함께 챙기는 편이 좋습니다.",
  파: "시작과 끝의 강점이 다릅니다. 처음에는 태어난 해의 기질이 문을 열고, 마무리는 태어난 날의 기질이 단단히 잡는 쪽입니다.",
  원진: "두 동물이 서로 다른 것을 강점으로 씁니다. 사람을 대할 때는 부드럽고, 결정할 때는 단호한 결이 함께 있죠.",
  무관: "두 동물이 부딪히지 않고 각자 강점을 냅니다. 앞에서는 편하게, 뒤에서는 단단하게 움직이는 쪽입니다."
};
const STEM_SYNERGY_EL = { 목: "수", 화: "목", 토: "화", 금: "토", 수: "금" };
const ZI_STEM_SYNERGY = {
  목: {
    present: "그 기운이 제자리를 잡고 있어서 일주의 힘이 막히지 않고 자랍니다. 새로운 일을 시작할 때 추진력이 붙고, 막히는 순간에도 다른 길을 찾아내는 여유가 생기죠.",
    absent: "그 기운이 비어 있어서 일주가 혼자 힘을 내야 할 때가 많습니다. 아침 볕을 받으며 걷거나 식물을 곁에 두고, 배우는 일을 하나씩 이어 가시면 그 기운이 천천히 채워집니다."
  },
  화: {
    present: "그 기운이 제자리를 잡고 있어서 일주의 힘이 따뜻하게 이어집니다. 사람 앞에 나설 때 긴장이 풀리고, 마음을 표현하는 일이 한결 수월해지죠.",
    absent: "그 기운이 사주 안에는 없어서 일주의 힘이 차갑게 식기 쉽습니다. 밝은 조명 아래에서 사람을 만나고, 좋아하는 일에 시간을 내어 마음을 자주 데우시면 그 기운이 채워지죠."
  },
  토: {
    present: "그 기운이 제자리를 잡고 있어서 일주의 힘이 흔들리지 않고 다져집니다. 큰 결정을 앞두고도 중심이 잡히고, 시작한 일을 끝까지 끌고 가는 힘이 붙는 자리입니다.",
    absent: "그 기운이 사주 안에는 없어서 일주의 힘이 바람에 흔들리기 쉽습니다. 하루 일정을 종이에 적어 정리하고, 식사를 제때 챙기며 생활의 리듬을 다지시면 그 기운이 채워지죠."
  },
  금: {
    present: "그 기운이 제자리를 잡고 있어서 일주의 힘이 단단하게 벼려집니다. 기준이 서고 판단이 날카로워져서, 중요한 순간에 흔들리지 않고 고를 수 있죠.",
    absent: "그 기운이 사주 안에는 없어서 일주의 힘이 흐트러지기 쉽습니다. 방 하나를 정돈하고 물건을 제자리에 두는 습관부터 시작하시면, 기준이 서면서 그 기운이 채워집니다."
  },
  수: {
    present: "그 기운이 제자리를 잡고 있어서 일주의 힘이 막히지 않고 흐릅니다. 생각을 깊이 들여다보고, 감정의 물결을 가라앉히는 데 여유가 생기는 자리입니다.",
    absent: "그 기운이 사주 안에는 없어서 일주의 힘이 마르기 쉽습니다. 물을 자주 마시고, 조용한 시간에 생각을 적어 두시면 마음이 풀리면서 그 기운이 채워지죠."
  }
};
const REL_ANIMAL = {
  same: { label: "같은 동물, 한 몸처럼 움직이는 사이", short: "보는 그대로의 사람", line: (_a, b) => `태어난 해와 태어난 날의 동물이 똑같이 ${b}인 만큼, 처음 보이는 인상과 마음 깊은 곳의 결도 같은 방향입니다. 그래서 "보는 그대로의 사람"이라는 인상을 주죠. 기분이 나쁜 날에도 숨길 데가 없죠.`, tip: "숨길 필요는 없습니다. 감정이 그대로 나가는 순간만 하루 미루시면 좋겠죠. 그 하루가 관계의 온도를 지켜 주죠.", appeal: "첫인상과 진심이 같은 사람이라는 안도감이 매력입니다. 이성은 이 사람에게서 의심할 이유를 찾지 못합니다." },
  육합: { label: "잘 붙는 사이", short: "친해질수록 짙어지는 사람", line: (a, b) => `${a}의 첫인상과 ${b}의 진짜 결이 잘 붙어 있습니다. 처음엔 차분해 보이는데, 친해지는 순간부터 애정 표현이 자연스럽게 나오시죠. 상대는 "이 사람이 이렇게 다정했어?" 하고 한 번 놀랍니다.`, tip: "끌림이 자연스러운 조합이니까, 편해진 뒤에도 기본 예의만 지키시면 됩니다. 그게 오래 가는 비결이죠.", appeal: "친해질수록 짙어지는 다정함이 매력입니다. 시간이 갈수록 이 매력이 올라갑니다." },
  삼합: { label: "같은 방향을 보는 사이", short: "같은 쪽을 보는 사람", line: (a, b) => `${h0(a, "과", "와")} ${h0(b, "이", "가")} 같은 방향으로 힘을 모읍니다. 보여지는 모습은 부드러운데, 마음에 든 사람에게는 목표를 향해 곧장 가시죠. 연애에서 "같은 쪽을 보고 있다"는 감각을 줍니다.`, tip: "같은 방향을 보는 만큼, 목표가 어긋나는 순간을 일찍 이야기해 두시면 오래 갑니다.", appeal: "함께 앞으로 나아갈 수 있다는 기대가 매력입니다. 이성은 이 사람을 동료이자 연인으로 느낍니다." },
  충: { label: "정면으로 마주 보는 사이", short: "알수록 새로워지는 사람", line: (a, b) => `${a}의 첫인상과 ${b}의 마음 깊은 결이 정면으로 마주 봅니다. 첫인상과 연애 태도가 눈에 띄게 달라서, 사람들은 "알고 보니 전혀 다른 사람"이라고 말하죠. 그 반전이 강한 끌림이 되는 셈입니다.`, tip: "반전이 큰 만큼, 상대가 오해하지 않도록 “나 원래 이런 사람이야”를 한 번은 말해 두는 편이 낫습니다.", appeal: "알면 알수록 새로워지는 반전이 매력입니다. 이성은 더 알고 싶어서 다시 다가옵니다." },
  형: { label: "닮은 결을 가진 사이", short: "말하지 않아도 아는 사람", line: (a, b) => `${h0(a, "과", "와")} ${h0(b, "이", "가")} 같은 결을 닮았습니다. 겉으로 봤을 때의 분위기와 안쪽 약점이 비슷해서, 상대의 서운함을 누구보다 빨리 알아채죠. 삭이기 전에 먼저 말로 꺼내시면 좋겠습니다.`, tip: "서로를 너무 잘 알아서 말을 아끼십니다. “알아서 하겠지” 대신 한 번 더 말해 두시면 좋겠고, 그 한 번이 이 조합을 지켜 주죠.", appeal: "말하지 않아도 알아주는 눈치가 매력입니다. 이성은 이 사람이 나를 이해한다고 느낍니다." },
  파: { label: "시작과 끝의 온도가 다른 사이", short: "깊어질수록 진해지는 사람", line: (a, b) => `${a}의 첫인상과 ${b}의 마음은 시작과 끝의 온도가 다릅니다. 시작은 부드러운데, 마음이 깊어질수록 표현이 달라지죠. 그래서 상대가 "처음과 다른데?" 하고 느끼는데, 그건 오해가 아니라 애정이 깊어진 신호입니다.`, tip: "시작과 지금을 비교해 서운해하기보다, 지금의 표현 방식을 한 번 이야기해 보시면 좋겠습니다.", appeal: "깊어질수록 진해지는 마음이 매력입니다. 이성은 이 사람이 나에게 점점 솔직해진다고 느낍니다." },
  원진: { label: "이유 없이 서운해지는 사이", short: "작은 변화를 알아채는 사람", line: (a, b) => `${a}의 분위기와 ${b}의 결은 설명하기 어려운 서운함을 품고 있습니다. 상대는 "왜 서운한지 모르겠다"고 느끼는데, 반대로 상대의 작은 변화는 민감하게 알아차리는 쪽이죠.`, tip: "서운함의 이유를 스스로 찾아 한 문장으로 말해 두는 편이 낫습니다. 그 한 문장이 서운함을 애정으로 바꿉니다.", appeal: "상대의 작은 변화를 먼저 알아채는 섬세함이 매력입니다. 이성은 자기 말을 오래 기억하는 사람으로 이쪽을 봅니다." },
  무관: { label: "서로 간섭하지 않는 사이", short: "조용히 자기 색을 지키는 사람", line: (a, b) => `${a}와 ${b}는 서로 부딪히지 않습니다. 보여지는 모습은 부드러운데, 사람들 속에서 오래 보면 자기 색이 분명한 고집이 드러나죠. 친해지면 "이런 면이 있었어?"라는 말을 듣습니다.`, tip: "간섭하지 않는 편안함이 장점입니다. 한 번씩 먼저 말을 걸어 주시면 좋겠죠. 관심이 전해집니다.", appeal: "조용히 자기 색을 지키는 단단함이 매력입니다. 이성은 이 사람이 흔들리지 않는다고 느낍니다." }
};
const ELEM_REL_ANIMAL = {
  상생: { label: "서로 키워 주는 기운", line: (a, b) => `태어난 해의 ${a} 기운이 태어난 날의 ${b} 기운을 밀어 주는 자리입니다. 사람을 대하는 방식이 상대를 편하게 만들어서, 이성이 이 곁에서 "왠지 잘될 것 같다"는 감각을 느끼죠.` },
  상극: { label: "서로 부딪히는 기운", line: (a, b) => `태어난 해의 ${a} 기운이 태어난 날의 ${b} 기운을 누르는 자리라, 앞에서 보이는 모습과 진짜 원하는 것이 다릅니다. 스스로도 "내가 왜 이랬지" 싶은 순간이 생기는데, 그 간극이 묘한 매력으로 비치죠.` },
  같음: { label: "같은 기운", line: (a) => `태어난 해와 태어난 날이 같은 ${a} 기운으로 묶여 있습니다. 두 동물의 색이 같아 취향이 분명하고, 좋아하는 것과 싫어하는 것이 그대로 드러나죠.` }
};
const YUKHAP_PARTNER = { 자: "축", 축: "자", 인: "해", 해: "인", 묘: "술", 술: "묘", 진: "유", 유: "진", 사: "신", 신: "사", 오: "미", 미: "오" };
function samhapPartners(branchKo) {
  const groups = [["신", "자", "진"], ["해", "묘", "미"], ["인", "오", "술"], ["사", "유", "축"]];
  const g = groups.find((x) => x.includes(branchKo)) ?? [];
  return g.filter((x) => x !== branchKo);
}
export function zodiacCombo(c) {
  const yb = BRANCHES[c.yearBranch];
  const db = BRANCHES[c.dayBranch];
  const yf = YEAR_FACE_FULL[yb];
  const dh = DAY_HEART_FULL[db];
  const relKey = c.yearBranch === c.dayBranch ? "same" : branchRelName(c.yearBranch, c.dayBranch) ?? "무관";
  const rel = REL_ANIMAL[relKey];
  const ye = BRANCH_EL[c.yearBranch];
  const de = BRANCH_EL[c.dayBranch];
  const eKey = ye === de ? "같음" : GEN[ye] === de || GEN[de] === ye ? "상생" : CTL[ye] === de || CTL[de] === ye ? "상극" : "같음";
  const eRel = ELEM_REL_ANIMAL[eKey];
  const relLine = rel.line(yf.animal, dh.animal);
  const eLine = eRel.line(ye, de);
  return {
    title: `${yf.animal}띠 × ${dh.animal} 일주`,
    subtitle: `${BRANCH_ANIMAL[c.yearBranch]}띠 × ${BRANCH_ANIMAL[c.dayBranch]} 일주`,
    oneLine: `사람들은 당신을 '${yf.face}'${particle(yf.face, "으로", "로")} 기억하지만, 사랑 앞에서는 '${dh.name}', ${rel.short}입니다.`,
    yearFace: { ...yf, branch: yb, branchHan: BRANCH_HAN[c.yearBranch], ohaeng: ye },
    dayHeart: { ...dh, branch: db, branchHan: BRANCH_HAN[c.dayBranch], ohaeng: de },
    relation: { key: relKey, label: rel.label, short: rel.short, line: relLine, tip: rel.tip, appeal: rel.appeal },
    element: { key: eKey, label: eRel.label, line: eLine },
    paragraphs: { first: yf.look, reversal: `${dh.heart} ${dh.love}`, together: `${relLine} ${eLine}` },
    appeals: [yf.appeal, dh.appeal, rel.appeal],
    yearTrait: YEAR_TRAIT[yb],
    dayTrait: DAY_TRAIT[db]
  };
}
function goodBranches(branchKo) {
  const yuk = YUKHAP_PARTNER[branchKo];
  const parts = [yuk ? BRANCH_ANIMAL[BRANCHES.indexOf(yuk)] : null, ...samhapPartners(branchKo).map((b) => BRANCH_ANIMAL[BRANCHES.indexOf(b)])].filter(Boolean);
  return parts.map((a) => `${a}띠`).join(" · ");
}
function partnersByRel(branchIdx, kinds) {
  const out = [];
  for (let i = 0;i < 12; i++) {
    if (i === branchIdx)
      continue;
    const r = branchRelName(branchIdx, i);
    if (r && kinds.includes(r))
      out.push({ animal: BRANCH_ANIMAL[i], rel: r });
  }
  return out;
}
const clampDn = (v, lo = 40, hi = 98) => Math.max(lo, Math.min(hi, Math.round(v)));
const HAP_SUM = {
  갑기: "갑과 기는 본래 한 몸이던 짝입니다. 서로 다른 듯 정확히 맞물립니다.",
  을경: "을과 경은 칼과 넝쿨의 짝입니다. 끊을 듯 붙는 긴장이 관계를 놓치지 않게 합니다.",
  병신: "병과 신은 서로 다른 온도의 합입니다. 화려함과 냉정함이 만나 균형을 이룹니다.",
  정임: "정과 임은 어둠과 물의 짝입니다. 말하지 않아도 통합니다.",
  무계: "무와 계는 산과 비의 짝입니다. 이 사람 앞에서는 마음이 고요해집니다."
};
function hapSumLine(a, b) {
  const ka = STEMS[a];
  const kb = STEMS[b];
  const key = a <= b ? `${ka}${kb}` : `${kb}${ka}`;
  return HAP_SUM[key] ?? null;
}
export function compatScore(me, partner, myJami, partnerJami) {
  const evidence = [];
  const gap = Math.abs(me.ohaeng.temp - partner.ohaeng.temp);
  let energy = 100 - gap * 3.2;
  const fills = [];
  for (const el of me.ohaeng.missing) {
    if ((partner.ohaeng.count[el] ?? 0) >= 2)
      fills.push(`상대에게 있는 ${ELEM_PLAIN[el] ?? el}이 당신의 빈자리를 채워 줍니다`);
  }
  for (const el of partner.ohaeng.missing) {
    if ((me.ohaeng.count[el] ?? 0) >= 2)
      fills.push(`당신에게 있는 ${ELEM_PLAIN[el] ?? el}이 상대의 빈자리를 채워 줍니다`);
  }
  energy += fills.length * 4;
  energy = clampDn(energy, 42, 97);
  if (fills.length)
    evidence.push(...fills);
  evidence.push(`사주의 온도 ${me.ohaeng.temp}°C · ${partner.ohaeng.temp}°C (차이 ${Math.round(gap * 10) / 10}도)`);
  let mind = 62;
  const sum = hapSumPlain(me.dayStem, partner.dayStem);
  if (sum) {
    mind += 20;
    evidence.push(`타고난 결이 잘 맞는 짝이라 끌림이 큽니다`);
  } else if (STEM_CHUNG.has(pairKey(me.dayStem, partner.dayStem))) {
    mind -= 12;
    evidence.push(`타고난 결이 부딪히는 지점이 있습니다. 끌림과 부딪힘이 함께 있습니다`);
  } else if (STEM_EL[me.dayStem] === STEM_EL[partner.dayStem]) {
    mind += 8;
    evidence.push(`타고난 결이 같은 기운이라 서로의 말을 금방 알아듣습니다`);
  } else if (GEN[STEM_EL[me.dayStem]] === STEM_EL[partner.dayStem]) {
    mind += 10;
    evidence.push(`한쪽이 다른 한쪽을 키워 주는 사이입니다. 한쪽이 자연스럽게 힘이 됩니다`);
  } else if (GEN[STEM_EL[partner.dayStem]] === STEM_EL[me.dayStem]) {
    mind += 10;
    evidence.push(`한쪽이 다른 한쪽을 키워 주는 사이입니다. 한쪽이 자연스럽게 힘이 됩니다`);
  } else if (CTL[STEM_EL[partner.dayStem]] === STEM_EL[me.dayStem]) {
    mind -= 4;
    evidence.push(`상대의 기준이 나를 조이는 지점이 있습니다`);
  }
  if (myJami && partnerJami) {
    if (myJami.bucheoPalace.branch === partnerJami.myeong) {
      mind += 6;
      evidence.push("내 배우자 자리에 상대가 들어와 있습니다");
    }
    if (partnerJami.bucheoPalace.branch === myJami.myeong) {
      mind += 6;
      evidence.push("상대의 배우자 자리에 내가 들어와 있습니다");
    }
    if (myJami.myeong === partnerJami.myeong) {
      mind += 4;
      evidence.push("타고난 중심이 같은 자리라 결이 닮아 편한 사이입니다");
    }
  }
  mind = clampDn(mind, 40, 98);
  let life = 64;
  let talk = 70;
  const dKind = branchRelName(me.dayBranch, partner.dayBranch);
  if (dKind === "육합") {
    life += 12;
    talk += 4;
    evidence.push(`속마음 자리가 잘 붙는 사이입니다. 생활 리듬이 맞아 함께 있으면 편합니다`);
  }
  if (dKind === "삼합") {
    life += 9;
    evidence.push(`속마음 자리가 같은 방향을 보는 사이입니다. 목표가 겹치면 힘이 커집니다`);
  }
  if (dKind === "충") {
    life -= 12;
    talk -= 16;
    evidence.push(`속마음 자리가 정면으로 부딪히는 지점이 있습니다. 사소한 습관에서 크게 부딪힐 수 있습니다`);
  }
  if (dKind === "형") {
    life -= 5;
    talk -= 9;
    evidence.push(`속마음 자리가 같은 실수를 반복하는 지점입니다. 서로의 약점을 정확히 아는 사이입니다`);
  }
  if (dKind === "원진") {
    mind -= 3;
    talk -= 7;
    evidence.push(`속마음 자리가 이유 없이 서운해지는 지점입니다. 설명하지 않고 넘기면 오해가 쌓입니다`);
  }
  if (dKind === "파") {
    life -= 4;
    evidence.push(`속마음 자리는 시작은 좋지만 마무리가 흐려지는 지점입니다. 약속은 말보다 기록으로 남기시는 편이 좋습니다`);
  }
  const yKind = branchRelName(me.yearBranch, partner.yearBranch);
  if (yKind === "육합") {
    life += 4;
    evidence.push(`띠가 잘 붙는 사이입니다. 집안·가족 사이가 좋습니다`);
  }
  if (yKind === "삼합") {
    life += 3;
    evidence.push(`띠가 같은 방향을 보는 사이입니다. 오래 봐도 편합니다`);
  }
  if (yKind === "충") {
    life -= 4;
    talk -= 6;
    evidence.push(`띠가 부딪히는 지점이 있습니다. 명분보다 습관이 부딪힙니다`);
  }
  life = clampDn(life, 42, 97);
  talk = clampDn(talk, 38, 95);
  return {
    overall: Math.round((life + mind + energy + talk) / 4),
    axes: [
      { key: "life", label: "생활 가치관", value: life },
      { key: "mind", label: "속마음 끌림", value: mind },
      { key: "energy", label: "기운 보완", value: energy },
      { key: "talk", label: "갈등 소통", value: talk }
    ],
    evidence,
    stems: { a: STEMS[me.dayStem], b: STEMS[partner.dayStem] },
    branches: { a: BRANCHES[me.dayBranch], b: BRANCHES[partner.dayBranch] },
    tempGap: Math.round(gap * 10) / 10
  };
}
export function compatBand(score) {
  if (score >= 88)
    return { title: "결이 거의 같은 사람", line: "서로의 빈자리를 정확히 채우는 사이라, 편안함이 오래갑니다. 다만 편할수록 작은 노력을 아끼지 마시죠. 온도가 오래 가는 것은 결국 그 작은 노력 덕분입니다." };
  if (score >= 80)
    return { title: "끌림이 분명한 사이", line: "끌림이 분명하고 생활도 어느 정도 맞는 사이입니다. 갈등이 생기는 지점만 미리 알아 두면, 이 관계는 생각보다 오래갑니다." };
  if (score >= 70)
    return { title: "노력이 값을 하는 사이", line: "서로 다른 온도를 이해하는 데 시간이 걸리지만, 그 시간은 쓸 가치가 있는 시간입니다." };
  if (score >= 60)
    return { title: "다른 점이 많은 사이", line: "끌리지만 지치는 지점이 분명한 사이입니다. 규칙을 몇 가지 정해 두면 훨씬 편해집니다." };
  return { title: "서로를 많이 닮은 사람", line: "서로를 많이 닮은 사이입니다. 비슷해서 편한 만큼 같은 자리에서 함께 무너질 수 있으니, 한 사람은 판 밖에 있어 주시죠." };
}
const BIAS_BANDS = [
  { min: 88, title: "운명급 케미", short: "사주가 먼저 알고 있던 조합", line: "처음 마주친 순간부터 '왜 이 사람이 낯설지 않지' 싶었을 조합입니다. 닮은 곳에서는 편안함이, 다른 곳에서는 끌림이 동시에 오죠." },
  { min: 80, title: "설렘 확정 케미", short: "마주치면 하루가 흔들리는 조합", line: "한 번 눈이 마주치면 마음이 오래 남는 조합입니다. 사주가 이만큼 닿아 있으면, 좋아하는 마음을 숨기는 쪽이 더 힘들어지죠." },
  { min: 72, title: "밀당이 되는 케미", short: "끌림과 부딪힘이 번갈아 오는 조합", line: "끌림과 부딪힘이 번갈아 오는 조합이라 지루할 틈은 없습니다. 다만 같은 자리에서 두 번 부딪히면 마음이 먼저 지치니, 그때는 한 걸음씩 물러서 보시죠." },
  { min: 64, title: "다르게 끌리는 케미", short: "달라서 끌리고 달라서 지치는 조합", line: "닮지 않아서 끌리고, 달라서 지치는 조합입니다. 서로의 속도를 인정하는 순간부터 훨씬 편해지죠." },
  { min: 0, title: "닮아서 편한 케미", short: "같은 결이라 편안한 조합", line: "같은 결이라 편안한 조합입니다. 여기에 먼저 말을 거는 쪽이 생기면, 이 조합이 오래 살아남죠." }
];
const ILJI_REL_INFO = {
  육합: { title: "잘 붙는 사이", short: "붙어 있는 사이", line: "두 사람의 속마음 자리가 잘 붙어 있어서, 생활 리듬이 맞고 옆에 있으면 이상하게 숨이 편해집니다." },
  삼합: { title: "같은 방향을 보는 사이", short: "같은 방향을 보는 사이", line: "같은 방향으로 힘을 모으는 사이라, 목표가 겹치면 시너지가 큰데 어긋나면 둘 다 답답해지곤 합니다." },
  충: { title: "정면으로 부딪히는 사이", short: "정면으로 부딪히는 사이", line: "정면으로 마주 보는 사이라 처음엔 강하게 끌리는데, 사소한 습관에서 크게 부딪히곤 합니다." },
  형: { title: "같은 실수를 반복하는 사이", short: "닮은 약점을 아는 사이", line: "같은 실수를 반복하는 사이라 서로의 약점을 정확히 아는데, 그걸 무기로 쓰면 오래 못 갑니다." },
  원진: { title: "이유 없이 서운해지는 사이", short: "이유 없이 서운한 사이", line: "이유 없이 서운해지기 쉬운 사이라, 설명하지 않고 넘기면 오해가 쌓이곤 합니다." },
  파: { title: "시작은 좋은 사이", short: "시작은 좋은 사이", line: "시작은 좋은데 마무리가 흐려지는 사이라, 약속은 말이 아니라 기록으로 남기면 오래 갑니다." }
};
const ILJI_NONE_INFO = { title: "서로 간섭하지 않는 사이", short: "서로 간섭하지 않는 사이", line: "두 사람의 속마음 자리는 서로 간섭하지 않아서 편안한데, 설렘을 만들려면 한 사람이 먼저 나서야 합니다." };
const SPARK_BY_REL = { 육합: 22, 삼합: 16, 충: 15, 원진: 8, 형: 4, 파: 3 };
const SPARK_BY_STEM = { 합: 15, 상생: 9, 같음: 5, 극: -4, 무관: 0 };
export function biasScore(me, bias) {
  const compat = compatScore(me, bias, null, null);
  const axisMap = Object.fromEntries(compat.axes.map((a) => [a.key, a.value]));
  const rel = branchRelName(me.dayBranch, bias.dayBranch);
  const info = rel && ILJI_REL_INFO[rel] || ILJI_NONE_INFO;
  const stem = stemRelOf(me.dayStem, bias.dayStem);
  const gap = Math.round(Math.abs(me.ohaeng.temp - bias.ohaeng.temp) * 10) / 10;
  const fill = {
    toMe: me.ohaeng.missing.filter((el) => (bias.ohaeng.count[el] ?? 0) >= 2),
    toThem: bias.ohaeng.missing.filter((el) => (me.ohaeng.count[el] ?? 0) >= 2)
  };
  const spark = ke(56 + (rel ? SPARK_BY_REL[rel] ?? 2 : 2) + (SPARK_BY_STEM[stem.kind] ?? 0) + (gap <= 3 ? 6 : gap <= 7 ? 2 : -4) + fill.toMe.length * 3, 35, 97);
  const score = ke(spark * 0.3 + (axisMap.mind ?? 0) * 0.25 + (axisMap.energy ?? 0) * 0.2 + (axisMap.talk ?? 0) * 0.15 + (axisMap.life ?? 0) * 0.1, 30, 98);
  const band = BIAS_BANDS.find((b) => score >= b.min) ?? BIAS_BANDS[BIAS_BANDS.length - 1];
  return {
    compat,
    score,
    band,
    spark,
    axes: [
      { key: "spark", label: "설렘", value: spark },
      { key: "mind", label: "속마음 끌림", value: axisMap.mind ?? 0 },
      { key: "energy", label: "오행 케미", value: axisMap.energy ?? 0 },
      { key: "talk", label: "대화 케미", value: axisMap.talk ?? 0 },
      { key: "life", label: "오래 가는 힘", value: axisMap.life ?? 0 }
    ],
    ilju: { mine: me.pillars.day.ko, theirs: bias.pillars.day.ko, rel, title: info.title, short: info.short, line: info.line },
    stem,
    temp: { mine: me.ohaeng.temp, theirs: bias.ohaeng.temp, gap },
    fill
  };
}
export function wealthVessel(c) {
  const n = sipsungCountsW(c);
  const jae = (n.편재 ?? 0) + (n.정재 ?? 0);
  const sik = (n.식신 ?? 0) + (n.상관 ?? 0);
  const bi = (n.비견 ?? 0) + (n.겁재 ?? 0);
  const inCount = (n.정인 ?? 0) + (n.편인 ?? 0);
  const missing = c.ohaeng.missing.length;
  const vessel = ke(44 + jae * 10 + sik * 6 + Math.min(inCount, 2) * 3 - bi * 3 - missing * 3, 30, 96);
  const band = vessel >= 82 ? { title: "그릇이 큰 사주", line: "돈이 드나드는 폭이 큰 편이라, 문제는 벌이가 아니라 지출의 구조입니다." } : vessel >= 68 ? { title: "쌓아서 키우는 그릇", line: "한 번에 크게 벌기보다 쌓아서 불리는 쪽이 잘 맞는데, 시간이 당신의 편입니다." } : vessel >= 54 ? { title: "통로를 만들어야 하는 그릇", line: "재물이 머무는 자리가 좁은 편이라, 버는 힘보다 새는 곳을 막는 것이 먼저입니다." } : { title: "손에 쥐는 연습이 필요한 그릇", line: "돈이 들어와도 머물지 않는 편이라, 쥐는 습관을 만드는 것이 첫 단추입니다." };
  const gate = jae >= 2 ? "재성" : sik >= 2 ? "식상" : inCount >= 2 ? "인성" : bi >= 2 ? "비겁" : "관성";
  return { jae, sik, bi, inCount, missing, vessel, band, gate };
}
export const WEALTH_VESSEL_GUIDE = {
  "그릇이 큰 사주": [
    "먼저 이번 달 통장 내역을 한 번 훑어보고, 매달 자동으로 나가는 돈을 목록으로 적어 두십시오. 숫자로 보면 감으로 느끼던 지출이 또렷해지고, 줄일 곳이 저절로 보입니다.",
    "큰돈이 들어올 때는 바로 쓰지 않고 하루를 두는 습관이 그릇을 지켜 줍니다. 금액이 클수록 결정도 무거워지는데, 하루만 지나면 꼭 필요한 지출인지 그날 기분으로 산 것인지가 갈리죠. 사고 싶은 것이 생기면 장바구니에 담아 두고 다음 날 다시 보는 규칙 하나만 정해 두십시오. 이 작은 간격이 몇 년 뒤에는 큰 차이로 쌓입니다.",
    "돈을 모으는 기준은 금액이 아니라 비율로 정해야 오래 갑니다. 들어온 돈의 일정 비율을 저축과 투자로 먼저 떼어 두고, 남은 돈 안에서 사는 구조를 만들어 두십시오. 수입이 늘면 비율은 그대로 두고 금액만 따라가게 하면 됩니다. 사는 수준이 수입을 따라 끝없이 올라가는 일을 막는 방법이죠. 월급이 아닌 돈이 들어온 달에도 같은 규칙을 그대로 적용하십시오.",
    "멀리 보는 눈이 이 그릇의 가장 큰 자산입니다. 한 달 수입보다 5년 뒤, 10년 뒤의 모습을 먼저 그려 두십시오. 지금 쓰는 돈이 그 그림에 가까워지는 돈인지, 멀어지게 하는 돈인지 물으면 답은 생각보다 단순합니다. 큰 그림이 있으면 눈앞의 유혹이 작아 보이고, 기다리는 시간도 아깝지 않죠.",
    "마지막으로, 돈이 많다고 안심하지 않는 마음가짐이 필요합니다. 그릇이 크다는 것은 담을 수 있는 양이 많다는 뜻이지, 새지 않는다는 뜻이 아닙니다. 들어오는 돈을 자랑하기보다 지키는 구조를 자랑으로 삼으십시오. 구조가 단단해질수록 그릇은 더 커지고, 그릇이 커질수록 돈은 오래 머무는 편입니다. 통장이 몇 개로 나뉘어 있는지, 각 통장의 역할이 분명한지만 점검해도 새는 돈의 절반은 잡히죠."
  ],
  "쌓아서 키우는 그릇": [
    "먼저 들어오는 돈에서 일정 금액을 자동이체로 떼어 두는 구조를 만드십시오. 의지로 모으면 기분에 따라 흔들리지만, 날짜가 정해져 있으면 신경 쓰지 않아도 돈이 쌓입니다. 떼어 두는 날은 월급날 바로 다음 날로 정해 두십시오.",
    "한 곳에 크게 걸기보다 작은 물길을 여러 개 만드는 편이 이 그릇에 맞습니다. 본업 옆에 작은 부수입 하나를 두십시오. 크기는 중요하지 않습니다. 한 달에 몇만 원이라도 내 손으로 만든 통로가 있으면, 돈이 들어오는 길이 하나가 아니라 여러 갈래가 되죠. 한 길이 막혀도 다른 길이 버텨 주고, 매달 들어오는 돈이 있다는 사실이 다음 도전을 부릅니다.",
    "조급함을 다스리는 것이 이 그릇의 가장 큰 숙제입니다. 남이 크게 버는 소식이 들리면 내 속도가 느려 보이기 쉽죠. 그럴 때는 남이 아니라 1년 전의 나와 비교해 보십시오. 저축이 조금이라도 늘었고 새는 곳이 하나라도 줄었다면, 그릇은 분명 커지고 있는 중입니다. 매달 저축액과 통장 잔고를 숫자로 확인하면 마음이 단단해집니다.",
    "지출에도 우선순위를 정해 두면 쌓는 속도가 빨라집니다. 나를 키우는 돈과 나를 쉬게 하는 돈은 남겨 두고, 그날 기분으로 나가는 돈부터 줄이십시오. 물건을 사기 전에 '1년 뒤에도 내 곁에 있을까' 하고 한 번만 물으면, 충동으로 사는 일이 자연스럽게 줄어듭니다. 아끼는 것과 누리는 것을 가르는 기준이 생기면 돈이 모이는 느낌이 달라지죠. 사고 싶은 물건을 사진으로만 저장해 두는 장바구니를 따로 만들어 두십시오.",
    "10년을 내다보고 천천히 가는 연습이 필요합니다. 큰돈을 한 번에 쥐려는 욕심을 내려놓고, 매년 기준을 조금씩 올리는 쪽으로 마음을 정하십시오. 올해는 저축 비율을 조금 높이고, 내년에는 통로를 하나 더 만드는 식으로 하면 됩니다. 멀리 보는 사람에게 시간은 적군이 아니라 아군이죠. 다만 무작정 기다리라는 뜻은 아니니, 준비가 된 일은 미루지 말고 준비되지 않은 일만 천천히 다듬으십시오."
  ],
  "통로를 만들어야 하는 그릇": [
    "들어오는 돈보다 나가는 돈을 먼저 보는 습관부터 만드십시오. 이번 달 지출 내역에서 가장 큰 세 가지를 골라, 그중 하나라도 줄일 방법이 있는지 살펴보십시오. 새는 곳 하나를 막는 일이 버는 통로 하나를 여는 일보다 빠릅니다. 고정비부터 손대면 효과가 가장 크죠. 통신비와 구독, 보험 같은 고정 지출 하나만 정리해도 매달 남는 돈이 바로 늘어납니다.",
    "통로는 한 번에 크게 만들려고 하면 부담이 커집니다. 지금 하는 일 안에서 돈을 더 받을 방법을 먼저 찾으십시오. 잘하는 일을 조금 더 비싸게 파는 것, 자주 하는 일을 정리해 다른 사람에게 알려 주는 것, 이런 작은 시도부터 시작하면 됩니다. 통로는 거창한 사업이 아니라, 내 손에서 나오는 결과물에 값을 붙이는 데서 열리죠. 처음에는 가격을 정하는 일이 어색하겠지만, 내 시간과 노력에 숫자를 매기는 연습 자체가 통로를 여는 시작입니다.",
    "돈이 오가는 약속은 마음이 아니라 숫자와 글로 정해 두십시오. 빌려줄 수 있는 금액의 상한을 미리 정하고, 그 선을 넘으면 정중하게 거절하는 연습이 필요합니다. 사람과의 관계는 돈으로 시험받지 않을 때 오래갑니다. 기준이 분명하면 거절도 미안한 일이 아니라 서로를 지키는 일이 되죠. 특히 보증을 서 달라는 부탁에는 바로 답하지 말고, 하루 생각할 시간을 달라고 말하십시오.",
    "큰 결정을 앞두고 있을 때는 혼자 서두르지 말고, 믿을 만한 사람에게 한 번 물어보십시오. 혼자 생각하면 눈앞의 이익만 보이기 쉽고, 다른 사람의 눈에는 새는 곳이 더 잘 보입니다. 다만 최종 결정은 내 손으로 하십시오. 조언은 듣되 책임은 내가 지는 구조가 그릇을 키우죠. 물어볼 사람이 없다면, 비슷한 일을 하는 사람의 방식을 곁에서 지켜보는 것만으로도 새는 곳을 찾는 눈이 생깁니다.",
    "멀리 볼 때는 '언젠가 크게 벌겠다'는 꿈보다 '매달 조금씩 남기겠다'는 계획이 더 힘이 있습니다. 이번 달에 남길 금액을 먼저 정하고, 그 돈을 손대지 않는 통장에 따로 두십시오. 작은 금액이라도 매달 남기는 경험이 쌓이면, 돈이 머무는 자리는 조금씩 넓어집니다. 좁은 그릇도 구조가 잡히면 깊어지죠. 목표 금액을 달력에 적어 두고 매달 달성 여부를 표시하면, 작은 성취가 모여 다음 달의 동기가 됩니다."
  ],
  "손에 쥐는 연습이 필요한 그릇": [
    "금액이 작아도 괜찮습니다. 만 원이라도 들어오자마자 다른 통장으로 옮기면, 손에 쥐어 본 돈이 생기고 그 돈이 모이는 경험이 쌓이죠. 떼어 둔 돈은 눈에 보이지 않는 통장에 두십시오. 보이면 쓰게 되니, 보이지 않는 곳에 두는 것이 쥐는 연습의 요령입니다.",
    "쥐는 연습은 큰돈이 아니라 작은 돈으로 시작하십시오. 일주일에 한 번, 지갑에 남은 돈을 세어 보고 그중 얼마를 남길지 정하는 습관부터 만들어 두면 됩니다. 돈의 흐름을 숫자로 보는 눈이 생기면, 어디로 새는지 보이기 시작하죠. 모르는 새는 곳은 막을 수 없지만, 보이는 새는 곳은 막을 수 있습니다. 그 눈이 생기면 다음 달에는 어디를 조여야 할지 스스로 알게 되죠. 그때부터는 구조가 알아서 굴러갑니다.",
    "감정이 올라온 날의 결제는 하루만 미루는 규칙을 정해 두십시오. 속상한 날, 피곤한 날, 기쁜 날에는 지갑이 쉽게 열립니다. 사고 싶은 것이 생기면 그날은 담기만 하고 다음 날 다시 보십시오. 다음 날에도 사고 싶다면 그것은 충동이 아니라 진짜로 원하는 것이죠. 참고 사는 것과 참았다 사는 것은 다릅니다.",
    "사람 때문에 나가는 돈에는 선을 긋는 연습이 필요합니다. 빌려주는 돈, 같이 쓰는 돈, 챙겨야 하는 돈이 섞이면 마음이 먼저 지치죠. 한 달에 사람에게 쓸 수 있는 금액을 미리 정해 두고, 그 안에서만 쓰십시오. 기준이 있으면 거절할 때도 미안함보다 분명함이 먼저 나옵니다. 사람에게 쓰는 돈을 아예 줄이라는 뜻은 아닙니다. 쓸 돈과 안 쓸 돈을 가르는 선이 있으면, 쓰는 돈은 마음 편히 쓸 수 있죠.",
    "스스로를 자책하지 않는 마음가짐이 이 그릇에는 가장 큰 숙제입니다. 돈을 못 모은다고 나를 탓하면 마음이 움츠러들고, 움츠러든 마음으로는 오래 달릴 수 없죠. 지금까지 새어 나간 돈은 그릇이 작아서가 아니라 구조가 없어서입니다. 구조를 하나씩 만들면 그릇은 따라 커집니다. 천천히, 멀리 보는 연습부터 시작하십시오. 구조가 자리 잡히면, 돈을 모으는 일이 의지의 문제가 아니라 습관의 문제였다는 것을 알게 됩니다."
  ]
};
const WEALTH_GATE_LINES = {
  관성: "그래서 돈이 들어오는 길도 규칙이 있는 판 쪽입니다. 오래 버티는 힘이 돈이 되는 사주라서, 조직이나 직책, 자격 같은 것이 당신의 무기죠.",
  식상: "그래서 돈이 들어오는 길도 만들어서 내놓는 쪽입니다. 결과물이 눈에 보이는 일에서 실력이 드러나는 사주라서, 만든 것이 쌓일수록 돈이 붙죠.",
  인성: "그래서 돈이 들어오는 길도 배움과 사람의 소개 쪽입니다. 공부에 쓴 시간이 그대로 몸값이 되는 사주라서, 아는 것과 인연이 돈이 되죠.",
  재성: "그래서 돈이 들어오는 길도 사고파는 자리 쪽입니다. 숫자를 다루는 자리에서 일이 풀리는 사주라서, 사람과 돈이 오가는 현장이 편하죠.",
  비겁: "그래서 돈이 들어오는 길도 내 이름으로 서는 쪽입니다. 남이 만든 판에 얹혀 있으면 힘이 죽는 사주라서, 내 몫이 분명한 일에서 커지죠."
};
const WEALTH_MONEY_LINES = {
  갑: [
    "돈도 크게 한 번보다 오래 쌓는 쪽으로 열려 있습니다. 처음에는 느리지만, 10년 뒤에 곡선이 가팔라지죠.",
    "씀씀이는 사람 쪽으로 향하는 편입니다. '내 돈은 씨앗'이라는 감각만 잡아 두면 재물이 새지 않습니다."
  ],
  을: [
    "작은 돈이 여러 갈래로 들어오는 편입니다. 한 곳에 크게 걸기보다 작은 물길 여러 개를 만드는 쪽이 맞죠.",
    "받는 것보다 주는 것이 편한 편이라, 값어치를 매기는 연습이 필요합니다. 공짜로 베푼 시간이 내 몸값을 깎기 때문이죠."
  ],
  병: [
    "돈이 들어오는 만큼 밝게 나가는 편입니다. 씀씀이가 큰 것이 문제가 아니라, 새는 곳을 정하지 않은 것이 문제죠.",
    "사람에게 쓰는 돈은 복이 됩니다. 체면에 쓰는 돈은 연기처럼 사라지죠. 이 둘만 구분해도 재물이 남습니다."
  ],
  정: [
    "작게 시작해 꾸준히 모으는 편이라 쌓는 재물에 강합니다. 적립이나 구독, 소액 투자처럼 반복되는 구조가 잘 맞죠.",
    "좋아하는 사람과 물건 앞에서는 지갑이 열리기 쉽습니다. 약점이 아니라 취향이니, 예산 안에서만 즐기십시오."
  ],
  무: [
    "재물은 부동산이나 저축, 실물처럼 만져지는 것으로 모이는 편입니다. 화려한 수익보다 안전한 축적이 맞죠.",
    "보증이나 말뿐인 약속에는 돈을 걸지 않는 편이 좋습니다. 신용은 당신이 지키는 것이죠."
  ],
  기: [
    "알뜰하고 현실적인 편이라 작은 돈도 의미 있게 씁니다. 고정비 정리나 구독 점검이 잘 맞죠.",
    "'이 정도면 괜찮다'는 기준이 낮은 편이라, 내 시간과 노동을 싸게 팔 때가 있습니다. 값을 조금 올려 보면 그만큼이 그대로 남죠."
  ],
  경: [
    "큰 승부에 강한 편이라, '여기까지'만 먼저 정해 두면 승률이 확 올라갑니다.",
    "실행력이 곧 재물입니다. 미루는 습관만 없애도 돈이 붙죠."
  ],
  신: [
    "가치 있는 것에 돈을 쓰는 편입니다. 싸구려 여럿보다 좋은 하나를 사는 기준이 재물에도 적용되면 자산이 되죠.",
    "기분이 상하면 지갑이 열리기 쉽습니다. 결제 전에 하루만 두면 다음 날에는 마음이 달라져 있죠."
  ],
  임: [
    "돈이 여러 갈래로 흐르는 편이라, 하나에 몰아넣기보다 파이프를 여러 개 두는 방식이 맞습니다.",
    "'언젠가 크게'라는 계획에 지출이 앞서기 쉽죠. 준비와 씀씀이를 오늘부터 구분해 두면 마음이 훨씬 놓입니다."
  ],
  계: [
    "작은 수입이 여러 개 있는 편이라 부수입이나 콘텐츠, 소액 적립이 잘 맞습니다.",
    "감정 기복이 지출로 이어지기 쉽죠. 기분이 가라앉을 때의 결제 습관을 한 번 돌아보십시오."
  ]
};
export function currentDaewoon(c) {
  const t = kstToday();
  const b = c.solarBirth ?? { y: c.solarYear, m: 1, d: 1 };
  const ageMonths = (t.y - b.y) * 12 + (t.m - b.m) - (t.d < b.d ? 1 : 0);
  const startMonthsOf = (p) => p.fromAge * 12 + c.daewoon.startRemain;
  const idx = c.daewoon.list.findIndex((p) => ageMonths >= startMonthsOf(p) && ageMonths < startMonthsOf(p) + 120);
  const first = c.daewoon.list[0];
  const last = c.daewoon.list[c.daewoon.list.length - 1];
  const i = idx >= 0 ? idx : ageMonths < startMonthsOf(first) ? 0 : c.daewoon.list.length - 1;
  return {
    age: Math.floor(ageMonths / 12),
    ageMonths,
    cur: c.daewoon.list[i] ?? first,
    next: c.daewoon.list[i + 1] ?? null,
    started: ageMonths >= startMonthsOf(first),
    pastLast: ageMonths >= startMonthsOf(last) + 120
  };
}
export function bucheoStars(jami) {
  if (!jami)
    return [];
  const p = jami.bucheoPalace;
  return p.empty ? p.borrowed : p.main;
}
export function starWithLine(stars) {
  return stars.map((n) => STAR_LINE[n] ?? "").filter(Boolean).join(" ");
}
export function reunionScore(c, jami, partner, partnerJami) {
  const counts = sipsungCountsW(c);
  const inCount = (counts.정인 ?? 0) + (counts.편인 ?? 0);
  const su = c.ohaeng.count.수 ?? 0;
  const hwa = c.ohaeng.count.화 ?? 0;
  const bu = jami ? jami.bucheoPalace : null;
  const rel = bu ? branchRelName(c.dayBranch, bu.branch) : null;
  const { cur } = currentDaewoon(c);
  const curInseong = cur.sipsung === "정인" || cur.sipsung === "편인";
  const sewoonInseong = c.sewoon.list.some((m) => m.sipsung === "정인" || m.sipsung === "편인");
  const baseLonging = ke(42 + inCount * 10 + su * 5 + hwa * 2, 20, 97);
  const baseBond = ke(46 + (bu && bu.branch === c.dayBranch ? 16 : 0) + (rel === "육합" ? 14 : rel === "삼합" ? 9 : rel === "충" ? 5 : rel === "원진" ? -5 : 0) + inCount * 3, 22, 96);
  const baseTiming = ke(48 + (curInseong ? 12 : 0) + inCount * 4 + (sewoonInseong ? 6 : 0), 25, 95);
  let longing = baseLonging;
  let bond = baseBond;
  let timing = baseTiming;
  let score = ke(baseLonging * 0.4 + baseBond * 0.35 + baseTiming * 0.25, 30, 95);
  let compatOverall = null;
  if (partner) {
    const compat = compatScore(c, partner, jami, partnerJami ?? null);
    compatOverall = compat.overall;
    const axis = (key) => compat.axes.find((a) => a.key === key)?.value ?? 62;
    const ilji = branchRelName(c.dayBranch, partner.dayBranch);
    const iljiBond = ilji === "육합" ? 9 : ilji === "삼합" ? 6 : ilji === "충" ? -8 : ilji === "원진" ? -6 : ilji === "형" ? -4 : ilji === "파" ? -2 : 0;
    const iljiTiming = ilji === "육합" ? 4 : ilji === "삼합" ? 2 : ilji === "충" ? -6 : ilji === "원진" ? -5 : ilji === "형" ? -3 : 0;
    const fills = compatFills(c, partner);
    const fillBonus = Math.min(2, fills.toMe.length) * 5 + Math.min(2, fills.toThem.length) * 3;
    const mind = axis("mind");
    const life = axis("life");
    const energy = axis("energy");
    const talk = axis("talk");
    const shinePeak = shineMonths(c, partner).peak?.score ?? 62;
    const twoLonging = mind * 0.72 + energy * 0.28 + fillBonus;
    const twoBond = life * 0.55 + mind * 0.3 + energy * 0.15 + iljiBond;
    const twoTiming = talk * 0.3 + energy * 0.2 + life * 0.2 + mind * 0.1 + shinePeak * 0.2 + iljiTiming;
    longing = ke(baseLonging * 0.25 + twoLonging * 0.75, 20, 97);
    bond = ke(baseBond * 0.2 + twoBond * 0.8, 22, 96);
    timing = ke(baseTiming * 0.3 + twoTiming * 0.7, 25, 95);
    score = ke(longing * 0.28 + bond * 0.32 + timing * 0.15 + compat.overall * 0.25, 30, 95);
  }
  const band = score >= 78 ? { title: "끈이 아직 살아 있는 사주", line: "마음의 정리가 덜 된 쪽은 당신일 수 있습니다. 잊는 데 오래 걸리는 사주라, 그 시간이 인연의 끈을 붙잡고 있죠. 다시 이어질 여지가 가장 큰 자리입니다." } : score >= 66 ? { title: "미련이 오래 남는 사주", line: "다시 만나고 싶은 마음과 상처를 피하려는 마음이 동시에 움직입니다. 그리움은 남아 있지만, 돌아가기 전에 헤어진 이유가 바뀌었는지부터 확인해야 하죠." } : score >= 52 ? { title: "정리가 필요한 사주", line: "끈이 남아 있는 것은 사실이지만, 지금 남아 있는 마음은 그 사람보다 그때의 나를 향한 것일 수 있습니다. 돌아가기보다 정리와 확인이 먼저인 자리입니다." } : { title: "이미 문을 닫은 사주", line: "끝을 알면 빨리 정리하는 쪽입니다. 곱씹는 밤이 길어지면, 마음부터 정리하시면 좋습니다." };
  return { score, longing, bond, timing, rel, bu, buStars: bucheoStars(jami), cur, band, inCount, compatOverall };
}
const CAREER_GATE_LINES = {
  관성: "일의 통로는 조직과 직책, 자격입니다. 규칙이 분명한 판에서 당신의 이름이 값이 되죠.",
  식상: "일의 통로는 만들어서 내놓는 쪽입니다. 손끝에서 나온 것이 값을 만들죠.",
  인성: "일의 통로는 배움과 자격, 사람의 소개입니다. 공부에 쓴 시간이 그대로 몸값이 되죠.",
  재성: "일의 통로는 숫자와 사람이 오가는 판입니다. 팔고 사는 자리에서 계산이 빨라지죠.",
  비겁: "일의 통로는 내 이름이 걸린 판입니다. 내 몫이 분명할 때 힘이 살아나죠."
};
const SAJU_CAREER_GATE_LINES = {
  관성: "규칙이 있는 판에서 오래 버티는 힘이 돈이 되는 사주라, 조직·직책·자격이 당신의 무기인 셈이죠.",
  식상: "만들어서 내놓는 힘이 돈이 되는 사주라, 결과물이 눈에 보이는 일에서 실력이 드러나는 편이에요.",
  인성: "배움과 자격, 사람의 소개가 일의 통로라서, 공부에 쓴 시간이 그대로 몸값이 되는 셈이죠.",
  재성: "사고파는 자리, 숫자를 다루는 자리에서 일이 풀리는 편이라, 사람과 돈이 오가는 현장이 편한 편이에요.",
  비겁: "내 이름으로 서는 일에서 커지는 사주라, 남이 만든 판에 얹혀 있으면 힘이 죽는 편이거든요."
};
const CAREER_FIELDS = {
  관성: ["공공·공기업·대기업처럼 규칙이 분명한 조직", "인사·총무·운영·품질처럼 관리하는 자리", "회계·노무·간호처럼 자격증이 필요한 전문직", "사람을 이끄는 중간 관리자"],
  식상: ["콘텐츠·영상·디자인처럼 만들어 내놓는 일", "기술·개발·제조처럼 손으로 결과를 남기는 일", "요리·공방·클래스처럼 결과물이 바로 보이는 일", "내가 만든 것을 파는 강의·컨설팅"],
  인성: ["교육·연구·기획처럼 파고들어 정리하는 일", "문서·번역·편집처럼 글로 남기는 일", "자격과 자문이 필요한 전문 영역", "강사·튜터처럼 배운 것을 가르치는 일"],
  재성: ["영업·MD·구매처럼 사고파는 자리", "금융·보험·부동산처럼 숫자를 다루는 일", "유통·물류처럼 흐름을 관리하는 일", "작은 사업·온라인 판매처럼 내가 계산하는 일"],
  비겁: ["1인 사업·프리랜서처럼 내 이름이 걸린 일", "전문직·개인 브랜드", "동업보다 혼자 책임지는 자리", "성과가 내 몫으로 남는 영업"]
};
const CAREER_CAUTION = {
  관성: "규칙이 잦은 조직에서 답답할 때는, 자리를 옮기기보다 일하는 방식을 바꿔 보십시오.",
  식상: "만드는 일이 재미만 있고 값이 매겨지지 않으면 오래 못 갑니다. 결과물에 가격표를 붙이는 연습이 필요하죠.",
  인성: "배움만 쌓고 실행이 늦으면 기회가 지나갑니다. 공부는 반년, 실행은 반년으로 나눠 두십시오.",
  재성: "돈이 오가는 자리는 새는 곳도 큽니다. 손절 기준을 숫자로 정해 두면 마음이 덜 흔들리죠.",
  비겁: "혼자 다 짊어지면 몸이 먼저 지칩니다. 사람을 쓰는 일은 미루지 않는 편이 좋습니다."
};
const SAJU_CAREER_CAUTION = {
  관성: "규칙이 잦은 조직에서 답답할 때는 자리를 옮기기보다 맡는 일의 범위를 넓히는 것이 먼저인 셈이죠.",
  식상: "만드는 일이 재미만 있고 값이 안 매겨지면 오래 못 가는 편이라, 결과물에 가격표를 붙이는 연습이 필요한 편이에요.",
  인성: "배움만 쌓고 실행이 늦으면 기회가 지나가는데, 공부는 반년, 실행은 반년으로 나눠 두는 편이 좋습니다. 배움만 쌓으면 기회는 지나가버리는 셈이니까요.",
  재성: "돈이 오가는 자리는 새는 곳도 커서, 손절 기준을 숫자로 정해 두는 편이 좋습니다. 돈이 오가는 자리일수록, 숫자가 마음을 지켜 주는 셈이죠.",
  비겁: "혼자 다 짊어지면 몸이 먼저 지치는 편이라, 사람을 쓰는 일은 미루지 않는 편이 좋습니다. 혼자 다 짊어지면 몸이 먼저 지치는 셈이니까요."
};
const DAEWOON_WORK_LINE = {
  정관: "자리가 잡히는 시기입니다. 이름이 붙는 자리가 움직이고, 맡는 일의 무게가 달라지죠.",
  편관: "압박 속에서 실력이 증명되는 시기입니다. 어려운 일이 먼저 오지만, 그 일을 해내면 몸값이 달라지죠.",
  정재: "고정 수입이 두꺼워지는 시기입니다. 한 곳에 깊게 들어갈수록 값이 오르죠.",
  편재: "돈이 도는 자리로 이동하는 시기입니다. 사람과 돈이 오가는 판에서 기회가 오죠.",
  식신: "만드는 일이 값이 되는 시기입니다. 결과물을 쌓을수록 다음 제안이 쉬워지죠.",
  상관: "이름을 알리는 시기입니다. 말과 재주가 밖으로 드러나니, 말조심이 함께 필요하죠.",
  정인: "배움과 자격이 몸값이 되는 시기입니다. 공부를 미루지 마십시오.",
  편인: "전문성이 깊어지는 시기입니다. 남이 못 보는 틈을 혼자 파고드는 때죠.",
  비견: "내 이름으로 서는 시기입니다. 내 성과에 내 이름이 붙는 때죠.",
  겁재: "동업과 경쟁이 얽히는 시기입니다. 약속이 흐려지면 손해가 커지죠."
};
function tempWorkLine(temp) {
  if (temp <= 13)
    return "혼자 조용히 파고드는 일에서 집중이 오래 가는 편입니다. 회의가 많은 자리보다 맡은 일을 끝까지 해내는 자리에서 인정받죠.";
  if (temp <= 19)
    return "차분하게 준비하고 마무리하는 힘이 좋습니다. 빨리 시키는 자리보다 정확함이 값이 되는 자리에서 빛나죠.";
  if (temp <= 25.5)
    return "사람과 속도에 무리 없이 맞추는 편입니다. 여럿이 맞물려 돌아가는 자리에서 실력이 드러나죠.";
  if (temp <= 31)
    return "먼저 움직여 사람을 끌고 가는 힘이 있습니다. 추진이 필요한 자리에서 인정받죠.";
  return "열과 속도가 강점입니다. 마감 뒤에는 회복부터 일정에 넣어 두십시오. 그래야 오래 달릴 수 있죠.";
}
function SAJU_TEMP_WORK_LINE(temp) {
  if (temp <= 13)
    return "혼자 조용히 파고드는 일에서 집중이 오래 가는 편이라, 회의가 많은 자리보다 맡은 일을 끝까지 해내는 자리에서 인정받습니다.";
  if (temp <= 19)
    return "차분하게 준비하고 마무리하는 힘이 좋아서, 빨리 시키는 자리보다 정확함이 값이 되는 자리에서 빛납니다.";
  if (temp <= 25.5)
    return "사람과 속도에 무리 없이 맞추는 편이라, 여럿이 맞물려 돌아가는 자리에서 실력이 드러납니다.";
  if (temp <= 31)
    return "먼저 움직여 사람을 끌고 가는 힘이 있어서, 추진이 필요한 자리에서 인정받습니다.";
  return "열과 속도가 강점인데, 마감 뒤에는 회복부터 일정에 넣어 두시는 편이 좋습니다. 그래야 오래 달릴 수 있습니다.";
}
export function careerInfo(c, jami) {
  const counts = sipsungCountsW(c);
  const gwan = (counts.편관 ?? 0) + (counts.정관 ?? 0);
  const sik = (counts.식신 ?? 0) + (counts.상관 ?? 0);
  const inCount = (counts.정인 ?? 0) + (counts.편인 ?? 0);
  const bi = (counts.비견 ?? 0) + (counts.겁재 ?? 0);
  const jae = (counts.편재 ?? 0) + (counts.정재 ?? 0);
  const fit = ke(46 + gwan * 8 + sik * 6 + inCount * 5 + jae * 3 - Math.max(0, bi - 2) * 4, 30, 96);
  const band = fit >= 82 ? { title: "판을 고를 수 있는 사주", line: "일이 안 풀리는 게 아니라 판이 안 맞았을 때 크게 흔들리는 결이라, 자리를 고르는 눈이 곧 실력입니다." } : fit >= 68 ? { title: "쌓아서 자리를 만드는 사주", line: "한 번에 크게 뛰기보다 한 곳에서 깊어질 때 값이 오르는 결이라, 3년을 채우면 다음 문이 열립니다." } : fit >= 54 ? { title: "환경이 실력을 결정하는 사주", line: "내 힘만으로 밀어붙이기보다 좋은 사람과 좋은 판을 만나야 커지는 결이라, 옮길 때 사람을 먼저 보시면 좋습니다." } : { title: "내 이름으로 서야 풀리는 사주", line: "조직의 문법이 몸에 안 맞는 결이라, 작게라도 내 이름이 걸린 일을 만드시면 힘이 살아납니다." };
  const gate = gwan >= 2 ? "관성" : sik >= 2 ? "식상" : inCount >= 2 ? "인성" : jae >= 2 ? "재성" : bi >= 2 ? "비겁" : "관성";
  const { cur, next } = currentDaewoon(c);
  const goodMonths = c.sewoon.list.filter((m) => ["정관", "편관", "정인"].includes(m.sipsung));
  const hardMonths = c.sewoon.list.filter((m) => ["상관", "겁재", "편인"].includes(m.sipsung));
  const gwanDaeAll = c.daewoon.list.filter((m) => ["정관", "편관"].includes(m.sipsung));
  const gwanDae = gwanDaeAll.filter((m) => m.toAge >= cur.fromAge);
  const curGwan = ["정관", "편관"].includes(cur.sipsung);
  const curSik = ["식신", "상관"].includes(cur.sipsung);
  const move = ke(44 + (curGwan ? 12 : 0) + (curSik ? 6 : 0) + gwan * 5 + (counts.상관 ?? 0) * 3 + goodMonths.length * 2 - (counts.정인 ?? 0) * 2, 25, 95);
  const moveBand = move >= 78 ? { title: "지금 옮겨도 되는 사주", line: "문이 열려 있는 시기입니다. 다음 판을 정하고 움직이십시오. 회사라면 제안을 받아 두고, 내 일을 한다면 판을 넓힐 때죠." } : move >= 64 ? { title: "준비하고 옮기는 사주", line: "옮기는 힘은 있지만 지금은 조건을 맞추는 시기입니다. 반년 안에 움직이려면 서류와 실적, 거래처 목록을 지금 정리하십시오." } : move >= 50 ? { title: "자리를 지키며 힘을 기르는 사주", line: "지금 옮기면 같은 문제를 다른 자리에서 다시 만나기 쉽습니다. 이 자리에서 하나를 끝내는 편이 낫죠." } : { title: "지금은 옮기지 않는 사주", line: "문이 닫힌 것이 아니라 안을 채우는 때입니다. 몸과 실력을 채우고 다음 문을 보십시오." };
  const gwanrok = jami ? jami.gwanrokPalace : null;
  const gwanrokStars = gwanrok ? gwanrok.empty ? gwanrok.borrowed : gwanrok.main : [];
  return { fit, band, gate, gwan, sik, inCount, bi, jae, cur, next, move, moveBand, goodMonths, hardMonths, gwanDae, gwanDaeAll, curGwan, gwanrok, gwanrokStars };
}
export function needOf(c) {
  const counts = c.ohaeng.count;
  const missing = [...c.ohaeng.missing];
  const weakest = [...S0].sort((a, b) => (counts[a] ?? 0) - (counts[b] ?? 0))[0];
  const primary = missing[0] ?? weakest;
  const balance = CTL[c.ohaeng.strongest];
  const secondary = missing.find((el) => el !== primary) ?? (balance !== primary ? balance : [...S0].sort((a, b) => (counts[a] ?? 0) - (counts[b] ?? 0)).find((el) => el !== primary));
  return { primary, secondary, missing, weakest, strong: c.ohaeng.strongest, balance, primaryFrom: missing.length ? "missing" : "weak" };
}
function sixCounts(c) {
  const arr = [c.sipsung.year, c.sipsung.month, c.sipsung.yearBranch, c.sipsung.monthBranch, c.sipsung.dayBranch].filter((x) => !!x);
  const out = {};
  for (const x of arr)
    out[x] = (out[x] ?? 0) + 1;
  return out;
}
const GROUP_OF_SS = { 비견: "동료", 겁재: "동료", 식신: "표현", 상관: "표현", 편재: "벌이", 정재: "벌이", 편관: "책임", 정관: "책임", 편인: "품음", 정인: "품음" };
const GROUP_MEMBERS = { 동료: ["비견", "겁재"], 표현: ["식신", "상관"], 벌이: ["편재", "정재"], 책임: ["편관", "정관"], 품음: ["편인", "정인"] };
const GROUP_LINE = {
  동료: "무리 안에서 자기 자리를 스스로 만드는 역할이라, 남이 짜 둔 판보다 같이 시작한 판에서 힘이 납니다.",
  표현: "감정과 재능을 밖으로 꺼내 보여 주는 역할이라, 사람들 앞에서 본래의 온도가 나옵니다.",
  벌이: "판을 키우고 사람을 움직이는 역할이라, 기회와 숫자를 읽는 눈이 빠릅니다.",
  책임: "기준을 세우고 끝까지 지키는 역할이라, 약속을 가볍게 넘기는 쪽을 가장 못 견뎌 합니다.",
  품음: "배우고 정리해 사람들에게 나눠 주는 역할이라, 혼자 있는 시간에 채워서 그걸 다시 베푸는 편입니다."
};
export function sixGroup(c) {
  const counts = sixCounts(c);
  const g = {};
  for (const [ss, n] of Object.entries(counts)) {
    const grp = GROUP_OF_SS[ss];
    if (grp)
      g[grp] = (g[grp] ?? 0) + n;
  }
  const best = ["표현", "책임", "벌이", "품음", "동료"].reduce((acc, r) => (g[r] ?? 0) > (g[acc] ?? 0) ? r : acc, "동료");
  return { group: best, count: g[best] ?? 0, members: GROUP_MEMBERS[best], line: GROUP_LINE[best] };
}
function hashSeed(s) {
  let h = 2166136261;
  for (let i = 0;i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
const TOP3_REL_SCORE = { 육합: 18, 삼합: 14, 충: 2, 원진: -8, 형: -10, 파: -6 };
export function iljuRanking(bias, me) {
  const need = needOf(bias);
  const hot = bias.ohaeng.temp >= 28;
  const cold = bias.ohaeng.temp <= 20;
  const myIlju = `${bias.pillars.day.ko}`;
  const dayEl = bias.dayMaster.ohaeng;
  const all = [];
  for (let s = 0;s < 60; s++) {
    const stem = s % 10;
    const branch = s % 12;
    const stemKo = STEMS[stem];
    const branchKo = BRANCHES[branch];
    const ilju = `${stemKo}${branchKo}`;
    if (ilju === myIlju)
      continue;
    const stemEl = STEM_EL[stem];
    const branchEl = BRANCH_EL[branch];
    let score = 50;
    const match = { stem: null, branch: null, temp: null, stemKind: null, branchRel: null, double: false };
    if (stemEl === need.primary) {
      score += 16;
      match.stem = "primary";
    } else if (stemEl === need.secondary) {
      score += 11;
      match.stem = "secondary";
    }
    if (branchEl === need.primary) {
      score += 13;
      match.branch = "primary";
    } else if (branchEl === need.secondary) {
      score += 9;
      match.branch = "secondary";
    }
    if (match.stem === "primary" && match.branch === "primary") {
      score += 4;
      match.double = true;
    }
    if (hot && (stemEl === "수" || branchEl === "수")) {
      score += 9;
      match.temp = "cool";
    } else if (hot && (stemEl === "금" || branchEl === "금")) {
      score += 5;
      match.temp = "cool";
    }
    if (cold && (stemEl === "화" || branchEl === "화")) {
      score += 9;
      match.temp = "warm";
    } else if (cold && (stemEl === "목" || branchEl === "목")) {
      score += 5;
      match.temp = "warm";
    }
    const rel = stemRelOf(stem, bias.dayStem);
    match.stemKind = rel.kind;
    if (rel.kind === "합")
      score += 16;
    else if (rel.kind === "상생")
      score += GEN[stemEl] === dayEl ? 12 : 6;
    else if (rel.kind === "같음")
      score += 6;
    else if (rel.kind === "충")
      score -= 8;
    else if (rel.kind === "극")
      score += CTL[stemEl] === dayEl ? -6 : -3;
    const bRel = branchRelName(branch, bias.dayBranch);
    match.branchRel = bRel;
    score += bRel ? TOP3_REL_SCORE[bRel] ?? 0 : 0;
    all.push({ order: s, stem, branch, stemKo, branchKo, ilju, han: `${STEM_HAN[stem]}${BRANCH_HAN[branch]}`, stemOhaeng: stemEl, branchOhaeng: branchEl, score: ke(score, 1, 98), rank: 0, match });
  }
  all.sort((a, b) => b.score - a.score || a.order - b.order);
  const ranked = all.map((c, i) => ({ ...c, rank: i + 1 }));
  const top = [];
  const usedStem = new Set;
  const usedBranch = new Set;
  for (const strict of [true, false]) {
    for (const cand of ranked) {
      if (top.length >= 3)
        break;
      if (top.includes(cand) || usedStem.has(cand.stem) || strict && usedBranch.has(cand.branch))
        continue;
      usedStem.add(cand.stem);
      usedBranch.add(cand.branch);
      top.push(cand);
    }
    if (top.length >= 3)
      break;
  }
  top.sort((a, b) => b.score - a.score || a.order - b.order);
  let mine = null;
  if (me) {
    const myKo = `${me.pillars.day.ko}`;
    const found = ranked.find((c) => c.ilju === myKo);
    mine = { ilju: myKo, rank: found ? found.rank : null, inTop: top.some((c) => c.ilju === myKo), sameAsBias: myKo === myIlju };
  }
  return { need, top, list: ranked, mine };
}
export function fillCheck(me, bias, need) {
  const primary = me.ohaeng.count[need.primary] ?? 0;
  const secondary = me.ohaeng.count[need.secondary] ?? 0;
  const strong = me.ohaeng.strongest;
  return { primary, secondary, fills: primary >= 1 || secondary >= 1, balance: CTL[strong] === bias.ohaeng.strongest || CTL[bias.ohaeng.strongest] === strong };
}
export function fillPercent(me, bias) {
  const side = (giver, taker) => {
    const f = fillCheck(giver, taker, needOf(taker));
    return Math.min(f.primary, 3) * 8 + Math.min(f.secondary, 3) * 4 + (f.fills ? 4 : 0) + (f.balance ? 3 : 0);
  };
  return ke(34 + side(me, bias) + side(bias, me), 32, 97);
}
const SHINE_SS = { 식신: 8, 정재: 8, 정관: 7, 정인: 6, 편재: 6, 비견: 1, 겁재: -4, 상관: -3, 편관: -5, 편인: -2 };
const SHINE_REL = { 육합: 9, 삼합: 7, 원진: -4, 파: -3, 형: -5, 충: -9 };
const SHINE_LINE = {
  식신: "마음이 느슨해지고 표현이 자연스러워지는 달",
  상관: "말이 세지고 비교가 많아지는 달",
  편재: "바깥으로 크게 도는 달",
  정재: "생활이 단단해지고 약속이 지켜지는 달",
  편관: "압박이 세지만 실력이 증명되는 달",
  정관: "관계의 이름이 분명해지는 달",
  편인: "혼자만의 시간이 간절해지는 달",
  정인: "배움과 소식이 들어오는 달",
  비견: "내가 먼저 나서게 되는 달",
  겁재: "사람과 마음이 얽히는 달"
};
export function shineMonths(me, bias, years) {
  const t = kstToday();
  const ys = years ?? [t.y, t.y + 1];
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const out = [];
  for (let y = minY - 1;y <= maxY; y++) {
    const mine = monthList(y, 1, 12);
    const theirs = monthList(y, 1, 12);
    mine.forEach((m, i) => {
      const o = theirs[i];
      const mySs = sipsungOf(me.dayStem, m.stem);
      const theirSs = sipsungOf(bias.dayStem, o.stem);
      let w = 58 + (SHINE_SS[mySs] ?? 0) + Math.round((SHINE_SS[theirSs] ?? 0) * 0.7);
      const dRel = branchRelName(m.branch, me.dayBranch);
      const hRel = branchRelName(m.branch, bias.dayBranch);
      w += (dRel ? SHINE_REL[dRel] ?? 0 : 0) + Math.round((hRel ? SHINE_REL[hRel] ?? 0 : 0) * 0.8);
      if ((SHINE_SS[mySs] ?? 0) >= 6 && (SHINE_SS[theirSs] ?? 0) >= 6)
        w += 6;
      const score = ke(w, 45, 96);
      const order = m.month === 1 ? 12 : m.month - 1;
      const displayYear = order === 12 ? y + 1 : y;
      if (displayYear < minY || displayYear > maxY)
        return;
      const monthNum = Number(m.label.split(" ")[1]?.replace("월", "") ?? m.month);
      if (displayYear * 12 + monthNum < t.y * 12 + t.m)
        return;
      const notes = [];
      if (dRel === "육합" || dRel === "삼합")
        notes.push("내 속마음 자리와 잘 붙는 달");
      if (hRel === "육합" || hRel === "삼합")
        notes.push("그 사람의 속마음 자리와 잘 붙는 달");
      if (dRel === "충" || hRel === "충")
        notes.push("부딪히는 달");
      out.push({ year: displayYear, month: monthNum, label: `${displayYear}년 ${monthNum}월`, short: `${String(displayYear).slice(2)}.${pad2(monthNum)}`, ganji: m.ko, mySipsung: mySs, theirSipsung: theirSs, score, line: SHINE_LINE[mySs] ?? "흐름이 정리되는 달", note: notes.join(" · ") });
    });
  }
  const sorted = [...out].sort((a, b) => b.score - a.score || a.year - b.year || a.month - b.month);
  return { months: out, best: sorted.slice(0, 3), next: sorted.slice(3, 5), caution: [...sorted].reverse().slice(0, 3), peak: sorted[0], range: [minY, maxY] };
}
export function elementChemRows(me, bias) {
  return S0.map((el) => {
    const mine = me.ohaeng.count[el] ?? 0;
    const theirs = bias.ohaeng.count[el] ?? 0;
    const diff = mine - theirs;
    const note = mine === 0 && theirs === 0 ? "둘 다 비어 있는 기운이라, 함께 채우면 좋습니다" : mine === 0 ? "내게는 비어 있고 그 사람이 가진 기운" : theirs === 0 ? "그 사람에게 비어 있고 내가 가진 기운" : Math.abs(diff) >= 2 ? `한쪽으로 많이 기울어 있는 기운` : "비슷하게 나눠 가진 기운";
    return { ohaeng: el, mine, theirs, diff, note };
  });
}
export function fillLines(fill) {
  const out = [];
  for (const el of fill.toMe)
    out.push(`그 사람의 ${el} 기운이 내 사주의 빈자리를 채워 주는데, ${L0[el].keyword}`);
  for (const el of fill.toThem)
    out.push(`내 ${el} 기운이 그 사람의 빈자리를 채워 주는데, ${L0[el].keyword}`);
  return out;
}
export function clashLines(me, bias, score) {
  const out = [];
  if (me.ohaeng.strongest === bias.ohaeng.strongest) {
    out.push(`두 사람 모두 ${h0(me.ohaeng.strongest, "이", "가")} 가장 강합니다. 처음엔 "나를 알아주는 사람"처럼 느껴집니다. 그런데 자존심이 부딪히면 양보가 어려워집니다.`);
  }
  if (score.temp.gap >= 7)
    out.push(`사주 온도 차가 ${score.temp.gap}도라, 한 사람은 빨리 데워지고 한 사람은 천천히 식어서 "왜 이렇게 다르지" 하는 마음이 서운함으로 번지기 쉽습니다.`);
  else
    out.push(`사주 온도 차는 ${score.temp.gap}도로 크지 않은 편인데, 둘 다 같은 속도라 서로가 지칠 때를 알아채는 사람이 없어질 수 있습니다.`);
  if (score.ilju.rel === "충")
    out.push('속마음 자리가 정면으로 부딪히는 결이거든요. 사소한 습관에서 부딪히는데, 큰 싸움보다 "또 그 습관"이 반복되는 게 이 둘을 지치게 하는 셈이죠.');
  else if (score.ilju.rel === "형")
    out.push("속마음 자리가 같은 실수를 반복하는 결이거든요. 서로의 약점을 정확히 아는 사이인데, 그걸 무기로 쓰면 오래 못 가는 편이에요.");
  else if (score.ilju.rel === "원진")
    out.push("속마음 자리가 이유 없이 서운해지는 결이거든요. 이유를 설명하지 않으면 서운함이 쌓입니다. 짐작하지 말고 물어보시면 좋습니다. 그게 이 궁합에 맞죠.");
  else if (score.ilju.rel === "파")
    out.push("속마음 자리는 시작은 좋지만 마무리가 흐려지는 결이거든요. 약속은 말보다 기록으로 남기는 편이 좋습니다. 시작은 좋은 사이인 만큼, 마무리를 기록으로 잡아 주는 게 오래 가는 비결인 셈이죠.");
  else
    out.push("속마음 자리가 서로 크게 부딪히지 않습니다. 그래서 갈등이 없다고 방심하면 대화가 끊긴 채 멀어질 수 있습니다.");
  const myHwa = me.ohaeng.count.화 ?? 0;
  const theirHwa = bias.ohaeng.count.화 ?? 0;
  if (myHwa === 0 && theirHwa === 0)
    out.push("두 사람 모두 화 기운이 비어 있는 편이라, 좋아하는 마음은 표현하지 않으면 없는 것과 같아지곤 합니다.");
  else if (myHwa >= 2 && theirHwa >= 2)
    out.push("두 사람 모두 화 기운이 강한 편이라, 감정이 올라오는 속도가 비슷해서 한 번 불붙으면 둘 다 못 말리게 됩니다.");
  return out;
}
const SEASON_OF_EL = { 봄: "목", 여름: "화", 가을: "금", 겨울: "수" };
const SEASON_ORDER = ["봄", "여름", "가을", "겨울"];
const PLACE_DIR = { 목: "동쪽", 화: "남쪽", 토: "동네 안쪽", 금: "서쪽", 수: "북쪽" };
const HOUR_BRANCH_CANDIDATES = { 목: [5, 6, 7, 8, 9, 10, 11], 화: [5, 6, 7, 8, 9, 10, 11], 토: [5, 6, 7, 8, 9, 10], 금: [5, 6, 7, 8], 수: [8, 9, 10, 11, 0] };
const HOUR_BASE = [9, 1, 2, 4, 3, 6, 7, 8, 12, 11, 10, 11];
export function firstMeet(me, bias) {
  const need = needOf(bias);
  const seed = hashSeed(`${me.pillars.year.ko}${me.pillars.month.ko}${me.pillars.day.ko}|${bias.pillars.year.ko}${bias.pillars.month.ko}${bias.pillars.day.ko}`);
  const mySeason = BRANCH_SEASON[me.pillars.month.branch];
  const theirSeason = BRANCH_SEASON[bias.pillars.month.branch];
  const myMissing = me.ohaeng.missing[0] ?? [...S0].sort((a, b) => (me.ohaeng.count[a] ?? 0) - (me.ohaeng.count[b] ?? 0))[0];
  const scored = SEASON_ORDER.map((key, order) => {
    const el = SEASON_OF_EL[key];
    const mine = me.ohaeng.count[el] ?? 0;
    const theirs = bias.ohaeng.count[el] ?? 0;
    let score = mine * 1.2 + theirs * 1.4;
    if (need.primary === el)
      score += 3.2;
    if (need.secondary === el)
      score += 1.8;
    if (myMissing === el)
      score += 2.4;
    if (me.ohaeng.strongest === el)
      score += 1.1;
    if (bias.ohaeng.strongest === el)
      score += 1.1;
    if (mySeason === key)
      score += 2.2;
    if (theirSeason === key)
      score += 2.2;
    return { key, ohaeng: el, order, score: Math.round(score * 10) / 10, mineSeason: mySeason === key, theirSeason: theirSeason === key };
  });
  const maxScore = Math.max(...scored.map((s) => s.score));
  const topScored = scored.filter((s) => s.score === maxScore);
  const season = topScored.length > 1 ? topScored[seed % topScored.length] : scored.find((s) => s.score === maxScore);
  const sums = S0.map((el) => ({ o: el, sum: (me.ohaeng.count[el] ?? 0) + (bias.ohaeng.count[el] ?? 0), mine: me.ohaeng.count[el] ?? 0, theirs: bias.ohaeng.count[el] ?? 0 }));
  const placeEl = (bias.ohaeng.count[need.primary] ?? 0) === 0 && (bias.ohaeng.count[need.secondary] ?? 0) >= 2 ? need.secondary : need.primary;
  const placeSum = sums.find((s) => s.o === placeEl);
  const relScore = (rel) => rel === "육합" ? 5 : rel === "삼합" ? 4 : rel === "파" || rel === "원진" || rel === "형" || rel === "충" ? 0 : 2;
  const hourCands = [...HOUR_BRANCH_CANDIDATES[placeEl]].map((branch) => {
    const relBias = branchRelName(branch, bias.dayBranch);
    const relMe = branchRelName(branch, me.dayBranch);
    return { branch, ko: BRANCHES[branch], ohaeng: BRANCH_EL[branch], rel: relBias, score: relScore(relBias) * 2 + relScore(relMe) + (HOUR_BASE[branch] ?? 0) };
  }).sort((a, b) => b.score - a.score || a.branch - b.branch);
  const hourPick = hourCands[seed % Math.min(3, hourCands.length)];
  return {
    seed,
    mySeason,
    theirSeason,
    myMonthBranch: me.pillars.month.branchKo,
    theirMonthBranch: bias.pillars.month.branchKo,
    season: { key: season.key, ohaeng: season.ohaeng, mineSeason: season.mineSeason, theirSeason: season.theirSeason },
    place: { ohaeng: placeEl, direction: PLACE_DIR[placeEl], mine: placeSum.mine, theirs: placeSum.theirs, sharedThin: placeSum.mine === 0 && placeSum.theirs === 0, variant: (seed >>> 5) % 2 },
    hour: { branch: hourPick.branch, ko: hourPick.ko, ohaeng: hourPick.ohaeng, rel: hourPick.rel, variant: (seed >>> 7) % 2 }
  };
}
export function sixLettersLine(c) {
  const p = c.pillars;
  return `${p.year.ko} · ${p.month.ko} · ${p.day.ko}`;
}
const DAY_ANIMAL_SAME_LINE = {
  쥐: "쥐는 하루를 가만히 비워 두지 않습니다. 좋아하는 사람이 생기면 먼저 알아보고, 조용히 챙길 일을 찾아 두죠.",
  소: "소는 말보다 손이 먼저 나갑니다. 좋아하는 사람에게도 화려한 고백보다 매일 같은 시간에 곁을 지키는 쪽을 택하죠.",
  토끼: "토끼는 상대의 말투가 바뀌는 순간을 제일 먼저 알아챕니다. 그래서 가까운 사람일수록 섬세하게 반응하는데, 먼저 다가가지는 못하는 편이죠.",
  용: "용은 마음이 커지는 속도가 빠릅니다. 한 번 정한 사람에게는 판을 키워서라도 함께하려 하죠.",
  뱀: "뱀은 말보다 눈이 먼저 갑니다. 좋아하는 사람에게 다정한 말은 적지만, 필요한 순간에 정확히 옆에 있어 주죠.",
  말: "말은 숨기는 것을 가장 못합니다. 좋아하는 마음이 생기면 얼굴에 다 써 있어서, 주변 사람이 먼저 알아채죠.",
  양: "양은 정이 먼저 쌓입니다. 상대가 서운해한 말 한마디를 몇 달 뒤까지 기억하죠.",
  원숭이: "원숭이는 말로 사람을 웃게 만드는 재주가 있습니다. 좋아하는 사람 앞에서도 농담이 먼저 나오는데, 그 농담 뒤에 진심이 숨어 있죠.",
  닭: "닭은 기준이 분명합니다. 좋아하는 사람에게도 흐트러진 모습은 보이기 싫어서, 만나기 전부터 준비를 끝내 두죠.",
  개: "개는 한 번 정한 사람을 끝까지 지킵니다. 좋아하는 사람에게 애정을 아끼지 않는데, 싫은 것은 끝까지 싫어하죠.",
  돼지: "돼지는 받은 것보다 더 돌려줍니다. 좋아하는 사람이 생기면 아끼지 않고 다 주고 싶어 해서, 손해를 많이 보죠.",
  호랑이: "호랑이는 숨기는 게 서툽니다. 좋아하면 티가 바로 나고, 질투도 얼굴에 그대로 써 있죠."
};
const PERSONALITY_LINES = {
  갑: { day: "곧게 뻗는 나무처럼 자존심이 단단합니다. 좋아하는 사람 앞에서도 숨기지 않고 곧장 다가가죠.", habit: "결정한 뒤에 흔들리지 않는 쪽" },
  을: { day: "덩굴처럼 유연하게 붙는 힘이 있습니다. 좋아하는 사람의 생활 속으로 조용히 스며들죠.", habit: "상대의 속도에 맞춰 붙는 쪽" },
  병: { day: "해처럼 표현이 밝고 빠릅니다. 좋아하는 마음이 생기면 얼굴에 먼저 떠오르죠.", habit: "마음을 숨기지 않고 드러내는 쪽" },
  정: { day: "촛불처럼 은근하게 오래 탑니다. 좋아하는 사람에게 소리 없이 오래 곁에 머물죠.", habit: "조용히 곁을 지키는 쪽" },
  무: { day: "산처럼 쉽게 흔들리지 않습니다. 좋아하는 사람에게는 든든한 자리를 먼저 내주죠.", habit: "약속을 쉽게 깨지 않는 쪽" },
  기: { day: "밭처럼 사람을 잘 받아들입니다. 좋아하는 사람의 서운함을 먼저 알아채고 챙기죠.", habit: "사소한 챙김을 놓치지 않는 쪽" },
  경: { day: "칼처럼 기준이 분명합니다. 좋아하는 사람에게도 애매한 표현은 잘 하지 않죠.", habit: "말보다 행동으로 보여 주는 쪽" },
  신: { day: "보석처럼 예민하고 단단합니다. 좋아하는 사람의 작은 변화를 가장 먼저 읽어 내죠.", habit: "표정의 변화를 먼저 읽는 쪽" },
  임: { day: "강처럼 깊고 넓습니다. 좋아하는 사람 앞에서는 평소보다 말이 많아지죠.", habit: "속마음을 천천히 보여 주는 쪽" },
  계: { day: "비처럼 조용히 스며듭니다. 좋아하는 사람의 하루를 지켜보다가 필요한 순간에 나타나죠.", habit: "필요한 순간에만 정확히 나타나는 쪽" }
};
const TRIPLE_KEYWORDS = {
  목: { kw: "성장·자존심", line: "뻗어 나가는 힘이 강합니다. 한 번 방향을 정하면 속도가 붙는데, 대신 꺾이는 순간을 가장 싫어하죠." },
  화: { kw: "열정·표현", line: "감정이 빠르게 올라오고 표현이 솔직합니다. 식는 것도 빠르지만, 식기 전에 다 쏟아내는 편이죠." },
  토: { kw: "중심·포용", line: "사람을 받아들이는 폭이 넓습니다. 대신 속마음을 드러내는 속도는 느린 편이죠." },
  금: { kw: "기준·단단함", line: "옳고 그름이 분명합니다. 좋아하는 사람에게도 기준은 유지하는데, 그 기준 안에 들어온 사람은 오래 지키죠." },
  수: { kw: "깊이·지혜", line: "생각이 깊고 관찰이 빠릅니다. 마음을 열기까지 시간이 걸리지만, 한 번 열면 깊이 들어가죠." }
};
const NEED_LINE = {
  목: "뻗어 나갈 힘 — 자존심을 세워 주는 사람",
  화: "뜨거워지는 힘 — 마음을 표현하게 만드는 사람",
  토: "중심을 잡는 힘 — 흔들릴 때 붙잡아 주는 사람",
  금: "기준을 세우는 힘 — 약속을 지키는 사람",
  수: "깊어지는 힘 — 속마음을 알아봐 주는 사람"
};
export function secWonguk(c, heading = "내 원국 여덟 글자") {
  const d = c.dayMaster;
  const dmFull = `${d.ko}${d.ohaeng}`;
  return {
    id: "wonguk",
    heading,
    kicker: "사주의 출발점",
    blocks: [
      { type: "ming" },
      {
        type: "p",
        text: `${c.pillars.year.ko}년 · ${c.pillars.month.ko}월 · ${c.pillars.day.ko}일${c.pillars.hour ? ` · ${c.pillars.hour.ko}시` : ""}. 여덟 글자를 펼치면 중심에는 ${dmFull} — ${ELEM_PLAIN[d.ohaeng] ?? "따뜻한 기운"} — ${particle(dmFull, "이", "가")} 서 있습니다. 겉으로는 차분해 보여도 속에서는 그 결대로 마음이 먼저 움직이는 편이죠. 겉이 조용하다고 마음까지 잔잔한 건 아니거든요. 남이 보기엔 가만히 있는 것 같은데, 속에서는 이미 자기만의 속도로 다음 장면을 그리고 있는 셈이죠.`
      },
      {
        type: "p",
        text: `사주의 온도는 ${c.ohaeng.temp}°C, ${c.ohaeng.label} 사주입니다. 그 안에서 가장 또렷한 건 ${ELEM_PLAIN[c.ohaeng.strongest] ?? "단단한 기운"}인데, ${c.ohaeng.missing.length ? `반대로 ${c.ohaeng.missing.map((e) => ELEM_PLAIN[e] ?? e).join("·")} 자리는 비어 있거든요. 하지만 빈자리가 약점이라는 뜻은 아닙니다. 비어 있는 만큼 사람과 경험이 들어올 자리가 넓다는 뜻이니까요. 그래서 이 사주는 혼자서 채우기보다 만나고 부딪히며 채워지는 편이에요` : "오행이 고르게 차 있어서 어느 한쪽으로 크게 치우치지 않는 편이죠. 그래서 어느 자리에서도 자기 속도를 잃지 않고, 흔들려도 금방 중심을 되찾는 편이에요"}.`
      },
      {
        type: "p",
        text: `태어난 띠는 ${c.dii}, 태어난 날의 동물은 ${c.iljuAnimal}입니다. 겉모습은 ${c.dii}의 결을, 속마음은 ${c.iljuAnimal}의 결을 닮았는데, 두 동물이 말하는 건 결국 하나예요. 남의 속도에 맞추려 애쓰기보다 나만의 호흡을 지키는 쪽으로 흐르는 사주라는 것, 그게 이 여덟 글자가 품은 이야기니까요.`
      }
    ]
  };
}
export function secPersonality(c) {
  const d = c.dayMaster;
  const info = SAJU_DAY_MASTER[d.ko];
  const tone = SAJU_BRANCH_TONE[BRANCHES[c.dayBranch]];
  const dmSipsung = SIPSUNG_INFO[c.sipsung.month] ?? SIPSUNG_INFO["비견"];
  return {
    id: "saju-personality",
    heading: "타고난 성격",
    kicker: "일간, 그 첫 번째 단서",
    blocks: [
      { type: "oneline", text: `${h0(d.ko, "은", "는")} '${info.keyword}' — ${info.charm}` },
      { type: "p", text: info.personality[0] },
      { type: "p", text: info.personality[1] },
      { type: "p", text: info.personality[2] },
      { type: "p", text: `마음의 결은 '${tone.tone}' — ${tone.line}` },
      { type: "p", text: `사회에서 드러나는 결은 ${dmSipsung.line}입니다.` },
      { type: "p", text: `그림자도 하나 있습니다. ${info.shadow}` },
      { type: "p", text: `그래서 이 사주에 필요한 것은 ${info.need}입니다. 부족한 기운은 채우는 게 아니라, 아는 것부터 시작하는 셈이죠.` }
    ]
  };
}
const VESSEL_LINE_SPEECH = {
  "그릇이 큰 사주": "돈이 드나드는 폭이 큰 편입니다. 문제는 벌이가 아니라 지출의 구조라서, 들어오는 길이 넓을수록 나가는 길도 먼저 정리해야 하죠.",
  "쌓아서 키우는 그릇": "한 번에 크게 벌기보다 쌓아서 불리는 쪽이 맞는 편입니다. 시간이 당신의 편이라서, 오늘 시작한 작은 습관이 몇 년 뒤에는 눈에 보이는 차이로 돌아오죠.",
  "통로를 만들어야 하는 그릇": "재물이 머무는 자리가 좁은 편입니다. 버는 힘을 키우기 전에 새는 곳을 막는 것이 먼저죠.",
  "손에 쥐는 연습이 필요한 그릇": "돈이 들어와도 머물지 않는 편입니다. 쥐는 습관을 만드는 것이 첫 단추죠. 들어온 날, 쓰기 전에 먼저 떼어 두는 것부터 시작하십시오."
};
const SAJU_VESSEL_LINE_SPEECH = {
  "그릇이 큰 사주": "돈이 드나드는 폭이 큰 편이라, 문제는 벌이가 아니라 지출의 구조입니다.",
  "쌓아서 키우는 그릇": "한 번에 크게 벌기보다 쌓아서 불리는 쪽이 잘 맞는데, 시간이 당신의 편입니다.",
  "통로를 만들어야 하는 그릇": "재물이 머무는 자리가 좁은 편이라, 버는 힘보다 새는 곳을 막는 것이 먼저입니다.",
  "손에 쥐는 연습이 필요한 그릇": "돈이 들어와도 머물지 않는 편이라, 쥐는 습관을 만드는 것이 첫 단추입니다."
};
export function secWealthVessel(c) {
  const v = wealthVessel(c);
  const info = SAJU_DAY_MASTER[c.dayMaster.ko];
  const flowLines = [
    v.jae >= 2 ? "돈이 들어오는 기운이 넉넉해서, 기회가 자주 찾아오는 편입니다." : v.jae === 1 ? "돈이 들어오는 기운이 한 갈래로 흐르는데, 들어오는 길이 하나뿐이라 그 길을 지키는 것이 먼저입니다." : "돈이 들어오는 기운이 비어 있어서, 들어오는 돈보다 새는 돈을 막는 습관이 먼저입니다.",
    v.sik >= 2 ? "손으로 만든 결과가 돈이 되는 힘이 강해서, 만든 것을 내놓을수록 그릇이 커집니다." : v.sik === 1 ? "만드는 힘도 한 갈래 있어서, 결과물을 내놓으면 돈이 붙습니다." : null,
    v.inCount >= 2 ? "배움과 사람의 도움이 재물을 받쳐 주는 사주라, 아는 것과 인연이 돈이 되는 길이기도 합니다." : null,
    v.bi >= 2 ? "사람과 돈이 함께 움직이는 자리라 함께 일할 때 돈이 붙는데, 사람 때문에 새는 곳도 생기니 돈이 오가는 약속은 글로 남기시는 편이 좋죠." : "사람 때문에 돈이 새는 자리는 크지 않거든요."
  ].filter((x) => x !== null);
  return {
    id: "saju-wealth",
    heading: "재물 그릇",
    kicker: "돈이 머무는 방식",
    blocks: [
      { type: "p", text: SAJU_VESSEL_LINE_SPEECH[v.band.title] },
      { type: "p", text: info.money[0] },
      { type: "p", text: info.money[1] },
      { type: "p", text: SAJU_CAREER_GATE_LINES[v.gate] },
      { type: "p", text: flowLines.join(" ") }
    ]
  };
}
export function secJob(c) {
  const info = SAJU_DAY_MASTER[c.dayMaster.ko];
  const ci = careerInfo(c, null);
  return {
    id: "saju-job",
    heading: "일과 직업",
    kicker: "일의 결",
    blocks: [
      { type: "p", text: info.job[0] },
      { type: "p", text: info.job[1] },
      { type: "p", text: `맞는 판은 ${CAREER_FIELDS[ci.gate].slice(0, 2).join(" · ")} 쪽입니다.` },
      { type: "p", text: SAJU_TEMP_WORK_LINE(c.ohaeng.temp) },
      { type: "p", text: SAJU_CAREER_CAUTION[ci.gate] }
    ]
  };
}
export function secLove(c, jami) {
  const info = SAJU_DAY_MASTER[c.dayMaster.ko];
  const sipsungLove = SIPSUNG_INFO[c.sipsung.month]?.love ?? "";
  const stars = bucheoStars(jami);
  const blocks = [
    { type: "p", text: info.love[0] },
    ...sipsungLove ? [{ type: "p", text: sipsungLove }] : [],
    { type: "p", text: info.love[1] }
  ];
  if (jami && stars.length) {
    blocks.push({ type: "p", text: `배우자 자리에는 ${stars.join(" · ")}${particle(stars.join(" · "), "이", "가")} 앉아 있습니다.` });
    const starMeanings = stars.filter((n) => SAJU_STAR_LINE[n]).map((n) => `${n} — ${SAJU_STAR_LINE[n]}`);
    if (starMeanings.length)
      blocks.push({ type: "p", text: starMeanings.join(" ") });
  } else if (!jami) {
    blocks.push({ type: "p", text: "태어난 시간을 알면 배우자 자리의 별까지 읽을 수 있습니다." });
  }
  return { id: "saju-love", heading: "연애와 배우자", kicker: "사랑의 결", blocks };
}
const FILL_ELEMENT_LINES = {
  목: {
    what: "자라는 기운이 비어 있어서 새로 시작하는 힘, 위로 뻗는 힘이 약한 자리입니다. 그래서 계획을 세워도 실행이 늦어지기 쉽습니다.",
    habits: "아침에 일어나자마자 창문을 열고 햇빛을 쐬면서 작은 화분 하나를 키워 보시면 좋습니다. 일주일에 한 번은 처음 가 보는 길을 걸어 보시면 좋은데, 새로운 자극이 자라는 기운을 깨워 주기 때문입니다.",
    caution: "무작정 벌리기보다 하나를 정해 끝까지 해 보시는 편이 좋습니다. 시작한 일을 끝내는 경험이 쌓이면 자라는 기운이 제자리를 찾는 셈이죠."
  },
  화: {
    what: "따뜻한 기운이 비어 있어서 사람을 데우고 내 마음을 밖으로 내는 힘이 약한 자리입니다. 그래서 속마음을 말로 꺼내는 것이 서툴 수 있습니다.",
    habits: "하루에 한 번은 고마운 사람에게 먼저 연락해 보고, 따뜻한 음식을 챙겨 먹고 밝은 색 옷을 입어 보시면 좋습니다. 사람과 만나는 시간을 일부러 만들면, 만나는 횟수가 늘어날수록 마음이 풀립니다.",
    caution: "혼자 끙끙대지 않는 편이 좋죠. 말로 꺼내지 않은 마음은 쌓이기만 하기 때문입니다. 작은 안부 한 줄이 따뜻한 기운을 채우는 가장 빠른 방법인 셈이죠."
  },
  토: {
    what: "다지는 기운이 비어 있어서 중심을 잡고 버티는 힘이 약한 자리입니다. 그래서 결정을 미루거나 남의 말에 흔들리기 쉽습니다.",
    habits: "하루 루틴을 하나만 정해 2주 동안 지켜 보시면 좋습니다. 아침 10분 정리나 잠들기 전 내일 할 일 세 가지만 적는 것도 좋은데, 작은 약속을 지키는 경험이 중심을 만들어 주기 때문입니다.",
    caution: "큰 결정을 한 번에 하려 하지 않는 편이 좋습니다. 작은 결정을 매일 하다 보면 어느새 중심이 잡히는 편이에요."
  },
  금: {
    what: "단단한 기운이 비어 있어서 정리하고 끊어내는 힘이 약한 자리입니다. 그래서 미뤄 둔 일을 끝내지 못해 마음이 무거워지기 쉽습니다.",
    habits: "미뤄 둔 일 하나를 골라 오늘 안에 끝내 보시면 좋습니다. 서랍 하나, 구독 하나, 연락 하나처럼 작은 정리부터 시작해서 끝낸 일은 종이에 적어 지워 보시면 좋은데, 지워지는 줄이 늘어날수록 마음이 가벼워집니다.",
    caution: "다 하려 하지 않는 편이 좋습니다. 하나를 끝내는 것이 열 개를 시작하는 것보다 낫다는 걸 알게 되는 셈이죠."
  },
  수: {
    what: "흐르는 기운이 비어 있어서 쉬고 받아들이고 유연하게 넘기는 힘이 약한 자리입니다. 그래서 긴장이 풀리지 않아 피로가 쌓이기 쉽습니다.",
    habits: "하루 20분은 아무것도 하지 않는 시간을 만들고, 따뜻한 물로 샤워한 뒤 잠들기 전에는 휴대폰을 멀리 두시면 좋습니다. 물을 자주 마시는 것만으로도 몸이 풀립니다.",
    caution: "쉬는 것을 미루지 않는 편이 좋죠. 쉬어야 다시 흐르기 때문입니다. 잘 쉬는 것도 실력인 셈이죠."
  }
};
export function secSajuBalance(c) {
  const el = c.ohaeng.missing[0] ?? c.ohaeng.weakest;
  const info = FILL_ELEMENT_LINES[el];
  const tempLine = c.ohaeng.temp >= 31 ? "사주 온도가 높은 편이라 바쁠수록 잠을 줄이기 쉬우니, 잠자는 시간을 먼저 지키는 것이 기운을 채우는 일보다 먼저인 셈이죠." : c.ohaeng.temp <= 19 ? "사주 온도가 서늘한 편이라 몸을 움직이면 마음도 같이 풀립니다. 가벼운 걷기부터 시작해 보시면 좋습니다. 몸이 풀리면 생각도 따라 풀립니다." : "사주 온도는 무난한 편이라 컨디션이 크게 흔들리지 않으니, 부족한 기운을 채우는 데만 집중하시면 됩니다.";
  const secondMissing = c.ohaeng.missing[1];
  const strongWord = ELEM_PLAIN[c.ohaeng.strongest] ?? "단단한 기운";
  return {
    id: "saju-balance",
    heading: "비어 있는 기운 채우는 법",
    kicker: "채우는 습관",
    blocks: [
      { type: "p", text: info.what },
      { type: "p", text: info.habits },
      { type: "p", text: info.caution },
      ...secondMissing ? [{ type: "p", text: `또 하나, ${ELEM_PLAIN[secondMissing] ?? "다지는 기운"}도 비어 있는데, 두 가지 기운이 함께 비어 있을 때는 한 번에 채우려 하지 말고 이번 달은 한 가지 기운에만 집중하시는 편이 좋습니다. 한쪽이 채워지면 다른 쪽도 따라오는 편이에요.` }] : [],
      { type: "p", text: `반대로 가장 강한 기운은 ${strongWord}이라 이미 넘칠 만큼 있으니, 채우려 하기보다 쓰는 데 집중하시는 편이 좋습니다. 강한 기운으로 부족한 기운을 받치는 것이 이 사주의 요령입니다.` },
      { type: "p", text: tempLine }
    ]
  };
}
const PEOPLE_STYLE = {
  재성: {
    shine: "돈과 사람을 함께 움직이는 결이라, 사고파는 자리나 숫자를 다루는 자리에서 빛납니다. 사람들과 이야기할 때 계산이 빠르고 실속 있는 제안을 잘하는 편입니다.",
    like: "사람들은 당신의 실속 있는 모습을 좋아하는데, 빈말보다 결과를 보여 주는 사람이라 신뢰가 쌓이는 편입니다.",
    caution: "다만 계산이 먼저 보이면 차갑게 느껴질 수 있으니, 돈을 이야기하기 전에 사람의 마음부터 물어보시는 편이 좋습니다. 한 마디의 안부가 관계를 지키는 셈이죠."
  },
  식상: {
    shine: "만들어서 보여 주는 결이라, 글·음식·작품·기술처럼 손으로 만든 결과물이 사람을 끌어당깁니다. 그래서 내 이야기를 나누는 자리에서 빛나는 편입니다.",
    like: "사람들은 당신의 결과물을 보고 모이는데, 만드는 사람의 곁에는 언제나 이야깃거리가 있습니다.",
    caution: "다만 만든 것에 대한 평가에 예민해질 수 있으니, 평가가 아니라 반응으로 듣는 연습을 해 보시는 편이 좋습니다. 좋아하는 한 사람의 말이 열 마디의 평가보다 낫다는 걸 알게 되는 편이에요."
  },
  비겁: {
    shine: "내 힘으로 서는 결이라, 혼자서도 해내는 모습이 사람들에게 믿음을 줍니다. 내 이름을 걸고 하는 일에서 가장 빛나는 편입니다.",
    like: "사람들은 당신의 단단함을 믿고 따르는데, 흔들리지 않는 자리라 곁에 있으면 안심이 됩니다.",
    caution: "다만 모든 것을 혼자 하려 하면 지치기 쉬우니, 도움을 받는 것도 실력입니다. 한 달에 한 번은 다른 사람에게 일을 맡겨 보는 편이 좋습니다. 도움을 받는 것도 실력인 셈이죠."
  },
  인성: {
    shine: "배우고 가르치는 결이라, 깊이 파고든 지식과 따뜻한 조언이 사람을 모읍니다. 그래서 누군가의 질문에 답해 줄 때 가장 빛나는 편입니다.",
    like: "사람들은 당신에게 물어보고 싶어 하는데, 알고 있는 것을 쉽게 풀어 주는 사람이 곁에 있으면 든든합니다.",
    caution: "다만 배움만 쌓고 실행이 늦어지면 기회가 지나가니, 배운 것은 일주일 안에 한 번 써 보시는 편이 좋습니다. 쓰는 만큼 내 것이 되는 셈이죠."
  },
  관성: {
    shine: "자리와 조직에서 빛나는 결이라, 규칙이 있는 판에서 오래 버티고 맡은 일을 끝까지 해내는 모습이 인정받는 편입니다.",
    like: "사람들은 당신의 책임감을 믿는데, 약속을 지키는 사람이라 중요한 일을 맡기게 됩니다.",
    caution: "다만 규칙에 얽매이면 답답해질 수 있으니, 가끔은 형식을 내려놓고 사람의 마음을 먼저 보시는 편이 좋습니다. 그 한 번이 관계를 바꾸는 셈이죠."
  }
};
function topSipsungGroups(c) {
  const counts = sipsungCountsW(c);
  return [
    { key: "재성", n: (counts.편재 ?? 0) + (counts.정재 ?? 0) },
    { key: "식상", n: (counts.식신 ?? 0) + (counts.상관 ?? 0) },
    { key: "비겁", n: (counts.비견 ?? 0) + (counts.겁재 ?? 0) },
    { key: "인성", n: (counts.정인 ?? 0) + (counts.편인 ?? 0) },
    { key: "관성", n: (counts.정관 ?? 0) + (counts.편관 ?? 0) }
  ].sort((a, b) => b.n - a.n);
}
export function secSajuPeople(c) {
  const groups = topSipsungGroups(c);
  const top = groups[0];
  const second = groups[1];
  const weakest = groups[groups.length - 1];
  const info = PEOPLE_STYLE[top.key];
  return {
    id: "saju-people",
    heading: "사람 사이에서 빛나는 법",
    kicker: "관계의 결",
    blocks: [
      { type: "p", text: info.shine },
      { type: "p", text: info.like },
      { type: "p", text: info.caution },
      {
        type: "p",
        text: second.n > 0 ? `또 하나, ${gatePlain(second.key)} 쪽의 결도 있는데, 두 가지 결이 함께 있을 때는 앞의 결로 시작하고 뒤의 결로 마무리하면 균형이 맞습니다. 예를 들어 사람과 이야기할 때는 앞의 결로 다가가고, 마무리는 뒤의 결로 정리해 보는 편이 좋습니다. 앞의 결로 다가가고 뒤의 결로 마무리하는 것, 그게 이 사주의 균형인 셈이죠.` : "한 가지 결이 유난히 강한 사주라, 그 결을 깊게 쓰시면 됩니다. 넓게 쓰려 하지 말고 잘하는 결 하나를 끝까지 믿어 보시는 편이 좋습니다."
      },
      {
        type: "p",
        text: `가장 약한 결은 ${gatePlain(weakest.key)} 쪽인데, 약하다는 것은 없는 것이 아니라 아직 써 보지 않은 것입니다. 이 결이 강한 사람을 곁에 두면 배울 것이 많으니, 부족한 결을 가진 사람을 피하지 말고 가까이에서 배워 보시는 편이 좋습니다.`
      }
    ]
  };
}
const GUARD_STYLE = {
  재성: {
    drain: "돈과 사람을 함께 움직이다 보면 정작 내 마음은 뒤로 미뤄지기 쉬워서, 챙길 사람이 많아질수록 내 하루는 짧아지고 저녁이 되면 이유 없이 지칩니다.",
    loss: "손해 보기 쉬운 순간은 “내가 하면 빠르니까” 하고 혼자 떠안을 때입니다. 계산은 빠른데 내 몫을 챙기는 계산은 맨 마지막이 되다 보니, 도와준 것은 많은데 돌아오는 것이 적은 날이 쌓이면 서운함이 됩니다.",
    guard: "사람을 돕기 전에 내 몫부터 먼저 정해 두시는 편이 좋습니다. 오늘 내가 쓸 시간과 돈을 먼저 빼 두고 남은 만큼만 나눠 주면, 내 몫을 먼저 챙기는 것이 이기적인 일이 아니라 오래 돕는 방법인 셈이죠."
  },
  식상: {
    drain: "만든 것을 보여 주고 반응을 기다리는 시간이 가장 지치는데, 그 반응을 살피다 보면 만든 즐거움보다 평가가 먼저 보이고 어느새 만드는 일이 숙제처럼 느껴집니다.",
    loss: "손해 보기 쉬운 순간은 공짜로 보여 주는 것이 당연해질 때입니다. “한 번만 봐줘” 하는 부탁이 쌓이면 내 시간은 줄고, 정작 내 이름은 남지 않습니다.",
    guard: "보여 주기 전에 내 기준을 먼저 정해 두시는 편이 좋습니다. 공짜로 줄 것과 값을 받을 것을 나누고, 값을 받을 일에는 미리 가격을 정해 두면, 내 결과물을 지키는 것이 곧 내 마음을 지키는 일이 되는 셈이죠."
  },
  비겁: {
    drain: "혼자서도 해낸다는 말이 지치는 순간이 있습니다. 도움을 청하지 않고 버티다 보면 어깨가 먼저 굳고 “괜찮아” 하는 말이 습관이 되곤 합니다.",
    loss: "손해 보기 쉬운 순간은 내 몫까지 떠안고도 티를 내지 않을 때입니다. 혼자 해낸 일은 아무도 모르고 지친 것은 나만 아는데, 알아주길 바라면서도 말하지 않으면 서운함만 쌓입니다.",
    guard: "일주일에 한 번은 “이건 네가 해 줄래?” 하고 맡겨 보시는 편이 좋습니다. 도움을 받는 것도 실력이고, 맡기는 만큼 내 숨이 돌아옵니다. 내 자리를 지키는 것은 혼자 서는 것이 아니라 함께 서는 것이란 걸 알게 되는 셈이죠."
  },
  인성: {
    drain: "배우고 알아가는 것은 좋은데 머릿속이 가득 차면 마음이 지치고, 남을 돕는 조언은 쉬운데 정작 내 고민은 뒤로 미뤄지기 쉽습니다.",
    loss: "손해 보기 쉬운 순간은 아는 것을 다 나눠 주고도 내 몫을 못 챙길 때입니다. 알려 준 사람은 많은데 내 이름으로 남은 것은 적고, 배움만 쌓고 실행이 늦어지면 기회도 함께 늦어집니다.",
    guard: "아는 것을 나누기 전에 오늘 나를 위해 쓸 한 가지를 먼저 정해 두시는 편이 좋습니다. 내 배움이 내 것이 될 때 남을 돕는 힘도 커지고, 내 몫을 챙기는 사람이 오래 가르칠 수 있는 편이에요."
  },
  관성: {
    drain: "규칙과 책임을 지키다 보면 내 마음은 맨 마지막 순번이 됩니다. 맡은 일을 끝까지 해내는 것은 좋지만, 그것을 당연하게 여기면 지치는 줄도 모르고 지치게 됩니다.",
    loss: "손해 보기 쉬운 순간은 “내가 하면 되니까” 하고 넘길 때입니다. 책임은 늘 내 쪽으로 오고 고마움은 가끔만 오는데, 고마움을 기다리다 보면 서운함이 먼저 옵니다.",
    guard: "맡기 전에 내 선을 먼저 정해 두시는 편이 좋거든요. 오늘 내가 지킬 약속과 넘길 일을 나누고, 넘길 일은 미안해하지 말고 넘기시면 됩니다. 선을 지키는 것이 오래 책임지는 방법인 셈이죠."
  }
};
export function secSajuGuard(c) {
  const top = topSipsungGroups(c)[0];
  const info = GUARD_STYLE[top.key];
  return {
    id: "saju-guard",
    heading: "사람 사이에서 나를 지키는 법",
    kicker: "나를 지키는 법",
    blocks: [
      { type: "p", text: info.drain },
      { type: "p", text: info.loss },
      { type: "p", text: info.guard },
      { type: "p", text: "관계에서 지칠 때는 사람을 먼저 정리하지 말고 내 하루를 먼저 챙기시는 편이 좋습니다. 내 하루가 가벼워지면 만나는 사람도 가벼워지는 편이에요." }
    ]
  };
}
const SAJU_DAILY_MORNING = {
  목: "아침에는 오늘의 나를 한 문장으로 정해 두시면 좋습니다. “오늘은 한 가지 일만 끝낸다”처럼 작고 분명한 문장이 좋은데, 자라는 기운이 당신의 중심이라 시작하는 힘이 좋고, 흔들리는 날일수록 문장이 짧아야 합니다.",
  화: "아침에는 오늘의 나를 한 문장으로 정해 두시면 좋습니다. “오늘은 한 사람에게 먼저 안부를 전한다”처럼 따뜻한 문장이 좋은데, 따뜻한 기운이 당신의 중심이라 마음이 먼저 움직이는 날이 좋고, 흔들리는 날일수록 문장이 짧아야 합니다.",
  토: "아침에는 오늘의 나를 한 문장으로 정해 두시면 좋습니다. “오늘은 약속 하나를 지킨다”처럼 단단한 문장이 좋은데, 다지는 기운이 당신의 중심이라 정한 것을 지키는 힘이 좋고, 흔들리는 날일수록 문장이 짧아야 합니다.",
  금: "아침에는 오늘의 나를 한 문장으로 정해 두시면 좋습니다. “오늘은 미뤄 둔 일 하나를 끝낸다”처럼 분명한 문장이 좋은데, 단단한 기운이 당신의 중심이라 정돈된 하루가 잘 맞고, 흔들리는 날일수록 문장이 짧아야 합니다.",
  수: "아침에는 오늘의 나를 한 문장으로 정해 두시면 좋습니다. “오늘은 흘러가는 대로 한 가지만 해 본다”처럼 여유 있는 문장이 좋은데, 흐르는 기운이 당신의 중심이라 힘을 빼고 시작하는 날이 좋고, 흔들리는 날일수록 문장이 짧아야 합니다."
};
const SAJU_DAILY_NIGHT = {
  목: "자라는 기운을 채우려면 “오늘 시작한 것”을 한 줄만 덧붙여 보시면 좋습니다. 시작한 기록이 내일의 시작이 됩니다.",
  화: "따뜻한 기운을 채우려면 “오늘 고마웠던 사람”을 한 명만 적어 보시면 좋습니다. 고마운 마음이 내일의 따뜻함이 됩니다.",
  토: "다지는 기운을 채우려면 “오늘 지킨 약속”을 한 가지만 적어 보시면 좋습니다. 지킨 기록이 내일의 단단함이 됩니다.",
  금: "단단한 기운을 채우려면 “오늘 정리한 것”을 한 가지만 적어 보시면 좋습니다. 정리한 기록이 내일의 분명함이 됩니다.",
  수: "흐르는 기운을 채우려면 “오늘 놓아준 것”을 한 가지만 적어 보시면 좋습니다. 놓아준 기록이 내일의 여유가 됩니다."
};
const SAJU_DAILY_STUCK = {
  목: "가벼운 산책, 창밖 나무 보기, 오늘 생각 메모 한 줄 — 이 세 가지 중 하나만 해도 다음 날은 달라집니다.",
  화: "따뜻한 차 한 잔, 좋아하는 사람에게 보내는 안부 한 줄, 따뜻한 물로 손 씻기 — 이 세 가지 중 하나만 해도 다음 날은 달라집니다.",
  토: "따뜻한 밥 한 끼, 방 한 구석 정리하기, 천천히 걷기 — 이 세 가지 중 하나만 해도 다음 날은 달라집니다.",
  금: "책상 정리하기, 할 일 목록 다시 쓰기, 시원한 물 한 잔 — 이 세 가지 중 하나만 해도 다음 날은 달라집니다.",
  수: "따뜻한 물로 샤워하기, 좋아하는 음악 듣기, 아무것도 안 하고 창밖 보기 — 이 세 가지 중 하나만 해도 다음 날은 달라집니다."
};
export function secSajuDaily(c) {
  const strongWord = ELEM_PLAIN[c.ohaeng.strongest] ?? "단단한 기운";
  const lack = needOf(c).primary;
  return {
    id: "saju-daily",
    heading: "나 사용법",
    kicker: "하루를 쓰는 법",
    blocks: [
      { type: "p", text: SAJU_DAILY_MORNING[c.dayMaster.ohaeng] ?? SAJU_DAILY_MORNING["목"] },
      { type: "p", text: `낮에는 ${strongWord}이 잘 드러나는 일을 먼저 하시는 편이 좋습니다. 당신의 사주에서 강한 기운이 일할 때 일이 가장 잘 풀리니까, 중요한 일은 오전에, 가벼운 일은 오후에 두시면 됩니다.` },
      { type: "p", text: `밤에는 오늘 잘한 일 세 가지를 적어 보시면 좋습니다. 거창할 필요는 없으니 밥을 챙겨 먹은 것, 약속을 지킨 것, 한 번 웃은 것 같은 작은 것부터 적으면 내일이 가벼워집니다. ${SAJU_DAILY_NIGHT[lack] ?? ""}` },
      { type: "p", text: `막히는 날에는 아무것도 새로 벌이지 않는 편이 좋습니다. 그날은 쉬라는 신호입니다. ${SAJU_DAILY_STUCK[lack] ?? ""}` },
      { type: "p", text: "이 네 가지만 일주일 해 보시면 됩니다. 사주는 멀리 있는 운명이 아니라 오늘 하루를 쓰는 방법인 셈이죠. 잘 쓰는 사람이 결국 운을 끌어오는 편이에요." }
    ]
  };
}
export function secJamiTrio(jami) {
  if (!jami) {
    return [
      {
        id: "lt-jami-part1",
        heading: "Part 1. 돈·일·사랑의 흐름",
        kicker: "자미두수로 읽는 평생",
        blocks: [
          { type: "p", text: "태어난 시간을 알면 삶의 중심 자리·배우자 자리·돈 자리에 어떤 별이 앉았는지 읽을 수 있는 편이에요. 자미두수는 시간으로 열두 자리를 배치하는 지도라, 시간이 비어 있으면 별의 자리를 짐작으로 채우지 않는 편이 맞거든요. 생년월일 입력에서 태어난 시간을 넣어 주시면 이 Part가 열립니다." }
        ]
      },
      {
        id: "lt-jami-part2",
        heading: "Part 2. 사람들에게 보여지는 나",
        kicker: "자미두수로 읽는 평생",
        blocks: [
          { type: "p", text: "안쪽의 나와 바깥에서 보여지는 나를 나란히 놓고 보는 자리도 태어난 시간이 있어야 열립니다. 시간을 모르는 채로 중심 자리를 지어내면 두 모습의 비교 자체가 어긋나기 쉬우니까요. 아는 시간이라도 넣어 두시면, 내면과 바깥의 결이 어떻게 다른지 이어서 읽을 수 있습니다." }
        ]
      }
    ];
  }
  const starsOf = (palace) => palace.empty ? palace.borrowed : palace.main;
  const starLabel = (palace) => {
    const stars = starsOf(palace);
    return stars.length ? stars.map((n) => `${n}(${STAR_NICK[n] ?? n})`).join(" · ") : "비어 있는 자리";
  };
  const deepText = (palace, table) => {
    const body = starsOf(palace).map((n) => table[n] ?? "").filter(Boolean).join(" ");
    const prefix = palace.empty ? "이 자리에는 주성이 없어 맞은편 자리의 별을 빌려 읽는 자리거든요. " : "";
    return `${prefix}${body}`;
  };
  const cheoni = jami.palaces.find((palace) => palace.name === "천이궁") ?? jami.myeongPalace;
  const innerStars = starsOf(jami.myeongPalace);
  const outerStars = starsOf(cheoni);
  const compareText = (palace, who) => {
    const stars = starsOf(palace);
    const gloss = stars.length ? `${who}에게는 ${stars.map((n) => `${n}(${STAR_NICK[n] ?? n})`).join("과 ")}의 결이 앉아 있는 편이에요.` : `${who}의 자리는 비어 있어 맞은편 자리의 별을 빌려 읽는 편이에요.`;
    const bridge = PALACE_BRIDGE[palace.name] ?? "";
    const life = PALACE_LIFE[palace.name] ?? "";
    return [gloss, bridge, life].filter(Boolean).join(" ");
  };
  const starNickLine = (stars) => stars.length ? stars.map((n) => STAR_NICK[n] ?? n).join("과 ") : "비어 있는 자리";
  return [
    {
      id: "lt-jami-part1",
      heading: "Part 1. 돈·일·사랑의 흐름",
      kicker: "자미두수로 읽는 평생",
      blocks: [
        { type: "p", text: "자미두수에서는 삶의 중심 자리가 방향을 정하고, 배우자 자리가 함께할 사람과의 결을, 돈 자리가 돈이 드나드는 결을 보여 주는 편이에요. 세 자리를 따로 떼어 보지 말고, 중심에서 정한 방향이 사랑과 돈으로 어떻게 이어지는지 한 흐름으로 읽어 보시면 좋습니다." },
        {
          type: "jami",
          items: [
            { label: "삶의 중심 자리", value: `${jami.myeongGanji} · ${jami.gukName} · ${starLabel(jami.myeongPalace)}`, text: mindBodyText(jami) },
            { label: "배우자 자리", value: `${BRANCHES[jami.bucheoPalace.branch]} 자리 · ${starLabel(jami.bucheoPalace)}`, text: deepText(jami.bucheoPalace, STAR_LOVE_DEEP) },
            { label: "돈 자리", value: `${BRANCHES[jami.jaebaekPalace.branch]} 자리 · ${starLabel(jami.jaebaekPalace)}`, text: deepText(jami.jaebaekPalace, STAR_MONEY_DEEP) }
          ],
          note: `삶의 중심 자리는 ${jami.myeongGanji}, ${jami.gukName}을 품고 있습니다.`
        },
        { type: "p", text: "세 자리가 말하는 건 결국 하나예요. 중심이 단단할수록 사랑에서는 서운함을 그날 풀 수 있고, 돈에서는 들어온 것을 머물게 하는 습관이 자라는 편이니까요. 방향을 먼저 정하고 사랑과 돈을 그 방향에 맞추는 것, 그게 이 명반이 평생에 건네는 순서인 셈이죠." }
      ]
    },
    {
      id: "lt-jami-part2",
      heading: "Part 2. 사람들에게 보여지는 나",
      kicker: "자미두수로 읽는 평생",
      blocks: [
        { type: "p", text: "사람들에게 보여지는 나는 한 가지 모습만은 아니에요. 혼자 있을 때 방향을 정하는 안쪽의 나와, 낯선 자리와 사람들 앞에서 먼저 드러나는 바깥의 나가 나란히 서 있는 셈이죠. 두 자리의 별을 나란히 놓고 보면, 왜 가까운 사람과 처음 만난 사람이 나를 다르게 기억하는지 그 이유가 보입니다." },
        {
          type: "jami",
          items: [
            { label: "내면의 나 · 삶의 중심 자리", value: `${BRANCHES[jami.myeongPalace.branch]} 자리 · ${starLabel(jami.myeongPalace)}`, text: compareText(jami.myeongPalace, "안쪽의 나") },
            { label: "바깥의 나 · 바깥 활동 자리", value: `${BRANCHES[cheoni.branch]} 자리 · ${starLabel(cheoni)}`, text: compareText(cheoni, "바깥의 나") }
          ]
        },
        { type: "p", text: `안쪽에서는 ${starNickLine(innerStars)}의 결로 방향을 정하고, 바깥에서는 ${starNickLine(outerStars)}의 결이 먼저 보이는 편이에요. 두 결이 다르다고 해서 어느 한쪽이 가짜인 건 아니거든요. 안쪽의 속도를 바깥에서 억지로 맞추려 하지 않을 때, 사람들은 오히려 그 간격에서 이 사람만의 매력을 읽는 편입니다. 보여지는 나를 꾸미기보다 안쪽의 호흡을 지키는 쪽이, 결국 오래 기억되는 모습으로 남는 셈이죠.` }
      ]
    }
  ];
}
function starLineFor(p) {
  const stars = p.empty ? p.borrowed : p.main;
  if (!stars.length)
    return "주요 별이 비어 있는 궁입니다. 맞은편 궁의 별을 빌려 읽습니다.";
  return stars.map((n) => STAR_LINE[n] ?? "").filter(Boolean).join(" ");
}
const DAEWOON_FARM = {
  비견: { farm: "내 밭을 일구는 농사", harvest: "내 이름과 내 힘" },
  겁재: { farm: "이웃과 품앗이하는 농사", harvest: "사람들과 나눌 몫을 먼저 정하는 일" },
  식신: { farm: "씨를 뿌리고 거두는 농사", harvest: "만든 것의 값" },
  상관: { farm: "새 품종을 시험하는 농사", harvest: "이름과 재주" },
  편재: { farm: "장터에 내다 파는 농사", harvest: "크게 도는 돈" },
  정재: { farm: "창고에 쌓는 농사", harvest: "쌓이는 자산" },
  편관: { farm: "가뭄을 이기는 농사", harvest: "실력의 증명" },
  정관: { farm: "관청에 이름을 올리는 농사", harvest: "자리와 직책" },
  편인: { farm: "약초를 캐는 농사", harvest: "전문성과 깊이" },
  정인: { farm: "서당에서 배우는 농사", harvest: "배움과 자격" }
};
const DAEWOON_PACE_LINE = {
  accel: {
    verdict: "지금은 액셀을 밟아도 되는 시기입니다",
    note: "밀어붙인다는 것이 무리한다는 뜻은 아닙니다. 하고 싶은 일에 먼저 손을 대고, 결과를 보면서 속도를 맞추면 되는 셈이죠."
  },
  steady: {
    verdict: "지금은 속도를 늦추고 내실을 다질 때입니다. 조용히 깊게 가는 게 이 10년의 속도인 셈이죠.",
    note: "내실을 다진다고 멈추라는 뜻은 아닙니다. 지금 쌓는 것이 다음 10년의 바탕이 되니, 조용히 깊게 가면 됩니다."
  },
  calm: {
    verdict: "지금은 힘을 아끼며 버티는 시기입니다. 버티는 동안 몸과 마음을 지키면, 다음 문이 열릴 때 가볍게 나아갈 수 있거든요.",
    note: "버티는 것은 물러선다는 뜻이 아닙니다. 버티는 동안 몸과 마음을 지키면, 다음 문이 열릴 때 가볍게 나아갈 수 있습니다."
  }
};
const DAEWOON_OPEN_SS = new Set(["비견", "식신", "상관", "편재", "정관"]);
const DAEWOON_TIMING = {
  비견: {
    pace: "accel",
    meaning: "지금 10년은 내 힘으로 판을 만드는 흐름이라, 하고 싶은 일에 내 이름을 걸어 보면 결과가 따라오는 시기입니다.",
    work: "일은 맡은 일을 끝까지 내 몫으로 만들어 보는 데서 풀립니다. 혼자 다 짊어지기보다 곁에 있는 사람에게 나눠 맡기면 더 멀리 갈 수 있습니다.",
    health: "몸은 어깨와 허리에 피로가 쌓이기 쉬운 편입니다. 일주일에 두 번만 몸을 가볍게 움직여도 다음 날 컨디션이 달라집니다.",
    people: "사람 사이에서는 내 속도만 앞세우지 말고 상대의 걸음도 한 번씩 살펴보는 편이 좋습니다. 그 한 번이 부딪히는 일을 꽤 줄여 줍니다.",
    chance: "이 10년의 핵심 기회는 내 이름이 걸린 일을 시작하는 것입니다. 작게 시작해도 내 몫으로 만든 일은 다음 10년까지 이어지는 자산이 되기 때문입니다.",
    avoid: [
      "마음에 드는 일이 자꾸 눈에 밟혀서 이것저것 한꺼번에 벌이면 힘이 금방 흩어집니다. 한 가지를 골라 끝까지 가는 편이 좋습니다.",
      "경쟁하는 마음이 앞서면 가까운 사람과 자꾸 견주게 됩니다. 그럴수록 내 속도만 보고 가면 마음이 편해집니다."
    ],
    map: "내 이름을 걸고 한 걸음씩 나아가는 10년",
    past: "스스로 서는 연습을 했던 10년",
    nowNote: "내 손으로 판을 만들어 가는 힘이 가장 크게 자라는 흐름",
    mapMore: "혼자 해내는 일이 많아질수록 곁에 있는 사람에게 일을 나누는 연습도 필요합니다. 끝까지 간 일은 다음 10년의 바탕이 되기 때문입니다."
  },
  겁재: {
    pace: "calm",
    meaning: "지금 10년은 사람과 돈이 함께 움직이는 흐름이라, 좋은 사람을 만나 판이 커지는 대신 돈이 오가는 약속은 분명하게 정해 두어야 마음이 편한 시기입니다.",
    work: "일은 동료와 함께하는 자리에서 기회가 열립니다. 함께 벌고 함께 쓰는 일이라면 시작할 때 나눌 몫을 먼저 정해 두면 오래갑니다.",
    health: "어울리는 자리가 늘어나니 피로가 쌓이기 쉽습니다. 혼자 쉬는 시간을 일정에 먼저 넣어 두면 지치지 않고 오래 갈 수 있습니다.",
    people: "좋아하는 사람일수록 돈 이야기를 미루지 말고 편하게 꺼내 보시면 됩니다. 서운함은 그런 작은 말들이 쌓여서 생기는 법입니다.",
    chance: "이 10년의 핵심 기회는 사람을 통해 열리는 문입니다. 먼저 손을 내밀어 만난 인연이 다음 일로 이어지는 경우가 많습니다.",
    avoid: [
      "돈이 오가는 약속을 말로만 정하면 나중에 서운해지기 쉽습니다. 날짜와 금액은 글로 남겨 두면 마음이 한결 가벼워집니다.",
      "가까운 사람의 부탁을 다 받아주다 보면 내 몫만 줄어듭니다. 한 번은 생각할 시간을 달라고 말해도 괜찮습니다."
    ],
    map: "곁에 있는 인연과 판을 넓히는 10년",
    past: "인연을 통해 새로운 문을 열었던 10년",
    nowNote: "인연과 금전이 함께 움직여 선을 먼저 정해야 하는 흐름",
    mapMore: "함께하는 사람이 늘어날수록 약속은 분명하게 정하는 편이 좋습니다. 나눌 몫이 정해지면 인연이 더 오래갑니다."
  },
  식신: {
    pace: "accel",
    meaning: "지금 10년은 만든 것이 값어치가 되는 흐름이라, 손으로 만든 결과물이 반응을 얻으면서 일과 수입이 같이 자라는 때입니다.",
    work: "일은 만든 것을 꾸준히 밖으로 내놓는 데서 풀립니다. 결과물이 쌓이면 찾는 사람이 늘고, 찾는 사람이 늘면 일의 폭도 넓어지기 때문입니다.",
    health: "편안함에 익숙해지면 활동량이 확 줄기 쉽습니다. 하루 한 번은 바깥공기를 쐬며 걸으면 몸이 훨씬 가벼워집니다.",
    people: "내가 만든 것을 나누는 데서 대화가 시작됩니다. 잘 만든 하나가 소개로 이어지는 일이 생각보다 많습니다.",
    chance: "이 10년의 핵심 기회는 만든 것에 가격을 붙이는 것입니다. 좋아하는 일을 결과물로 보여 주면 찾는 사람이 생기고 수입의 길도 넓어집니다.",
    avoid: [
      "익숙한 것만 반복하면 만드는 재미가 금세 줄어듭니다. 한 달에 한 번은 새로운 재료를 꺼내 보는 편이 좋습니다.",
      "반응이 바로 오지 않는다고 손을 놓으면 쌓이던 흐름이 끊깁니다. 조금 더디더라도 꾸준히 내놓는 쪽이 결국 이깁니다."
    ],
    map: "손끝에서 나온 결과물이 값어치가 되는 10년",
    past: "손으로 만든 것이 사람들의 반응을 얻었던 10년",
    nowNote: "손에서 나온 결과물이 사람들의 마음을 얻으며 값어치가 되는 흐름",
    mapMore: "만든 것을 꾸준히 내놓으면 찾는 사람이 늘어납니다. 반응이 더뎌도 쌓인 결과물은 사라지지 않기 때문입니다."
  },
  상관: {
    pace: "accel",
    meaning: "지금 10년은 재주와 말이 빛나는 흐름이라, 내 생각을 밖으로 꺼낼수록 사람들이 먼저 알아보고 찾는 시기입니다.",
    work: "일은 발표나 글쓰기처럼 내 생각을 드러내는 자리에서 평가가 올라갑니다. 말하기 전에 한 번 적어 보면 하고 싶은 말이 훨씬 분명해집니다.",
    health: "말과 생각이 앞서면 잠이 얕아지기 쉽습니다. 잠들기 전 한 시간만 말과 화면을 쉬게 해 주면 다음 날이 달라집니다.",
    people: "맞는 말도 부드럽게 건네면 마음이 열립니다. 세게 나간 말은 나중에 아쉬움으로 남는 경우가 많습니다.",
    chance: "이 10년의 핵심 기회는 내 재주를 이름으로 만드는 것입니다. 잘하는 하나를 계속 보여 주면 사람들이 먼저 찾아오는 자리가 생깁니다.",
    avoid: [
      "감정이 앞설 때 내뱉은 말은 오래 남습니다. 중요한 말일수록 하루를 두고 전하는 편이 좋습니다.",
      "잘하는 것이 많다고 여러 방향으로 벌리면 깊이가 얕아집니다. 한 방향을 골라 파고들면 그것이 그대로 무기가 됩니다."
    ],
    map: "내 생각을 밖으로 펼쳐 보이는 10년",
    past: "내 생각을 세상에 꺼내 보였던 10년",
    nowNote: "내 생각을 밖으로 꺼낼수록 사람들이 먼저 알아보는 흐름",
    mapMore: "표현이 빛나는 시기라 전하고 싶은 말을 한 번만 다듬으면 마음이 더 잘 전해집니다. 말의 여운은 생각보다 오래 남습니다."
  },
  편재: {
    pace: "accel",
    meaning: "지금 10년은 돈이 크게 도는 흐름이라, 사고파는 자리와 새로운 판에서 손이 커지고 기회도 자주 찾아오는 시기입니다.",
    work: "일은 영업이나 거래처럼 돈이 오가는 자리에서 성과가 납니다. 나갈 돈을 먼저 정해 두면 들어오는 돈이 더 잘 남습니다.",
    health: "바깥 일정이 늘어나니 피로가 쌓이기 쉽습니다. 이동이 많은 날일수록 잠자는 시간을 먼저 확보해 두는 편이 좋습니다.",
    people: "돈 이야기를 솔직하게 나누는 사람이 결국 오래갑니다. 계산이 분명하면 함께 일하는 마음도 편해집니다.",
    chance: "이 10년의 핵심 기회는 돈이 도는 자리로 한 걸음 나아가는 것입니다. 작은 거래부터 경험을 쌓으면 큰 판도 내 손에 들어옵니다.",
    avoid: [
      "큰돈이 오가는 결정을 그 자리에서 바로 하면 후회로 남기 쉽습니다. 하루만 두고 생각해도 판단이 달라집니다.",
      "들어오는 돈이 늘면 나가는 돈도 같이 늘어납니다. 모으는 통장을 따로 두는 것만으로도 남는 것이 달라집니다."
    ],
    map: "새로운 판에서 손을 넓게 벌리는 10년",
    past: "새로운 판에서 경험을 넓혔던 10년",
    nowNote: "새로운 판에서 손을 벌릴수록 기회가 자주 찾아오는 흐름",
    mapMore: "기회가 자주 찾아오는 시기라 나갈 돈을 먼저 정해 두면 들어오는 돈이 더 잘 남습니다. 작은 거래부터 차근차근 쌓아 보시기 바랍니다."
  },
  정재: {
    pace: "steady",
    meaning: "지금 10년은 차곡차곡 쌓는 흐름이라, 한 곳에 깊게 머물면서 고정된 수입을 키우면 마음이 단단해지는 시기입니다.",
    work: "일은 한 곳에서 오래 일하며 실력을 쌓는 쪽이 잘 맞습니다. 꾸준히 쌓은 시간이 나중에 몸값으로 돌아오는 경우가 많습니다.",
    health: "같은 자세로 오래 앉는 날이 많아 어깨와 목이 굳기 쉽습니다. 한 시간에 한 번만 일어나도 몸이 한결 편해집니다.",
    people: "약속을 지키는 꾸준함이 그대로 신뢰가 됩니다. 작은 약속부터 챙기면 곁에 있는 사람이 안심합니다.",
    chance: "이 10년의 핵심 기회는 고정된 수입을 한 단계 키우는 것입니다. 지금 쌓고 있는 것이 다음 10년의 바탕이 되는 경우가 많습니다.",
    avoid: [
      "계산만 하다 보면 하루가 재미없어집니다. 모은 돈의 작은 일부는 나를 위해 쓰는 돈으로 따로 두면 좋습니다.",
      "한 곳에만 머물다 보면 바깥 흐름을 놓치기 쉽습니다. 일 년에 한 번은 밖을 둘러보는 편이 좋습니다."
    ],
    map: "한 곳에 깊게 머물며 차곡차곡 모으는 10년",
    past: "한 곳에서 꾸준히 모아 두었던 10년",
    nowNote: "한 곳에 깊게 머물수록 차곡차곡 쌓이는 힘이 커지는 흐름",
    mapMore: "꾸준히 쌓은 시간은 나중에 몸값으로 돌아옵니다. 다만 한 곳에만 머물지 말고 일 년에 한 번은 바깥 흐름을 살펴보시기 바랍니다."
  },
  편관: {
    pace: "calm",
    meaning: "지금 10년은 어려운 일을 맡아 이겨내는 흐름이라, 남이 피하는 일을 끝까지 해내면 주위에서 믿고 맡기는 때입니다.",
    work: "일은 어려운 일을 맡았을 때 실력이 드러납니다. 혼자 짊어지기보다 함께할 사람을 먼저 찾으면 버티는 힘이 오래갑니다.",
    health: "스트레스가 먼저 몸으로 신호를 보냅니다. 피곤한 날에는 일찍 자겠다고 미리 말해 두면 마음도 편해집니다.",
    people: "어려운 일을 함께한 사람이 결국 오래 남습니다. 힘들 때 손을 내밀면 곁에 있는 사람이 먼저 알아봐 줍니다.",
    chance: "이 10년의 핵심 기회는 어려운 일을 내 것으로 만드는 것입니다. 한 번 해낸 일은 다음에도 나를 믿고 맡기는 이유가 됩니다.",
    avoid: [
      "무리한 약속을 한꺼번에 받으면 몸이 먼저 지칩니다. 약속을 잡을 때 쉴 날을 먼저 비워 두는 편이 좋습니다.",
      "혼자 다 해내려고 하면 마음이 무거워집니다. 어려운 일일수록 곁에 있는 사람에게 도움을 청하는 편이 좋습니다."
    ],
    map: "어려운 일을 맡아 끝까지 해내는 10년",
    past: "어려운 일을 이겨내며 단단해졌던 10년",
    nowNote: "어려운 일을 끝까지 해낼 때 주위에서 믿고 맡기는 흐름",
    mapMore: "남이 피하는 일을 해내면 주위에서 믿고 맡기는 경우가 많습니다. 몸이 보내는 신호를 먼저 살피는 편이 좋습니다."
  },
  정관: {
    pace: "accel",
    meaning: "지금 10년은 자리가 잡히는 흐름이라, 조직이나 자격처럼 누가 봐도 알 수 있는 성과가 생기면서 다음 문이 열리는 시기입니다.",
    work: "일은 승진이나 시험처럼 이름을 올리는 자리에 도전해 볼 만합니다. 맡은 일을 끝까지 해내면 자리가 따라오는 경우가 많습니다.",
    health: "맡은 일이 늘어 잠자는 시간이 줄기 쉽습니다. 일정을 짤 때 쉬는 날을 먼저 넣어 두면 무리하지 않게 됩니다.",
    people: "관계는 형식보다 사람을 먼저 보는 쪽이 오래갑니다. 곁에 있는 사람의 마음을 챙기는 것이 자리보다 먼저입니다.",
    chance: "이 10년의 핵심 기회는 자리와 이름을 함께 키우는 것입니다. 시험이나 승진처럼 눈에 보이는 성과를 만들면 다음 10년이 넓어집니다.",
    avoid: [
      "맡은 일이 많아질 때 다 받아주면 몸이 먼저 지칩니다. 할 수 있는 만큼만 정하고 나머지는 미루셔도 됩니다.",
      "규칙에만 맞추다 보면 사람을 놓치기 쉽습니다. 결정하기 전에 곁에 있는 사람의 말도 같이 들어 보는 편이 좋습니다."
    ],
    map: "이름이 붙는 성과를 하나씩 만드는 10년",
    past: "조직 안에서 내 몫을 찾아갔던 10년",
    nowNote: "누가 봐도 알 수 있는 성과가 쌓이며 문이 열리는 흐름",
    mapMore: "눈에 보이는 성과가 쌓이면 다음 문이 열립니다. 형식보다 곁에 있는 사람의 마음을 먼저 살피면 자리가 더 단단해집니다."
  },
  편인: {
    pace: "steady",
    meaning: "지금 10년은 깊이 파고드는 흐름이라, 오래 공부한 분야와 갈고닦은 기술이 사람들에게 인정받는 때입니다.",
    work: "일은 한 분야를 깊게 파는 쪽이 잘 맞습니다. 깊게 판 만큼 찾는 사람이 생기고, 찾는 사람이 생기면 일의 값도 올라갑니다.",
    health: "혼자 있는 시간이 길어지면 몸을 움직이는 일이 줄기 쉽습니다. 하루 한 번 밖에 나가 걷는 것만으로도 달라집니다.",
    people: "혼자 있는 시간도 필요하지만, 일주일에 한 번은 먼저 연락해 보시기 바랍니다. 그 한 번이 인연을 이어 줍니다.",
    chance: "이 10년의 핵심 기회는 깊이 판 분야를 내 이름으로 만드는 것입니다. 한 분야를 오래 판 사람에게는 찾는 사람이 모입니다.",
    avoid: [
      "생각이 많아지면 결정이 자꾸 미뤄집니다. 작은 결정부터 바로 해보면 마음이 한결 가벼워집니다.",
      "혼자 있는 시간이 길어지면 바깥과 멀어집니다. 일주일에 한 번은 사람들과 어울리는 자리를 만들어 두시기 바랍니다."
    ],
    map: "한 분야를 깊게 파고들어 인정받는 10년",
    past: "오래 공부한 분야에서 깊이를 더했던 10년",
    nowNote: "한 분야를 오래 파고들수록 깊이가 인정받는 흐름",
    mapMore: "오래 들여다본 분야일수록 찾는 사람이 생깁니다. 혼자 있는 시간도 필요하지만 먼저 연락하면 인연이 이어집니다."
  },
  정인: {
    pace: "steady",
    meaning: "지금 10년은 배우는 것이 재물이 되는 흐름이라, 스승과 스터디에서 만난 사람이 다음 문을 열어 주는 시기입니다.",
    work: "일은 배우는 자리와 사람의 소개가 통로가 됩니다. 공부한 시간만큼 몸값이 올라가는 경우가 많습니다.",
    health: "생각이 많아져 잠이 얕아지기 쉽습니다. 잠들기 전에 생각을 글로 적어 내려놓으면 마음이 한결 가벼워집니다.",
    people: "도움을 받은 만큼 돌려주려는 마음이 인연을 오래 이어 줍니다. 고맙다는 말 한마디만 제때 건네도 달라집니다.",
    chance: "이 10년의 핵심 기회는 배움과 자격을 내 것으로 만드는 것입니다. 배운 것을 가르치거나 나누면 찾는 사람이 늘어납니다.",
    avoid: [
      "혼자 결정하기 어려울 때 미루기만 하면 기회가 그냥 지나갑니다. 작은 결정부터 혼자 해보시기 바랍니다.",
      "바라는 마음이 커지면 작은 결과에도 실망하기 쉽습니다. 바라는 것을 글로 적어 두고 할 수 있는 일부터 하나씩 해보면 됩니다."
    ],
    map: "새로운 것을 익히며 다음 문을 여는 10년",
    past: "스승과 인연을 통해 길을 넓혔던 10년",
    nowNote: "배운 것과 사람의 도움이 다음 문을 열어 주는 흐름",
    mapMore: "배움의 자리에서 만난 사람이 새로운 길을 열어 주는 경우가 많습니다. 배운 것을 나누면 찾는 사람이 늘어납니다."
  }
};
const DAEWOON_TURN = {
  비견: {
    work: { bad: "마음이 급해지면 아직 준비되지 않은 일에 먼저 손을 대기 쉽습니다.", good: "작은 일부터 내 몫으로 만들고, 결과를 보면서 다음 일을 정하면 마음이 놓이는 편이에요." },
    money: { bad: "내 힘으로 벌겠다는 마음이 앞서서 큰돈을 한 번에 움직이는 편입니다.", good: "쓸 돈과 모을 돈을 먼저 나눠 두면 정한 만큼만 쓰게 됩니다." },
    people: { bad: "내 속도만 앞세우면 곁에 있는 사람의 걸음을 놓치기 쉽습니다.", good: "결정하기 전에 곁에 있는 사람의 말을 한 번 더 들어 보는 편이 좋습니다." }
  },
  겁재: {
    work: { bad: "함께하는 사람이 좋다는 마음에 나눌 몫을 정하지 않고 시작하는 편입니다.", good: "함께하는 일은 처음부터 맡은 일과 나눌 몫을 글로 정해 두면 나중이 편합니다." },
    money: { bad: "가까운 사람의 부탁을 거절하지 못해 내 몫이 줄어드는 일이 생깁니다.", good: "돈이 오가는 부탁은 생각할 시간을 달라고 말한 뒤에 정해도 늦지 않는 셈이죠." },
    people: { bad: "좋은 인연이 생겼다는 안도에 서운한 말을 미루게 됩니다.", good: "서운한 마음은 그날 가볍게 말해 두면 오래 남지 않습니다." }
  },
  식신: {
    work: { bad: "반응이 바로 오지 않는다고 만들어 둔 것을 멈추기 쉽습니다.", good: "꾸준히 내놓으면 찾는 사람이 늘어나는 경우가 많으니 조금만 더 버텨 보시는 편이 좋습니다. 꾸준히 내놓으면 찾는 사람이 늘어나는 셈이니까요." },
    money: { bad: "만드는 재미에 빠져 가격을 붙이는 일을 자꾸 미룹니다.", good: "만든 하나에 가격을 붙이고 반응을 보면서 값을 다듬어 보시기 바랍니다." },
    people: { bad: "익숙한 자리만 찾다 보면 새로운 사람을 만날 일이 줄어듭니다.", good: "한 달에 한 번은 새로운 자리에 나가 보면 판이 넓어집니다." }
  },
  상관: {
    work: { bad: "말이 앞서서 다듬어지지 않은 생각을 그대로 내놓기 쉽습니다.", good: "전하고 싶은 말은 한 번 적어 보고 다듬어서 건네면 더 잘 통합니다." },
    money: { bad: "재주가 여러 갈래라 여기저기 벌리다 깊이가 얕아지는 편입니다.", good: "잘하는 한 방향을 골라 깊게 파면 몸값이 달라집니다." },
    people: { bad: "맞는 말을 세게 건네 상대의 마음이 닫히기 쉽습니다.", good: "맞는 말일수록 부드럽게 건네면 훨씬 잘 열리는 편이에요." }
  },
  편재: {
    work: { bad: "돈이 도는 자리가 좋아 보여 준비도 없이 뛰어들기 쉽습니다.", good: "작은 판에서 손에 익힌 다음 큰 판으로 가면 실수가 줄어듭니다." },
    money: { bad: "큰돈이 오가는 결정을 그 자리에서 바로 내리는 편입니다.", good: "큰돈이 오가는 결정은 하루를 두고 생각하면 후회가 적은 편이에요." },
    people: { bad: "들어오는 돈이 늘면 약속도 같이 늘어나 몸이 지치기 쉽습니다.", good: "약속을 잡을 때 쉴 날을 먼저 비워 두면 오래 갈 수 있습니다." }
  },
  정재: {
    work: { bad: "한 곳에만 머물다 보면 바깥의 흐름을 놓치기 쉽습니다.", good: "일 년에 한 번 바깥 흐름을 살펴보면 내 자리를 지키는 데도 도움이 됩니다." },
    money: { bad: "계산만 하다 보면 모은 돈을 나를 위해 쓸 일이 줄어듭니다.", good: "모은 돈의 작은 일부는 나를 위한 돈으로 따로 두시기 바랍니다." },
    people: { bad: "약속을 지키는 데 마음을 쓰다 곁에 있는 사람의 마음을 놓치기 쉽습니다.", good: "약속을 지키는 만큼 곁에 있는 사람의 마음도 같이 챙겨 주시기 바랍니다." }
  },
  편관: {
    work: { bad: "어려운 일이 앞에 놓이면 혼자 다 짊어지기 쉽습니다.", good: "어려운 일일수록 함께할 사람을 먼저 찾으면 버티는 힘이 오래갑니다." },
    money: { bad: "몸이 지쳤다는 신호가 와도 약속을 미루지 못하는 편입니다.", good: "피곤한 날에는 일찍 자겠다고 미리 말해 두면 마음이 편합니다." },
    people: { bad: "힘든 마음을 말로 꺼내지 못해 혼자 삭이는 편입니다.", good: "힘들 때는 곁에 있는 사람에게 먼저 손을 내밀어 보는 편이 좋습니다. 손을 내미는 게 약해지는 게 아니라, 버티는 힘을 나누는 셈이니까요." }
  },
  정관: {
    work: { bad: "맡은 일이 많아지면 다 받아주다 몸이 먼저 지치기 쉽습니다.", good: "할 수 있는 만큼만 정하고 나머지는 미뤄도 괜찮은 편이에요." },
    money: { bad: "자리를 지키느라 모은 돈을 쓰는 일만 자꾸 미룹니다.", good: "모은 돈은 자리를 지키는 데만 쓰지 말고 몸을 쉬게 하는 데도 써 보시기 바랍니다." },
    people: { bad: "규칙에만 맞추다 곁에 있는 사람의 마음을 놓치기 쉽습니다.", good: "결정을 내리기 전에 사람의 사정을 먼저 물어보면 자리가 더 단단해집니다." }
  },
  편인: {
    work: { bad: "생각이 많아지면 결정을 자꾸 미루게 됩니다.", good: "작은 결정부터 바로 해보면 마음이 한결 가벼워집니다." },
    money: { bad: "배우는 데만 돈을 쓰다 보면 모으는 일이 뒤로 밀립니다.", good: "배우는 돈과 모으는 돈을 나눠 정해 두면 둘 다 놓치지 않습니다." },
    people: { bad: "혼자 있는 시간이 길어지면 바깥과 멀어지기 쉽습니다.", good: "일주일에 한 번은 먼저 연락해 보면 좋습니다. 그 한 번이면 충분합니다." }
  },
  정인: {
    work: { bad: "혼자 결정하기가 어려워 좋은 기회를 미루기 쉽습니다.", good: "작은 결정부터 혼자 해보면 다음 결정이 훨씬 가벼워집니다." },
    money: { bad: "바라는 마음이 커서 작은 결과에도 실망하기 쉽습니다.", good: "바라는 것을 글로 적어 두고 할 수 있는 일부터 하면 마음이 놓입니다." },
    people: { bad: "도움을 받는 데 마음을 쓰다 돌려주는 일을 자꾸 미룹니다.", good: "받은 도움에 고마움을 전하면 인연이 더 오래 이어지는 셈이죠." }
  }
};
export function secDaewoon(c) {
  const dw = c.daewoon;
  const { age, ageMonths, cur, next, started, pastLast } = currentDaewoon(c);
  const first = dw.list[0];
  const thisYear = kstToday().y;
  const copy = DAEWOON_TIMING[cur.sipsung] ?? DAEWOON_TIMING["비견"];
  const pace = DAEWOON_PACE_LINE[copy.pace];
  const curLabel = `${cur.fromAge}–${cur.toAge}세`;
  const curIdx = dw.list.findIndex((p) => p.fromAge === cur.fromAge);
  const curOrder = curIdx >= 0 ? curIdx + 1 : 1;
  const curYearNo = Math.min(10, Math.max(1, Math.floor((ageMonths - (cur.fromAge * 12 + c.daewoon.startRemain)) / 12) + 1));
  const nowDecade = Math.floor(age / 10) * 10;
  const decadeLabel = age < 10 ? "10대 이전" : `${nowDecade}대`;
  const upcoming = dw.list.filter((p) => p.toAge >= cur.fromAge);
  const golden = upcoming.find((p) => DAEWOON_OPEN_SS.has(p.sipsung)) ?? next ?? cur;
  const goldenCopy = DAEWOON_TIMING[golden.sipsung] ?? DAEWOON_TIMING["비견"];
  const calmFound = upcoming.find((p) => !DAEWOON_OPEN_SS.has(p.sipsung)) ?? null;
  const calm = calmFound && calmFound.fromAge !== golden.fromAge ? calmFound : null;
  const calmCopy = calm ? DAEWOON_TIMING[calm.sipsung] ?? DAEWOON_TIMING["비견"] : null;
  const turn = !started ? cur : next;
  const turnCopy = turn ? DAEWOON_TURN[turn.sipsung] ?? DAEWOON_TURN["비견"] : DAEWOON_TURN[cur.sipsung] ?? DAEWOON_TURN["비견"];
  const yearsUntilTurn = turn ? turn.fromAge - age : null;
  const turnIntro = !turn ? "앞으로 5년 안에 대운이 바뀌는 해는 없습니다. 지금 흐름이 그대로 이어지는 5년이니, 하고 있는 일을 깊게 다져 보시면 됩니다." : !started && yearsUntilTurn !== null && yearsUntilTurn <= 5 ? `첫 대운이 시작되는 ${turn.fromYear}년, ${turn.fromAge}세가 되는 해가 앞으로 5년 안에 옵니다. 이 한 번의 변화를 일과 돈, 관계로 나눠 미리 준비해 두는 편이 좋습니다. 변화를 미리 나눠 두면, 닥쳤을 때 마음이 훨씬 놓이는 셈이죠.` : !started ? `앞으로 5년 안에 첫 대운이 시작되는 해는 없습니다. 가장 가까운 첫 대운은 ${turn.fromYear}년, ${turn.fromAge}세가 되는 해입니다. 5년 뒤를 내다보고 미리 준비하면 훨씬 수월합니다.` : yearsUntilTurn !== null && yearsUntilTurn <= 5 ? `앞으로 5년 안에 대운이 바뀌는 해가 옵니다. ${turn.fromYear}년, ${turn.fromAge}세가 되는 해입니다. 이 한 번의 변화를 일과 돈, 관계로 나눠 미리 준비해 두는 편이 좋습니다. 변화를 미리 나눠 두면, 닥쳤을 때 마음이 훨씬 놓이는 셈이죠.` : `앞으로 5년 안에 대운이 바뀌는 해는 없습니다. 가장 가까운 전환점은 ${turn.fromYear}년, ${turn.fromAge}세가 되는 해이거든요. 5년 뒤를 내다보고 준비해 두면 마음이 놓입니다.`;
  const nextPrep = next ? (() => {
    const yearsUntilNext = next.fromAge - age;
    const prepWindow = yearsUntilNext >= 2 ? `${next.fromYear - 2}~${next.fromYear - 1}년` : `${thisYear}년`;
    const nextTitle = (DAEWOON_SIPSUNG[next.sipsung] ?? DAEWOON_SIPSUNG["비견"]).title;
    return [
      { type: "p", text: `다음 10년은 ${nextTitle}입니다. ${next.fromAge}세(${next.fromYear}년)가 되기 1~2년 전인 ${prepWindow}에는 지금 하는 일을 마무리하고, 다음 10년에 쓸 서류와 실적, 연락처를 미리 모아 두는 편이 좋습니다. 준비된 10년은 시작부터 다른 셈이죠.` },
      { type: "p", text: "정리할 때는 버릴 것과 이어갈 것을 먼저 나눠 보면 좋습니다. 짐이 가벼워진 만큼 다음 10년으로 가는 발걸음도 가벼워집니다." }
    ];
  })() : [
    { type: "p", text: "이제 대운이 바뀌는 해는 없습니다. 앞으로의 10년은 지금까지 쌓은 힘을 거두는 시간입니다. 새로 벌이기보다 잘 가꾸는 데 쓰시면 됩니다." },
    { type: "p", text: "거두는 시간에도 새로 심을 것은 있습니다. 몸을 움직이는 습관, 사람을 만나는 습관, 배우는 습관 — 이 셋은 나이와 상관없이 계속 자랍니다." }
  ];
  const yearsUntilNext = next ? next.fromAge - age : null;
  const shiftIntro = !started ? `첫 10년이 시작되는 ${first.fromYear}년, ${first.fromAge}세가 되는 해가 이 사주의 첫 번째 경계예요. 아직 그 경계 앞에 서 있는 시기라, 지금 느끼는 답답함이나 설렘은 새 흐름이 문을 두드리는 소리에 가까운 편이에요. 경계 앞에서는 잘하던 일이 갑자기 재미없어지거나, 반대로 해 보고 싶은 일이 자꾸 눈에 들어오기도 하거든요.` : !next || pastLast ? "이제 큰 흐름이 바뀌는 경계는 지나온 쪽에 있어요. 그래서 이 이야기는 앞으로 닥칠 변화보다, 지나온 경계들을 어떻게 건너왔는지 돌아보는 쪽에 가까운 셈이죠. 경계마다 환경이 바뀌고 사람이 바뀌고 몸의 리듬이 흔들렸던 기억이 있다면, 그게 바로 흐름이 바뀌던 신호였어요." : yearsUntilNext !== null && yearsUntilNext <= 2 ? `지금이 바로 그 경계에 서 있는 시기예요. ${next.fromYear}년, ${next.fromAge}세가 되면 지금의 10년이 끝나고 새 10년이 시작되거든요. 경계 앞뒤 1~2년은 잘 굴러가던 일이 갑자기 삐걱거리거나, 반대로 오래 막혀 있던 일이 스르르 풀리는 식으로 신호가 오는 편이에요. 마음이 먼저 흔들리는 것도 이 시기의 흔한 풍경이죠.` : yearsUntilNext !== null && yearsUntilNext <= 5 ? `다음 경계는 ${next.fromYear}년, ${next.fromAge}세가 되는 해예요. 앞으로 ${yearsUntilNext}년 뒤라 아직 경계에 닿지는 않았지만, 멀리서 바람이 바뀌는 게 느껴지기 시작하는 시기인 셈이죠. 지금부터 신호를 알아 두면 경계에 닿았을 때 훨씬 덜 흔들리는 편이에요.` : `다음 경계는 ${next.fromYear}년, ${next.fromAge}세가 되는 해로, 아직 한참 뒤에 있어요. 그래서 지금은 경계를 걱정할 때가 아니라 지금의 10년을 단단히 쓰는 때에 가까운 편이에요. 그래도 신호를 미리 알아 두면, 나중에 경계가 가까워졌을 때 '아, 이게 그 신호구나' 하고 알아챌 수 있거든요.`;
  const past = dw.list.filter((p) => p.toAge < cur.fromAge);
  const rest = dw.list.filter((p) => p.toAge >= cur.fromAge);
  const mapItems = [...rest, ...[...past].reverse()].map((p) => {
    const isNow = started && p.fromAge === cur.fromAge;
    const isPast = p.toAge < cur.fromAge;
    const itemCopy = DAEWOON_TIMING[p.sipsung] ?? DAEWOON_TIMING["비견"];
    return {
      label: isNow ? `${p.fromAge}–${p.toAge}세 · 지금` : !started && p.fromAge === first.fromAge ? `${p.fromAge}–${p.toAge}세 · 첫 대운` : isPast ? `${p.fromAge}–${p.toAge}세 · 지난 10년` : `${p.fromAge}–${p.toAge}세`,
      value: sipsungShort(p.sipsung),
      text: isPast ? itemCopy.past : itemCopy.map,
      extra: itemCopy.mapMore
    };
  });
  return [
    {
      id: "dw-timing",
      heading: "이 10년의 속도",
      kicker: !started ? `${curLabel} · 곧 시작하는 첫 10년` : pastLast ? `${curLabel} · 이어 가는 10년` : `${curLabel} · 지금 이 10년`,
      blocks: [
        { type: "oneline", text: pace.verdict },
        {
          type: "p",
          text: !started ? `대운은 ${dw.startAge}세부터 시작합니다. 지금은 ${age}세, 첫 10년(${curLabel})을 앞두고 있습니다. ${copy.meaning}` : pastLast ? `지금은 ${age}세, 마지막 대운(${curLabel})을 지나 이어 가는 시기입니다. ${copy.meaning}` : `지금은 ${age}세, ${curOrder}번째 대운 흐름에 ${curYearNo}년 차입니다. ${copy.meaning}`
        },
        { type: "p", text: pace.note },
        {
          type: "box",
          title: copy.pace === "accel" ? "남들보다 더 달려야 할 때" : "남들보다 쉬어가도 될 때 — 내 속도 지키기",
          lines: copy.pace === "accel" ? ["남들이 주저할 때 한 발 먼저 나가야 하는 10년입니다. 남들과 같은 속도로 걸으면 오히려 아까운 시간이 되니, 내 판단을 믿고 앞서가면 되는 셈이죠."] : ["남들이 앞서가는 것처럼 보여도, 지금은 겉속도에 맞추지 말고 내 힘을 아껴 두는 쪽이 이깁니다. 여기서 무리해 체력을 빼기보다 다음 황금기에 쓸 몫을 남겨 두는 편이 좋습니다. 지금 아껴 둔 힘이 다음 문을 여는 셈이니까요."]
        },
        { type: "kv", label: "지금 10년", value: `${curLabel} · ${(DAEWOON_SIPSUNG[cur.sipsung] ?? DAEWOON_SIPSUNG["비견"]).title}`, text: copy.nowNote }
      ]
    },
    {
      id: "dw-golden",
      heading: "내 인생의 황금기",
      kicker: "빛나는 10년과 숨 고르는 10년",
      blocks: [
        { type: "sub", text: `황금기 — ${golden.fromAge}–${golden.toAge}세` },
        { type: "p", text: `${golden.fromAge}–${golden.toAge}세(${golden.fromYear}–${golden.toYear}년)가 내 인생의 황금기이거든요. ${goldenCopy.chance}` },
        ...calm && calmCopy ? [
          { type: "sub", text: `숨 고르기 10년 — ${calm.fromAge}–${calm.toAge}세` },
          { type: "p", text: `숨을 고르는 10년은 ${calm.fromAge}–${calm.toAge}세(${calm.fromYear}–${calm.toYear}년)입니다. 이 10년은 ${calmCopy.nowNote}이라, 서두르기보다 리듬을 지키는 편이 좋습니다.` },
          { type: "sub", text: "이 10년에 피해야 할 두 가지" },
          { type: "li", items: [...calmCopy.avoid] }
        ] : [{ type: "p", text: "앞으로 숨을 고를 10년은 따로 없습니다. 지금 흐름을 그대로 이어가면 됩니다." }]
      ]
    },
    {
      id: "dw-turning",
      heading: "결정이 오는 해",
      kicker: "가장 가까운 전환점을 중심으로",
      blocks: [
        { type: "p", text: turnIntro },
        { type: "sub", text: turn ? `${turn.fromYear}년(${turn.fromAge}세) — 일의 방향` : "① 앞으로 5년 — 일의 방향" },
        { type: "li", items: [`× 하기 쉬운 실수 — ${turnCopy.work.bad}`, `✓ 추천하는 선택 — ${turnCopy.work.good}`] },
        { type: "sub", text: turn ? "전환 1~2년 전 — 돈과 생활을 정리하는 해" : "② 앞으로 5년 — 돈과 생활" },
        { type: "li", items: [`× 하기 쉬운 실수 — ${turnCopy.money.bad}`, `✓ 추천하는 선택 — ${turnCopy.money.good}`] },
        { type: "sub", text: turn ? "전환 직후 1~2년 — 관계와 주변을 정리하는 해" : "③ 앞으로 5년 — 관계와 주변" },
        { type: "li", items: [`× 하기 쉬운 실수 — ${turnCopy.people.bad}`, `✓ 추천하는 선택 — ${turnCopy.people.good}`] }
      ]
    },
    {
      id: "dw-next",
      heading: "다음 10년 준비법",
      kicker: next ? `${curLabel} → ${next.fromAge}–${next.toAge}세` : `${curLabel} → 그 이후`,
      blocks: [
        { type: "p", text: copy.work },
        { type: "p", text: copy.health },
        { type: "p", text: copy.people },
        ...nextPrep
      ]
    },
    {
      id: "dw-shift",
      heading: "대운이 바뀔 때 오는 신호와 대처법",
      kicker: "큰 흐름이 바뀌는 시기",
      blocks: [
        { type: "p", text: shiftIntro },
        {
          type: "p",
          text: "신호는 대개 네 자리에서 먼저 와요. 환경에서는 살던 곳이나 일하는 자리가 어색해지고, 일에서는 맡던 역할이 조금씩 어긋나는 느낌이 들고, 사람에서는 가깝던 사람과 거리가 생기는 대신 새로운 얼굴이 자꾸 등장하고, 몸에서는 잠과 식사의 리듬이 먼저 흔들리는 편이에요. 이 신호들이 한꺼번에 몰려오면 '내가 뭘 잘못했나' 싶어지기 쉽지만, 사실은 계절이 바뀌는 소리에 가까운 셈이죠. 겨울 옷을 입고 봄 거리를 걷는 것처럼, 지금의 방식이 다음 계절과 맞지 않기 시작했다는 뜻이니까요."
        },
        {
          type: "p",
          text: "그래서 경계 앞뒤 1~2년은 큰 결정을 서두르지 않는 편이 좋아요. 퇴사나 큰 계약, 무리한 투자는 마음이 흔들리는 시기에 내리면 판단까지 함께 흔들리기 쉽거든요. 결정을 아예 접으라는 뜻은 아니에요. 날짜를 정해 두고, 그 날짜까지는 정보만 모으고 몸의 리듬부터 되돌리는 것이죠. 경계를 건넌 뒤에도 같은 마음이면, 그때 내리는 결정이 훨씬 단단한 편이에요. 흔들리는 시기를 잘 넘긴 사람은 다음 10년의 첫해를 가볍게 시작하니까요, 오늘은 아래 체크리스트에서 하나만 골라 챙겨 두어도 충분해요."
        },
        { type: "sub", text: "경계 시기를 넘기는 체크리스트" },
        {
          type: "li",
          items: [
            "큰 결정은 날짜를 정해 미루기 — 퇴사·계약·투자는 경계 1년 안이면 결정일을 뒤로 잡고 정보만 모으기",
            "몸 리듬 먼저 고정하기 — 자는 시간과 먹는 시간을 일정하게 두면 흔들림이 절반으로 줄어요",
            "비상금 자리 확인하기 — 생활비 3개월치는 건드리지 않는 자리에 따로 두기",
            "사람 관계는 끊지 말고 거리만 조절하기 — 서운함이 커지는 시기라, 결론은 경계 뒤로 미루기",
            "지금까지 한 일 기록해 두기 — 실적과 연락처를 정리해 두면 다음 10년의 첫 재료가 돼요"
          ]
        }
      ]
    },
    {
      id: "dw-map",
      heading: "나이대별 10년 지도",
      kicker: `${decadeLabel}부터 읽는 지도`,
      blocks: [
        {
          type: "p",
          text: !started ? `지금은 ${age}세, 첫 대운(${first.fromAge}–${first.toAge}세)을 앞두고 있습니다. 첫 10년부터 아래로 읽으면 앞으로의 지도가 보입니다.` : `지금은 ${age}세, ${decadeLabel}입니다. 지금 있는 10년부터 아래로 읽으면 앞으로의 지도가 보이고, 지난 10년은 맨 아래에 참고로 두었습니다.`
        },
        { type: "jami", items: mapItems },
        { type: "p", text: "필요할 때 꺼내 보는 지도입니다. 나이 들어 다시 열어 보면 그때의 나와 지금의 내가 어떻게 이어졌는지 보입니다." }
      ]
    }
  ];
}
function secLifetimeDaewoon(c) {
  const { age, ageMonths, cur, next, started, pastLast } = currentDaewoon(c);
  const curInfo = DAEWOON_SIPSUNG[cur.sipsung] ?? DAEWOON_SIPSUNG["비견"];
  const curFarm = DAEWOON_FARM[cur.sipsung] ?? DAEWOON_FARM["비견"];
  const curYearNo = Math.min(10, Math.max(1, Math.floor((ageMonths - (cur.fromAge * 12 + c.daewoon.startRemain)) / 12) + 1));
  const upcoming = c.daewoon.list.filter((p) => p.toAge >= cur.fromAge);
  const golden = upcoming.find((p) => DAEWOON_OPEN_SS.has(p.sipsung)) ?? next ?? cur;
  const goldenFarm = DAEWOON_FARM[golden.sipsung] ?? DAEWOON_FARM["비견"];
  const goldenInfo = DAEWOON_TIMING[golden.sipsung] ?? DAEWOON_TIMING["비견"];
  const goldenPast = golden.toAge < age;
  const goldenNow = started && golden.fromAge === cur.fromAge;
  const calmFound = upcoming.find((p) => !DAEWOON_OPEN_SS.has(p.sipsung)) ?? null;
  const calmAny = calmFound && calmFound.fromAge !== golden.fromAge ? calmFound : null;
  const calmNow = calmAny && started && calmAny.fromAge === cur.fromAge ? calmAny : null;
  const calm = calmAny && calmAny.fromAge !== cur.fromAge ? calmAny : null;
  const calmFarm = calm ? DAEWOON_FARM[calm.sipsung] ?? DAEWOON_FARM["비견"] : null;
  const nowLabel = `${cur.fromAge}–${cur.toAge}세`;
  const goldenLabel = `${golden.fromAge}–${golden.toAge}세`;
  const mapItems = c.daewoon.list.map((p) => {
    const isNow = started && p.fromAge === cur.fromAge;
    const isGolden = p.fromAge === golden.fromAge;
    const f = DAEWOON_FARM[p.sipsung] ?? DAEWOON_FARM["비견"];
    const tags = [isNow ? "지금" : null, isGolden ? "황금기" : null].filter(Boolean).join(" · ");
    return {
      label: tags ? `${p.fromAge}–${p.toAge}세 · ${tags}` : `${p.fromAge}–${p.toAge}세`,
      value: sipsungShort(p.sipsung),
      text: `${f.farm}, 거두는 것은 ${f.harvest}`
    };
  });
  const blocks = [
    {
      type: "p",
      text: !started ? `지금은 ${age}세, 첫 10년인 ${nowLabel}${particle(nowLabel, "을", "를")} 앞두고 있습니다. ${curInfo.up} 이 10년에 심는 것은 '${curFarm.farm}'이고, 거두는 것은 ${curFarm.harvest}${particle(curFarm.harvest, "이죠", "죠")}.` : pastLast ? `지금은 ${age}세, 마지막 10년이던 ${nowLabel}${particle(nowLabel, "을", "를")} 지나 이어 가는 시기입니다. ${curInfo.up} 그때 심은 것은 '${curFarm.farm}'${particle(curFarm.farm, "이었고", "였고")}, 거둔 것은 ${curFarm.harvest}${particle(curFarm.harvest, "이었죠", "였죠")}.` : `지금은 ${age}세, ${nowLabel} 흐름에 들어선 지 ${curYearNo}년 차입니다. ${curInfo.up} 이 10년에 심는 것은 '${curFarm.farm}'이고, 거두는 것은 ${curFarm.harvest}${particle(curFarm.harvest, "이죠", "죠")}.${calmNow ? " 다음 문을 열기 전에 힘을 아껴 두는 구간이기도 합니다." : ""}`
    },
    { type: "sub", text: goldenPast ? `가장 크게 열렸던 나이대, ${goldenLabel}` : `가장 크게 열리는 나이대, ${goldenLabel}` },
    {
      type: "p",
      text: goldenPast ? `${goldenLabel}가 이 사주에서 문이 가장 크게 열렸던 구간입니다. 그 10년의 농사는 '${goldenFarm.farm}'${particle(goldenFarm.farm, "이었고", "였고")}, 거둔 것은 ${goldenFarm.harvest}${particle(goldenFarm.harvest, "이었죠", "였죠")}. 그때 심은 것이 지금까지 바탕이 되어 남은 흐름을 받쳐 주고 있습니다.` : goldenNow ? `지금이 그 안이죠. 남은 ${golden.toAge - age}년이 이 사주의 승부처이고, ${goldenInfo.chance} 그 10년에 심는 것은 '${goldenFarm.farm}'이고, 거둘 것은 ${goldenFarm.harvest}${particle(goldenFarm.harvest, "이죠", "죠")}.` : `${golden.fromYear}년부터 ${golden.toYear}년까지 이어지고, 지금부터 ${golden.fromAge - age}년 뒤에 시작되죠. ${goldenInfo.chance} 그 10년에 심는 것은 '${goldenFarm.farm}'이고, 거둘 것은 ${goldenFarm.harvest}${particle(goldenFarm.harvest, "이죠", "죠")}.`
    },
    ...calm && calmFarm ? [{
      type: "p",
      text: `${goldenNow ? "그 뒤에" : "그 사이에"} 힘을 아껴야 할 구간도 있습니다. ${calm.fromAge}–${calm.toAge}세는 '${calmFarm.farm}'${particle(calmFarm.farm, "이라", "라")}, 새로 벌이기보다 이미 심은 것을 돌보는 쪽이 남습니다. 이 10년에 버틴 힘이 황금기의 몫을 지켜 주죠.`
    }] : [],
    {
      type: "p",
      text: `10년마다 심는 것이 달라지니, 지금 심는 것과 다음에 심을 것을 나눠 두면 마음이 덜 급해지죠. 나이 구간별로 무엇을 심고 무엇을 거두는지 아래에 정리했습니다.`
    },
    { type: "jami", items: mapItems },
    {
      type: "p",
      text: "황금기는 기다린다고 열리지 않습니다. 그 10년이 왔을 때 바로 심을 수 있도록, 씨앗에 해당하는 일을 지금부터 조금씩 만들어 두십시오. 준비해 둔 사람에게 황금기는 훨씬 크게 열립니다."
    }
  ];
  return [{ id: "lt-daewoon", heading: "인생의 황금기와 10년 흐름", kicker: "지금의 10년과 가장 빛나는 나이대", blocks }];
}
export const COMPAT_RELATIONS = [
  { id: "none", label: "선택 안 함" },
  { id: "lover", label: "연인·썸" },
  { id: "friend", label: "친구" },
  { id: "family", label: "가족" },
  { id: "work", label: "직장·동료" }
];
const REL_KIND_PLAIN = {
  육합: "잘 붙는",
  삼합: "같은 방향을 보는",
  충: "정면으로 부딪히는",
  형: "같은 실수를 반복하는",
  원진: "이유 없이 서운해지는",
  파: "마무리가 흐려지는"
};
const ELEM_PLAIN = {
  목: "자라는 기운",
  화: "따뜻한 기운",
  토: "다지는 기운",
  금: "단단한 기운",
  수: "흐르는 기운"
};
const SIPSUNG_SHORT = {
  비견: "내 힘",
  겁재: "사람·돈",
  식신: "만드는 힘",
  상관: "표현·재주",
  편재: "크게 도는 돈",
  정재: "쌓는 돈",
  편관: "압박 속 실력",
  정관: "자리·직책",
  편인: "전문성",
  정인: "배움·도움"
};
const sipsungShort = (s) => SIPSUNG_SHORT[s] ?? s;
const GATE_PLAIN = {
  관성: "자리·조직",
  식상: "만드는 힘",
  인성: "배움·사람",
  재성: "사고파는 자리",
  비겁: "내 이름"
};
const gatePlain = (g) => GATE_PLAIN[g] ?? g;
const PALACE_PLAIN = {
  명궁: "삶의 중심 자리",
  형제궁: "형제·친구 자리",
  부처궁: "배우자 자리",
  자녀궁: "자녀 자리",
  재백궁: "돈 자리",
  질액궁: "건강 자리",
  천이궁: "바깥 활동 자리",
  노복궁: "도와주는 사람 자리",
  관록궁: "일 자리",
  전택궁: "집 자리",
  복덕궁: "마음·행복 자리",
  부모궁: "부모 자리"
};
const palacePlain = (name) => PALACE_PLAIN[name] ?? name;
function hapSumPlain(a, b) {
  const s = hapSumLine(a, b);
  return s ? s.replace(/^.{2} .{2} /, "") : null;
}
function compatFills(me, partner) {
  return {
    toMe: me.ohaeng.missing.filter((el) => (partner.ohaeng.count[el] ?? 0) >= 2),
    toThem: partner.ohaeng.missing.filter((el) => (me.ohaeng.count[el] ?? 0) >= 2)
  };
}
function compatFillName(els) {
  return els.slice(0, 2).map((el) => ELEM_PLAIN[el] ?? el).join("과 ");
}
function compatTempScene(me, partner, gap) {
  if (gap <= 3)
    return "일상도 잘 맞는 사이라, 아침에 일어나는 속도, 밥 먹는 속도, 쉬는 방식까지 비슷하게 흘러가서 굳이 맞추려 애쓰지 않아도 리듬이 겹칩니다. 이런 사이는 편안함이 무뎌지지 않게 작은 표현 하나를 챙기는 것이 오래 가는 비결입니다.";
  if (gap <= 7) {
    return me.ohaeng.temp > partner.ohaeng.temp ? "당신이 조금 더 뜨거운 쪽입니다. 상대가 조용해졌을 때는 마음이 식은 것이 아니라 정리하는 중일 때가 많으니, 그 시간을 재촉하지 말고 기다려 주시죠. 조용해진 마음은 식은 것이 아니라 정리 중이고, 정리가 끝나면 다시 당신 쪽으로 옵니다." : "상대가 조금 더 뜨거운 쪽인데, 당신이 조용해졌다고 마음이 식은 것은 아닙니다. 정리하는 데 시간이 걸리는 것이 당신의 방식이라, 그 침묵을 서운함으로 읽지 마시죠. 기다릴 줄 아는 사람 곁에서 상대는 더 편해집니다.";
  }
  return "온도 차이가 커서 서로를 이해하는 데 시간이 걸리는 사이인데, 같은 하루를 보내도 한 사람은 이미 마음이 움직였고 다른 사람은 아직 정리 중일 때가 많습니다. 그 차이를 서운함으로 읽을 필요는 전혀 없습니다. 느린 쪽도 결국 같은 마음에 도착하니, 그 도착을 믿고 기다려 주시죠.";
}
function y27NoteSentences(note, partnerName, kind) {
  if (!note)
    return [];
  const parts = note.split(" · ");
  const mine = parts.includes("내 속마음 자리와 잘 붙는 달");
  const theirs = parts.includes("그 사람의 속마음 자리와 잘 붙는 달");
  const clash = parts.includes("부딪히는 달");
  const out = [];
  if (kind === "best") {
    if (mine && theirs)
      out.push(`둘에게 고루 붙는 흐름이라서`);
    else if (mine)
      out.push("당신 쪽으로 기운이 붙는 흐름이라서");
    else if (theirs)
      out.push(`${partnerName} 쪽으로 기운이 붙는 흐름이라서`);
  } else if (clash) {
    out.push("마음이 부딪히기 쉬운 흐름이라서");
  }
  return out;
}
function y27NoteReason(note, partnerName, kind) {
  if (!note)
    return null;
  const parts = note.split(" · ");
  const mine = parts.includes("내 속마음 자리와 잘 붙는 달");
  const theirs = parts.includes("그 사람의 속마음 자리와 잘 붙는 달");
  const clash = parts.includes("부딪히는 달");
  if (kind === "best") {
    if (mine && theirs)
      return "두 사람의 기운이 한 방향으로 모여 마음에 여유가 생깁니다.";
    if (mine)
      return `당신의 마음이 한결 편안해지는 때라, 그 여유가 ${partnerName}에게도 전해집니다.`;
    if (theirs)
      return `${partnerName}의 마음이 한결 편안해지는 때라, 당신에게도 좋은 기운이 흘러옵니다.`;
  } else if (clash) {
    return "예민함이 올라와 말실수가 잦아지니, 말보다 한 박자 쉬어 가시는 편이 낫습니다.";
  }
  return null;
}
const DAY_MASTER_PROFILE = {
  갑: {
    nature: "한 번 정한 방향으로는 흔들리지 않고 쭉 가는 편이고, 곁에 있으면 믿음직한 기둥 하나가 생긴 듯합니다.",
    weak: "다만 고집이 셀 때가 있는데, '이게 맞다' 싶으면 상대의 말이 들리기 전에 몸이 먼저 움직이는 편이죠. 그래서 곁의 사람은 '내 말은 안 듣는구나' 하고 서운해하기 쉽습니다.",
    button: "가장 아픈 버튼은 '네가 틀렸어'라는 단정입니다.",
    soothe: "마음을 푸는 한마디는 '네 말이 맞아, 그 방향으로 가자'입니다.",
    buttonTip: "방향을 스스로 세우는 사람이라, 단정부터 들으면 결론을 들을 준비가 닫힙니다. 대신 '네 생각은 어때' 하고 먼저 물어보시죠. 자기 판단이 존중받았다고 느끼면 풀리는 속도가 눈에 띄게 빨라집니다.",
    sootheTip: "혼자 결정을 밀고 가느라 지친 날에 건네 보시죠. 결정을 알아봐 준 사람이 있다는 걸 느끼면, 그제야 상대의 말도 귀에 들어옵니다."
  },
  을: {
    nature: "상황에 맞춰 유연하게 휘어지는 사람이라, 사람 사이의 빈틈을 먼저 읽고 어색한 자리의 온도를 슬며시 데웁니다.",
    weak: "다만 속마음을 바로 꺼내기보다 돌려 말할 때가 있는데, 상대는 한참 뒤에야 그 뜻을 알아듣죠. '그때 그 말이 그런 뜻이었구나' 하고 답답해합니다.",
    button: "건드리면 안 되는 버튼은 속마음을 캐묻는 말입니다.",
    soothe: "가장 잘 통하는 말은 '네 마음이 궁금해'입니다.",
    buttonTip: "돌려 말하는 사람이라 캐물을수록 더 닫히니, 대신 '괜찮아, 천천히 말해도 돼' 하고 여유를 주시죠. 캐묻는 말보다 기다려 주는 말이 훨씬 깊이 들어갑니다.",
    sootheTip: "말을 아끼며 지쳐 있을 때 꺼내 보시죠. 궁금해해 주는 사람이 있다는 걸 느끼면, 돌려 말하던 습관도 조금씩 풀립니다."
  },
  병: {
    nature: "밝고 솔직한 쪽이라, 좋으면 좋다고 싫으면 싫다고 그 자리에서 말해 곁에 있으면 마음을 읽을 일이 없습니다.",
    weak: "다만 감정이 얼굴에 먼저 나오는 편이라, 기분이 상한 날에는 말보다 표정이 먼저 말하죠. 옆의 사람은 괜히 눈치를 보게 됩니다.",
    button: "유독 아픈 버튼은 기분 나쁜 표정을 그 자리에서 따지는 말입니다.",
    soothe: "한마디로 풀리는 말은 '너랑 있으면 재밌어'입니다.",
    buttonTip: "표정을 그 자리에서 짚으면 그 사람은 자기 기분을 문제 삼은 것처럼 느끼니, 기분이 풀릴 때까지 기다렸다가 '아까 무슨 일 있었어?' 하고 가볍게 물어보시죠. 조금 늦게 물어도 그 한마디가 훨씬 잘 들어갑니다.",
    sootheTip: "지쳐 보이는 날에 한 번 건네 보시죠. 자기 밝음을 알아봐 준 사람이 있다는 걸 느끼면, 꺼져 있던 불이 다시 켜집니다."
  },
  정: {
    nature: "조용하지만 오래 타는 사람이라, 겉은 차분해 보여도 마음속에서는 오래 생각하고 깊게 느끼며 작은 일도 오래 기억합니다.",
    weak: "다만 서운한 것을 바로 말하지 않고 혼자 삭이다가, 어느 날 갑자기 터뜨릴 때가 있죠. 상대는 그제야 '그런 게 있었어?' 하고 당황합니다.",
    button: "조심해야 할 버튼은 '왜 이제 와서 그래'라는 말입니다.",
    soothe: "마음을 여는 한마디는 '힘들었지? 나한테 말해도 돼'입니다.",
    buttonTip: "그 말은 어렵게 꺼낸 마음을 다시 닫는 열쇠가 됩니다. 대신 '그동안 힘들었구나' 하고 먼저 알아봐 주시죠. 알아봐 준 만큼 이야기가 이어집니다.",
    sootheTip: "혼자 서운함을 삭이고 있을 때 꺼내 보시죠. 기다려 주는 사람이 있다는 걸 느끼면, 그제야 조심스럽게 속을 꺼냅니다."
  },
  무: {
    nature: "말보다 행동이 앞서는 편이라, 크게 말하지 않아도 한 번 약속한 일은 끝까지 해내서 곁에 있으면 이상하게 마음이 놓입니다.",
    weak: "다만 표현이 적은 편이라, 마음은 큰데도 말로 꺼내지 않죠. 상대는 '나를 좋아하는 게 맞나' 하고 혼자 불안해할 수 있습니다.",
    button: "아픈 버튼은 '왜 말 안 해' 하고 재촉하는 말인데, 그게 상대에겐 오히려 입을 다물라는 신호로 들리기 마련입니다.",
    soothe: "가장 든든해지는 말은 '네가 있어서 든든해'입니다.",
    buttonTip: "대신 조용히 해 준 일을 먼저 짚어 보시죠. 행동을 알아봐 주는 한마디가 말로 채근하는 것보다 훨씬 잘 통할 겁니다.",
    sootheTip: "챙겨 주느라 지친 날에 건네 보시죠. 말로 하지 않아도 챙기고 있었다는 걸 알아봐 준 사람이 있다고 느끼면, 표현이 조금씩 늘어납니다."
  },
  기: {
    nature: "사람을 품고 키우는 성향이라, 상대의 작은 변화를 먼저 알아채고 말없이 밥을 챙기고 일정을 챙기는 쪽으로 마음을 씁니다.",
    weak: "다만 챙김이 지나치면 간섭처럼 느껴질 때가 있죠. 잘해 주려는 마음이 앞서서, 상대가 '내 일은 내가 알아서 할게' 하고 선을 그을 수 있습니다.",
    button: "특히 조심할 버튼은 '그만 챙겨'라는 말입니다.",
    soothe: "마음을 풀어 주는 말은 '네가 챙겨 줘서 고마워'입니다.",
    buttonTip: "챙기는 일이 곧 사랑인 사람이라, 그 말은 사랑을 거절당한 것처럼 들립니다. 대신 '이건 내가 알아서 할게, 고마워' 하고 고마움을 먼저 얹어 말해 보시죠. 선은 그어도 마음은 남습니다.",
    sootheTip: "챙기느라 지친 날에 건네 보시죠. 고마움을 알아봐 준 사람이 있다는 걸 느끼면, 챙김도 한결 편안해집니다."
  },
  경: {
    nature: "단단하고 자기 기준이 분명한 사람이라, 일도 사람도 '이건 되고 이건 안 된다'는 선이 또렷해서 곁에 있으면 기대는 마음이 듭니다.",
    weak: "다만 그 선이 날카롭게 세워질 때가 있죠. 옳고 그름을 가르는 말에 상대는 '내가 틀렸다는 거야?' 하고 상처를 받습니다.",
    button: "가장 세게 닫히는 버튼은 기준을 무시하는 말입니다.",
    soothe: "마음을 녹이는 말은 '네 기준이 맞았어'입니다.",
    buttonTip: "선을 넘는 말은 그 사람에게 무시로 들리니, 대신 '네 기준이 있구나' 하고 먼저 인정해 주시죠. 인정받으면 조금씩 낮춰 볼 여유가 생깁니다.",
    sootheTip: "자기 선을 지키느라 지친 날에 꺼내 보시죠. 알아봐 준 사람이 있다는 걸 느끼면, 마음이 풀리면서 상대의 말도 들리기 시작합니다."
  },
  신: {
    nature: "섬세하고 예리한 편이라, 상대의 작은 변화도 놓치지 않고 말 한마디에도 마음을 담아 건네서 곁에 있으면 배려가 느껴집니다.",
    weak: "다만 예민한 만큼 상처도 잘 받는 편이죠. 무심코 던진 한마디가 오래 마음에 남아서, 서운함을 말로 꺼내지 못하고 속으로 곱씹습니다.",
    button: "말하기 전에 한 번 더 생각해야 할 버튼은 무심한 한마디입니다.",
    soothe: "곱씹던 마음을 푸는 말은 '네가 신경 쓴 거 알아'입니다.",
    buttonTip: "'이 말을 들으면 어떤 기분일까' 하고 한 번만 물어보시죠. 그 한 번의 사이에 상처받는 일이 눈에 띄게 줄어듭니다. 같은 말도 한 박자 늦게 건네면 훨씬 부드럽게 닿습니다.",
    sootheTip: "말 한마디에 상처받은 날에 건네 보시죠. 섬세함을 알아봐 준 사람이 있다는 걸 느끼면, 마음에 남은 자국도 조금씩 옅어집니다."
  },
  임: {
    nature: "시야가 넓고 사람을 품는 그릇이 큰 사람이라, 누가 와도 받아 주고 여러 사람의 사정이 한눈에 들어오는 자리에 있습니다.",
    weak: "다만 마음이 넓은 만큼 결정을 미룰 때가 있죠. '어떻게든 되겠지' 하고 넘기다 보면, 상대는 '내 일은 뒷전이구나' 하고 서운해집니다.",
    button: "조심할 버튼은 '결정 좀 해' 하고 몰아붙이는 말입니다.",
    soothe: "마음을 편하게 하는 말은 '천천히 생각해도 돼'입니다.",
    buttonTip: "넓게 보는 사람이라 몰아붙이면 더 미루니, 선택지를 두 개만 놓고 '둘 중에 뭐가 더 끌려?' 하고 물어보시죠. 고르는 일이 작아지면 결정도 빨라집니다.",
    sootheTip: "결정을 미루느라 스스로 답답할 때 꺼내 보시죠. 서두르지 않는 사람이 있다는 걸 느끼면, 마음이 편해지면서 정리가 시작됩니다."
  },
  계: {
    nature: "말없이 스며들어 오래 남는 쪽이라, 겉은 조용해 보여도 상대의 마음을 깊이 읽어서 함께 있으면 말하지 않아도 통하는 순간이 생깁니다.",
    weak: "다만 속마음을 꺼내는 데 시간이 오래 걸리는 편이죠. 드러나는 것이 적으니, 상대는 '나한테 마음이 없는 건가' 하고 오해할 수 있습니다.",
    button: "재촉이 되는 버튼은 '마음이 없는 거야?' 하고 묻는 말입니다.",
    soothe: "따뜻하게 닿는 말은 '네가 곁에 있어서 좋아'입니다.",
    buttonTip: "그 질문은 마음을 여는 대신 닫게 하니, 곁에 있어 주는 것만으로 고마워해 보시죠. 재촉하지 않으면 어느 순간 스스로 문을 엽니다.",
    sootheTip: "마음을 꺼내는 데 시간이 걸릴 때는 재촉하지 마세요. 기다려 주는 사람이 있다는 걸 느끼면, 조금씩 마음을 보여 주기 시작합니다."
  }
};
function compatPersonPara(c, name) {
  const ko = STEMS[c.dayStem];
  const prof = DAY_MASTER_PROFILE[ko];
  if (name === "상대")
    return `${prof.nature} ${prof.weak}`;
  return `${name}${particle(name, "은", "는")} ${prof.nature} ${prof.weak}`;
}
const ELEM_FEEL = {
  목: "나무의 결",
  화: "불의 온기",
  토: "흙의 무게",
  금: "쇠의 서늘함",
  수: "물의 흐름"
};
function compatSameStemPara(_c, name) {
  return `${name}${particle(name, "도", "도")} 당신과 같은 결입니다. 마음이 통하는 속도가 비슷해서, 함께 있으면 말하지 않아도 편안합니다. 다만 둘 다 지치는 날에는 한 사람이 판 밖으로 잠깐 나가 주시죠. 같은 자리에서 함께 무너지면 회복이 더딥니다.`;
}
function compatSceneHeading(me, partner, r) {
  const stem = stemRelOf(me.dayStem, partner.dayStem).kind;
  const kind = branchRelName(me.dayBranch, partner.dayBranch) ?? branchRelName(me.yearBranch, partner.yearBranch);
  const rub = kind === "충" || kind === "형" || kind === "원진" || kind === "파";
  const fills = compatFills(me, partner);
  const both = fills.toMe.length > 0 && fills.toThem.length > 0;
  const wide = r.tempGap > 8;
  if (stem === "충")
    return r.tempGap <= 3 ? "같은 온도로 부딪히고 같은 온도로 풀리는, 닮은 결의 앙숙" : "부딪힐수록 더 단단해지는, 미운 정 고운 정 다 드는 사이";
  if (stem === "합")
    return rub ? "결은 잘 맞는데 부딪히는 날이 잦은, 그래도 손을 놓지 못하는 두 사람" : "마주 앉은 순간부터 결이 맞물린, 설명이 필요 없는 두 사람";
  if (stem === "같음")
    return both ? "닮은 결에 빈자리까지 채워 주는, 거울 같은 두 사람" : "설명하지 않아도 알아듣는, 거울 같은 결의 두 사람";
  if (stem === "상생")
    return rub ? "서로를 데워 주면서도 부딪히는, 미운 정 고운 정 다 드는 짝" : wide ? "온도는 다르지만 서로를 데워 주는, 계절이 다른 두 사람" : "서로의 빈 온도를 채워 주는, 조용히 오래 가는 짝";
  if (stem === "극")
    return rub ? "조이고 풀리는 사이에서 서로를 다듬는, 부딪혀도 끊기지 않는 두 사람" : wide ? "조이고 풀리는 사이에서 서로를 다듬는, 온도가 다른 두 사람" : "밀고 당기면서 서로를 다듬는, 긴장이 오래 남는 두 사람";
  if (kind === "육합")
    return "말을 놓아도 다시 이어지는, 처음부터 리듬이 맞던 두 사람";
  if (kind === "삼합")
    return "같은 곳을 바라보는 두 사람, 방향만 맞추면 오래 가는 짝";
  if (rub)
    return "부딪히다가도 다시 이어지는, 시간이 붙여 준 두 사람";
  return both ? "빈자리를 서로 채워 주는, 천천히 가까워지는 두 사람" : "천천히 알아갈수록 편해지는, 시간이 편이 되어 주는 사이";
}
function compatSceneMeetPara(me, partner, partnerName, r) {
  const myKw = DAY_MASTER[STEMS[me.dayStem]].keyword;
  const theirKw = DAY_MASTER[STEMS[partner.dayStem]].keyword;
  const stem = stemRelOf(me.dayStem, partner.dayStem).kind;
  const air = stem === "합" ? "한 사람의 말이 다른 사람의 문장으로 이어지는 자리라, 처음 만난 날에도 대화가 끊기지 않았죠." : stem === "상생" ? "한 사람의 말에 다른 사람의 표정이 먼저 밝아지는 자리라, 대화가 한쪽으로만 흐르지 않았죠." : stem === "같음" ? "결이 같은 두 사람이라 어색함이 금방 녹았고, 웃음의 지점도 같았죠." : stem === "충" ? "한 사람은 말을 던지고 다른 사람은 그 말을 정면으로 받는 자리라, 웃고 있어도 마음 한쪽은 긴장했습니다." : stem === "극" ? "한 사람이 말을 고르는 동안 다른 사람이 그 말을 재는 자리라, 편안함보다 긴장이 먼저 왔죠." : "서로의 온도가 달라 처음엔 조심스러웠지만, 그 낯섦이 오히려 궁금증으로 남았습니다.";
  const temp = r.tempGap <= 3 ? "그날의 공기는 두 사람에게 비슷하게 남았을 겁니다." : r.tempGap <= 7 ? "한 사람이 먼저 마음을 열고 다른 사람이 늦게 따라왔을 자리인데, 그 늦음이 오래 남았을 겁니다." : "온도 차가 커서, 그날의 공기는 한 사람에겐 따뜻하게 다른 사람에겐 서늘하게 남았을 겁니다.";
  const meet = me.dayStem === partner.dayStem ? `당신도 ${partnerName}도 '${myKw}' 같은 사람이라, 같은 결이 두 자리에 앉은 셈이었습니다.` : `당신은 '${myKw}' 같은 사람이고, ${partnerName}${particle(partnerName, "은", "는")} '${theirKw}' 같은 사람이었습니다.`;
  return `처음 마주 앉았을 때, ${meet} ${air} ${temp}`;
}
function compatEnergyPara(me, partner, partnerName, r) {
  const myEl = STEM_EL[me.dayStem];
  const theirEl = STEM_EL[partner.dayStem];
  const myFeel = ELEM_FEEL[myEl];
  const theirFeel = ELEM_FEEL[theirEl];
  const stem = stemRelOf(me.dayStem, partner.dayStem).kind;
  const pair = myEl === theirEl ? `두 사람 모두 ${ELEM_PLAIN[myEl]}이 강한 사이라 쓰는 언어가 같습니다. 설명이 짧아도 통하고, 웃음의 지점도 서로 비슷하죠.` : stem === "합" ? `${myFeel}${particle(myFeel, "과", "와")} ${theirFeel}${particle(theirFeel, "이", "가")} 서로의 빈 곳을 메우는 사이라, 두 사람이 함께 있으면 속도가 하나로 맞물리죠.` : stem === "상생" ? `${myFeel}${particle(myFeel, "과", "와")} ${theirFeel}${particle(theirFeel, "이", "가")} 한쪽에서 다른 쪽으로 흘러가서, 지친 날에는 말없이 곁에 있는 것만으로 힘이 됩니다.` : stem === "충" ? `${myFeel}${particle(myFeel, "과", "와")} ${theirFeel}${particle(theirFeel, "이", "가")} 정면으로 마주 봐서, 같은 말도 한 사람에게는 위로로 다른 사람에게는 지적으로 들립니다.` : stem === "극" ? `${myFeel}${particle(myFeel, "과", "와")} ${theirFeel}${particle(theirFeel, "이", "가")} 서로를 조이는 사이라, 한 사람의 기준이 다른 사람에게는 숙제처럼 남죠.` : `${myFeel}${particle(myFeel, "과", "와")} ${theirFeel}${particle(theirFeel, "이", "가")} 서로 엇갈려서, 처음에는 상대가 왜 그렇게 말하는지 이해가 늦습니다. 대신 알아가는 재미가 오래갑니다.`;
  const fills = compatFills(me, partner);
  const noFill = myEl === theirEl ? `그래서 이 관계에는 각자 혼자 쉬는 시간이 필요합니다. 둘이 같은 날 지치면 서로를 받쳐 줄 사람이 없기 때문이죠. 그 시간을 서로 빼앗지 않는 것이 이 관계의 요령입니다.` : `기운으로 보면 서로에게 크게 빈 자리가 없습니다. 없는 것을 채워 주기보다 가진 것을 함께 키우는 사이라, 익숙한 편안함이 오래가죠.`;
  const fill = fills.toMe.length > 0 && fills.toThem.length > 0 ? `당신에게 없던 ${compatFillName(fills.toMe)}은 ${partnerName}${particle(partnerName, "이", "가")} 채워 주고, ${partnerName}에게 없던 ${compatFillName(fills.toThem)}은 당신이 채워 주는 사이라 한쪽만 주는 관계가 아니죠.` : fills.toMe.length > 0 ? `당신에게 비어 있던 ${compatFillName(fills.toMe)}은 ${partnerName}${particle(partnerName, "이", "가")} 채워 주는데, ${partnerName}${particle(partnerName, "이", "가")} 받는 것은 그만큼 크지 않습니다. 고마움을 말로 꺼내면 균형이 오래갑니다.` : fills.toThem.length > 0 ? `${partnerName}에게 비어 있던 ${compatFillName(fills.toThem)}은 당신이 채워 주는데, 당신이 받는 것은 그만큼 크지 않습니다. 채워 주는 사람이 지치지 않게 받는 연습도 해 두시죠.` : noFill;
  const temp = r.tempGap <= 3 ? "온도도 비슷해서 같은 계절을 사는 두 사람이고, 더울 때와 서늘할 때가 거의 같이 오죠." : r.tempGap <= 7 ? "온도는 반 박자 달라서, 하루를 시작하는 속도도 조금씩 어긋나죠. 그 어긋남이 여유가 되면 편해집니다." : "온도 차는 제법 큰 편이라, 뜨거운 쪽과 서늘한 쪽이 같은 말도 다르게 받아들이죠.";
  return `${pair} ${fill} ${temp}`;
}
function compatFightMendPara(me, partner, relation) {
  const kind = branchRelName(me.dayBranch, partner.dayBranch) ?? branchRelName(me.yearBranch, partner.yearBranch);
  const fight = kind === "충" ? "부딪히는 순간은 대개 사소합니다. 약속 시간, 말투, 사소한 습관 하나에서 두 사람은 유난히 목소리가 커지죠." : kind === "형" ? "갈등은 낯선 사건보다 익숙한 장면에서 다시 올라옵니다. 지난번에 서운했던 그 말이 또 나오면 두 사람은 그 자리에서 처음처럼 예민해지죠." : kind === "원진" ? "이유 없이 서운해지는 날이 있습니다. 설명할 것도 없는데 마음이 가라앉고, 그 침묵이 서로에게 벽이 되죠." : kind === "파" ? "'나중에' 하고 미뤄 둔 약속이 쌓이면 어느 날 서운함이 됩니다. 시작은 좋았는데 마무리가 흐려지는 것이 이 두 사람이 반복하는 패턴이죠." : kind === "육합" ? "갈등은 편하다는 이유로 표현을 아끼는 날에 생깁니다. 말하지 않아도 통한다고 믿다가, 어느 날 그 침묵이 서운함으로 남죠." : kind === "삼합" ? "바라는 시점이 어긋나는 날에 부딪힙니다. 같은 곳을 보던 사이라 그날의 서운함이 유난히 크게 느껴지죠." : "속도를 맞추지 못한 날 서운함이 생깁니다. 한 사람은 이미 정리했는데 다른 사람은 아직 생각 중일 때, 그 차이가 말투로 나오죠.";
  const stem = stemRelOf(me.dayStem, partner.dayStem).kind;
  const mend = stem === "합" ? "그런데도 이 둘은 쉽게 끊어지지 않습니다. 부딪힌 다음 날에도 안부 한마디로 다시 이어지는 리듬이 있기 때문이죠." : stem === "상생" ? "그런데도 쉽게 끊어지지 않는 이유는, 한 사람이 기울면 다른 한 사람이 본능적으로 받쳐 주기 때문입니다." : stem === "같음" ? "그런데도 쉽게 끊어지지 않는 이유는, 같은 자리에서 같은 것을 웃을 수 있는 사이여서입니다." : stem === "충" ? "그런데도 쉽게 끊어지지 않는 이유는, 부딪힌 뒤에 남는 것이 미운 정이기 때문입니다." : stem === "극" ? "그런데도 쉽게 끊어지지 않는 이유는, 조여 오던 사람이 결국 나를 단단하게 만들어서입니다." : "그런데도 쉽게 끊어지지 않는 이유는, 천천히 쌓인 시간이 다른 무엇보다 단단해서입니다.";
  const close = relation === "lover" ? "연인으로 오래 가려면 부딪힌 날의 말투 하나만 낮춰 보시죠. 그 한마디가 다음 계절을 바꿉니다." : relation === "friend" ? "친구로 오래 가는 쪽은 만나면 어제 본 것처럼 말할 수 있는 사람입니다. 이 둘에게는 그 재주가 있죠." : relation === "family" ? "가족이라는 자리에서는 옳고 그름보다 어떻게 지낼지가 먼저입니다. 그 순서만 바꿔도 자리가 편해지죠." : relation === "work" ? "일로 만난 사이에서는 친해지는 것보다 역할을 나누는 일이 먼저입니다. 잘하는 자리를 나누면 오래 갑니다." : "어떤 이름으로 만나든 필요한 것은 속도를 맞추는 일입니다. 한 사람이 반 박자만 기다리면 달라지죠.";
  return `${fight} ${mend} ${close}`;
}
function compatWhyLine(me, partner, partnerName) {
  const dKind = branchRelName(me.dayBranch, partner.dayBranch);
  const yKind = branchRelName(me.yearBranch, partner.yearBranch);
  const kind = dKind ?? yKind;
  const who = `${partnerName}${particle(partnerName, "이", "가")}`;
  if (kind === "육합")
    return `${who} 당신 곁에서 유독 편해 보이는 것은 생활 리듬이 잘 맞기 때문인데, 옆에 있기만 해도 숨이 편해지는 사이라 약속이 없어도 함께 있는 시간이 좋습니다. 다만 그 편안함을 당연하게 여기면 어느 날 조용히 흐려지니, 가끔은 먼저 '오늘 같이 있어서 좋았어' 한마디를 건네 보시죠.`;
  if (kind === "삼합")
    return `${who} 당신과 같은 방향을 보는 것은 두 사람이 원하는 자리가 비슷하기 때문인데, 그래서 설명을 길게 하지 않아도 알아듣고 같은 일을 두 번 말할 일이 적습니다. 다만 바라는 시점이 어긋나면 둘 다 답답해지니, 방향이 엇갈린 날에는 각자 원하는 것을 먼저 정리해 보시죠. 정리가 끝나면 다시 같은 곳을 볼 수 있습니다.`;
  if (kind === "충")
    return `${who} 사소한 습관 하나에도 말이 세지는 것은 그 지점에서 둘 다 예민해지기 때문입니다. 당신을 미워해서가 아니라, 자기 방식이 분명한 사람이라 그렇습니다. 말이 세진 날에는 그 자리에서 결론을 내지 마시죠. 한숨 돌린 뒤에 다시 꺼내면 아까의 말은 어느새 잦아들어 있습니다.`;
  if (kind === "형")
    return `${who} 이야기가 자꾸 원점으로 돌아오는 것은 서로의 약점을 너무 잘 알기 때문입니다. 아는 만큼 건드려지는 자리도 같아서 대화가 늘 그리로 흘러갑니다. 그럴 때는 '또 그 이야기네' 하고 넘기기보다, 이번에는 무엇이 달라졌는지 먼저 물어보시죠. 달라진 한 가지를 찾는 것이 이 둘의 출구입니다.`;
  if (kind === "원진")
    return `${who} 까닭 없이 서운해 보이는 것은 그날따라 마음이 예민해져 있기 때문입니다. 이유를 찾아내려 애쓰기보다 '오늘은 좀 서운해' 하고 먼저 말해 보시죠. 서운한 마음은 말로 꺼내는 순간 절반이 풀리고, 숨길수록 커집니다.`;
  if (kind === "파")
    return `${who} 시작은 좋은데 마무리가 흐려지는 것은 약속을 말로만 남기기 때문입니다. 말로 한 약속은 금방 잊히니, 날짜까지 정해서 적어 두시죠. 적어 둔 약속은 둘 다 잊지 않고 챙기게 되고, 작은 약속을 지키는 일이 쌓여 믿음이 됩니다.`;
  const stem = stemRelOf(me.dayStem, partner.dayStem);
  if (stem.kind === "합")
    return `${who} 당신과 대화가 끊기지 않고 이어지는 것은 처음부터 리듬이 잘 맞았기 때문인데, 서로의 말을 금방 알아들어서 긴 설명 없이도 통하는 부분이 많습니다. 그 편안함을 당연하게 여기지 말고, 가끔은 먼저 안부를 물어보시죠.`;
  if (stem.kind === "충")
    return `${who} 감정이 오르락내리락하는 것은 둘 다 자기 감정에 솔직한 편이기 때문입니다. 좋을 때는 확 좋고 서운할 때는 확 서운해지는 사이라, 감정의 온도가 곧 관계의 온도가 됩니다. 감정이 오른 날에는 결론을 미루고 함께 보내는 시간을 늘려 보시죠. 끌렸던 날의 기억이 부딪힌 날을 버티게 해 줍니다.`;
  if (stem.kind === "같음")
    return `${who} 서로의 마음을 금방 알아듣는 것은 닮은 구석이 많기 때문입니다. 비슷한 결이라 상대가 지금 어떤 마음인지 설명을 듣지 않아도 짐작이 됩니다. 다만 둘 다 지칠 때는 서로에게 시간을 주시죠. 각자 쉬고 나면 다시 편하게 돌아올 수 있습니다.`;
  if (stem.kind === "상생")
    return `${who} 지친 날 곁에만 있어도 힘이 되는 것은 한 사람이 지치면 다른 한 사람이 받쳐 주는 사이라, 거창한 위로보다 따뜻한 밥 한 끼가 더 깊이 들어갑니다. 받쳐 준 날을 기억해 두면 받쳐야 할 날도 덜 무거운데, 그걸 서로 알고 있으면 좋겠습니다.`;
  if (stem.kind === "극")
    return `${who} 가끔 숨이 막히는 것처럼 느껴지는 것은 서로의 기준이 달라서, 답답한 날도 있지만 그 다름이 나를 단단하게 만들 때가 있습니다. 다르다고 틀린 것은 아니니, 한 번쯤 서로의 기준을 그대로 인정해 보시죠.`;
  return `${who} 서로의 속도가 다른 것은 첫눈보다 천천히 알아가는 사이라서입니다. 서두르지 않아도 알아갈수록 편해지니, 조급함을 내려놓으시죠. 상대에게 시간을 주는 연습이 이 관계의 첫걸음입니다.`;
}
function compatSceneLines(relation, me, partner, r) {
  const dKind = branchRelName(me.dayBranch, partner.dayBranch);
  const yKind = branchRelName(me.yearBranch, partner.yearBranch);
  const gap = r.tempGap;
  const meHotter = me.ohaeng.temp > partner.ohaeng.temp;
  if (relation === "lover") {
    const tempo = gap <= 3 ? "연락 템포가 비슷한데, 답장 속도도 연락 빈도도 엇비슷해서 '왜 답장이 없지' 하고 불안해할 일이 적습니다. 하루에 몇 번씩 주고받는 리듬이 자연스럽게 맞으니, 그 리듬은 서두르지 마시는 편이 좋습니다." : gap <= 7 ? meHotter ? "연락 템포가 조금 다른데, 당신은 답장을 바로 보내는 편이고 상대는 생각을 정리한 뒤에 보냅니다. 늦은 답장을 마음이 식은 신호로 읽지 마시죠. 상대는 데우는 데 시간이 걸리는 만큼, 한 번 데워지면 오래갑니다." : "연락 템포가 조금 다른데, 상대는 바로 답장하는 편이고 당신은 정리한 뒤에 보냅니다. 답장이 늦다고 마음이 식은 것은 아니니, 그 속도를 탓하지 마세요. 천천히 데워지는 사람의 마음은 오래갑니다." : "연락 템포가 많이 다른데, 한 사람은 바로 보내고 한 사람은 하루쯤 뜸을 들이다 보냅니다. 늦은 답장을 마음이 식었다는 신호로 읽지 마시죠. 뜸을 들이는 사람의 답장에도 마음은 다 담겨 있습니다.";
    const fight = dKind === "충" ? "싸움은 사소한 데서 시작되는데, 약속 시간을 어기거나 말 한마디가 거슬릴 때 목소리가 커집니다. 속마음 자리가 정면으로 부딪히는 지점이 있어 작은 습관에도 크게 반응하지만, 문제는 습관이 아니라 그 순간의 말투이니 말투만 낮춰 보시죠. 같은 다툼이 절반으로 줄어듭니다." : dKind === "형" ? "두 사람의 다툼은 낯선 사건보다 익숙한 서운함이 다시 스칠 때 깊어집니다. 서로를 너무 잘 알기에 지칠수록 아픈 지점을 먼저 건드리게 되죠. 그럴 때는 '또 그 얘기야' 하고 문을 닫기보다, '이번엔 무엇을 다르게 풀어볼까' 하고 한 발짝 물러나 물어보시죠. 물러선 그 한 걸음이 대화를 다시 엽니다." : dKind === "원진" ? "싸움은 이유 없이 서운해지는 데서 시작되는데, 왜 서운한지 설명하려 들기보다 '지금 서운하다'는 말 한마디가 먼저입니다. 설명 없이 넘기면 오해가 쌓이고, 쌓인 오해는 엉뚱한 날에 터집니다." : dKind === "파" ? "싸움은 약속이 흐려지면서 생깁니다. '나중에 하자'로 미뤄 둔 약속이 쌓이면 어느 날 서운함이 됩니다. 시작한 일은 그 자리에서 날짜까지 정해 두시죠. 말로 남긴 약속보다 날짜로 남긴 약속이 오래갑니다." : dKind === "육합" ? "싸움은 크게 터지기보다, 편하다는 이유로 표현을 아끼다가 생깁니다. 속마음 자리가 잘 붙어서 말이 부딪혀도 금방 풀리지만, 표현을 아끼면 어느 날 갑자기 멀어집니다. 편할수록 '고마워' 한마디를 아끼지 마시죠." : dKind === "삼합" ? "싸움은 목표가 어긋나는 날에 생기는데, 같은 곳을 보던 두 사람이라 그날의 서운함이 유난히 크고 그 서운함이 말투로 나옵니다. 그런 날에는 결론을 미루고 하루 쉬어 가시죠. 하루 뒤에는 같은 말이 훨씬 부드럽게 오갑니다." : yKind === "충" ? "싸움은 사소한 습관에서 시작됩니다. 띠가 부딪히는 지점도 있어서 명분보다 습관이 먼저 부딪히니, 생활 규칙을 몇 가지 정해 두시죠. 규칙은 서운함이 쌓이기 전에 세우는 안전장치입니다." : "싸움은 서운한 것을 쌓아 두다가 생깁니다. 미뤄 둔 대화가 커지기 전에 그날 가볍게 꺼내시죠. 그날 꺼낸 말은 서운함으로 남고, 미룬 말은 벽으로 남습니다.";
    const makeUp = gap <= 3 ? "화해는 먼저 말을 꺼내는 쪽이 이깁니다. '미안해' 한마디면 마음이 풀리는 사이이니, 누가 먼저 사과했는지 따지지 마시죠. 풀고 나서 같이 웃는 그 웃음이 이 둘을 다시 붙여 줍니다." : meHotter ? "화해는 당신이 먼저 손을 내미는 쪽이 빠른데, 먼저 웃어 보이면 상대도 따라오니 먼저 다가가는 것이 지는 것은 아닙니다. 마음이 뜨거운 쪽이 먼저 움직이는 것이 이 관계의 오래된 방식입니다." : "화해는 상대가 먼저 손을 내미는 쪽이 빠릅니다. 당신이 조금만 기다려 주면 먼저 다가올 것입니다. 다만 기다리는 동안 서운함을 세어 두지 마시죠. 세어 둔 숫자가 화해를 더 어렵게 만듭니다.";
    return [tempo, fight, makeUp];
  }
  if (relation === "friend") {
    const tick = dKind === "육합" || dKind === "삼합" ? "티키타카가 잘 맞아서, 한마디만 던져도 상대가 받아쳐 대화가 길어집니다. 말하지 않아도 통하는 부분이 많아 함께 있으면 시간이 금방 가는데, 이런 사이는 자주 못 만나도 관계가 옅어지지 않습니다." : dKind === "충" ? "티키타카는 의견이 부딪히면서 재밌어집니다. 서로 다른 생각을 던지는 사이에서 대화가 길어지고, 그 다름이 대화의 재료가 됩니다. 의견이 다르다고 서운해할 일은 없으니, 다름을 즐기시죠." : dKind === "형" ? "티키타카는 서로의 약점을 알아서 더 깊어지는데, 같은 실수를 반복하는 지점이 있어 '너도 그랬지?' 하고 웃으며 넘길 때가 많습니다. 그 농담이 서로의 약점을 아는 사이의 신호입니다." : "티키타카는 편하게 흘러갑니다. 거창한 약속보다 자주 안부를 묻는 쪽이 이 관계를 키우고, 자주 못 만나도 만나면 어색하지 않습니다.";
    const misunderstand = dKind === "원진" ? "오해는 이유 없이 서운해지는 데서 생기는데, 괜찮다고 넘긴 일이 뒤에 남아 어느 날 갑자기 서운한 마음이 터집니다. 서운한 것은 그 자리에서 짧게 말해 두시죠. 짧게 꺼낸 말은 오래 남지 않습니다." : dKind === "파" ? "오해는 약속이 흐려지면서 생깁니다. '나중에 하자'로 미뤄 둔 약속이 쌓이면 서운해지니, 약속한 일은 그 자리에서 날짜까지 정해 두시죠. 날짜가 있는 약속은 잊히지 않습니다." : dKind === "충" ? "오해는 사소한 습관에서 시작되는데, 목소리가 커지면 본심보다 말투가 먼저 남습니다. 말보다 일정과 역할을 먼저 확인하면 금방 풀립니다." : "오해는 바빠서 연락이 뜸해질 때 생깁니다. 답장이 늦다고 멀어진 것은 아니니, 그 침묵을 오해로 채우지 마시죠. 다시 만났을 때 어색하지 않은 것이 이 궁합의 가장 큰 강점입니다.";
    return [tick, misunderstand, "오래 가는 이유는 편안함입니다. 한 달을 못 봐도 만나면 어제 본 것처럼 이야기할 수 있고, 그 편안함이 이 관계의 자산이 됩니다."];
  }
  if (relation === "family") {
    const nag = dKind === "충" ? "잔소리는 사소한 습관에서 시작되는데, 속마음 자리가 정면으로 부딪히는 지점이 있어 익숙하다는 이유로 툭 던진 말이 오래 남습니다. 가족 사이일수록 표현 하나가 관계를 지킵니다." : dKind === "원진" ? "거리감은 이유 없이 서운해지는 데서 생기는데, 괜찮다고 넘긴 말이 뒤에 남아 어느 날 갑자기 서운함이 터집니다. 가족일수록 고마움은 말로 꺼내 두시죠. 꺼내 두면 나중에 후회할 말이 줄어듭니다." : "잔소리는 가까워서 생기는데, 가장 가깝지만 말은 가장 조심스러워야 하는 사이입니다. 익숙하다는 이유로 툭 던진 한마디가 오래 남으니, 말을 아끼는 것도 사랑입니다.";
    const care = gap <= 3 ? "서로를 챙기는 방식도 비슷합니다. 말로 챙기는 쪽과 행동으로 챙기는 쪽이 번갈아 가며 서로의 빈자리를 채우니, 굳이 맞추려 하지 않아도 됩니다." : meHotter ? "서로를 챙기는 방식은 다른데, 당신은 먼저 다가가고 상대는 묵묵히 챙깁니다. 말로 하지 않아도 챙기고 있다는 것을 알아봐 주시면, 그 챙김이 더 따뜻해집니다." : "서로를 챙기는 방식은 다른데, 상대는 먼저 다가가고 당신은 묵묵히 챙깁니다. 표현이 적은 쪽의 마음도 알아봐 주시죠. 가족 사이에서는 알아봐 주는 한마디가 오래 남습니다.";
    return [nag, care, "의견이 갈릴 때는 누가 옳은지보다 어떻게 지낼지를 먼저 정하시죠. 그게 가족 사이의 다툼을 줄이는 요령입니다. 명절이나 모임처럼 사람이 모이는 자리에서는 서로의 편을 들어 주시고, 가족 앞에서 건넨 한마디는 오래 갑니다."];
  }
  if (relation === "work") {
    const pace = gap <= 3 ? "일 처리 속도가 비슷합니다. 맡은 일을 나누면 일이 수월하게 흘러가고, 잘하는 일을 맡길수록 서로의 부담이 줄어듭니다." : meHotter ? "일 처리 속도가 다른데, 당신은 바로 움직이고 상대는 꼼꼼히 챙깁니다. 속도가 다르다고 틀린 것은 아니니, 빠른 쪽이 마무리를 맡고 느린 쪽이 점검을 맡으면 둘 다 편합니다." : "일 처리 속도가 다른데, 상대는 바로 움직이고 당신은 꼼꼼히 챙깁니다. 속도가 다르다고 틀린 것은 아니니, 각자 잘하는 자리를 먼저 정해 두시죠.";
    const stem = stemRelOf(me.dayStem, partner.dayStem);
    const synergy = stem.kind === "합" || stem.kind === "상생" || stem.kind === "같음" ? "협업 시너지는 분명합니다. 한 사람이 정하고 한 사람이 실행하는 식으로 역할을 나누면 일이 훨씬 수월해지고, 서로의 빈자리가 자연스럽게 메워집니다." : stem.kind === "충" || stem.kind === "극" ? "협업 시너지는 역할을 나누는 데서 나옵니다. 잘하는 일을 나누고, 부딪히는 일은 규칙으로 정해 두시죠. 규칙이 있으면 같은 자리에서 두 번 부딪히지 않습니다." : "협업 시너지는 서로의 빈자리를 채우는 데서 나오는데, 한 사람이 결정을 미룰 때 다른 한 사람이 '이걸로 하자' 하고 정해 주면 일이 수월해집니다. 정해 주는 사람이 있다는 것만으로도 일이 빨라집니다.";
    const tone = dKind === "충" || dKind === "형" ? "조심할 말투는 단정 짓는 말인데, 말이 부딪힐 때는 감정보다 일정과 역할을 먼저 확인하는 방향으로 잡으시면 한결 수월합니다. 일의 규칙이 정해지면 관계도 편해집니다." : dKind === "원진" ? "조심할 말투는 서운함을 돌려 말하는 것입니다. 서운한 것은 그 자리에서 짧게 말하고, 설명 없이 넘기지 마시죠. 넘긴 서운함은 다음 회의에서 엉뚱하게 나옵니다." : "조심할 말투는 지적을 여럿 앞에서 하는 것입니다. 칭찬은 아끼지 말고 지적은 따로 조용히 전하시죠. 이 궁합은 배려가 쌓일수록 신뢰가 됩니다.";
    return [pace, synergy, tone];
  }
  return [
    "어떤 관계로 만나든 이 두 사람은 속도를 맞추는 일이 먼저입니다. 한 사람이 빠르면 다른 한 사람이 기다려 주는 식으로 보조를 맞추면, 같은 거리를 훨씬 편하게 갑니다.",
    "서운한 것은 쌓아 두지 말고 그날 가볍게 꺼내시죠. 미뤄 둔 대화는 커지기 전에 꺼내야 작게 끝납니다.",
    "가까워지고 싶다면 한 사람이 먼저 손을 내밀어 보시죠. 이 궁합은 먼저 나서는 쪽이 관계를 살립니다."
  ];
}
function compatManualLines(me, partner, partnerName) {
  const ko = STEMS[partner.dayStem];
  const prof = DAY_MASTER_PROFILE[ko];
  return [
    compatWhyLine(me, partner, partnerName),
    `${prof.button} ${prof.buttonTip}`,
    `${prof.soothe} ${prof.sootheTip}`
  ];
}
export function secCompat(me, partner, partnerName, myJami, partnerJami, relation = "none") {
  const r = compatScore(me, partner, myJami, partnerJami);
  const band = compatBand(r.overall);
  const axis = (k) => r.axes.find((a) => a.key === k);
  const y27 = shineMonths(me, partner, [2027]);
  const y27BestSentences = y27.best.length > 0 ? y27NoteSentences(y27.best[0].note, partnerName, "best") : [];
  const y27CautionSentences = (y27.caution.length > 0 ? y27NoteSentences(y27.caution[0].note, partnerName, "caution") : []).filter((s) => !y27BestSentences.includes(s));
  const y27BestNote = y27BestSentences.length > 0 ? y27BestSentences.join(" ") : null;
  const y27CautionNote = y27CautionSentences.length > 0 ? y27CautionSentences.join(" ") : null;
  const y27BestReason = y27.best.length > 0 ? y27NoteReason(y27.best[0].note, partnerName, "best") : null;
  const y27CautionReason = y27.caution.length > 0 ? y27NoteReason(y27.caution[0].note, partnerName, "caution") : null;
  const y27Section = y27.best.length > 0 && y27.caution.length > 0 ? {
    id: "cp-2027",
    heading: "2027년, 두 사람이 같이 보내는 한 해",
    kicker: "약속을 꺼낼 달, 말을 아낄 달",
    blocks: [
      { type: "p", text: `2027년에 두 사람의 기운이 가장 잘 겹치는 달은 ${y27.best[0].label}입니다.${y27BestReason ? ` ${y27BestReason}` : ""}${y27BestNote ? ` ${y27BestNote},` : ""} 미뤄 둔 약속을 꺼내거나 함께 여행을 떠나 보시죠.${y27.best[1] ? ` 그다음으로 좋은 ${y27.best[1].label}도 같은 결이니, 둘 중 편한 쪽을 고르시면 됩니다.` : ""}` },
      { type: "p", text: `말을 아껴야 하는 달은 ${y27.caution[0].label}입니다.${y27CautionReason ? ` ${y27CautionReason}` : ""}${y27CautionNote ? ` ${y27CautionNote},` : ""} 이 달에는 결론을 내리기보다 미루시죠. 중요한 이야기는 다음 달로 넘기면 같은 말이 훨씬 부드럽게 오갑니다.` }
    ]
  } : null;
  const sceneHeading = relation === "lover" ? "연인·썸 — 답장 속도부터 싸우는 방식까지" : relation === "friend" ? "친구 — 말하지 않아도 통하는 사이" : relation === "family" ? "가족 — 가까워서 더 조심스러운 사이" : relation === "work" ? "직장·동료 — 같은 일을 다르게 푸는 두 사람" : "두 사람이 만났을 때 — 속도를 맞추는 법";
  return [
    {
      id: "cp-basic",
      heading: compatSceneHeading(me, partner, r),
      kicker: "처음 끌렸던 이유",
      blocks: [
        { type: "p", text: compatSceneMeetPara(me, partner, partnerName, r) },
        { type: "p", text: compatPersonPara(me, "당신") },
        { type: "p", text: me.dayStem === partner.dayStem ? compatSameStemPara(partner, partnerName) : compatPersonPara(partner, partnerName) },
        { type: "p", text: compatEnergyPara(me, partner, partnerName, r) },
        { type: "p", text: compatFightMendPara(me, partner, relation) }
      ]
    },
    {
      id: "cp-score",
      heading: "궁합 점수",
      kicker: "숫자 뒤에 숨은 네 가지 결",
      blocks: [
        { type: "p", text: band.line },
        { type: "bar", label: "생활 가치관", pct: axis("life").value },
        { type: "bar", label: "속마음 끌림", pct: axis("mind").value },
        { type: "bar", label: "기운 보완", pct: axis("energy").value },
        { type: "bar", label: "갈등 소통", pct: axis("talk").value }
      ]
    },
    {
      id: "cp-scene",
      heading: sceneHeading,
      kicker: "케미, 다툼, 화해 — 실제 장면으로",
      blocks: compatSceneLines(relation, me, partner, r).map((text) => ({ type: "p", text }))
    },
    {
      id: "cp-manual",
      heading: "건드리면 안 되는 버튼과 풀리는 한마디",
      kicker: "왜 그런지, 어떻게 풀리는지",
      blocks: compatManualLines(me, partner, partnerName).map((text) => ({ type: "p", text }))
    },
    {
      id: "cp-temp",
      heading: "두 사람의 온도 — 같은 하루, 다른 속도",
      kicker: "°C 뒤에 숨은 마음의 속도",
      blocks: [
        { type: "p", text: `나는 ${me.ohaeng.temp}°C, ${partnerName}${particle(partnerName, "은", "는")} ${partner.ohaeng.temp}°C. 온도 차이는 ${r.tempGap}도.` },
        { type: "p", text: r.tempGap <= 3 ? "온도가 비슷해서 같은 하루를 보내도 마음이 같은 결로 움직입니다. 한 사람이 지치면 다른 사람도 비슷한 때에 지치니, 서로의 피로를 알아보는 눈이 자연스럽게 생깁니다." : r.tempGap <= 7 ? "온도 차이가 있는 만큼 같은 말을 들어도 느끼는 온도가 다릅니다. 한 사람은 이미 마음이 움직였는데 다른 사람은 아직 정리 중일 수 있으니, 서로에게 시간을 주는 연습이 필요합니다." : "온도 차이가 큰 사이입니다. 다르다는 것을 인정하는 순간부터 이 관계는 편해지고, 인정이 늦어질수록 서운함이 길어집니다." },
        { type: "p", text: compatTempScene(me, partner, r.tempGap) }
      ]
    },
    ...y27Section ? [y27Section] : [],
    {
      id: "cp-guide",
      heading: "오래 가는 비결, 딱 세 가지",
      kicker: "오늘부터 바로 써먹는 방법",
      blocks: [
        {
          type: "li",
          items: [
            r.tempGap > 5 ? "속도가 다른 날에는 결론을 미루는 게 좋겠습니다. 온도가 맞는 날 다시 꺼내면 같은 이야기가 훨씬 쉽게 풀립니다." : "편안함에 기대어 표현을 아끼지 마세요. 익숙함이 무관심으로 바뀌는 순간이 이 관계에서 위험할 수 있습니다.",
            branchRelName(me.dayBranch, partner.dayBranch) === "충" || branchRelName(me.dayBranch, partner.dayBranch) === "형" ? "싸우는 방식을 미리 정해 두는 게 좋겠습니다. 감정이 오른 날에는 결론을 내지 않는다, 그 한 줄이 규칙이면 충분합니다." : "서운한 마음은 그날 안에 말로 꺼내 보세요. 쌓아 두면 다른 모습으로 터집니다.",
            "서로에게 부족한 기운을 채워 주는 일을 하나씩 맡아 보세요. 그 역할 분담이 이 궁합이 오래 가는 실제 방법입니다."
          ]
        }
      ]
    }
  ];
}
const LOVE_MIND = {
  자: { thought: "이 사람이 나를 진짜 아끼는 걸까", action: "상대의 말과 행동을 하나하나 저장해 두고, 필요한 순간에만 챙깁니다", regret: "시험하듯 재는 마음은 상대에게도 전해져 서운함으로 돌아옵니다. 한 번 확인이 끝난 뒤에는 먼저 믿어 주는 쪽이 오래 갑니다." },
  축: { thought: "이 사람과 오래 갈 수 있을까", action: "표현은 느려도 약속을 지키는 쪽으로 움직입니다", regret: "말로 하지 않으면 상대는 혼자 마음을 졸입니다. 마음의 절반은 행동으로, 나머지 절반은 말로 보여 주면 충분합니다." },
  인: { thought: "숨기지 말고 다 보여 주고 싶다", action: "좋아하면 바로 티를 내고 먼저 다가갑니다", regret: "내 열기만큼 상대의 속도가 따라오지 않으면, 다가간 만큼 멀어지는 일이 생깁니다. 속도를 한 번 맞추는 순간 이 사랑은 훨씬 오래갑니다." },
  묘: { thought: "이 사람이 나를 먼저 알아봐 줬으면", action: "먼저 다가가기보다 상대가 오길 기다립니다", regret: "기다리기만 하다 서운함이 쌓이고, 그러다 조용히 멀어집니다. 서운한 것은 마음이 작을 때 꺼내야 서운함이 되기 전에 사라집니다." },
  진: { thought: "이 사람에게 내가 제일이고 싶다", action: "상대를 자랑하고 지켜 주는 쪽으로 마음을 표현합니다", regret: "인정받지 못한다는 느낌이 들면 자존심이 먼저 상하고, 그때 다툼이 시작됩니다. 서운함은 자존심보다 한발 먼저 꺼내는 편이 낫습니다." },
  사: { thought: "말하지 않아도 내 마음을 알아줬으면", action: "시선을 오래 두고, 필요한 순간에만 말을 겁니다", regret: "속으로만 재다가 혼자 결론을 내고 혼자 상처받습니다. 궁금한 것은 한 번은 직접 물어보면 절반이 풀립니다." },
  오: { thought: "지금 이 마음을 바로 전하고 싶다", action: "하루에도 몇 번씩 연락하고, 함께할 일을 먼저 만듭니다", regret: "답장이 늦으면 마음이 식을까 조바심이 나서, 다그치는 말이 먼저 나갑니다. 답장의 속도는 마음의 크기와 다릅니다." },
  미: { thought: "이 사람이 나를 먼저 바라봐 줬으면", action: "상대의 서운한 말까지 기억해 두고, 배려를 먼저 준비합니다", regret: "바라는 마음을 말하지 못해 쌓아 두고, 그러다 한 번에 터집니다. 바람은 작을 때 한 줄로 말해 두면 됩니다." },
  신: { thought: "이 사람이 나를 얼마나 좋아하는지 보고 싶다", action: "상대를 웃게 만들다가도 진지한 순간엔 한 발 물러서서 반응을 봅니다", regret: "밀당이 길어지면 상대가 먼저 지쳐 돌아섭니다. 결정적인 순간에 한 칸 먼저 내어 주는 용기가 이 사랑을 지킵니다." },
  유: { thought: "이 사람이 내 마음에 맞게 다가와 줬으면", action: "상대의 습관과 약속 시간을 기억하고 정성껏 챙깁니다", regret: "기대에 어긋난 서운함이 정확하게 쌓이고, 어느 날 차갑게 식습니다. 실망은 정확할수록 작을 때 풀어야 오래 갑니다." },
  술: { thought: "내 사람이면 끝까지 지키고 싶다", action: "상대를 지키는 일에 먼저 나서고 애정을 아끼지 않습니다", regret: "의심이 생기면 확인부터 해서, 그 말이 추궁처럼 들립니다. 확인하기 전에 믿는 쪽을 한 번 골라 두면 관계가 덜 흔들립니다." },
  해: { thought: "좋은 건 다 해 주고 싶다", action: "아끼지 않고 베풀고, 상대의 부탁을 다 들어줍니다", regret: "다 주기만 하다 보면 나만 소모된 기분이 듭니다. 받는 일도 연습이 필요한데, 그 연습이 이 사랑을 오래 지킵니다." }
};
const LOVE_PACE = {
  자: { fall: "천천히 빠지는 편", fallLine: "먼저 재어 보고 빠지는 타입이라 시작은 느립니다. 대신 한 번 빠지면 마음의 계산이 끝나 있어 흔들림이 적습니다.", cool: "한 번 식으면 빠르게 식는 편", coolLine: "마음속 점수가 기준 아래로 내려가면 미련 없이 정리합니다. 상대는 갑작스럽게 느낍니다. 당신 안에서는 이유가 오래 쌓인 뒤입니다." },
  축: { fall: "아주 천천히 빠지는 편", fallLine: "마음을 여는 데 시간이 오래 걸립니다. 대신 시작하면 계절이 바뀌어도 같은 자리에 있는 사랑을 합니다.", cool: "좀처럼 식지 않는 편", coolLine: "한 번 정한 마음은 쉽게 식지 않습니다. 식는 게 아니라 지치는 겁니다. 상대가 알아채기 전에 혼자 오래 버팁니다." },
  인: { fall: "금사빠", fallLine: "좋아지면 바로 티가 나는 타입. 숨기다 지치느니 먼저 고백하는 쪽이라 시작 속도가 빠릅니다.", cool: "천천히 식는 편", coolLine: "뜨겁게 빠진 만큼 식을 때도 미련이 남습니다. 자존심 상하는 일은 그때그때 풀어 두면 오래갑니다." },
  묘: { fall: "천천히 빠지는 편", fallLine: "상대가 다가와 주길 기다리며 조심스럽게 빠집니다. 시작은 느리지만, 빠진 뒤의 마음은 깊습니다.", cool: "조용히, 그러나 완전히 식는 편", coolLine: "싸우며 식지 않고 조용히 멀어지며 식습니다. 상대가 알아챘을 때는 이미 마음의 정리가 끝난 뒤입니다." },
  진: { fall: "빠르게 빠지는 편", fallLine: "마음에 들면 표현이 커지고 속도가 붙습니다. 상대를 자랑하고 싶어지는 순간이 빠졌다는 신호입니다.", cool: "자존심이 상하면 한 번에 식는 편", coolLine: "무시당했다는 느낌이 결정타입니다. 그 전까지는 뜨겁다가도, 한 번 꺾이면 회복이 오래 걸립니다." },
  사: { fall: "천천히, 깊게 빠지는 편", fallLine: "감정을 드러내지 않으면서 시선이 오래 머뭅니다. 속도는 느려도 깊이는 누구보다 깊습니다.", cool: "천천히 식지만 돌아오지 않는 편", coolLine: "식는 과정도 조용합니다. 문이 닫히기 전에 한 번만 더 말해 두면, 그 말이 오래 남습니다." },
  오: { fall: "금사빠", fallLine: "겉과 속의 온도 차가 작아서, 좋으면 좋은 게 바로 보입니다. 하루에도 몇 번씩 연락하고 싶어지는 게 빠졌다는 증거입니다.", cool: "금사식으로 식을 수 있는 편", coolLine: "반응이 시원찮으면 마음이 먼저 식을까 안달이 나고, 그 조바심이 반복되면 실제로 식습니다. 상대와 속도만 맞추면 오래 뜨겁습니다." },
  미: { fall: "천천히 빠지는 편", fallLine: "정이 먼저 쌓이고 사랑이 뒤따라옵니다. 오래 본 사람에게 어느 날 마음이 열려 있는 걸 발견합니다.", cool: "좀처럼 식지 않는 편", coolLine: "정이 많아서 끝난 마음도 오래 곱씹습니다. 식는 게 느린 만큼 이별 뒤의 회복도 천천히 옵니다." },
  신: { fall: "호기심부터 빠르게 붙는 편", fallLine: "대화가 재미있으면 마음이 빠르게 열립니다. 마음의 마지막 한 칸은 천천히 내어 줍니다.", cool: "지루해지면 빠르게 식는 편", coolLine: "설렘이 재미에서 오는 만큼, 대화가 뻔해지면 식는 속도도 빠릅니다. 새로운 이야기를 함께 만들면 이 사랑이 오래갑니다." },
  유: { fall: "천천히 빠지는 편", fallLine: "상대의 말투와 습관까지 확인한 뒤에 마음을 엽니다. 시작은 느려도, 정한 뒤의 마음은 정갈하고 꾸준합니다.", cool: "기준이 무너지면 단호하게 식는 편", coolLine: "서운함을 정확히 쌓아 둡니다. 기준이 반복해서 어긋나면 어느 날 단호하게 정리합니다." },
  술: { fall: "천천히 빠지는 편", fallLine: "경계심이 있어서 마음을 여는 데 시간이 걸립니다. 대신 한 번 내 사람이 되면 애정을 아끼지 않습니다.", cool: "좀처럼 식지 않는 편", coolLine: "좋아하는 마음은 끝까지 갑니다. 식는 경우는 대개 배신감 때문이고, 그때는 돌아서는 것도 단호합니다." },
  해: { fall: "빠르게 빠지는 편", fallLine: "좋은 사람에게 계산 없이 마음이 열립니다. 다 주고 싶어지는 순간이 빠졌다는 신호입니다.", cool: "천천히 식는 편", coolLine: "미움이 오래가지 않아 다시 따뜻해지는 사람입니다. 받는 연습도 같이 해 두면 마음이 덜 지칩니다." }
};
const LOVE_PULL = {
  자: "머리 회전이 빠르고 생활력이 있는 사람에게 끌립니다. 말보다 행동으로 챙겨 주는 사람 앞에서 마음이 열립니다.",
  축: "한결같고 약속을 지키는 사람에게 끌립니다. 화려한 말보다 매일 같은 자리에 있는 사람이 마음을 움직입니다.",
  인: "당당하고 자기 세계가 분명한 사람에게 끌립니다. 나를 이끌어 줄 수 있는 단단함에서 설렘이 옵니다.",
  묘: "다정하고 내 기분을 먼저 알아봐 주는 사람에게 끌립니다. 목소리가 부드럽고 기다려 줄 줄 아는 사람이 좋습니다.",
  진: "자기 일을 크게 키우는 사람, 나를 자랑스럽게 대해 주는 사람에게 끌립니다. 인정이 확인되는 순간 마음이 확 열립니다.",
  사: "말수가 적어도 눈이 깊은 사람, 알 듯 말 듯한 분위기의 사람에게 끌립니다. 쉽게 다 보여 주지 않는 사람이 더 궁금해집니다.",
  오: "밝고 에너지가 넘치는 사람에게 끌립니다. 함께 있으면 하루가 빨라지는 사람 곁에서 마음이 먼저 움직입니다.",
  미: "내 이야기를 끝까지 들어 주는 사람에게 끌립니다. 사소한 것까지 기억해 주는 다정함에서 마음이 열립니다.",
  신: "말이 잘 통하고 웃을 일이 많은 사람에게 끌립니다. 대화가 지루하지 않은 사람이 오래 마음에 남습니다.",
  유: "자기 관리가 되고 단정한 사람에게 끌립니다. 약속 시간을 지키는 작은 정확함이 신뢰로 쌓입니다.",
  술: "의리 있고 한 번 편들면 끝까지 가는 사람에게 끌립니다. 내 편이 되어 줄 것 같은 눈빛에서 마음이 열립니다.",
  해: "넉넉하고 웃음이 많은 사람에게 끌립니다. 함께 있으면 긴장이 풀리는 여유로운 사람이 좋습니다."
};
const LOVE_COOL = {
  자: ["말과 행동이 다를 때, 한 번 거짓말이 보이면 그 뒤의 말은 전부 점수가 깎입니다.", "내 생활을 통제하려 들 때, 챙김과 간섭은 나에게 완전히 다른 말입니다."],
  축: ["약속을 가볍게 어길 때, 한 번은 참아도 반복되면 마음의 문이 조용히 닫힙니다.", "노력을 당연하게 여길 때, 묵묵히 해 온 일을 몰라주면 서운함이 크게 쌓입니다."],
  인: ["사람들 앞에서 나를 깎아내릴 때, 자존심이 상하는 순간 마음이 빠르게 식습니다.", "내 직진을 답답해하며 비웃을 때, 응원 없는 관계는 오래 못 갑니다."],
  묘: ["목소리를 높여 몰아붙일 때, 다툼의 방식이 거칠면 마음이 먼저 숨어 버립니다.", "내 다정함을 당연하게 받을 때, 알아봐 주지 않는 다정함은 오래가지 못합니다."],
  진: ["나를 대충 대한다는 느낌이 들 때, 제일로 봐 주지 않는 관계에서는 마음이 식습니다.", "내 자랑을 비웃거나 무시할 때, 그 한 번이 오래 남습니다."],
  사: ["내 속을 캐묻고 다그칠 때, 말할 준비가 안 된 마음을 억지로 열면 멀어집니다.", "뒤에서 다른 말을 할 때, 신뢰가 깨지면 다시 쌓는 데 아주 오래 걸립니다."],
  오: ["답장이 느리고 반응이 시원찮을 때, 열기에 찬물을 끼얹는 가장 빠른 방법입니다.", "내 자유를 묶으려 할 때, 답답함이 느껴지면 마음보다 몸이 먼저 멀어집니다."],
  미: ["내 마음을 몰라준 채 자기 이야기만 할 때, 들어 주는 사람도 들어 줄 사람이 필요합니다.", "작은 약속을 잊을 때, 사소한 기억이 나에게는 사랑의 크기입니다."],
  신: ["대화가 지루하고 뻔해질 때, 재미가 사라지면 마음도 같이 식습니다.", "내 농담을 오해해 몰아붙일 때, 가볍게 굴수록 속은 진지하다는 걸 몰라주면 지칩니다."],
  유: ["시간 약속을 반복해서 어길 때, 작은 흐트러짐이 쌓이면 신뢰가 무너집니다.", "내 정성을 대충 넘길 때, 준비한 마음을 몰라주면 서운함이 정확히 쌓입니다."],
  술: ["내 편이 되어야 할 순간에 남의 편을 들 때, 그 한 번이 오래갑니다.", "한 번 한 말을 뒤집을 때, 말의 무게가 가벼운 사람과는 깊어지기 어렵습니다."],
  해: ["계산적으로 굴 때, 주는 마음에 값을 매기는 순간 정이 식습니다.", "내 호의를 이용해 부탁만 늘어날 때, 넉넉함도 지치면 닫힙니다."]
};
const LOVE_TIER_PCT = { open: 92, mixed: 76, link: 70, warm: 64, real: 54, daily: 46, quiet: 40, rival: 34, guard: 30, shake: 24 };
const NEED_WANT = {
  목: {
    want: "함께 자라는 사람입니다. 새로운 일을 시작할 때 옆에서 응원해 주고, 내 계획을 진심으로 들어 주는 사람에게 마음이 열립니다.",
    moment: "같이 배우는 자리, 같이 도전하는 자리에서 설렘이 옵니다. 취미 모임이나 클래스에서 만난 사람이 오래갑니다.",
    caution: "나를 가만히 두는 사람에게는 마음이 잘 열리지 않습니다. 가만히 있는 사랑보다 함께 움직이는 사랑이 맞습니다."
  },
  화: {
    want: "마음을 데워 주는 사람입니다. 말보다 행동으로 챙겨 주고, 내 기분을 먼저 알아봐 주는 사람에게 마음이 열립니다.",
    moment: "따뜻한 밥 한 끼, 먼저 건네는 안부에서 설렘이 옵니다. 거창한 이벤트보다 일상의 다정함이 마음을 움직입니다.",
    caution: "차가운 말투에는 마음이 빨리 식습니다. 다정한 말을 아끼지 않는 사람을 고르면 이 사랑의 절반은 이미 된 셈입니다."
  },
  토: {
    want: "흔들리지 않고 곁을 지키는 사람입니다. 약속을 지키고, 매일 같은 자리에 있는 사람에게 마음이 열립니다.",
    moment: "오래 본 사람에게 어느 날 마음이 열려 있는 걸 발견합니다. 급하게 다가오는 사람보다 천천히 곁에 머무는 사람이 좋습니다.",
    caution: "말만 번지르르한 사람에게는 마음이 가지 않습니다. 행동으로 보여 주는 사람인지부터 보십시오."
  },
  금: {
    want: "말과 약속을 지키는 사람입니다. 시간 약속 하나까지 정확히 지키는 사람에게 마음이 열립니다.",
    moment: "준비한 마음을 알아봐 줄 때 설렘이 옵니다. 작은 정성을 알아보는 사람과 오래갑니다.",
    caution: "대충 넘기는 사람에게는 서운함이 쌓입니다. 내 정성을 가볍게 여기는 사람과는 멀어지는 편이 낫습니다."
  },
  수: {
    want: "편하게 쉬게 해 주는 사람입니다. 말하지 않아도 내 마음을 읽어 주고, 조용히 곁에 있어 주는 사람에게 마음이 열립니다.",
    moment: "아무 말 없이 함께 있는 시간이 편할 때 설렘이 옵니다. 말로 채우려 하지 않는 사람이 좋습니다.",
    caution: "다그치는 사람에게는 마음이 닫힙니다. 속도를 재촉하지 않고 기다려 주는 사람이 오래갑니다."
  }
};
const NEED_MEET = {
  목: { place: "배우는 자리", line: "클래스, 스터디, 취미 모임처럼 함께 뭔가를 시작하는 자리에서 인연이 붙습니다. 같은 목표를 가진 사람과는 첫 대화가 훨씬 빨리 깊어집니다." },
  화: { place: "먹고 웃는 자리", line: "밥자리, 소개팅, 친구 모임처럼 온기가 도는 자리가 잘 맞습니다. 웃음이 한 번 터진 자리에서 다음 약속이 자연스럽게 생깁니다." },
  토: { place: "오래된 인연이 데려오는 자리", line: "새 사람보다 오래된 인연의 소개가 잘 맞습니다. 몇 년 지난 친구가 데려온 사람에게 마음이 오래 머뭅니다." },
  금: { place: "정돈된 자리", line: "약속이 분명한 자리에서 인연이 붙습니다. 시간과 장소가 정해진 모임, 일로 만난 사람처럼 경계가 분명한 자리에서 마음이 놓이죠." },
  수: { place: "조용한 자리", line: "시끄러운 모임보다 조용한 자리에서 인연이 붙습니다. 책방, 산책, 전시처럼 말이 적어도 어색하지 않은 곳에서 대화가 깊어집니다." }
};
const LOVE_BU_STAR = {
  자미: "사람을 끌어안는 중심이 있는 사람이라, 곁에 있으면 내가 어디에 서야 할지 자연스럽게 알게 됩니다. 다만 이 별은 존중을 밥처럼 먹는 자리라, 내 자리를 인정해 주지 않는 사람에게는 마음이 오래 머물지 못합니다.",
  천기: "머리와 계획이 빠른 사람이라, 대화가 막힐 때 길을 먼저 찾아 주는 쪽입니다. 대신 결정을 오래 미루는 자리라, 기다리는 쪽이 지치지 않게 속도를 말해 두는 것이 이 사랑의 숙제입니다.",
  태양: "밝고 당당한 사람이라, 내 존재를 사람들 앞에서 당당히 세워 줍니다. 다만 인정받고 싶은 마음이 큰 자리라, 알아봐 주는 한마디가 이 사랑의 연료가 됩니다.",
  무곡: "말보다 결과로 보여 주는 사람이라, 약속을 조용히 지켜 내는 쪽입니다. 대신 표현이 적어 서운함이 쌓이기 쉬우니, 마음은 말로 확인하는 습관이 필요합니다.",
  천동: "어려운 날에도 웃음을 먼저 찾는 사람이라, 함께 있으면 마음이 가벼워집니다. 다만 편안함에 머무는 것을 좋아하는 자리라, 두 사람이 같이 자라는 목표 하나는 있어야 오래갑니다.",
  염정: "감정의 불꽃이 있는 사람이라, 좋아하는 마음이 뜨겁고 표현도 분명합니다. 다만 불꽃은 세게 탈수록 빨리 꺼지니, 화가 올라온 날의 말은 하루 묵혔다가 건네는 편이 낫습니다.",
  천부: "모으고 지키는 힘이 있는 사람이라, 함께 살수록 살림이 단단해집니다. 다만 안정을 좋아해 변화 앞에서 느려지니, 새로운 일은 한 사람이 밀고 한 사람이 받치는 방식이 잘 맞습니다.",
  태음: "결이 곱고 살뜰한 사람이라, 내 서운함을 말하기 전에 먼저 알아채는 쪽입니다. 다만 감정을 안으로 삭이는 자리라, 괜찮다는 말 뒤에 숨은 마음을 한 번 더 물어봐 주십시오.",
  탐랑: "사람을 밝히고 끌어당기는 사람이라, 함께 있으면 어디서든 분위기가 풀립니다. 다만 하고 싶은 쪽으로 마음이 먼저 달리니, 둘의 시간을 미리 정해 두면 이 사랑이 흔들리지 않습니다.",
  거문: "말과 논리가 분명한 사람이라, 대화로 문제를 풀어 내는 쪽입니다. 다만 따지는 말투가 앞서면 마음이 먼저 닫히니, 다툴 때 말의 온도를 한 단계만 낮추면 같은 말도 다르게 닿습니다.",
  천상: "균형을 잡고 사람 사이를 잇는 사람이라, 두 사람 사이의 서먹함을 부드럽게 정리합니다. 다만 결정을 미루는 자리라, 중요한 선택은 두 사람이 함께 날짜를 정해 두는 편이 좋습니다.",
  천량: "원칙과 책임이 단단한 사람이라, 어려운 일이 와도 자리를 지킵니다. 다만 고집이 세서 한번 닫으면 잘 열리지 않으니, 버티는 대신 말로 푸는 연습이 이 사랑을 오래 갑니다.",
  칠살: "위기에서 강해지는 사람이라, 힘든 날에 더 든든해집니다. 다만 혼자 짊어지는 버릇이 있어 지칠 때를 놓치니, 손을 내미는 일을 서로의 약속으로 만들어 두면 좋습니다.",
  파군: "낡은 것을 바꾸고 새로 시작하는 사람이라, 정체된 자리를 시원하게 뒤집습니다. 다만 관계를 정리하는 속도까지 빠르면 상처가 남으니, 결정 전에 하루만 두고 이야기하는 규칙이 필요합니다."
};
export function secLoveFortune(c, jami) {
  const win = loveMonths(c);
  const stars = bucheoStars(jami);
  const dm = DAY_MASTER[c.dayMaster.ko];
  const db = BRANCHES[c.dayBranch];
  const dh = DAY_HEART_FULL[db];
  const mind = LOVE_MIND[db];
  const pace = LOVE_PACE[db];
  const tone = BRANCH_TONE[db];
  const need = needOf(c);
  const want = NEED_WANT[need.primary];
  const meet = NEED_MEET[need.primary];
  const coolTrigger = LOVE_COOL[db][0].split(",")[0];
  const coolFast = pace.cool.includes("빠르게") || pace.cool.includes("금사식");
  const monthBars = win.months.filter((m) => m.phase !== "past").map((m) => ({
    type: "bar",
    label: m.phase === "now" ? `${m.month}월 · 이번 달` : `${m.month}월`,
    pct: LOVE_TIER_PCT[m.tier] ?? 46,
    note: m.title
  }));
  return [
    {
      id: "lf-mind",
      heading: "연애할 때 내 반응",
      kicker: "생각·행동·후회, 한 장면으로",
      blocks: [
        { type: "oneline", text: `사랑 앞에서는 '${dh.name}', ${dh.animal}의 마음으로 사랑합니다` },
        { type: "p", text: dm.love[0] },
        { type: "p", text: `좋아하는 마음이 자리를 잡으면, 머릿속에는 이런 생각이 먼저 올라옵니다. "${mind.thought}". 그 생각이 행동으로 바뀌면 이렇게 나오죠. ${mind.action}.` },
        { type: "p", text: `한참 뒤에 찾아오는 후회는 이쪽이죠. ${mind.regret}` }
      ]
    },
    {
      id: "lf-pace",
      heading: "사랑의 온도",
      kicker: "금사빠일까, 금사식일까",
      blocks: [
        {
          type: "jami",
          items: [
            { label: "빠지는 속도", value: pace.fall, text: pace.fallLine },
            { label: "식는 속도", value: pace.cool, text: pace.coolLine }
          ]
        },
        { type: "p", text: `정리하면 '${pace.fall}'에 '${pace.cool}'인 사람입니다. 한 사람이 에어컨이자 난로가 되기는 어렵습니다. 내가 언제 데워지고 언제 식는지를 상대가 알면, 이 사랑은 훨씬 덜 다칩니다.` },
        { type: "p", text: "상대가 이 속도를 모르면, 다가오는 쪽은 다가온 대로 서운하고 물러서는 쪽은 물러선 대로 서운합니다. 그래서 이 사랑에서는 마음보다 속도를 먼저 말해 두는 편이 낫습니다." }
      ]
    },
    {
      id: "lf-pull",
      heading: "반복되는 이상형",
      kicker: "반복되는 끌림",
      blocks: [
        { type: "p", text: LOVE_PULL[db] },
        { type: "p", text: dm.love[1] },
        { type: "p", text: `마음의 결은 '${tone.tone}'이죠. ${tone.line}` }
      ]
    },
    {
      id: "lf-want",
      heading: "내 눈에 들어오는 사람",
      kicker: "내가 자꾸 눈이 가는 쪽",
      blocks: [
        { type: "p", text: `당신이 바라는 사람은 ${want.want}` },
        { type: "p", text: want.moment },
        { type: "p", text: want.caution },
        { type: "p", text: `여기에 ${ELEM_PLAIN[need.secondary] ?? "따뜻한 기운"} 하나가 더해지면 이상적입니다. 두 기운을 함께 가진 사람은 드물기 때문에, 첫 번째 기운을 가진 사람을 먼저 보고 두 번째 기운은 함께 만들어 가면 됩니다.` }
      ]
    },
    {
      id: "lf-cool",
      heading: "정 떨어지는 순간",
      kicker: "그 한마디, 그 행동",
      blocks: [
        { type: "li", items: LOVE_COOL[db] },
        { type: "p", text: "마음이 식는 것은 사랑이 부족해서가 아닙니다. 이 두 장면이 '존중받지 못했다'는 신호로 닿기 때문입니다. 반대로 말하면, 이 두 가지만 피해 주는 사람이 당신에게 오래 남는 사람입니다." }
      ]
    },
    {
      id: "lf-fight",
      heading: "서운함을 내려 놓는 방법",
      kicker: "싸운 날의 순서",
      blocks: [
        { type: "p", text: `다툼은 큰 사건에서 시작되지 않습니다. ${coolTrigger} 같은 장면이 하루 이틀 쌓이고, 어느 날 말이 툭 끊기는 쪽이죠. 그래서 서운함은 그날 안에 꺼내는 편이 낫습니다.` },
        { type: "p", text: `내가 흔들리는 지점도 ${coolTrigger}입니다. 그 장면이 반복되면 마음이 먼저 문을 닫습니다. 이때 말로 해명하려 들면 문은 더 굳게 닫히니, 행동이 달라지는지를 먼저 보고 말은 그다음에 꺼내십시오.` },
        {
          type: "p",
          text: coolFast ? "마음이 식는 속도가 빠른 편이라, 미루면 말할 자리 자체가 사라집니다. 서운한 날 밤, 잠들기 전에 한 문장만 보내십시오. 길게 쓰면 그 문장이 또 하나의 싸움이 됩니다." : "마음이 천천히 식는 편이라, 그날 바로 말하지 않아도 됩니다. 다만 쌓아 두면 한 번에 터지니, 일주일에 한 번은 마음을 털어놓는 자리를 미리 정해 두십시오."
        },
        { type: "p", text: "꺼낼 때는 문장을 짧게 줄이는 것이 핵심입니다. '너는 원래 그래'는 사람을 평가하는 말이라 문을 닫고, '어제 그 말이 서운했어'는 행동만 짚는 말이라 문을 엽니다. 같은 서운함도 앞의 문장은 싸움이 되고, 뒤의 문장은 대화가 됩니다." },
        { type: "p", text: "자리도 고르십시오. 사람들 앞에서 꺼낸 서운함은 서운함이 아니라 창피함으로 남습니다. 집에 돌아와 밥을 먹다가, 동네를 한 바퀴 돌면서 꺼내면 같은 말이 훨씬 부드럽게 닿습니다." }
      ]
    },
    {
      id: "lf-when",
      heading: "월별 인연 타이밍",
      kicker: "한눈에 보는 인연 흐름",
      blocks: [
        { type: "p", text: "이번 달부터의 인연 흐름입니다. 막대가 높을수록 새 만남이 생기거나 가까워지는 대화가 늘어나기 쉬운 달입니다." },
        ...monthBars,
        { type: "p", text: win.worst ? `${win.worst.label}은 막대가 낮은 달입니다. 인연이 없는 달이 아니라 마음이 안쪽으로 도는 달이라, 새 만남을 재촉하기보다 있던 관계를 돌보는 편이 낫습니다.` : "막대가 낮은 달은 마음이 안쪽으로 도는 때입니다. 그 달에는 새 만남보다 내 일상부터 정돈해 보십시오." }
      ]
    },
    {
      id: "lf-meet",
      heading: "좋은 인연 만나는 법",
      kicker: "만날 자리, 건넬 말, 고를 때",
      blocks: [
        {
          type: "p",
          text: win.best ? `가장 활짝 열리는 달은 ${win.best.label}입니다. 그 달에는 모임이든 소개든, 사람이 모이는 자리에 한 번은 나가 보십시오. 거창한 자리보다 가벼운 자리에서 인연이 붙습니다.` : "인연이 활짝 열리는 달이 따로 보이지 않는 때에는, 먼저 안부를 전하는 사람이 인연을 만듭니다. 오래 못 본 사람에게 가벼운 안부 한 줄이면 충분합니다."
        },
        {
          type: "p",
          text: pace.fall.includes("빠르게") || pace.fall.includes("금사빠") ? "마음이 빨리 움직이는 편이라, 첫 만남에서 호감이 생기면 다음 약속을 그 자리에서 잡아도 됩니다. 다만 첫날에 마음의 전부를 보여 주면 상대는 다음을 그리지 못합니다. 두 번째 만남은 남겨 두십시오." : "마음이 천천히 열리는 편이라, 첫 만남에서 판단하지 마십시오. 세 번은 만나 봐야 마음이 열리는 편입니다. 가벼운 밥 한 끼부터 시작하면 이 사랑의 속도와 맞습니다."
        },
        { type: "p", text: `${meet.place}가 이 사랑에 맞습니다. ${meet.line}` },
        { type: "p", text: "건넬 첫마디는 '잘 지내?'보다 기억 한 조각이 낫습니다. '지난번에 말한 그 시험, 잘 봤어?'처럼 상대가 했던 말을 하나 붙이면, 그 한 줄이 몇 마디 대화가 됩니다." },
        { type: "p", text: "피해야 할 것은 하나입니다. 외로울 때 아무나 붙잡으면 그 인연도 외로움의 속도로 끝납니다. 마음이 차분한 날 만난 사람이 오래갑니다." },
        { type: "p", text: "만나고 싶은 사람이 있다면 먼저 안부를 전하는 쪽이 되십시오. 기다리는 사랑보다 먼저 건네는 사랑이 더 빨리 옵니다." }
      ]
    },
    {
      id: "lf-bu",
      heading: "자미두수 배우자궁",
      kicker: "자미두수로 읽는 자리",
      blocks: [
        { type: "p", text: "이 배우자 자리는 사주가 아니라 자미두수에서 읽는 자리입니다. 자미두수는 태어난 시간으로 열두 자리를 배치하고, 그 자리에 앉은 별로 사람의 결을 읽는 자미두수입니다." },
        { type: "p", text: "열두 자리 중 배우자 자리는 평생 함께할 사람의 성격과, 내가 어떤 사람을 만나 사랑하게 되는지를 보여 줍니다. 이 자리에 앉은 별이 곧 당신이 만나게 될 사람의 결입니다." },
        jami && stars.length ? { type: "p", text: `당신의 배우자 자리에는 ${stars.join(", ")}${particle(stars[stars.length - 1] ?? "", "이", "가")} 앉아 있죠. 이 자리의 별은 사람의 성격을 말해 주니, 한 별씩 읽어 보십시오.` } : jami ? { type: "p", text: "당신의 배우자 자리에는 큰 별이 앉지 않았습니다. 별이 비었다는 뜻이 아니라, 상대의 성격을 두 사람이 함께 만들어 가는 자리라는 뜻입니다. 그래서 이 사랑은 처음부터 완성된 사람을 찾기보다, 서로의 빈칸을 채워 가는 쪽으로 흘러갑니다." } : { type: "p", text: "태어난 시간을 알면 배우자 자리의 별까지 읽을 수 있습니다. 생년월일을 넣을 때 태어난 시간도 함께 넣으면 이 자리가 열립니다." },
        ...jami && stars.length ? stars.map((n) => ({ type: "p", text: LOVE_BU_STAR[n] ?? "이 별은 말보다 장면으로 드러나는 자리라, 함께 지내는 시간이 늘수록 성격이 또렷해집니다." })) : [],
        { type: "p", text: `이 자리가 말하는 것은 결국 한 가지입니다. ${pace.fall}인 당신의 사랑은 빠르게 타오르는 쪽보다, 내 속도를 알아봐 주는 사람에게 오래 머뭅니다. 별은 그 사람의 성격을 말해 주고, 당신의 사주는 그 사람을 만나는 방식을 말해 줍니다.` },
        { type: "p", text: "내 마음의 결을 아는 사람의 사랑은 오래갑니다. 당신의 속도를 알아주는 사람을 만나면, 서두르지 않아도 사랑은 깊어집니다." }
      ]
    }
  ];
}
const reunionTier = (score) => score >= 66 ? "high" : score >= 52 ? "mid" : "low";
const REUNION_MONTH_TIER_LINE = {
  open: {
    best: "문이 열려 있는 달이니, 미뤄 둔 그 한 줄을 지금 꺼내 보십시오.",
    worst: "문이 열린 달이지만, 이 달의 만남은 약속까지 가지 못하고 대화로 끝나기 쉽습니다. 서두르지 마십시오.",
    now: "이 달이 바로 그 문이죠. 오늘 보낸 짧은 한 줄이 다음 달의 대화로 이어질 수 있습니다."
  },
  mixed: {
    best: "연락은 닿는데 만나면 어긋나기 쉬운 달입니다. 문자로 안부만 나누고 약속은 다음 달로 미루십시오.",
    worst: "닿기는 닿는 달이지만, 만나면 말이 엇갈리기 쉽습니다. 이 달의 약속은 한 번 접어 두십시오.",
    now: "연락이 닿는 때입니다. 만남까지 서두르면 어긋나기 쉬우니, 문자로 안부만 나누는 정도가 좋겠습니다."
  },
  sharp: {
    best: "말이 세지기 쉬운 달입니다. 다시 만나도 대화가 부딪히기 쉬우니, 만남은 다음 달로 미루십시오.",
    worst: "말의 온도가 올라가기 쉬운 달이죠. 길게 쓰거나 따지면 관계가 한 칸 더 멀어집니다.",
    now: "말이 세지는 때입니다. 보내고 싶은 말이 길어질수록 하루 묵혔다가, 한 줄로 줄여 보내십시오."
  },
  shut: {
    best: "문이 닫혀 있는 달입니다. 이 달에 보낸 메시지는 오해로 읽히기 쉬우니, 보내고 싶은 말은 메모장에만 적어 두십시오.",
    worst: "문이 닫힌 달이라, 어떤 말을 골라도 오해로 닿기 쉽죠. 연락은 접어 두고 내 생활부터 세우십시오.",
    now: "문이 닫힌 때입니다. 연락 대신 메모장에 마음을 적어 두면, 다음 달에 보낼 말이 훨씬 짧아집니다."
  },
  wait: {
    best: "조용히 지나가는 달입니다. 연락이 오갈 일이 적으니, 내 생활의 리듬부터 되찾으십시오.",
    worst: "별일 없는 달이라, 큰 결심을 하면 오히려 흔들리기 쉽습니다. 마음을 접는 결정도 다음 달로 미루십시오.",
    now: "조용한 때입니다. 비어 있는 달이 아니라 나를 채우는 달이라, 연락보다 일상의 리듬을 먼저 세우십시오."
  }
};
function reunionActionRule(score, compatOverall) {
  if (score >= 66 && (compatOverall === null || compatOverall >= 70))
    return "contact";
  return "wait";
}
function reunionContactTone(gap) {
  if (gap === null)
    return "짧고 따뜻하게, 근황 한 줄로 시작하십시오. 길게 설명하지 말고, 답이 없어도 두 번 보내지 않는 편이 낫습니다. 짧을수록 마음이 덜 다칩니다.";
  if (gap <= 3)
    return "예전처럼 편하게, 짧은 안부 한 줄이면 충분합니다. '지난번에 말한 그 일은 잘 풀렸어?'처럼 기억 한 조각을 얹으면 대화가 훨씬 자연스럽게 열립니다.";
  if (gap <= 7)
    return "가볍게, 답을 재촉하지 않는 톤으로 건네십시오. '요즘 잘 지내?' 한 줄이면 충분합니다.";
  return "더 짧게, 기대 없이 건네는 안부가 좋습니다. 답이 없어도 두 번 보내지 마십시오. 기대를 내려놓은 안부가 마음을 가장 덜 다치게 합니다.";
}
const REUNION_CHANGE_BY_AXIS = {
  life: { what: "생활 리듬과 약속을 지키는 것", why: "작은 약속부터 지키는 것이 다시 쌓는 신뢰의 첫 단추입니다." },
  mind: { what: "서운한 것을 쌓아 두지 않고 그날 말로 푸는 것", why: "짐작으로 넘기면 오해만 쌓이기 때문입니다." },
  energy: { what: "서로의 빈틈을 채워 주는 역할을 나누는 것", why: "한쪽만 채워 주면 그쪽이 먼저 지치기 때문입니다." },
  talk: { what: "다툴 때 말의 온도를 낮추는 것", why: "감정이 올라온 날의 메시지는 하루 묵혔다가 보내는 편이 낫습니다." }
};
function reunionChangeOne(partner, r, compatAxes) {
  if (partner && compatAxes) {
    const weakest = [...compatAxes].sort((a, b) => a.value - b.value)[0];
    return REUNION_CHANGE_BY_AXIS[weakest.key] ?? REUNION_CHANGE_BY_AXIS.mind;
  }
  if (r.bond <= r.longing - 15)
    return { what: "그리움보다 끈을 먼저 확인하는 것", why: "감정부터 앞세우면 같은 이유로 다시 헤어지기 쉽습니다." };
  if (r.timing <= r.bond - 10 && r.timing <= r.longing - 10)
    return { what: "마음보다 타이밍을 먼저 보는 것", why: "좋을 때보다 두 사람 다 편한 달에 움직이는 편이 오래갑니다." };
  return REUNION_CHANGE_BY_AXIS.mind;
}
function partnerLoveLine(text, name) {
  return text.replace(/당신의/g, `${name}의`).replace(/당신을/g, `${name}${particle(name, "을", "를")}`).replace(/당신은/g, `${name}${particle(name, "은", "는")}`).replace(/당신이/g, `${name}${particle(name, "이", "가")}`).replace(/당신/g, name).replace(/내가 원하는/g, `${name}이 원하는`).replace(/보시는/g, "보는").replace(/보시면/g, "보면").replace(/하시면/g, "하면").replace(/않으시는/g, "않는");
}
export function secReunion(c, jami, partner, partnerName, partnerJami) {
  const r = reunionScore(c, jami, partner, partnerJami);
  const win = reunionMonths(c);
  const nowMonth = win.months.find((m) => m.phase === "now") ?? win.months[0];
  const tier = reunionTier(r.score);
  const name = partner ? partnerName === "상대" || !partnerName ? "그 사람" : partnerName : null;
  const compat = partner ? compatScore(c, partner, jami, partnerJami ?? null) : null;
  const compatOverall = compat ? compat.overall : null;
  const gap = compat ? compat.tempGap : null;
  const action = reunionActionRule(r.score, compatOverall);
  const myLove = SAJU_DAY_MASTER[c.dayMaster.ko];
  const partnerLove = partner ? SAJU_DAY_MASTER[partner.dayMaster.ko] : null;
  const fills = partner ? compatFills(c, partner) : null;
  const shine = partner ? shineMonths(c, partner) : null;
  const shineBest = shine?.best[0] ?? null;
  const whyBlocks = [
    { type: "p", text: `당신의 연애 기질은 이 두 문장으로 정리되죠. ${myLove.love[0]}` },
    { type: "p", text: myLove.love[1] },
    { type: "p", text: "이별은 대개 한 번의 큰 사건이 아니라, 이런 결이 반복되며 쌓인 자리에서 옵니다." }
  ];
  if (partner && partnerLove) {
    const rel = branchRelName(c.dayBranch, partner.dayBranch);
    const relPlain = rel ? REL_KIND_PLAIN[rel] : null;
    const sameMaster = c.dayMaster.ko === partner.dayMaster.ko;
    whyBlocks.push({
      type: "p",
      text: sameMaster ? `그 사람의 연애 기질은 당신과 같은 결이죠. 태어난 날의 기운이 같으니, 위에 적은 방식이 그 사람에게도 그대로 나옵니다.` : `그 사람의 연애 기질부터 보십시오. ${partnerLoveLine(partnerLove.love[0], name ?? "그 사람")}`
    });
    if (!sameMaster) {
      whyBlocks.push({ type: "p", text: partnerLoveLine(partnerLove.love[1], name ?? "그 사람") });
      whyBlocks.push({ type: "p", text: `두 사람의 마음이 붙는 방식은 ${relPlain ? `${relPlain} 편` : "서로 크게 간섭하지 않는 편"}이죠.` });
    }
    whyBlocks.push({
      type: "p",
      text: gap !== null && gap > 7 ? "그런데 두 사람은 식는 속도까지 달라서, 한쪽은 이미 정리했다고 생각했는데 다른 한쪽은 아직 마음이 남아 있는 것처럼 보였을 수 있습니다." : "처음에는 잘 맞았는데, 생활의 속도와 표현 방식이 어긋나면서 조금씩 지쳐 갔을 가능성이 큽니다."
    });
    if (c.dayMaster.ko === partner.dayMaster.ko) {
      whyBlocks.push({
        type: "p",
        text: "두 사람은 같은 기질을 타고났습니다. 그래서 처음에는 서로의 모습에서 '나와 닮았다'는 편안함을 느꼈을 가능성이 크죠. 그런데 같은 기질은 같은 약점도 함께 데려옵니다. 한쪽이 서운해하는 지점에서 다른 한쪽도 똑같이 서운해하고, 한쪽이 참는 방식으로 다른 한쪽도 참다 보니, 누구 하나 먼저 말을 꺼내지 못하고 같은 자리에서 멈춰 서기 쉽습니다. 닮았다는 것은 잘 맞는다는 뜻이기도 하고, 같은 곳에서 함께 부딪힌다는 뜻이기도 하죠. 그래서 이 사이에서는 누가 옳은지 가리기보다, 같은 약점을 안고 있다는 것을 먼저 알아차리는 것이 풀리는 시작입니다."
      });
    }
    if (fills && (fills.toMe.length > 0 || fills.toThem.length > 0)) {
      const fillBits = [];
      if (fills.toMe.length > 0)
        fillBits.push(`당신에게 부족했던 ${compatFillName(fills.toMe)}은 그 사람이 채워 주었습니다`);
      if (fills.toThem.length > 0)
        fillBits.push(`그 사람에게 부족했던 ${compatFillName(fills.toThem)}은 당신이 채워 주었습니다`);
      whyBlocks.push({ type: "p", text: `${fillBits.join(", ")}. 서로의 빈틈을 채워 주던 사이였고, 그래서 더 의지하게 됩니다. 그 의지가 무거워지는 순간, 채워 주던 쪽이 먼저 지치는 구조이기도 합니다.` });
    }
  } else {
    whyBlocks.push({ type: "p", text: `여기에 이별 앞에서 크게 작동하는 한 가지가 더 있죠. ${myLove.shadow} 상대의 기질을 몰라도, 이 문장이 반복된 자리가 헤어짐의 자리였다는 것까지는 읽힙니다.` });
  }
  const themBlocks = [];
  if (partner && compat) {
    const mind = compat.axes.find((a) => a.key === "mind")?.value ?? 62;
    const talk = compat.axes.find((a) => a.key === "talk")?.value ?? 70;
    themBlocks.push({
      type: "p",
      text: mind >= 70 ? `${name}도 당신을 자주 떠올립니다. 미련이 없는 것이 아니라, 그 마음이 먼저 다가올 만큼 또렷하지 않을 뿐입니다. 떠올리는 일과 다가오는 일은 다른 문이죠.` : mind >= 55 ? `${name}의 마음은 아직 정리 중입니다. 당신 생각이 나는 날도 있지만, 그 감정으로 바로 연락하지는 않습니다. 정리 중인 마음은 문을 닫은 것이 아니라, 안에서 잠그고 있는 쪽에 가깝죠.` : `${name}의 마음은 이미 일상으로 돌아간 쪽입니다. 당신을 미워해서가 아니라, 마음을 접고 자기 생활을 다시 세우는 쪽을 택한 것으로 보입니다.`
    });
    themBlocks.push({
      type: "p",
      text: talk < 55 ? "먼저 다가오지 못하는 속사정은 자존심입니다. 말로 풀기보다 침묵으로 버티는 쪽이라, 먼저 연락했다가 거절당할까 봐 겁이 납니다. 자존심을 세우는 것은 마음이 없어서가 아니라, 상처받기 싫다는 뜻이죠." : gap !== null && gap > 7 ? "먼저 다가오지 못하는 속사정은 속도의 차이입니다. 한쪽은 빨리 데워지고 다른 쪽은 천천히 식어서, '지금 다가가면 부담이 될까' 하고 망설입니다." : "먼저 다가오지 못하는 속사정은 타이밍입니다. 마음이 없어서가 아니라, 어떤 말로 시작해야 할지 몰라서 미룹니다. 그래서 짧은 안부 한 줄이 가장 잘 들어가는 문입니다."
    });
    if (fills && fills.toThem.length > 0) {
      themBlocks.push({ type: "p", text: `당신이 채워 주던 ${compatFillName(fills.toThem)}이 지금 ${name}에게 비어 있습니다. 그래서 문득 당신 생각이 나는 날이 있죠. 다만 그 그리움은 연락으로 이어지지 않고, 그 사람의 하루 한쪽에만 남습니다.` });
    }
  } else {
    themBlocks.push({
      type: "p",
      text: tier === "high" ? "그 사람이 당신을 완전히 내려놓았다고 보기는 어렵습니다. 다만 그 마음이 먼저 다가올 만큼 또렷한지는, 지금 남은 온도만으로 단정할 수 없습니다." : tier === "mid" ? "그 사람의 마음은 지금 읽히는 것만으로 단정하기 어렵습니다. 미련과 정리가 반씩 섞여 있는 자리라, 어느 쪽이 앞서는지는 지금 남은 온도만으로 단정하기 어렵습니다." : "그 사람의 마음은 이미 일상으로 돌아간 쪽에 가깝습니다. 다만 그것이 당신을 잊었다는 뜻은 아닙니다. 기억은 남아 있어도, 그 기억이 연락이 되지는 않는 자리입니다."
    });
    themBlocks.push({
      type: "p",
      text: "그 사람을 떠올리는 당신 쪽도 함께 보십시오. 그리움이 클수록 머릿속에는 그 사람의 얼굴보다 마지막 날의 장면이 먼저 떠오릅니다. 지금 궁금한 것이 그 사람의 마음인지, 그날 내가 하지 못한 말인지 한 번 갈라 보면 마음이 조금 가벼워집니다."
    });
    themBlocks.push({
      type: "p",
      text: r.rel ? `당신의 사주에서 그 사람과의 인연이 걸린 자리는 ${REL_KIND_PLAIN[r.rel] ?? "서로 비켜 있는"} 결입니다. ${r.rel === "육합" || r.rel === "삼합" ? "끈이 붙어 있는 편이라 다시 이어질 여지가 남습니다." : r.rel === "충" ? "부딪히는 편이라, 다시 만나도 같은 자리에서 흔들릴 수 있습니다." : "끈이 느슨한 편이라, 이어지려면 새로운 계기가 필요하죠."}` : r.bu ? "당신의 사주에서 그 사람과의 인연이 걸린 자리는 크게 부딪히지도, 붙지도 않는 편입니다. 끈이 약한 것은 아닙니다. 다만 먼저 다가가는 쪽이 있어야 이어집니다." : "태어난 시간을 넣으면 그 사람의 지금 마음을 더 정확히 읽을 수 있습니다."
    });
    themBlocks.push({
      type: "p",
      text: "상대의 생년월일을 넣으면 그 사람의 지금 속마음과 두 사람의 온도 차이까지 함께 읽을 수 있습니다. 같은 사주라도 상대가 누구인지에 따라 문이 열리는 달이 달라집니다."
    });
  }
  const whenBlocks = [];
  const bestLine = win.best ? REUNION_MONTH_TIER_LINE[win.best.tier] : null;
  const worstLine = win.worst ? REUNION_MONTH_TIER_LINE[win.worst.tier] : null;
  const nowLine = REUNION_MONTH_TIER_LINE[nowMonth.tier] ?? null;
  if (win.best) {
    whenBlocks.push({ type: "p", text: `다시 이어지기 쉬운 시기는 ${win.best.label}입니다. ${bestLine?.best ?? "연락이 닿기 쉬운 달입니다."}` });
  } else {
    whenBlocks.push({ type: "p", text: "다시 이어지기 쉬운 달은 아직 또렷하지 않습니다. 이번 달의 흐름부터 보십시오." });
  }
  if (win.worst && win.best && win.worst.label !== win.best.label) {
    whenBlocks.push({ type: "p", text: `반대로 ${win.worst.label}은 피하는 편이 좋습니다. ${worstLine?.worst ?? "조용히 지나가는 달이라, 내 생활부터 챙기는 편이 낫습니다."}` });
  } else if (!win.worst) {
    whenBlocks.push({ type: "p", text: "피해야 할 달은 또렷하지 않습니다. 다만 감정이 올라온 날의 연락은 어느 달이든 하루 미루십시오." });
  }
  if (win.best && nowMonth.label === win.best.label) {
    whenBlocks.push({ type: "p", text: "이번 달이 바로 그 달입니다. 다음 달을 기다리지 않아도 되지만, 보내는 말은 한 줄로 줄이는 편이 좋습니다." });
  } else if (nowMonth.label === win.worst?.label) {
    whenBlocks.push({ type: "p", text: "이번 달은 방금 피하라고 한 그 달입니다. 연락을 참는 것이 이번 달의 몫입니다." });
  } else {
    whenBlocks.push({ type: "p", text: `이번 달(${nowMonth.label})은 ${nowLine?.now ?? "조용히 지나가는 때라, 내 생활부터 챙기는 편이 낫습니다."}` });
  }
  if (shineBest) {
    whenBlocks.push({ type: "p", text: `두 사람의 달로 보면 ${shineBest.label}이 가장 잘 맞습니다. 이 달에는 짧은 안부부터 건네 보십시오.` });
  }
  const actionBlocks = [];
  if (action === "contact") {
    actionBlocks.push({
      type: "p",
      text: `지금 먼저 안부를 건네도 되는 자리입니다. 재회 온도가 받쳐 주고${compatOverall !== null ? compatOverall >= 80 ? ", 두 사람의 합도 좋습니다." : ", 두 사람의 합도 무난한 편입니다." : " 있습니다."} 두 사람 사이의 문이 닫혀 있지 않다는 뜻이죠.`
    });
    if (nowMonth.tier === "sharp" || nowMonth.tier === "shut") {
      actionBlocks.push({ type: "p", text: "다만 이번 달은 기운이 세게 서 있으니, 첫 연락은 인사 한 줄로 끝내고 답을 재촉하지 마십시오." });
    }
    actionBlocks.push({ type: "p", text: `연락한다면 ${reunionContactTone(gap)}` });
    if (win.best)
      actionBlocks.push({ type: "p", text: `더 나은 때를 고르자면 ${win.best.label}입니다. 지금 건네도 되지만, 그 달에는 답이 한결 따뜻하게 돌아옵니다.` });
  } else {
    const reason = r.score < 52 ? "재회 온도가 낮은 자리라, 지금 건네는 안부는 오해로 읽히기 쉽습니다. 기다리는 것은 지는 일이 아니라, 오해를 피하는 방법이죠." : r.score < 66 ? "지금은 정리와 확인이 먼저인 자리라, 서두르면 같은 이유로 다시 멀어집니다." : "두 사람의 합이 아직 무르익지 않은 자리라, 지금 다가가면 부딪히기 쉽습니다.";
    actionBlocks.push({ type: "p", text: `지금은 먼저 움직이지 않고 기다리는 편이 낫습니다. ${reason}` });
    if (win.best)
      actionBlocks.push({ type: "p", text: `기다리는 동안에는 ${win.best.label}을 눈여겨보십시오. 그 사람의 경계심이 풀리기 쉬운 달이라, 그때까지는 내 생활의 리듬부터 되찾으면 됩니다.` });
    if (win.worst)
      actionBlocks.push({ type: "p", text: `${win.worst.label}만은 피하십시오. 그 달에 움직이면 마음만 더 지칩니다.` });
    actionBlocks.push({ type: "p", text: `기다린 뒤에 연락하게 되면 ${reunionContactTone(gap)}` });
  }
  const changeOne = reunionChangeOne(partner ?? null, r, compat ? compat.axes : null);
  const verdict = tier === "high" ? "끈이 살아 있는 것은 사실입니다. 다만 돌아가기 전에, 헤어진 이유가 바뀌었는지부터 확인해야 합니다. 이유가 그대로라면 돌아가도 같은 자리에서 멈춥니다." : tier === "mid" ? "마음이 남은 것과 돌아가야 하는 것은 다릅니다. 지금의 그리움은 그 사람이 아니라 그때의 나를 향한 것일 수 있습니다. 그리움의 방향부터 가려 보십시오." : "사주는 이미 문을 닫은 쪽에 가깝습니다. 억지로 열면 당신만 다칩니다. 닫힌 문 앞에 오래 서 있기보다, 빈자리를 내 생활로 채우는 편이 낫습니다.";
  const closeItems = [
    "연락처를 지우기 전에, 하고 싶은 말을 메모에 한 번 다 써 보십시오. 보내지 않는 것이 목적입니다. 다 쓰고 나면 보내고 싶은 마음이 절반은 가라앉습니다.",
    "그 사람과 겹치는 장소와 시간대를 30일만 피해 보십시오. 마음은 의지보다 환경으로 정리됩니다. 겹치는 자리를 비우는 30일이 마음을 정리하는 가장 빠른 길입니다.",
    action === "contact" && win.best ? `그래도 마음이 남으면, 연락이 닿는 달(${win.best.label})에 짧은 안부 한 번까지만 허용하십시오.` : "새 인연이 들어올 자리는 비워 둬야 채워집니다. 빈자리를 외로움으로 채우지 마십시오."
  ];
  return [
    {
      id: "rj-temp",
      heading: "남아 있는 온도",
      kicker: "그리움·끈·시기, 세 가지 온도",
      blocks: [
        { type: "score", label: "재회 온도", score: r.score, band: r.band.title, note: r.band.line },
        { type: "bar", label: "그리움", pct: r.longing },
        { type: "bar", label: "인연의 끈", pct: r.bond },
        { type: "bar", label: "이어질 시기", pct: r.timing }
      ]
    },
    {
      id: "rj-why",
      heading: "이별이 쌓인 순간",
      kicker: "작은 지침이 쌓인 자리",
      blocks: whyBlocks
    },
    {
      id: "rj-them",
      heading: "그 사람의 지금 속마음",
      kicker: "기억과 자존심 사이",
      blocks: themBlocks
    },
    {
      id: "rj-when",
      heading: "연락 닿는 타이밍",
      kicker: "경계심이 풀리는 흐름",
      blocks: whenBlocks
    },
    {
      id: "rj-action",
      heading: "먼저 연락 vs 기다림",
      kicker: "지금 할 행동, 딱 하나",
      blocks: actionBlocks
    },
    {
      id: "rj-answer",
      heading: "재회 vs 정리의 기준",
      kicker: "다음 선택의 기준",
      blocks: [
        { type: "p", text: verdict },
        { type: "p", text: `다시 만났을 때 같은 이유로 깨지지 않으려면, 꼭 바꿀 한 가지는 ${changeOne.what}입니다. ${changeOne.why}` },
        { type: "li", items: closeItems }
      ]
    }
  ];
}
function wealthStyleLines(c, v) {
  const n = sipsungCountsW(c);
  const keep = (n.정재 ?? 0) * 2 + (n.정인 ?? 0) * 2 + (n.편인 ?? 0) + (n.식신 ?? 0);
  const roll = (n.편재 ?? 0) * 2 + (n.상관 ?? 0) * 2 + v.bi;
  const people = v.bi >= 2 ? "특히 사람과 얽힌 돈에서는 한 발 물러서는 편이 좋아요. 함께 굴리는 돈이나 빌려주는 돈은 마음이 먼저 움직이기 쉬우니까요, 금액의 상한과 돌려받는 날을 숫자로 정해 두는 것만으로도 관계와 돈이 함께 지켜지는 셈이죠." : v.sik >= 2 ? "여기에 만들어서 내놓는 힘이 함께 있으니, 내 결과물에 값을 붙이는 통로 하나를 열어 두면 돈이 들어오는 길도 같이 넓어지는 편이에요. 작은 통로라도 내 손으로 만든 길이 있으면, 흔들리는 달에도 버틸 자리가 생기거든요." : v.inCount >= 2 ? "여기에 배우고 쌓는 힘이 함께 있으니, 공부에 쓴 시간이 그대로 몸값이 되는 길도 함께 열어 두면 좋은 편이에요. 아는 것이 늘어날수록 돈을 다루는 판단도 단단해지거든요." : "여기에 한 가지만 더하면, 돈을 다루는 기준을 종이에 적어 두는 습관이 큰 힘이 되는 편이에요. 기준이 눈에 보이면 흔들리는 날에도 처음 정한 자리로 돌아올 수 있거든요.";
  if (keep - roll >= 2) {
    return [
      "돈을 대하는 결을 보면, 크게 굴려 한 번에 불리는 쪽보다 차곡차곡 지켜 쌓는 쪽에서 마음이 놓이는 사주인 셈이죠. 들어온 돈이 눈에 보이는 자리에 머물러 있을 때 비로소 안심이 되니까요, 현금과 적금, 오래 두는 자산처럼 흔들림이 적은 자리가 이 사주의 속도와 잘 맞는 편이에요. 남들이 빠르게 불리는 소식이 들릴 때 조급해지기 쉽지만, 그 속도를 따라가면 내 호흡이 먼저 흐트러지거든요.",
      "그래서 돈을 불릴 때도 한 번에 크게 거는 방식보다, 매달 정해진 금액이 자동으로 쌓이는 구조가 훨씬 잘 맞는 편이에요. 반대로 손해 보기 쉬운 습관은 분위기에 휩쓸려 잘 모르는 곳에 급히 돈을 넣는 일이죠. 남의 확신에 기대어 결정하면 흔들릴 때 버틸 근거가 없어서, 작은 흔들림에도 마음이 먼저 무너지기 쉬운 편이에요.",
      `${people} 지키는 힘이 단단하면 불리는 속도도 결국 따라오니까요, 오늘 자동이체 금액 하나만 정해 두어도 몇 년 뒤의 통장은 지금과 다른 얼굴을 하고 있을 거예요.`
    ];
  }
  if (roll - keep >= 2) {
    return [
      "돈을 대하는 결을 보면, 가만히 쥐고 있는 쪽보다 흐르게 하면서 불리는 쪽에서 힘이 붙는 사주인 셈이죠. 돈이 한자리에 오래 묶여 있으면 답답함이 먼저 오니까요, 현금 흐름이 도는 자리, 내 손으로 굴리는 투자나 사업처럼 움직임이 있는 쪽이 이 사주의 속도와 잘 맞는 편이에요. 다만 속도가 붙는 만큼 방향을 잃기도 쉬운 결이라, 굴리는 힘과 지키는 선을 함께 쥐는 게 중요하거든요.",
      "그래서 돈을 불릴 때는 내가 잘 아는 분야 안에서 작게 시작해 흐름을 확인하며 키우는 방식이 잘 맞는 편이에요. 반대로 손해 보기 쉬운 습관은 한 번의 성공에 취해 금액을 갑자기 키우는 일이죠. 잘될 때일수록 '여기까지'라는 선을 먼저 정해 두지 않으면, 한 번의 흔들림이 그동안 쌓은 것까지 데려가기 쉬운 편이에요.",
      `${people} 흐르게 하는 힘이 이 사주의 무기니까요, 멈추지 않되 선을 지키는 습관 하나만 붙이면 돈은 흐름을 타고 조금씩 커지는 편이에요. 오늘 굴릴 돈과 지킬 돈의 비율 하나만 정해 두어도, 그 선이 앞으로의 선택을 훨씬 가볍게 만들어 줄 거예요.`
    ];
  }
  return [
    "돈을 대하는 결을 보면, 지키는 쪽과 굴리는 쪽 어느 한쪽으로만 기울지 않은 사주인 셈이죠. 쌓아 두면 안심이 되면서도 가만히 두면 답답함이 오니까요, 이 사주는 두 가지 속도를 함께 쥐고 있는 편이에요. 그래서 남의 방식 하나를 그대로 따라가기보다, 내 안에 두 개의 자리를 나눠 두는 쪽이 훨씬 잘 맞거든요.",
    "실제로는 지킬 돈과 굴릴 돈을 처음부터 나눠 두는 방식이 잘 맞는 편이에요. 생활과 비상금은 흔들림이 적은 자리에 두고, 굴릴 돈은 잃어도 생활이 흔들리지 않는 범위 안에서만 움직이는 것이죠. 반대로 손해 보기 쉬운 습관은 그 경계를 흐리는 일이죠. 굴리던 돈이 흔들릴 때 지킬 돈까지 끌어오면, 마음이 급해져서 판단까지 함께 흔들리기 쉬운 편이에요.",
    `${people} 두 속도를 함께 쥔 사주는 균형만 잡히면 오래 가는 힘이 되니까요, 오늘 두 통장의 역할 하나씩만 정해 두어도 돈의 흐름은 훨씬 또렷해질 거예요.`
  ];
}
export function secWealth(c) {
  const v = wealthVessel(c);
  const win = wealthMonths(c);
  const money = WEALTH_MONEY_LINES[c.dayMaster.ko] ?? [];
  const guide = WEALTH_VESSEL_GUIDE[v.band.title] ?? [];
  return [
    {
      id: "wt-vessel",
      heading: "타고난 재물 그릇",
      kicker: "돈이 머무는 크기와 통로",
      blocks: [
        { type: "score", label: "재물 그릇 점수", score: v.vessel, band: v.band.title, note: VESSEL_LINE_SPEECH[v.band.title] },
        ...guide.map((text) => ({ type: "p", text })),
        { type: "p", text: [WEALTH_GATE_LINES[v.gate], ...money].filter(Boolean).join(" ") }
      ]
    },
    {
      id: "wt-leak",
      heading: "조심할 지출 포인트",
      kicker: "돈이 빠져나가는 자리",
      blocks: [
        { type: "p", text: v.bi >= 2 ? "사람과 얽히는 기운이 강해서, 빌려주는 돈이나 함께 쓰는 돈에서 돈이 새기 쉬운 자리입니다. 그래서 사람과의 돈거래에는 마음으로 정하는 기준보다 숫자로 정하는 기준이 먼저죠. 빌려줄 수 있는 금액의 상한을 미리 정해 두고, 그 선을 넘으면 정중하게 거절하는 연습이 필요합니다. 거절이 관계를 멀어지게 하는 것이 아니라, 돈을 섞지 않는 일이 관계를 오래 가게 합니다." : v.missing >= 2 ? `비어 있는 기운이 ${v.missing}개라 돈이 머무는 자리가 조금 좁은 편입니다. 들어온 돈이 손에 남으려면, 들어오자마자 자동이체로 먼저 떼어 두는 구조가 가장 잘 맞죠. 의지로 남기려 하면 그 달 기분에 따라 흔들리기 쉬우니, 통장을 나누고 날짜를 정해 두십시오. 신경 쓰지 않아도 돈이 쌓입니다.` : "크게 새는 구멍은 없는 편이라, 돈이 빠져나가는 자리는 대부분 기분이 상한 날의 소비에서 생깁니다. 속상한 날일수록 장바구니에 담고 하루를 재운 뒤에 다시 보십시오. 꼭 필요한 것과 그날 감정으로 산 것이 그때 갈리죠." },
        { type: "p", text: c.ohaeng.missing.length ? `조금 약한 기운은 ${c.ohaeng.missing.join("·")}입니다. 이 기운이 약해지는 달에는 마음이 급해지기 쉬우니, 큰 결정은 다음 달로 미루고 그 달에는 작은 정리부터 하는 편이 좋습니다.` : "비어 있는 기운은 없어서 다섯 기운이 고르게 차 있는 편입니다. 그래서 큰 결정을 꼭 미뤄야 할 이유는 적죠. 그래도 감정이 올라온 날의 결정만큼은 하루 미루고 다음 날 다시 보십시오. 하루만 지나면 그 결정이 정말 필요한 것이었는지 마음이 정리됩니다." }
      ]
    },
    {
      id: "wt-habit",
      heading: "재물을 지키는 다섯 습관",
      kicker: "작은 구조가 모여 그릇이 됩니다",
      blocks: [
        {
          type: "li",
          items: [
            "수입이 들어온 날, 저축부터 떼어 두면 남은 돈으로 사는 구조가 자연스럽게 잡힙니다.",
            "사람에게 쓰는 돈은 월 한도를 정해 두십시오. 정이 돈으로 새는 것을 막아 주는 것은 결국 숫자죠.",
            "큰 결정은 기운이 약해지는 달을 비켜 가면 마음이 한결 편합니다.",
            "한 달에 한 번, 통장 잔고를 숫자로 들여다보십시오. 돈이 어디로 가는지가 보이고, 피할수록 커지던 두려움도 줄어듭니다.",
            "버는 통로를 하나 더 만들면 그릇도 같이 커집니다. 이 사주는 통로가 늘 때 힘이 붙는 편이죠."
          ]
        }
      ]
    },
    {
      id: "wt-style",
      heading: "내 사주 맞춤 돈 굴리는 법",
      kicker: "안정형일까, 굴리는 형일까",
      blocks: wealthStyleLines(c, v).map((text) => ({ type: "p", text }))
    },
    {
      id: "wt-tide",
      heading: "앞으로 6개월 재물 흐름",
      kicker: "앞으로의 재물 흐름",
      blocks: monthAppendix(win, { hideSummary: true, shortDateLabels: true, hideSub: true })
    }
  ];
}
const PALACE_LIFE = {
  명궁: "어떤 선택 앞에 서든 이 자리의 결이 기본 방향을 정해 주니, 중심이 단단하면 바깥이 흔들려도 오래 버틸 수 있거든요. 하지만 남의 속도에 맞추다 보면 어느새 내 호흡을 잃어버리기 쉬운 편이에요. 결국 갈림길마다 나를 붙잡아 주는 건 남의 지도가 아니라 내 중심의 결이니까요, 오늘도 내 호흡부터 지키는 게 가장 먼저인 셈이죠.",
  형제궁: "곁에 있는 사람들과 어떻게 지내는지가 여기에 담겨 있다 보니, 믿을 사람을 알아보는 눈이 이 자리에서 자라는 편이죠. 도움을 주고받는 관계일수록 계산보다 약속을 먼저 챙기면 마음이 편해지거든요. 결국 오래 가는 관계는 잘해 주는 횟수가 아니라, 작은 약속을 지키는 꾸준함에서 자라는 셈이죠.",
  부처궁: "어떤 사람에게 마음이 가고 어떤 사람과 오래 가는지를 보여 주는 자리라, 배우자를 고를 때보다 관계를 이어 갈 때 이 자리를 보시면 좋거든요. 서운한 건 쌓기 전에 그날 말로 푸는 게 가장 짧은 요령이죠. 결국 사랑은 큰 사건이 아니라 서운함을 그날 푸는 작은 습관에서 오래 살아남는 편이에요.",
  자녀궁: "가르치고 돌보는 방식이 담긴 자리라, 조급함보다 기다림이 통하는 편이죠. 내 방식대로 재촉하기보다 상대의 속도를 봐 주면 관계가 훨씬 편해지거든요. 결국 가르친다는 건 내 속도를 강요하는 게 아니라, 상대가 자기 속도로 자랄 때까지 곁에 서 있는 일이니까요.",
  재백궁: "버는 방식보다 돈이 머무는 방식이 중요한 자리라, 들어온 돈을 지키는 습관이 이 자리에서 자라는 편이죠. 큰돈보다 새는 돈을 먼저 막는 게 이 자리의 돈 공부거든요. 결국 돈은 버는 순간이 아니라 머무는 습관에서 모이는 셈이죠.",
  질액궁: "지칠 때 어디가 먼저 신호를 보내는지를 보여 주는 자리라, 무리하기 전에 쉬는 연습이 이 자리의 처방이거든요. 잠, 물, 햇빛 세 가지만 챙겨도 반은 해결되는 편이죠. 결국 몸은 참는 만큼 버텨 주는 게 아니라, 돌보는 만큼 다시 힘을 내주는 편이에요.",
  천이궁: "여행, 이사, 새로운 환경에서의 운이 담긴 자리라, 낯선 곳에서 오히려 힘이 나는 사람이 있거든요. 집에만 머물면 답답해질 때, 가벼운 나들이부터 시작해 보는 게 좋은 편이죠. 결국 새로운 공기는 먼 곳에 있는 게 아니라, 오늘 나선 한 걸음 뒤에 있는 셈이죠.",
  노복궁: "동료, 후배, 도움을 주고받는 관계가 담긴 자리라, 혼자 다 하려 하지 말고 손을 빌리는 게 이 자리의 요령이거든요. 고마움은 미루지 말고 그 자리에서 전하면 관계가 오래 가는 편이죠. 결국 혼자 짊어지는 무게는 나누는 순간 절반이 되는 셈이에요.",
  관록궁: "어떤 일에서 인정받고 어떤 자리에서 오래 가는지를 보여 주는 자리라, 자리보다 하는 일이 맞을 때 힘이 나는 편이죠. 이 자리에서는 버티는 것보다 맞는 일을 고르는 게 먼저거든요. 결국 오래 버티는 힘보다 나에게 맞는 일을 고르는 눈이 이 자리를 빛나게 하는 셈이죠.",
  전택궁: "사는 곳, 일하는 자리, 머무는 환경이 담긴 자리라, 공간이 정리되면 마음도 따라 정리되는 편이죠. 방 하나, 책상 하나부터 손대 보는 게 가장 쉬운 시작이거든요. 결국 마음의 정리는 거창한 결심이 아니라 오늘 치운 작은 한 곳에서 시작되는 셈이죠.",
  복덕궁: "무엇을 할 때 진짜로 편해지고 즐거워지는지를 보여 주는 자리라, 남이 보기 좋은 행복보다 내가 느끼는 행복이 먼저거든요. 하루에 한 번, 나를 위한 시간을 일부러 만들어 두면 마음이 다시 채워지는 편이죠. 결국 행복은 남이 정해 주는 크기가 아니라 내가 느끼는 온도에서 자라는 셈이에요.",
  부모궁: "부모님과 윗사람과의 기대와 보살핌, 그리고 거리 두는 법이 담긴 자리라, 효도보다 먼저 내 마음을 돌보는 것도 필요하거든요. 가까운 사이일수록 고마움은 말로 꺼내면 관계가 훨씬 편해지는 편이죠. 결국 가까운 사이일수록 말하지 않으면 모르는 법이라, 고마움 한마디가 거리를 좁히는 가장 짧은 길이거든요."
};
const PALACE_BRIDGE = {
  명궁: "이 별의 결이 삶의 중심에 앉아 있다 보니, 겉모습보다 속마음이 방향을 정하는 경우가 많은 셈이죠.",
  형제궁: "그래서 이 별의 기운은 가까운 사람들과 어떻게 지내는지에서 가장 먼저 드러나는 편이에요.",
  부처궁: "그래서 이 별의 기운은 어떤 사람에게 마음이 가는지에서 가장 먼저 드러나거든요.",
  자녀궁: "그래서 이 별의 기운은 가르치고 돌보는 손길에서 가장 먼저 드러나는 편이죠.",
  재백궁: "그래서 이 별의 기운은 돈을 대하는 습관에서 가장 먼저 드러나는 셈이에요.",
  질액궁: "그래서 이 별의 기운은 지칠 때 몸이 먼저 보내는 신호에서 드러나는 편이에요.",
  천이궁: "그래서 이 별의 기운은 낯선 곳에 나갔을 때 가장 먼저 드러나거든요.",
  노복궁: "그래서 이 별의 기운은 손을 빌리고 나누는 모습에서 가장 먼저 드러나는 편이죠.",
  관록궁: "그래서 이 별의 기운은 일하는 자리에서 가장 먼저 드러나는 셈이에요.",
  전택궁: "그래서 이 별의 기운은 머무는 공간을 대하는 모습에서 드러나는 편이에요.",
  복덕궁: "그래서 이 별의 기운은 진짜로 편해지는 순간에 가장 먼저 드러나거든요.",
  부모궁: "그래서 이 별의 기운은 부모님과 윗사람을 대하는 거리에서 가장 먼저 드러나는 편이죠."
};
const palaceLifeText = (p) => {
  const star = starLineFor(p);
  const bridge = PALACE_BRIDGE[p.name] ?? "그래서 이 별의 기운은 이 자리에서 가장 먼저 드러나거든요.";
  const life = PALACE_LIFE[p.name] ?? "";
  return life ? `${star} ${bridge} ${life}` : star;
};
const STAR_NICK = {
  자미: "리더의 별",
  천기: "계획의 별",
  태양: "밝게 비추는 별",
  무곡: "실행의 별",
  천동: "낙천의 별",
  염정: "매력과 추진력의 별",
  천부: "차곡차곡 모으는 별",
  태음: "섬세한 달빛의 별",
  탐랑: "매력과 끼의 별",
  거문: "말과 논리의 별",
  천상: "균형의 별",
  천량: "원칙의 별",
  칠살: "돌파의 별",
  파군: "새로 시작하는 별",
  문창: "배움의 별",
  문곡: "말과 표현의 별",
  좌보: "옆에서 밀어주는 별",
  우필: "뒤에서 받쳐주는 별"
};
const JU_GLOSS = {
  탐랑: "사람을 끌어당기는 매력과 끼의 기운, 마치 불빛 앞에 모이는 사람들처럼 시선이 먼저 모이는 결",
  거문: "말과 논리로 따져보는 기운, 한마디 한마디를 저울에 올려보는 예리한 결",
  녹존: "재물과 안정을 지켜 주는 기운, 창고에 곡식을 차곡차곡 쌓아 두는 듯한 결",
  문곡: "말과 표현으로 마음을 얻는 기운, 글과 말에 온기를 실어 전하는 결",
  염정: "감정의 불꽃처럼 추진력과 매력이 함께 있는 기운",
  무곡: "말보다 결과로 보여 주는 실행의 기운, 벼를 베듯 일을 끝까지 베어 내는 결",
  파군: "낡은 것을 부수고 새로 시작하는 기운, 오래된 문을 열고 새 바람을 들이는 결",
  화성: "위급할 때 먼저 나서는 불같은 기운",
  천상: "균형을 잡고 사람 사이를 조율하는 기운, 저울추처럼 기울어진 사이를 맞추는 결",
  천량: "스스로 세운 원칙을 지키며 주위를 보호하는 기운, 흔들리지 않는 기둥 같은 결",
  천동: "어려움 속에서도 웃음을 찾는 낙천의 기운, 흐린 날에도 창을 여는 듯한 결",
  문창: "배움과 문서에서 빛나는 기운, 책장 넘기듯 지식이 쌓이는 결",
  천기: "머리가 빠르고 계획을 세우는 지략가의 기운"
};
const PALACE_DEEP = {
  명궁: {
    strength: "중심이 단단한 자리라, 어떤 선택 앞에서도 내 리듬을 먼저 지키는 힘이 있거든요. 흔들릴 때는 남의 말보다 내 기준을 믿는 쪽이 마음이 편해지는 편이에요. 결국 이 자리의 힘은 빠른 결정이 아니라, 내 호흡을 잃지 않는 데서 자라는 셈이죠.",
    caution: "남을 따라가려 하면 중심이 흐려지기 쉬운 편이에요. 잘되는 사람의 방식이 나에게도 맞는다고 단정하는 순간, 내 지도는 남의 지도로 바뀌어 버리거든요.",
    tip: "오늘은 결정을 내리기 전에 '내가 정말 원하는 게 뭐지' 한 문장만 스스로에게 물어보는 게 좋은 시작이거든요. 그 짧은 질문 하나가 남의 속도가 아니라 내 방향으로 다시 서게 해 주는 셈이죠."
  },
  형제궁: {
    strength: "믿을 사람을 알아보는 눈이 있는 자리라, 곁에 있는 사람과 약속을 지키며 오래 가는 관계를 만드는 힘이 있거든요. 결국 좋은 인연은 찾는 게 아니라, 작은 약속을 지키는 자리에서 알아보는 셈이죠.",
    caution: "가까운 사이일수록 계산을 앞세우면 서운함이 쌓이기 쉬운 편이에요. 도움을 주고받을 때 약속보다 계산이 먼저 서면, 가까운 사이일수록 마음의 거리는 더 빨리 벌어지거든요.",
    tip: "오늘은 고마운 사람 한 명에게 짧게 안부 한 줄을 건네 보는 게 좋거든요. 그 짧은 한 줄이 오래된 관계를 다시 따뜻하게 데우는 셈이죠."
  },
  부처궁: {
    strength: "함께하는 사람을 알아보는 눈이 있는 자리라, 관계를 고를 때보다 이어 갈 때 힘이 나는 편이에요. 서운한 것을 그날 푸는 게 잘 맞는데, 결국 오래가는 사랑은 고르는 눈보다 푸는 습관에서 자라는 셈이죠.",
    caution: "서운한 것을 쌓아 두면 어느 날 한 번에 터지기 쉬운 편이에요. 참는 게 배려라고 믿는 순간, 참은 마음은 조용히 멀어지는 쪽으로 기울거든요.",
    tip: "오늘은 가까운 사람에게 기분을 한 문장으로 먼저 말해 보는 게 좋거든요. '지금 내 기분은 이래', 그 한마디가 가장 짧은 화해인 셈이죠."
  },
  자녀궁: {
    strength: "가르치고 돌보는 데 인내심이 있는 자리라, 조급함보다 기다림이 통하는 편이에요. 상대의 속도를 봐 주는 게 잘 맞는데, 결국 가르침은 내 속도를 심는 게 아니라 상대의 속도를 기다리는 일인 셈이죠.",
    caution: "내 방식대로 재촉하면 상대가 움츠러들기 쉬운 편이에요. 가르치는 마음이 앞서면 잔소리가 되기 쉬우니까요, 속도를 맞추는 게 먼저인 셈이죠.",
    tip: "오늘은 아이에게 잔소리보다 칭찬 한 마디를 먼저 건네 보는 게 좋거든요. 그 한 마디가 아이의 하루를 바꾸는 시작이 되는 셈이죠."
  },
  재백궁: {
    strength: "돈이 머무는 방식을 아는 자리라, 큰돈보다 새는 돈을 먼저 막는 눈이 있거든요. 들어온 돈을 지키는 습관이 자라는데, 결국 돈은 버는 재주보다 머무르게 하는 습관에서 모이는 셈이죠.",
    caution: "기분이 상한 날의 소비에서 돈이 새기 쉬운 편이에요. 속상할 때는 장바구니에 담고 하루를 재운 뒤에 다시 보는 게 좋거든요. 결국 하루의 간격이 감정의 소비와 진짜 필요한 소비를 가려 주는 셈이죠.",
    tip: "오늘은 통장 내역을 한 번 훑어보고 이번 달에 쓸 돈만 따로 빼 두는 게 좋거든요. 그 작은 구분 하나가 돈의 흐름을 다시 내 손으로 가져오는 셈이죠."
  },
  질액궁: {
    strength: "몸이 보내는 신호를 알아채는 자리라, 무리하기 전에 쉬는 연습이 몸에 잘 맞는 편이에요. 잠과 물과 햇빛을 챙기면 반은 해결되는데, 결국 몸은 거창한 관리가 아니라 매일의 작은 챙김에 답하는 셈이죠.",
    caution: "바쁘다는 이유로 몸의 신호를 미루면 나중에 크게 돌아오기 쉬운 편이에요. 피곤함을 의지로 넘기는 순간, 몸은 조용히 빚을 적어 두는 셈이거든요.",
    tip: "오늘은 잠들기 한 시간 전에 불을 낮추고 물 한 잔을 챙겨 보는 게 좋거든요. 그 작은 준비 하나가 내일 아침의 몸을 다르게 만드는 셈이죠."
  },
  천이궁: {
    strength: "낯선 곳에서 오히려 힘이 나는 자리라, 여행이나 이사, 새로운 환경에서 기운이 트이는 편이에요. 집에만 머물면 답답해지기 쉬우니까요, 바깥 공기가 이 자리의 기운을 깨우는 셈이죠.",
    caution: "익숙한 자리에만 머물면 기회가 좁아지기 쉬운 편이에요. 새로운 곳이 두렵다고 미루는 순간, 그 자리에 오래 머무르게 되는 셈이거든요.",
    tip: "오늘은 가벼운 나들이부터 시작해 보는 게 좋거든요. 동네 한 바퀴도 바깥 기운을 바꾸는 시작이라, 먼 여행이 아니라 오늘의 한 걸음이 먼저인 셈이죠."
  },
  노복궁: {
    strength: "손을 빌리는 것을 아는 자리라, 혼자 다 하려 하지 않고 도와주는 사람과 고마움을 나누며 오래 가는 편이에요. 결국 혼자 해내는 힘보다 나누며 가는 힘이 더 멀리 가는 셈이죠.",
    caution: "혼자 짊어지면 지치는 것이 쌓이기 쉬운 편이에요. 도와달라는 말을 아끼면 주위 사람도 어떻게 도와야 할지 모르니까요, 도움을 청하는 게 민폐가 아니라 길을 열어 주는 일인 셈이죠.",
    tip: "오늘은 도와준 사람에게 작은 커피 한 잔으로 먼저 고마움을 전해 보는 게 좋거든요. 그 작은 한 잔이 다음 도움을 부르는 씨앗이 되는 셈이죠."
  },
  관록궁: {
    strength: "일에서 인정받는 자리라, 자리보다 하는 일이 맞을 때 힘이 나는 편이에요. 맞는 일을 고르면 오래 가는데, 결국 인정은 버티는 자리에서 오는 게 아니라 맞는 일에서 오는 셈이죠.",
    caution: "버티는 것만으로 일을 끌고 가면 지치기 쉬운 편이에요. 맞지 않는 일에 오래 머물면 실력이 아니라 체력이 먼저 닳는 셈이거든요.",
    tip: "오늘은 일에서 막히는 부분이 있으면 동료에게 '이 부분만 봐 주세요'라고 구체적으로 물어보는 게 좋거든요. 그 구체적인 한마디가 막힌 일을 여는 가장 빠른 열쇠인 셈이죠."
  },
  전택궁: {
    strength: "공간을 정리하면 마음도 따라 정리되는 자리라, 사는 곳과 일하는 자리가 정돈될 때 일도 마음도 잘 풀리는 편이에요. 결국 마음의 정리는 머리에서 시작되는 게 아니라 손끝에서 시작되는 셈이죠.",
    caution: "집안 일을 한 번에 다 하려 하면 시작도 전에 지치기 쉬운 편이에요. 넓게 보지 말고 작은 곳부터 손대는 게 좋거든요. 결국 정리는 큰 결심이 아니라 작은 시작에서 완성되는 셈이죠.",
    tip: "오늘은 현관 하나만 정리하는 식으로 작게 시작해 보는 게 좋거든요. 그 작은 한 곳이 정리된 공간이 마음까지 정리해 주는 셈이죠."
  },
  복덕궁: {
    strength: "내가 느끼는 행복을 아는 자리라, 남이 보기 좋은 행복보다 내가 편해지는 것을 먼저 챙기는 편이에요. 하루에 한 번 나를 위한 시간을 만드는 힘이 있는데, 결국 행복은 남의 기준이 아니라 내 온도에서 자라는 셈이죠.",
    caution: "남의 기준에 맞추려 하면 행복이 멀어지기 쉬운 편이에요. 좋아 보이는 일보다 좋아하는 일을 고르는 게 좋거든요. 결국 남의 행복을 따라가면 내 행복은 자꾸 한 발짝 뒤에 남는 셈이죠.",
    tip: "오늘은 하루 10분이라도 좋아하는 일에 시간을 써 보는 게 좋거든요. 그 10분이 마음을 다시 채우는 시작이라, 거창한 휴식이 아니라 짧은 나만의 시간이 먼저인 셈이죠."
  },
  부모궁: {
    strength: "윗사람과의 거리를 아는 자리라, 기대와 보살핌 사이에서 내 마음을 돌보는 것도 필요한 편이에요. 가까운 사이일수록 고마움을 말로 꺼내는 게 잘 맞는데, 결국 가까운 사이는 말하지 않아도 아는 사이가 아니라 말해야 더 가까워지는 사이인 셈이죠.",
    caution: "서운한 일을 쌓아 두면 전화 한 통이 점점 어려워지기 쉬운 편이에요. 긴 얘기부터 하려 하지 않는 게 좋거든요. 결국 전화는 긴 얘기를 하려고 거는 게 아니라, 짧은 안부로 다시 이어지는 셈이죠.",
    tip: "오늘은 부모님께 전화 한 통으로 '잘 지내?'부터 시작해 보는 게 좋거든요. 긴 얘기는 그다음이라, 짧은 안부 하나가 닫힌 문을 다시 여는 셈이죠."
  }
};
const STAR_LOVE_DEEP = {
  자미: "연애에서는 중심을 잡는 쪽이거든요. 상대가 의지할 수 있는 듬직함이 있지만, 자존심이 상하면 먼저 말을 닫기 쉬우니 서운한 건 그날 풀어 보는 편이 좋죠. 결국 듬직함은 버티는 힘이 아니라, 서운함을 그날 말할 수 있는 용기에서 오래가는 셈이에요.",
  천기: "연애에서는 머리로 먼저 생각하는 쪽이거든요. 상대의 마음을 세심하게 읽지만, 생각이 길어지면 표현이 늦어지기 쉬우니 마음은 짧게라도 말로 전해 보는 게 좋거든요. 결국 상대가 기다리는 건 완벽한 말이 아니라, 지금 이 순간 건네는 짧은 진심인 셈이죠.",
  태양: "연애에서는 밝고 따뜻하게 다가가는 쪽이거든요. 인정받고 싶은 마음이 커서 칭찬 한 마디에 힘이 나지만, 서운할 때는 얼굴에 다 드러나니 그날 풀어 보는 편이 좋죠. 결국 밝은 사람일수록 서운함도 빨리 풀어야 빛이 오래가는 셈이에요.",
  무곡: "연애에서는 말보다 행동으로 보여 주는 쪽이거든요. 챙기는 것으로 마음을 표현하지만, 말로 전하지 않으면 상대가 모를 수 있으니 한 달에 한 번은 말로 전해 보는 게 좋거든요. 결국 행동은 마음의 증거고, 말은 그 증거를 읽어 주는 열쇠인 셈이죠.",
  천동: "연애에서는 편안함이 먼저인 쪽이거든요. 함께 있으면 웃음이 나고 다툼도 오래 가지 않지만, 편한 만큼 서운한 말을 미루기 쉬우니 작을 때 말해 보는 편이 좋죠. 결국 편안함은 서운함을 미루는 핑계가 아니라, 서운함을 쉽게 말할 수 있는 사이에서 자라는 셈이에요.",
  염정: "연애에서는 감정이 깊고 표현이 솔직한 쪽이거든요. 끌림이 강하고 추진력도 있지만, 감정이 올라온 날의 말은 하루 묵혔다가 전하는 쪽이 마음이 편해지는 편이죠. 결국 하루의 간격이 뜨거운 감정을 식히는 게 아니라, 더 정확하게 전하게 해 주는 셈이에요.",
  천부: "연애에서는 안정감을 주는 쪽이거든요. 천천히 쌓아 가는 사랑이 잘 맞고, 한 번 마음이 가면 오래 가지만, 표현이 적어 상대가 불안해할 수 있으니 안부는 자주 전해 보는 편이 좋죠. 결국 오래가는 사랑은 큰 이벤트가 아니라 자주 건네는 안부에서 자라는 셈이에요.",
  태음: "연애에서는 섬세하게 챙기는 쪽이거든요. 상대의 작은 변화까지 알아채지만, 서운한 것을 안으로 삭이기 쉬우니 쌓기 전에 한 문장으로 꺼내 보는 게 좋거든요. 결국 섬세함은 알아채는 눈에서 끝나는 게 아니라, 꺼내 말하는 한 문장에서 완성되는 셈이죠.",
  탐랑: "연애에서는 끌림이 강한 쪽이거든요. 첫 만남부터 마음을 사로잡고 함께 있으면 즐겁지만, 하고 싶은 것에 빠져 상대가 뒷전이 되기 쉬우니 시간을 나눠 보는 편이 좋죠. 결국 끌림은 시작의 불꽃이고, 시간을 나누는 배려가 그 불꽃을 오래 타오르게 하는 셈이에요.",
  거문: "연애에서는 말로 마음을 나누는 쪽이거든요. 솔직한 대화가 잘 맞지만, 따지는 말이 상대에게는 서운하게 들릴 수 있으니 다툴 때는 말의 온도를 낮추는 게 좋거든요. 결국 같은 진실도 어떤 온도로 전하느냐에 따라 상처가 되기도, 이해가 되기도 하는 셈이죠.",
  천상: "연애에서는 균형을 맞추는 쪽이거든요. 서로의 다름을 조율하는 데 능하지만, 결정을 미루면 상대가 답답해할 수 있으니 중요한 말은 내 이름으로 먼저 해 보는 편이 좋죠. 결국 조율은 남의 눈치를 보는 게 아니라, 내 결정을 분명히 하는 데서 시작되는 셈이에요.",
  천량: "연애에서는 책임감 있게 지키는 쪽이거든요. 약속을 소중히 하고 오래 가는 사랑이 잘 맞지만, 고집이 세지면 상대가 숨이 막힐 수 있으니 한 번은 상대 말을 끝까지 들어 보는 게 좋거든요. 결국 지키는 사랑은 내 원칙을 고수하는 게 아니라, 상대의 말까지 들어주는 귀에서 완성되는 셈이죠.",
  칠살: "연애에서는 위기에서 강한 쪽이거든요. 어려울 때 버티는 힘이 있지만, 혼자 짊어지려 하면 외로움이 쌓이기 쉬우니 힘들 때는 상대에게 손을 내밀어 보는 편이 좋죠. 결국 위기에서 강한 사람은 혼자 버티는 사람이 아니라, 손 내미는 법을 아는 사람인 셈이에요.",
  파군: "연애에서는 새로 시작하는 힘이 있는 쪽이거든요. 낡은 방식에 머물지 않고 관계를 새롭게 만들지만, 정리하는 말이 서두르면 상처가 되기 쉬우니 이별의 말만큼은 천천히 하는 쪽이 마음이 편해지는 편이죠. 결국 새로 시작하는 힘은 빨리 정리하는 데서 오는 게 아니라, 천천히 매듭짓는 데서 오는 셈이에요."
};
const STAR_CHILD_DEEP = {
  자미: "자녀와 아랫사람 앞에서는 중심을 잡아 주는 쪽이거든요. 기준을 분명히 세워 주면 아이가 안심하지만, 자존심을 세우면 거리가 생기기 쉬우니 실수에는 부드럽게 대해 보는 편이 좋죠. 결국 아이가 믿는 건 엄격한 기준이 아니라, 실수해도 돌아올 수 있는 자리인 셈이에요.",
  천기: "자녀와 아랫사람 앞에서는 먼저 생각하고 가르치는 쪽이거든요. 이유를 설명해 주면 잘 따르지만, 생각이 길어지면 아이가 지루해할 수 있으니 짧게 정리해 주는 게 좋거든요. 결국 가르침은 긴 설명이 아니라, 아이가 기억할 짧은 한 줄에서 남는 셈이죠.",
  태양: "자녀와 아랫사람 앞에서는 밝게 격려하는 쪽이거든요. 칭찬 한 마디에 아이가 자라고 함께 있으면 분위기가 밝아지지만, 서운한 티를 바로 내면 아이가 눈치를 보기 쉬우니 말의 온도를 낮추는 편이 좋죠. 결국 아이는 칭찬에서 자라고, 어른의 표정에서 위축되는 셈이에요.",
  무곡: "자녀와 아랫사람 앞에서는 행동으로 보여 주는 쪽이거든요. 약속을 지키는 모습이 아이에게 가장 큰 가르침이 되지만, 말로 마음을 전하지 않으면 아이가 차갑게 느낄 수 있으니 하루에 한 번은 다정하게 물어보는 게 좋거든요. 결국 아이가 기억하는 건 말이 아니라, 어른이 매일 보여 준 모습인 셈이죠.",
  천동: "자녀와 아랫사람 앞에서는 편안하게 웃게 하는 쪽이거든요. 함께 있으면 아이가 긴장을 풀고 다툼도 오래 가지 않지만, 편한 만큼 훈육이 흐려지기 쉬우니 정할 것은 분명히 정해 두는 편이 좋죠. 결국 편안함과 기준은 반대가 아니라, 기준이 분명할 때 편안함도 오래가는 셈이에요.",
  염정: "자녀와 아랫사람 앞에서는 감정이 솔직한 쪽이거든요. 아이의 기쁨과 서운함에 같이 반응해 주지만, 감정이 올라온 날의 말은 하루 묵혔다가 전하는 쪽이 마음이 편해지는 편이죠. 결국 아이에게 필요한 건 늘 차분한 어른이 아니라, 감정을 다스리는 법을 보여 주는 어른인 셈이에요.",
  천부: "자녀와 아랫사람 앞에서는 차분히 쌓아 주는 쪽이거든요. 조용히 지켜보며 필요한 것을 챙겨 주지만, 표현이 적어 아이가 사랑을 못 느낄 수 있으니 안부는 자주 전해 보는 편이 좋죠. 결국 아이가 느끼는 사랑은 챙김의 양이 아니라, 자주 들리는 목소리의 온도인 셈이에요.",
  태음: "자녀와 아랫사람 앞에서는 섬세하게 챙기는 쪽이거든요. 아이의 작은 변화까지 알아채지만, 서운한 것을 안으로 삭이면 아이도 눈치를 보기 쉬우니 마음은 짧게라도 꺼내 보는 게 좋거든요. 결국 아이는 어른의 눈치를 읽는 데 능하니까요, 어른이 먼저 마음을 열어야 아이도 마음을 여는 셈이죠.",
  탐랑: "자녀와 아랫사람 앞에서는 즐겁게 끌어당기는 쪽이거든요. 함께 있으면 아이가 신나고 새로운 것을 함께 시도하지만, 재미에 빠지면 약속이 밀리기 쉬우니 시간은 미리 정해 두는 편이 좋죠. 결국 즐거움은 약속을 지키는 테두리 안에서 가장 오래 빛나는 셈이에요.",
  거문: "자녀와 아랫사람 앞에서는 말로 가르치는 쪽이거든요. 이유를 조목조목 설명해 주면 아이가 잘 이해하지만, 따지는 말이 아이에게는 잔소리로 들릴 수 있으니 말은 짧게 전하는 게 좋거든요. 결국 아이가 듣는 건 설명의 길이가 아니라, 그 말에 담긴 어른의 마음인 셈이죠.",
  천상: "자녀와 아랫사람 앞에서는 균형을 맞추는 쪽이거든요. 아이의 말을 끝까지 들어 주고 다툼을 조율하는 데 능하지만, 결정을 미루면 아이가 답답해할 수 있으니 정할 일은 분명히 정해 두는 편이 좋죠. 결국 아이가 바라는 건 무한한 자유가 아니라, 분명한 기준 안에서 마음껏 뛰어노는 일인 셈이에요.",
  천량: "자녀와 아랫사람 앞에서는 원칙을 지키는 쪽이거든요. 약속과 규칙을 소중히 하면 아이가 안심하지만, 고집이 세지면 아이가 숨이 막힐 수 있으니 한 번은 아이 말을 끝까지 들어 보는 게 좋거든요. 결국 원칙은 아이를 가두는 울타리가 아니라, 아이가 안심하고 기댈 수 있는 벽인 셈이죠.",
  칠살: "자녀와 아랫사람 앞에서는 어려울 때 버티는 쪽이거든요. 아이가 힘들 때 기댈 수 있는 힘이 되지만, 혼자 짊어지려 하면 지치기 쉬우니 힘들 때는 다른 어른에게도 손을 내밀어 보는 편이 좋죠. 결국 아이에게 가장 큰 힘이 되는 어른은 혼자 버티는 어른이 아니라, 도움받는 법을 보여 주는 어른인 셈이에요.",
  파군: "자녀와 아랫사람 앞에서는 새롭게 열어 주는 쪽이거든요. 낡은 방식에 머물지 않고 아이에게 새로운 길을 보여 주지만, 바꾸는 말이 서두르면 아이가 흔들릴 수 있으니 변화는 천천히 알려 주는 쪽이 마음이 편해지는 편이죠. 결국 아이에게 새 길은 갑자기 열리는 문이 아니라, 천천히 손잡고 건너는 다리인 셈이에요."
};
const STAR_MONEY_DEEP = {
  자미: "돈은 자리와 책임에서 따라오는 편이죠. 큰 판을 맡을수록 돈의 크기도 커지지만, 자존심이 상하는 돈에는 오래 머물지 않는 게 좋거든요. 결국 돈의 크기는 맡은 판의 크기에서 정해지고, 돈의 결은 그 돈을 대하는 자존심에서 갈리는 셈이에요.",
  천기: "돈은 정보와 계획에서 따라오는 편이죠. 머리를 쓰는 일에서 돈이 되고, 아는 것이 돈이 되지만, 결정을 미루면 기회를 놓치기 쉬우니 작은 돈부터 빠르게 굴려 보는 게 좋거든요. 결국 돈은 아는 사람의 것이 아니라, 알고 나서 움직인 사람의 것이 되는 셈이죠.",
  태양: "돈은 이름과 평판에서 따라오는 편이죠. 밝게 나서는 일에서 돈이 붙고, 인정이 돈이 되지만, 인정을 못 받으면 지치기 쉬우니 과정의 성취도 스스로 챙기는 편이 좋죠. 결국 이름값은 남이 붙여 주는 것이 아니라, 내가 쌓은 하루하루에서 붙는 셈이에요.",
  무곡: "돈은 직접 만든 결과에서 따라오는 편이죠. 말보다 실적이 먼저이고, 일한 만큼 돈이 되지만, 큰 결정은 하루 재워 보면 실수가 줄어드는 편이 좋거든요. 결국 돈은 말한 만큼 오는 게 아니라, 끝낸 만큼 오는 셈이에요.",
  천동: "돈은 편안한 관계에서 따라오는 편이죠. 함께 일하기 좋은 사람으로 돈이 붙지만, 편안함에 머물면 벌이가 늘지 않기 쉬우니 한 걸음 더 나아가 보는 게 좋거든요. 결국 편안함은 돈의 씨앗이지 돈의 열매는 아니니까요, 한 걸음이 열매를 만드는 셈이죠.",
  염정: "돈은 매력과 추진력에서 따라오는 편이죠. 사람을 끌어당기는 일에서 돈이 되지만, 감정 기복이 돈 결정까지 번지면 손해가 되기 쉬우니 감정이 올라온 날은 큰 결제를 미루는 편이 좋죠. 결국 돈은 뜨거운 마음으로 벌고, 차가운 머리로 지키는 셈이에요.",
  천부: "돈은 모으고 관리하는 데서 따라오는 편이죠. 자산을 쌓는 일에서 실력이 드러나고, 돈이 차곡차곡 모이지만, 변화에는 느리니 새로운 기회가 오면 한 번은 들여다보는 게 좋거든요. 결국 돈은 모으는 사람의 것이 아니라, 모으면서도 기회를 놓치지 않는 사람의 것이 되는 셈이죠.",
  태음: "돈은 꼼꼼한 관리에서 따라오는 편이죠. 숫자와 문서를 다루는 일에서 돈이 되고, 새는 돈을 막는 데서 돈이 모이지만, 감정을 안으로 삭이면 지치기 쉬우니 힘든 달은 지출을 줄이는 편이 좋죠. 결국 돈은 버는 기술보다 새는 구멍을 막는 눈에서 모이는 셈이에요.",
  탐랑: "돈은 사람과 만남에서 따라오는 편이죠. 영업이나 만남이 많은 일에서 돈이 되지만, 하고 싶은 것에 빠지면 본업이 밀리기 쉬우니 시간과 돈은 나눠서 쓰는 게 좋거든요. 결국 만남은 돈의 문을 열고, 나눠 쓰는 습관이 그 문을 오래 열어 두는 셈이죠.",
  거문: "돈은 말과 논리에서 따라오는 편이죠. 따져보고 분석하는 일에서 돈이 되지만, 말이 날카로워지면 사람이 떠나기 쉬우니 돈 얘기는 부드럽게 전하는 편이 좋죠. 결국 돈 얘기는 숫자의 문제가 아니라, 사람의 마음을 건드리는 말의 문제인 셈이에요.",
  천상: "돈은 조율과 중재에서 따라오는 편이죠. 사람 사이를 이어 주는 일에서 돈이 되지만, 결정을 남에게 미루면 내 몫이 좁아지기 쉬우니 중요한 돈 결정은 내 이름으로 하는 게 좋거든요. 결국 내 몫은 남이 정해 주는 게 아니라, 내가 내 이름으로 정할 때 지켜지는 셈이에요.",
  천량: "돈은 원칙과 실력에서 따라오는 편이죠. 오래 쌓은 전문성이 돈이 되지만, 고집이 세지면 손해를 감수하기 쉬우니 손해가 보이면 한 번은 멈춰 보는 편이 좋죠. 결국 원칙은 돈을 지키는 방패이지, 손해를 안고 가는 이유가 되면 안 되는 셈이에요.",
  칠살: "돈은 위기를 뚫을 때 따라오는 편이죠. 남이 피하는 어려운 일에서 돈이 되지만, 혼자 짊어지면 몸이 먼저 지치기 쉬우니 큰 돈이 걸린 일에는 손을 빌리는 게 좋거든요. 결국 큰 돈은 혼자 뚫는 사람의 것이 아니라, 함께 뚫고 나눌 줄 아는 사람의 것이 되는 셈이죠.",
  파군: "돈은 새로운 판에서 따라오는 편이죠. 변화를 이끄는 일에서 돈이 되지만, 관계 정리만은 천천히 하는 쪽이 마음이 편해지는 편이 좋거든요. 돈과 사람은 따로 정리하면 덜 다치죠. 결국 새 판에서 번 돈도 오래된 사람과의 신뢰 위에서야 오래 머무는 셈이에요."
};
const STAR_CAREER_DEEP = {
  자미: "일에서는 중심을 잡고 사람을 이끄는 쪽이거든요. 책임이 큰 자리일수록 힘이 나고, 자리와 함께 돈도 따라오지만, 자존심이 상하는 일에는 오래 머물지 않는 편이 좋죠. 결국 이 별의 일은 자리를 차지하는 게 아니라, 그 자리에서 사람을 이끄는 데서 완성되는 셈이에요.",
  천기: "일에서는 계획과 분석이 강한 쪽이거든요. 머리를 쓰는 일에서 실력이 드러나지만, 결정을 미루면 기회를 놓치기 쉬우니 작은 결정부터 빠르게 해 보는 게 좋거든요. 결국 계획은 완벽할 때가 아니라, 실행으로 옮겨질 때 비로소 힘이 되는 셈이죠.",
  태양: "일에서는 밝게 나서서 인정받는 쪽이거든요. 이름이 알려지는 일에서 힘이 나지만, 인정이 늦어지면 지치기 쉬우니 과정의 성취도 스스로 챙기는 편이 좋죠. 결국 인정은 남이 주는 상이 아니라, 내가 매일 쌓은 과정이 스스로에게 주는 증표인 셈이에요.",
  무곡: "일에서는 결과로 증명하는 쪽이거든요. 말보다 실적이 먼저이고, 한 박자 늦추면 실수가 줄어드니 큰 결정은 하루 재워 보는 게 좋거든요. 결국 실적은 말로 설명하는 게 아니라, 하루를 재운 결정에서 빚어지는 셈이죠.",
  천동: "일에서는 편안한 분위기를 만드는 쪽이거든요. 함께 일하기 좋은 사람으로 인정받지만, 편안함에 머물면 성장이 늦어지기 쉬우니 한 걸음 더 나아가 보는 편이 좋죠. 결국 편안함은 일의 토양이지 일의 목적은 아니니까요, 한 걸음이 토양을 열매로 바꾸는 셈이에요.",
  염정: "일에서는 추진력과 매력으로 밀고 나가는 쪽이거든요. 사람을 끌어당기는 일에서 힘이 나지만, 감정 기복이 일에까지 번지면 손해가 되기 쉬우니 감정이 올라온 날은 큰 말을 아끼는 게 좋거든요. 결국 추진력은 감정이 아니라, 감정을 다스린 뒤에 남는 힘에서 나오는 셈이에요.",
  천부: "일에서는 모으고 관리하는 쪽이거든요. 자산을 쌓는 일에서 실력이 드러나지만, 변화에는 느리니 새로운 기회가 오면 한 번은 들여다보는 편이 좋죠. 결국 쌓는 힘은 지키는 힘이고, 들여다보는 호기심은 그 힘을 키우는 문인 셈이에요.",
  태음: "일에서는 섬세하게 정리하고 관리하는 쪽이거든요. 숫자와 문서를 다루는 일에서 힘이 나지만, 감정을 안으로 삭이면 지치기 쉬우니 힘든 날은 일찍 쉬는 게 좋거든요. 결국 섬세함은 끝까지 버티는 데서 오는 게 아니라, 쉴 때를 아는 데서 오래가는 셈이에요.",
  탐랑: "일에서는 사람과 기회를 끌어당기는 쪽이거든요. 영업이나 만남이 많은 일에서 힘이 나지만, 하고 싶은 것에 빠지면 본업이 밀리기 쉬우니 시간을 나눠 보는 편이 좋죠. 결국 기회는 사람을 통해 오고, 본업은 시간을 나눠 지킬 때 단단해지는 셈이에요.",
  거문: "일에서는 말과 논리로 설득하는 쪽이거든요. 따져보고 분석하는 일에서 실력이 드러나지만, 말이 날카로워지면 사람이 떠나기 쉬우니 지적은 부드럽게 전하는 게 좋거든요. 결국 설득은 옳은 말이 아니라, 상대가 받아들일 수 있는 온도의 말에서 이뤄지는 셈이에요.",
  천상: "일에서는 조율과 중재가 강한 쪽이거든요. 사람 사이를 이어 주는 일에서 인정받지만, 결정을 남에게 미루면 내 자리가 좁아지기 쉬우니 중요한 결정은 내 이름으로 하는 편이 좋죠. 결국 조율자는 뒤에 서는 사람이 아니라, 결정을 내 이름으로 내리는 사람인 셈이에요.",
  천량: "일에서는 원칙과 책임으로 버티는 쪽이거든요. 오래 쌓는 전문성에서 힘이 나지만, 고집이 세지면 손해를 감수하기 쉬우니 손해가 보이면 한 번은 멈춰 보는 게 좋거든요. 결국 버티는 힘은 멈출 줄 모르는 고집이 아니라, 멈출 때를 아는 원칙에서 오래가는 셈이에요.",
  칠살: "일에서는 위기에서 돌파하는 쪽이거든요. 남이 피하는 어려운 일에서 실력이 드러나지만, 혼자 짊어지면 몸이 먼저 지치기 쉬우니 손을 빌리는 편이 좋죠. 결국 돌파는 혼자 뚫는 게 아니라, 손을 빌려서 더 멀리 뚫는 일인 셈이에요.",
  파군: "일에서는 낡은 것을 부수고 새로 만드는 쪽이거든요. 변화를 이끄는 일에서 힘이 나지만, 관계 정리만은 천천히 하는 쪽이 마음이 편해지는 편이죠. 결국 새로 만드는 힘은 빨리 부수는 데서 오는 게 아니라, 사람과의 매듭을 천천히 푸는 데서 오래가는 셈이에요."
};
const SAHUA_POINT = {
  록: { label: "록 · 돈이 모이는 자리", plain: "돈이 모이는 힘", line: "이 별이 앉은 자리는 돈이 들어와 머무는 자리거든요. 벌기보다 지키는 습관이 돈을 키우는데, 결국 돈은 들어오는 속도보다 머무는 자리에서 크기가 정해지는 셈이죠." },
  권: { label: "권 · 주도권을 쥐는 자리", plain: "일을 이끌어 가는 힘", line: "이 별이 앉은 자리는 내 말과 결정이 통하는 자리거든요. 책임이 커질수록 이 자리의 힘이 빛나는데, 결국 주도권이란 남을 누르는 자리가 아니라 내 결정에 책임지는 자리에서 자라는 셈이죠." },
  과: { label: "과 · 명예와 평판이 빛나는 자리", plain: "이름이 알려지는 힘", line: "이 별이 앉은 자리는 이름과 평판이 쌓이는 자리거든요. 잘한 일을 알리는 건 부끄러운 일이 아니라, 이 자리의 힘을 키우는 방법이거든요. 결국 이름은 자랑에서 자라는 게 아니라, 잘한 일을 조용히 쌓아 올린 자리에서 빛나는 셈이죠." },
  기: { label: "기 · 조심해서 다룰 자리", plain: "조심하면 약이 되는 힘", line: "이 별이 앉은 자리는 조심할 점이 모이는 자리거든요. 피하는 게 아니라, 알면서 쓰면 오히려 약이 되는 편이죠. 결국 조심한다는 건 겁내는 게 아니라 미리 아는 지혜인 셈이에요." }
};
export function buildJamiBoard(c, jami) {
  if (!jami)
    return null;
  return {
    center: {
      info: `${c.solarYear}년생 · ${c.dii}띠`,
      myeong: `삶의 중심 자리 · ${jami.myeongBranch} 자리`,
      sin: `마음·몸의 자리 · ${jami.sinBranch} 자리`,
      guk: jami.gukName,
      myeongBranch: jami.myeong
    },
    starNicks: { ...STAR_NICK },
    cells: jami.palaces.map((p) => {
      const deep = PALACE_DEEP[p.name] ?? { strength: "", caution: "", tip: "" };
      return {
        branch: p.branch,
        palace: p.name,
        plain: palacePlain(p.name),
        stars: p.empty ? [] : p.main,
        sahua: p.sahua,
        empty: p.empty,
        borrowed: p.borrowed,
        isMyeong: p.isMyeong,
        isSin: p.isSin,
        strength: deep.strength,
        caution: deep.caution,
        tip: deep.tip
      };
    })
  };
}
const SHA_TRAP_CARE = {
  천양: "급한 일이 생기면 정면으로 부딪히는 힘이 강해져서 말이 날카롭게 나갈 때가 있거든요. 그럴 땐 말하기 전에 숨 한 번 고르고, '내일 다시 말할게요'라고 하루 미뤄 두는 게 좋거든요. 결국 하루의 간격이 날카로운 말을 부드러운 말로 바꿔 주는 셈이죠.",
  타라: "일이 자꾸 미뤄지고 막히는 느낌이 들 때는 서두를수록 더 꼬이기 쉬운 편이에요. 큰일을 작은 단위로 쪼개서 하루에 한 가지만 끝내 보는 게 좋거든요. 결국 작은 끝맺음 하나가 막힌 흐름을 다시 흐르게 하는 셈이죠."
};
const PALACE_TRAP_FIX = {
  "삶의 중심 자리": "중요한 결정은 혼자 끙끙대지 말고 믿는 사람 한 명에게 말로 정리해 보는 게 좋거든요. 말로 꺼내는 순간 머릿속의 엉킴이 풀리기 시작하는 셈이죠.",
  "형제·친구 자리": "친구나 형제와 서운한 일이 생기면 카톡으로 길게 쓰지 말고 짧게 만나서 풀어 보는 게 좋거든요. 글로는 커지는 오해도 얼굴을 보면 작아지는 셈이죠.",
  "배우자 자리": "가까운 사람과 다툴 때는 이기는 말보다 '지금 내 기분은 이래' 한 문장이 먼저거든요. 이기는 말은 싸움을 끝내지만, 기분을 전하는 말은 관계를 이어 주는 셈이죠.",
  "자녀 자리": "아이에게 잔소리가 늘면 하루에 칭찬 한 마디를 먼저 건네 보는 게 좋거든요. 칭찬 한 마디가 잔소리 열 마디보다 아이의 귀에 오래 남는 셈이죠.",
  "돈 자리": "지출이 새는 곳은 통장 내역을 한 번 훑어보고 이번 달에 쓸 돈만 따로 빼 두는 게 좋거든요. 쓸 돈을 먼저 정해 두면 새는 돈은 저절로 줄어드는 셈이죠.",
  "건강 자리": "몸이 보내는 신호는 미루지 말고 이번 주에 검진이나 가벼운 운동부터 예약해 두는 게 좋거든요. 예약해 둔 하루가 몸을 돌보는 가장 쉬운 시작인 셈이죠.",
  "바깥 활동 자리": "밖에 나갈 일이 많으면 하루는 비워 두는 날을 만들어 에너지를 아껴 두는 게 좋거든요. 비워 둔 하루가 다음 나들이를 더 가볍게 만드는 셈이죠.",
  "도와주는 사람 자리": "도와주는 사람에게 고맙다는 말을 미루지 말고 작은 선물이나 커피 한 잔으로 먼저 표현해 보는 게 좋거든요. 고마움은 미룰수록 무거워지고, 바로 전할수록 가벼워지는 셈이죠.",
  "일 자리": "일에서 막히면 혼자 붙잡지 말고 동료나 상사에게 '이 부분만 봐 주세요'라고 구체적으로 물어보는 게 좋거든요. 구체적인 질문 하나가 막힌 일의 실마리를 풀어 주는 셈이죠.",
  "집 자리": "집안 일이 쌓이면 한 번에 다 하려 하지 말고 오늘은 현관 하나만 정리하는 식으로 작게 시작해 보는 게 좋거든요. 작은 한 곳이 정리되면 다음 한 곳은 훨씬 가벼워지는 셈이죠.",
  "마음·행복 자리": "마음이 답답하면 하루 10분이라도 좋아하는 일에 시간을 써 보는 게 좋거든요. 그 10분이 마음을 다시 채우는 시작이라, 답답함은 큰 휴식이 아니라 짧은 좋아하는 시간에서 풀리는 셈이죠.",
  "부모 자리": "부모님과 서운한 일이 있으면 긴 얘기는 그다음으로 미루고 전화 한 통으로 '잘 지내?'부터 시작해 보는 게 좋거든요. 짧은 안부 하나가 굳은 마음을 먼저 풀어 주는 셈이죠."
};
function trapText(palace, star) {
  const care = SHA_TRAP_CARE[star] ?? "막히는 느낌이 들 때는 서두르지 말고, 하루에 한 가지만 끝내 보시면 좋습니다.";
  const fix = PALACE_TRAP_FIX[palace] ?? "";
  return `${care}${fix ? ` ${fix}` : ""}`;
}
const mindBodyText = (jami) => {
  const mGloss = JU_GLOSS[jami.myeongju] ?? STAR_NICK[jami.myeongju] ?? jami.myeongju;
  const sGloss = JU_GLOSS[jami.sinju] ?? STAR_NICK[jami.sinju] ?? jami.sinju;
  return `삶을 이끄는 별은 ${jami.myeongju} — ${mGloss}이고, 몸과 마음을 받쳐 주는 별은 ${jami.sinju} — ${sGloss}입니다. 이 두 기운이 함께 움직이다 보니 겉으로는 멀쩡해 보여도 속으로 긴장을 오래 안고 가기 쉬운 편이죠. 하지만 긴장을 오래 안고 가는 사람일수록 몸은 먼저 신호를 보내니까요, 바쁠수록 잠과 식사부터 챙기는 게 이 두 별을 오래 쓰는 법이거든요. 결국 마음이 이끄는 방향으로 몸이 따라가려면, 몸부터 먼저 돌봐 주는 게 순서인 셈이죠.`;
};
export function secJamiDeep(c, jami) {
  if (!jami) {
    return [
      {
        id: "jm-time",
        heading: "태어난 시간이 필요합니다",
        kicker: "자미두수는 시간으로 읽습니다",
        blocks: [
          { type: "p", text: "자미두수는 태어난 시간이 있어야 열두 자리를 정확히 배치하는 셈이죠. 시간이 비어 있으면 열두 자리의 지도가 어긋나기 쉬우니까요, 생년월일 입력에서 태어난 시간을 넣어 주시면 좋거든요." },
          { type: "p", text: "태어난 시간을 모르면 일부 풀이가 달라질 수 있거든요. 시간을 알면 열두 자리가 정확히 배치되니까요, 아는 시간이라도 넣어 두는 게 이 심층 풀이를 여는 첫걸음인 셈이죠." }
        ]
      }
    ];
  }
  const luckyItems = jami.palaces.filter((p) => p.lucky.length > 0).map((p) => {
    const frags = p.lucky.map((n) => LUCKY_STAR_PLAIN[n] ?? "").filter(Boolean);
    const text = frags.length === 1 ? `${frags[0]}이 들어와 있습니다.` : frags.length > 1 ? `${frags.slice(0, -1).join(", ")}과 ${frags[frags.length - 1]}이 들어와 있습니다.` : "";
    return { label: palacePlain(p.name), value: "", text };
  });
  const trapItems = jami.palaces.filter((p) => p.sha.length > 0).map((p) => ({ label: palacePlain(p.name), value: p.sha.join(" · "), text: trapText(palacePlain(p.name), p.sha[0]) }));
  const janyeo = jami.palaces.find((p) => p.name === "자녀궁") ?? jami.bucheoPalace;
  const sahuaItems = ["록", "권", "과", "기"].map((t) => {
    const p = jami.palaces.find((pp) => pp.sahua.some((s) => s.type === t));
    const hit = p?.sahua.find((s) => s.type === t);
    if (!p || !hit)
      return null;
    const point = SAHUA_POINT[t];
    return { label: point.label, value: `${palacePlain(p.name)} · ${hit.star}(${STAR_NICK[hit.star] ?? hit.star})`, text: point.line };
  }).filter((v) => v !== null);
  const deepStars = (p) => p.empty ? p.borrowed : p.main;
  const deepText = (p, table) => {
    const stars = deepStars(p);
    const body = stars.map((s) => table[s] ?? "").filter(Boolean).join(" ");
    const prefix = p.empty ? "이 자리에는 주성이 없어 맞은편 자리의 별을 빌려 읽는 자리거든요. " : "";
    return `${prefix}${body}`;
  };
  const starLabel = (p) => {
    const stars = deepStars(p);
    return stars.length ? stars.map((s) => `${s}(${STAR_NICK[s] ?? s})`).join(" · ") : "비어 있는 자리";
  };
  const { cur, next, started } = currentDaewoon(c);
  const farm = DAEWOON_FARM[cur.sipsung] ?? DAEWOON_FARM["비견"];
  const curTiming = DAEWOON_TIMING[cur.sipsung] ?? DAEWOON_TIMING["비견"];
  const timelineIntro = started ? `지금은 ${cur.fromAge}–${cur.toAge}세의 10년을 지나고 있습니다. 이 10년의 결은 ${farm.farm}이고, 거두는 것은 ${farm.harvest}인 셈이죠. 현실에서는 ${curTiming.map}인데, ${next ? `다음 변곡점은 ${next.fromAge}세(${next.fromYear}년)가 되는 해거든요. 그 해가 오기 전에 지금 이 10년의 결을 먼저 깊게 다져 두는 편이 마음을 편하게 하는 셈이죠.` : "이제 대운이 바뀌는 해는 없어서, 앞으로의 10년은 지금까지 쌓은 힘을 거두는 시간이거든요. 새로 벌이기보다 잘 가꾸는 데 쓰는 게 이 시기의 결에 맞는 셈이죠."}` : `첫 대운은 ${cur.fromAge}세(${cur.fromYear}년)에 시작됩니다. 그 10년의 결은 ${farm.farm}이고, 거두는 것은 ${farm.harvest}인 셈이죠. 현실에서는 ${curTiming.map}인 10년이거든요. 아직 오지 않은 10년이라 서두를 건 없고, 그 결이 어떤 씨앗인지 미리 알아두는 것만으로도 시작은 훨씬 가벼워지는 편이에요.`;
  const timelineItems = c.daewoon.list.map((p) => {
    const f = DAEWOON_FARM[p.sipsung] ?? DAEWOON_FARM["비견"];
    const t = DAEWOON_TIMING[p.sipsung] ?? DAEWOON_TIMING["비견"];
    const isNow = started && p.fromAge === cur.fromAge;
    return {
      label: isNow ? `${p.fromAge}–${p.toAge}세 · 지금` : `${p.fromAge}–${p.toAge}세`,
      value: f.farm,
      text: `거두는 것은 ${f.harvest}이고, ${t.map}인 셈이죠.`
    };
  });
  return [
    {
      id: "jm-myeong",
      heading: "삶의 중심 자리 · 마음의 자리",
      kicker: "삶의 기본 설계도",
      blocks: [
        { type: "jami", items: [{ label: "삶의 중심 자리", value: `${jami.myeongGanji} · ${jami.gukName}`, text: palaceLifeText(jami.myeongPalace) }, { label: "마음·몸의 자리", value: `${jami.sinBranch} 자리`, text: mindBodyText(jami) }] }
      ]
    },
    {
      id: "jm-sahua",
      heading: "핵심 4대 포인트",
      kicker: "돈 · 주도권 · 평판 · 조심할 점",
      blocks: sahuaItems.length ? [
        { type: "jami", items: sahuaItems },
        { type: "p", text: "네 가지 힘이 모이는 자리가 다르다고 해서 어느 하나가 비어 있는 건 아니거든요. 각 자리의 별을 알면 어디에 힘을 실어야 할지 보이니까요, 이 네 자리를 따로 떼어 보지 말고 함께 놓고 읽는 게 이 명반을 읽는 가장 짧은 길이거든요." }
      ] : [{ type: "p", text: "두드러지는 네 가지 힘의 자리는 또렷하지 않습니다. 어느 한쪽으로 치우치지 않고 고르게 흘러가는 명반이라, 이 네 자리를 따로 찾을 게 아니라 전체의 균형에서 읽는 편이 맞는 셈이죠." }]
    },
    {
      id: "jm-love",
      heading: "배우자 자리 · 자녀 자리 — 사랑과 인연",
      kicker: "연애와 결혼에서 드러나는 모습",
      blocks: [
        {
          type: "jami",
          items: [
            { label: "배우자 자리", value: `${BRANCHES[jami.bucheoPalace.branch]} 자리 · ${starLabel(jami.bucheoPalace)}`, text: deepText(jami.bucheoPalace, STAR_LOVE_DEEP) },
            { label: "자녀 자리", value: `${BRANCHES[janyeo.branch]} 자리 · ${starLabel(janyeo)}`, text: deepText(janyeo, STAR_CHILD_DEEP) }
          ]
        }
      ]
    },
    {
      id: "jm-money",
      heading: "돈 자리 · 일 자리 — 돈과 일",
      kicker: "재물과 직업에서 드러나는 모습",
      blocks: [
        {
          type: "jami",
          items: [
            { label: "돈 자리", value: `${BRANCHES[jami.jaebaekPalace.branch]} 자리 · ${starLabel(jami.jaebaekPalace)}`, text: deepText(jami.jaebaekPalace, STAR_MONEY_DEEP) },
            { label: "일 자리", value: `${BRANCHES[jami.gwanrokPalace.branch]} 자리 · ${starLabel(jami.gwanrokPalace)}`, text: deepText(jami.gwanrokPalace, STAR_CAREER_DEEP) }
          ]
        }
      ]
    },
    {
      id: "jm-daewoon",
      heading: "10년 대한 타임라인",
      kicker: "지금 10년과 다음 변곡점",
      blocks: [{ type: "p", text: timelineIntro }, { type: "jami", items: timelineItems }]
    },
    {
      id: "jm-lucky",
      heading: "도와주는 별 지도",
      kicker: "도와주는 별들",
      blocks: luckyItems.length ? [{ type: "jami", items: luckyItems }] : [{ type: "p", text: "두드러지는 도와주는 별은 없습니다. 별의 도움보다 자기 힘으로 가는 사주라, 곁의 손을 기다리기보다 내 걸음으로 가는 게 이 명반의 결인 셈이죠." }]
    },
    {
      id: "jm-trap",
      heading: "함정과 처방",
      kicker: "조심해서 쓸 자리",
      blocks: trapItems.length ? [{ type: "jami", items: trapItems }, { type: "p", text: "조심할 별이 있는 자리는 피하는 게 아니라 알면서 쓰는 게 처방이거든요. 결국 함정이란 모르고 빠지는 구멍이지, 알고 건너는 다리가 아니니까요." }] : [{ type: "p", text: "두드러지는 조심할 별은 없습니다. 흐름이 고른 편이라 방심이 유일한 함정인데, 결국 고른 흐름일수록 작은 방심이 크게 번지기 쉬우니까요, 오늘의 작은 챙김이 내일의 큰 무탈을 만드는 셈이죠." }]
    }
  ];
}
const CAREER_STAR_LINE = {
  자미: "자미는 사람을 이끄는 자리의 별입니다. 책임이 큰 자리에서 힘이 나고, 그 자리에서 사람을 아우를 때 값이 올라가죠.",
  천기: "천기는 계획과 분석의 별입니다. 머리를 쓰는 일에서 실력이 드러나니, 결정을 미루지 말고 작은 일부터 빨리 끝내십시오.",
  태양: "태양은 밝게 드러나는 별입니다. 이름이 알려지는 일에서 힘이 나지만, 인정이 늦으면 마음이 먼저 지치죠.",
  무곡: "무곡은 결과로 증명하는 별입니다. 말보다 실적으로 보여 주는 자리에서 단단해지죠.",
  천동: "천동은 분위기를 편하게 만드는 별입니다. 함께 일하기 좋은 사람으로 인정받는 자리죠.",
  염정: "염정은 추진력과 매력의 별입니다. 사람을 끌어당기는 일에서 힘이 나지만, 감정이 올라온 날의 결정은 하루 묵히십시오.",
  천부: "천부는 모으고 관리하는 별입니다. 자산을 쌓는 일에서 실력이 드러나죠.",
  태음: "태음은 섬세하게 정리하는 별입니다. 숫자와 문서를 다루는 자리에서 힘이 나죠.",
  탐랑: "탐랑은 사람과 기회를 끌어당기는 별입니다. 영업과 만남이 많은 일에서 힘이 나죠.",
  거문: "거문은 말과 논리의 별입니다. 따져보고 분석하는 일에서 실력이 드러나니, 지적은 부드럽게 전하십시오.",
  천상: "천상은 조율과 중재의 별입니다. 사람 사이를 잇는 일에서 인정받죠.",
  천량: "천량은 원칙과 책임의 별입니다. 오래 쌓은 전문성이 힘이 되는 자리죠.",
  칠살: "칠살은 위기에서 돌파하는 별입니다. 남이 피하는 어려운 일에서 실력이 드러나죠.",
  파군: "파군은 낡은 것을 부수고 새로 만드는 별입니다. 변화를 이끄는 일에서 힘이 나죠.",
  문창: "문창은 배움과 문서의 별입니다. 자격과 기록이 몸값이 되는 자리죠.",
  문곡: "문곡은 말과 표현의 별입니다. 설득과 안내가 필요한 자리에서 빛나죠.",
  좌보: "좌보는 옆에서 밀어주는 별입니다. 좋은 사람을 만나면 그 힘이 배로 커지죠.",
  우필: "우필은 뒤에서 받쳐주는 별입니다. 묵묵히 맡은 일을 해내는 자리에서 인정받죠."
};
function jobPalaceLine(stars) {
  if (!stars.length) {
    return "일 자리인 관록 자리는 비어 있습니다. 별이 없는 자리는 비켜 가는 자리가 아니라, 내가 채워 가는 자리죠. 남의 기준보다 내가 세운 기준이 먼저이고, 하는 일에 이름을 분명히 붙여 두면 그 이름이 곧 자리가 됩니다.";
  }
  const intro = `일 자리인 관록 자리에는 ${stars.join("·")}의 별이 앉아 있습니다. `;
  const body = stars.map((n) => CAREER_STAR_LINE[n] ?? "").filter(Boolean).join(" ");
  const close = stars.length > 1 ? " 여러 별이 함께 앉은 자리라, 한 가지 일에만 기대지 말고 두 결을 번갈아 쓰십시오." : "";
  return `${intro}${body}${close}`;
}
const CAREER_GRAIN_MAIN = {
  관성: "이 사주에서 가장 힘이 실린 곳은 자리와 책임입니다. 규칙이 있는 판에서 오래 버티는 힘이 있어서, 회사라면 맡은 일이 분명할수록 실력이 드러나죠. 내 일을 하는 사람이라면 자격과 평판이 곧 신용이 됩니다.",
  식상: "이 사주에서 가장 힘이 실린 곳은 만들어서 내놓는 결입니다. 손으로 결과를 남기는 일에서 실력이 드러나서, 회사라면 실무와 기획, 내 일을 한다면 상품과 콘텐츠에서 값이 붙죠.",
  인성: "이 사주에서 가장 힘이 실린 곳은 배우고 정리하는 결입니다. 파고들어 아는 것이 깊어지는 자리라서, 회사라면 기획과 문서, 내 일을 한다면 자문과 강의에서 힘이 나죠.",
  재성: "이 사주에서 가장 힘이 실린 곳은 사고파는 자리입니다. 숫자를 읽는 눈이 있어서, 회사라면 영업과 구매, 내 일을 한다면 단가와 거래처에서 실력이 드러나죠.",
  비겁: "이 사주에서 가장 힘이 실린 곳은 내 이름으로 서는 결입니다. 남이 만든 판에 얹혀 있으면 힘이 죽어서, 회사라면 내 성과를 내 이름으로 남길 때, 내 일을 한다면 간판을 세울 때 살아납니다."
};
const CAREER_GRAIN_SUB = {
  관성: "여기에 자리와 책임의 결이 더해지면, 조직 안에서 오래 버티는 힘이 다른 사람의 신뢰로 바뀌죠.",
  식상: "여기에 만드는 결이 더해지면, 결과물이 눈에 보이는 일마다 내 이름이 붙죠.",
  인성: "여기에 배움의 결이 더해지면, 아는 것이 정리되어 사람에게 건네지는 순간 몸값이 되죠.",
  재성: "여기에 사고파는 결이 더해지면, 사람과 돈이 오가는 현장에서 계산이 빨라지죠.",
  비겁: "여기에 내 이름의 결이 더해지면, 남의 판에서도 내 몫을 분명히 만드는 힘이 생기죠."
};
function careerVesselText(ci) {
  const grain = [
    ["관성", ci.gwan],
    ["식상", ci.sik],
    ["인성", ci.inCount],
    ["재성", ci.jae],
    ["비겁", ci.bi]
  ].sort((a, b) => b[1] - a[1]);
  const main = grain[0];
  const second = grain[1];
  if (main[1] <= 0) {
    return "이 사주는 다섯 결이 고르게 흩어져 있습니다. 한 곳에 힘이 몰리지 않아서, 하는 일의 종류를 가리지 않고 두루 적응하는 편이죠. 대신 한 우물을 깊게 파는 쪽을 일부러 골라야 값이 붙습니다.";
  }
  return `${CAREER_GRAIN_MAIN[main[0]]}${second[1] > 0 ? ` ${CAREER_GRAIN_SUB[second[0]]}` : ""}`;
}
const CAREER_GATE_BIZ = {
  관성: "내 일을 한다면 규칙이 분명한 시장에서 힘이 납니다. 자격이나 인증이 필요한 업종처럼 기준이 또렷한 판이 맞죠.",
  식상: "내 일을 한다면 만든 것을 그대로 파는 구조가 맞습니다. 상품과 콘텐츠, 클래스처럼 결과물이 바로 보이는 쪽이죠.",
  인성: "내 일을 한다면 자문과 강의, 자료처럼 아는 것을 파는 구조가 맞습니다. 배운 것이 그대로 상품이 되죠.",
  재성: "내 일을 한다면 단가와 회전이 분명한 장사가 맞습니다. 작게 사서 잘 파는 감각이 곧 실력이죠.",
  비겁: "내 일을 한다면 처음부터 혼자 시작하는 쪽이 맞습니다. 동업은 몫이 흐려지는 순간 힘이 죽죠."
};
const CAREER_DECIDE = {
  관성: "이 사주는 규칙이 있는 판에서 강합니다. 옮긴다면 직함보다 보고 체계와 결정권이 어디에 있는지부터 보십시오. 규칙이 분명한 곳일수록 오래 버티죠.",
  식상: "이 사주는 만든 것이 값이 되는 판에서 강합니다. 옮긴다면 내 결과물을 알아봐 주는 곳인지가 조건보다 먼저죠. 포트폴리오를 들고 다니십시오.",
  인성: "이 사주는 배움과 자격이 통로입니다. 옮긴다면 배울 것이 남아 있는 곳인지 보십시오. 자격과 자문이 붙는 자리라면 서두르지 않아도 됩니다.",
  재성: "이 사주는 숫자와 사람이 오가는 판에서 강합니다. 옮긴다면 매출 구조와 정산 조건을 숫자로 확인하십시오. 성과가 내 몫으로 남는지가 핵심이죠.",
  비겁: "이 사주는 내 이름이 걸린 판에서 커집니다. 옮긴다면 내 몫과 결정권이 문서에 있는지 보십시오. 프리랜서와 1인 사업 쪽이 더 편한 사주입니다."
};
const DAEWOON_MODE = {
  정관: "이 흐름은 바꾸는 쪽보다 자리를 다지는 쪽에 힘이 실립니다. 회사라면 승진과 이동이 먼저 오고, 내 일을 한다면 계약과 이름이 먼저 붙죠. 옮긴다면 더 좋은 자리를 확인한 뒤에 움직이십시오.",
  편관: "이 흐름은 압박이 먼저 오는 때라, 바꾸기보다 버티는 쪽이 낫습니다. 회사라면 어려운 일을 맡고, 내 일을 한다면 힘든 거래를 정면으로 푸는 시기죠. 몸이 신호를 보내면 그때는 쉬는 쪽을 고르십시오.",
  정재: "이 흐름은 판을 넓히기보다 안을 두껍게 만드는 때입니다. 회사라면 같은 자리에서 성과를 쌓고, 내 일을 한다면 단골과 반복 매출을 다지죠. 옮기는 것보다 남아서 단단해지는 쪽이 이득입니다.",
  편재: "이 흐름은 판이 넓어지는 때라, 바꾸는 쪽에 힘이 실립니다. 회사라면 매출과 직결되는 자리로 옮기기 좋고, 내 일을 한다면 거래처와 판로를 넓히십시오. 다만 새는 돈을 먼저 막아야 벌린 만큼 남죠.",
  식신: "이 흐름은 만들며 쌓는 때라, 급하게 옮기기보다 결과물을 쌓는 쪽이 낫습니다. 회사라면 실무에서 인정받고, 내 일을 한다면 상품과 콘텐츠가 힘을 받죠. 쌓인 결과물이 다음 제안의 값이 됩니다.",
  상관: "이 흐름은 밖으로 나서는 때라, 바꾸는 쪽에 문이 열립니다. 회사라면 새 프로젝트와 발표 자리가 기회이고, 내 일을 한다면 알리는 일에 힘을 쓰십시오. 다만 말이 앞서면 애먼 곳에 상처를 내죠.",
  정인: "이 흐름은 채우는 때라, 옮기기보다 배우고 정리하는 쪽이 낫습니다. 회사라면 자격과 전문성이 몸값이 되고, 내 일을 한다면 자문과 강의가 통로가 되죠. 서두르지 않아도 다음 문이 열립니다.",
  편인: "이 흐름은 안을 파는 때라, 판을 바꾸기보다 한 분야를 깊게 가는 쪽이 맞습니다. 회사라면 아무도 손대지 않은 영역을 맡고, 내 일을 한다면 혼자 할 수 있는 분야를 골라 파고드십시오. 혼자 있는 시간이 곧 실력이 되죠.",
  비견: "이 흐름은 간판을 거는 때라, 바꾸는 쪽에 힘이 실립니다. 회사라면 성과를 내 이름으로 남기고, 내 일을 한다면 간판을 세울 때죠. 남의 판에 얹혀 있는 동안은 힘이 죽습니다.",
  겁재: "이 흐름은 사람과 판이 얽히는 때라, 바꾸기 전에 약속을 문서로 남기십시오. 회사라면 경쟁과 몫 다툼이 생기고, 내 일을 한다면 동업과 지분 이야기가 오가죠. 사람과 돈을 섞는 일은 서두르지 않는 편이 낫습니다."
};
export function secCareer(c, jami) {
  const ci = careerInfo(c, jami);
  const win = careerMonths(c);
  return [
    {
      id: "cr-vessel",
      heading: "타고난 일의 그릇",
      kicker: "일의 크기와 결",
      blocks: [
        { type: "p", text: careerVesselText(ci) },
        { type: "p", text: `일의 그릇으로 보면 '${ci.band.title}'입니다. ${ci.band.line}` }
      ]
    },
    {
      id: "cr-field",
      heading: "어울리는 일과 환경",
      kicker: `${gatePlain(ci.gate)}의 판`,
      blocks: [
        { type: "p", text: CAREER_GATE_LINES[ci.gate] },
        { type: "chips", items: CAREER_FIELDS[ci.gate] },
        { type: "p", text: CAREER_GATE_BIZ[ci.gate] },
        { type: "p", text: tempWorkLine(c.ohaeng.temp) }
      ]
    },
    {
      id: "cr-now",
      heading: "현재 자리의 방향",
      kicker: `${ci.cur.fromAge}–${ci.cur.toAge}세 흐름`,
      blocks: [
        { type: "p", text: `지금은 ${ci.cur.fromAge}–${ci.cur.toAge}세 흐름입니다. ${DAEWOON_WORK_LINE[ci.cur.sipsung] ?? ""}` },
        { type: "p", text: DAEWOON_MODE[ci.cur.sipsung] ?? "이 흐름은 급하게 바꾸기보다 지금 자리를 다지는 쪽이 낫습니다. 회사에 있다면 맡은 일의 깊이를 더하고, 내 일을 한다면 단골과 실력을 다지십시오. 조용히 쌓은 것이 다음 문을 열죠." },
        ...ci.gwanrok ? [{ type: "p", text: jobPalaceLine(ci.gwanrokStars) }] : []
      ]
    },
    {
      id: "cr-move",
      heading: "이직 타이밍과 월별 흐름",
      kicker: "옮길까, 남을까",
      blocks: [
        { type: "p", text: `이직운으로 보면 '${ci.moveBand.title}'입니다. ${ci.moveBand.line}` },
        ...ci.gwanDae.length ? [{ type: "p", text: `자리와 책임이 크게 움직이는 나이대는 ${ci.gwanDae.map((d) => `${d.fromAge}–${d.toAge}세`).join(", ")}입니다. 이 흐름에는 회사라면 승진과 이동이, 내 일을 한다면 계약과 거래처 확장이 먼저 옵니다. 지금이 그 흐름에 들어와 있는지부터 보십시오.` }] : [],
        ...monthAppendix(win)
      ]
    },
    {
      id: "cr-decide",
      heading: "이직 전 체크리스트",
      kicker: "확인할 것 여섯",
      blocks: [
        {
          type: "li",
          items: [
            ci.move >= 78 ? "문이 열린 시기입니다. 지금은 왜 옮기려는지보다 어디로 옮길지가 먼저죠. 다음 자리가 정해졌다면 조건을 문서로 확인하고 움직이십시오." : ci.move >= 64 ? "옮길 힘은 있습니다. 다만 지금은 조건을 맞추는 시기라, 반년 안에 움직이려면 실적과 서류를 먼저 정리해 두십시오." : ci.move >= 50 ? "지금은 자리를 지키는 쪽이 낫습니다. 옮겨서 풀릴 문제인지, 이 자리에서 풀 문제인지 갈라 보십시오. 대개는 후자입니다." : "지금은 옮기지 않는 편이 좋습니다. 몸이 먼저 지쳤는지, 판이 안 맞는지부터 확인하십시오. 몸이면 쉬는 것이 답입니다.",
            "회사가 싫은 것인지, 하는 일이 싫은 것인지부터 갈라 보십시오. 회사가 문제라면 자리를 옮기고, 일이 문제라면 맡는 일을 바꾸는 쪽이 빠릅니다. 내 일을 하는 사람이라면 사람이 문제인지, 파는 방식이 문제인지로 갈리죠.",
            "다음 판이 정해지기 전에는 사표부터 쓰지 마십시오. 정해지지 않은 이동은 힘이 빠집니다. 내 일을 하는 사람이라면 새 판을 벌이기 전에 현금이 몇 달 버틸지부터 계산해 두십시오.",
            "몸의 신호를 먼저 확인하십시오. 잠과 소화가 무너지면 판단이 아니라 몸이 먼저 답을 준 것입니다.",
            CAREER_DECIDE[ci.gate],
            CAREER_CAUTION[ci.gate]
          ]
        }
      ]
    }
  ];
}
const leadHead = (text) => {
  const i = text.indexOf(". ");
  return i >= 0 ? text.slice(0, i + 1) : text;
};
const leadBlock = (text) => ({ type: "lead", head: leadHead(text), text });
export function secZodiac(c) {
  const z = zodiacCombo(c);
  const yf = z.yearFace;
  const dh = z.dayHeart;
  const yt = z.yearTrait;
  const dt = z.dayTrait;
  const yb = BRANCHES[c.yearBranch];
  const db = BRANCHES[c.dayBranch];
  const sameAnimal = yb === db;
  const yLove = ZI_LOVE_FACE[yb];
  const dLove = ZI_LOVE_HEART[db];
  const work = ZI_WORK[yb];
  const money = ZI_MONEY[db];
  const synergy = ZI_SYNERGY[z.relation.key] ?? ZI_SYNERGY["무관"];
  const dayEl = STEM_EL[c.dayStem];
  const synEl = STEM_SYNERGY_EL[dayEl];
  const synCount = c.ohaeng.count[synEl] ?? 0;
  const synPlain = ELEM_PLAIN[synEl] ?? synEl;
  const synText = synCount > 0 ? `일주를 키워 주는 ${synPlain}은 사주 안에 ${synCount}개 있죠. ${ZI_STEM_SYNERGY[synEl].present}` : `일주를 키워 주는 ${synPlain}은 사주 안에 없죠. ${ZI_STEM_SYNERGY[synEl].absent}`;
  const loveGender = ZI_LOVE_GENDER[c.input.gender][db];
  const traitGender = ZI_TRAIT_GENDER[c.input.gender][db];
  const goodDay = partnersByRel(c.dayBranch, ["육합", "삼합"]);
  const clashDay = partnersByRel(c.dayBranch, ["충", "원진"]);
  const clashYear = partnersByRel(c.yearBranch, ["충"]);
  const fmtPartners = (list, suffix) => list.map((p) => `${p.animal}${suffix}(${REL_KIND_PLAIN[p.rel] ?? "서로 비켜 있는"})`).join(" · ");
  const partnersParticle = (list, suffix) => particle(fmtPartners(list, suffix), "과", "와");
  return [
    {
      id: "zi-face",
      heading: "",
      kicker: z.title,
      blocks: [
        {
          type: "jami",
          items: [
            { label: "남이 보는 나", value: `${yf.animal}띠 · ${yf.face}`, text: yf.look },
            { label: "진짜 나", value: `${dh.animal} · ${dh.name}`, text: dh.heart }
          ]
        },
        { type: "p", text: z.relation.line },
        { type: "p", text: `${z.element.key === "같음" ? "두 기질이 같은 방향을 보는 자리입니다." : `두 동물의 기운은 '${z.element.label}'으로 맞물립니다.`} ${ZI_MEET[z.element.key] ?? ZI_MEET["같음"]} 처음 보이는 인상과 겉으로 봤을 때의 분위기, 그리고 오래 보면 드러나는 결 중 어느 쪽이 먼저 나오느냐가 관계의 속도를 정합니다. 두 모습 모두 당신의 것이니까요.` }
      ]
    },
    {
      id: "zi-love",
      heading: "연애와 인간관계",
      kicker: "타인이 보는 나부터 내가 모르는 나까지",
      blocks: [
        { type: "sub", text: "처음 만났을 때, 타인이 보는 첫인상" },
        { type: "p", text: `처음 마주친 자리에서 사람들이 붙이는 인상은 '${yf.face}'입니다. 그 인상이 마음에 드는 사람 앞에서 이렇게 움직이죠. ${yLove.approach}` },
        { type: "p", text: yLove.caution },
        { type: "sub", text: "내가 모르는 나, 사람들 속에서 오래 보면 나오는 모습" },
        { type: "p", text: `정작 본인은 '원래 이런 사람'이라며 넘기지만, 몇 번 만나고 나면 곁의 사람들이 먼저 표정의 변화를 알아챕니다. ${dLove.express}` },
        { type: "sub", text: "그래서 그랬구나, 태어난 날 동물의 기질" },
        { type: "p", text: `'내가 왜 그랬지' 싶은 순간의 답은 태어난 날의 ${dh.animal} 쪽에 있습니다. ${dt.drive}` },
        { type: "sub", text: "서운해지는 지점" },
        { type: "p", text: dLove.hurt },
        { type: "sub", text: `성별에 따라 달라지는 매력(${c.input.gender === "female" ? "여" : "남"})` },
        { type: "p", text: loveGender },
        { type: "p", text: `처음에는 '${yf.face}' 인상이 먼저 보이고, 가까워진 뒤에는 '${dh.name}' 결이 더 또렷해지죠. ${z.relation.tip} 이 두 모습을 오가는 속도가 이 사람의 사랑법입니다.` }
      ]
    },
    {
      id: "zi-traits",
      heading: "타고난 강점과 조심할 점",
      kicker: "기질의 앞면과 뒷면",
      blocks: [
        { type: "sub", text: "빛나는 강점과 매력" },
        { type: "li", items: sameAnimal ? [`처음 만났을 때 드러나는 ${yf.animal}띠의 기질: ${yt.strength}`, `가까워진 뒤 안쪽에서 올라오는 '${dh.name}'의 기질: ${dt.strength}`] : [`${yf.animal}띠의 기질: ${yt.strength}`, `${dh.animal}의 기질: ${dt.strength}`] },
        { type: "p", text: synergy },
        { type: "p", text: `처음 보이는 인상은 '${yf.face}' 쪽에서 오죠. ${yf.appeal}` },
        { type: "p", text: sameAnimal ? `가까워질수록 '${dh.name}'의 결이 드러납니다. ${dh.appeal}` : `가까워질수록 ${dh.animal}의 결이 드러납니다. ${dh.appeal}` },
        { type: "p", text: `이 둘이 겹치는 순간이 가장 강한 자리죠. ${z.relation.appeal}` },
        { type: "sub", text: `성별에 따라 달라지는 강점(${c.input.gender === "female" ? "여" : "남"})` },
        { type: "p", text: traitGender },
        { type: "sub", text: "과해질 때 조심할 점" },
        { type: "p", text: sameAnimal ? `처음 만났을 때 보이는 ${yf.animal}띠의 모습이 과해질 때는 ${yt.weakness}` : `사람들 앞에서 보이는 ${yf.animal}띠의 기질이 과해질 때는 ${yt.weakness}` },
        { type: "p", text: sameAnimal ? `한편 가까워진 뒤 안쪽의 '${dh.name}'${dh.name.endsWith("마음") ? "이" : " 마음이"} 앞설 때는 ${dt.weakness}` : `한편 안쪽의 ${dh.animal} 기질이 앞설 때는 ${dt.weakness}` },
        { type: "p", text: "약점은 나쁜 성격이 아니라 기질이 과해질 때 생기는 그늘이고, 장점과 단점은 같은 기질의 앞뒤라고 보시면 됩니다. 그러니 약점을 지우려 애쓰기보다 그 순간을 미리 알아 두시는 편이 훨씬 편하실 겁니다." },
        { type: "sub", text: "방전될 때 충전법" },
        { type: "p", text: sameAnimal ? `처음 만났을 때 드러나는 ${yf.animal}띠 쪽은 ${yt.stress}` : `첫인상으로 보이는 ${yf.animal}띠 쪽은 ${yt.stress}` },
        { type: "p", text: sameAnimal ? `한편 가까워진 뒤 드러나는 안쪽 '${dh.name}' 쪽은 ${dt.stress}` : `한편 안쪽의 ${dh.animal} 쪽은 ${dt.stress}` },
        { type: "p", text: sameAnimal ? `처음 만났을 때의 모습인 ${yf.animal}띠 쪽은 ${ZI_RECOVER_YEAR[yb]}` : `사람들이 처음 받는 인상인 ${yf.animal}띠 쪽은 ${ZI_RECOVER_YEAR[yb]}` },
        { type: "p", text: sameAnimal ? `가까워진 뒤의 안쪽 모습인 '${dh.name}' 쪽은 ${ZI_RECOVER_DAY[db]}` : `안쪽의 ${dh.animal} 쪽은 ${ZI_RECOVER_DAY[db]}` }
      ]
    },
    {
      id: "zi-work",
      heading: "일하는 방식과 돈 습관",
      kicker: "일할 때의 나, 지갑 앞의 나",
      blocks: [
        { type: "sub", text: "일할 때와 협업할 때" },
        { type: "p", text: `일판에서는 ${yf.animal}띠의 기질이 먼저 나오죠. ${work.style}` },
        { type: "p", text: work.team },
        { type: "sub", text: "돈 쓸 때와 큰 결정 앞에서" },
        { type: "p", text: `지갑을 열 때는 ${dh.animal}의 본성이 올라오죠. ${money.money}` },
        { type: "p", text: money.decide },
        {
          type: "p",
          text: z.relation.key === "same" ? "일에서도 결정에서도 같은 본성이 나옵니다. 그래서 가까운 사람은 이 반응을 미리 알죠. 대신 그 본성이 과해지는 순간은 스스로 알아채기 어려우니, 곁의 말을 한 번쯤 들어 보시면 좋습니다." : `일할 때는 ${yf.animal}띠의 방식이 먼저 나오고, 큰 결정을 내릴 때는 ${dh.animal}의 본성이 앞섭니다. 그래서 가까운 사람도 일할 때와 결정할 때가 다르다고 말하죠. 그 차이를 아는 것이 서로를 이해하는 가장 빠른 길입니다.`
        }
      ]
    },
    {
      id: "zi-match",
      heading: "잘 맞는 동물과 시너지 기운",
      kicker: "마음이 맞는 결, 부딪히는 결",
      blocks: [
        { type: "kv", label: "잘 맞는 띠", value: goodBranches(yf.branch) },
        ...goodDay.length ? [leadBlock(`마음이 맞는 결로는 ${fmtPartners(goodDay, "")}${partnersParticle(goodDay, "")} 잘 맞습니다. 첫인상이 아니라 마음의 리듬이 맞는 사람들이라, 처음엔 심심해 보여도 오래 갈수록 편해지는 조합이죠.`)] : [],
        ...clashDay.length ? [leadBlock(`부딪히기 쉬운 쪽은 ${fmtPartners(clashDay, "")}입니다. 마음의 결이 정면으로 부딪히면 사소한 습관 차이로 말이 세지기 쉽고, 이유를 설명하기 어려운 서운함이 올라오기 쉽습니다.`)] : [],
        ...clashYear.length ? [{ type: "p", text: `띠로는 ${fmtPartners(clashYear, "띠")}${partnersParticle(clashYear, "띠")} 생활 습관의 결이 달라 처음에 어긋나기 쉬운 자리입니다.` }] : [],
        { type: "p", text: "부딪히는 결이 나쁜 인연이라는 뜻은 아닙니다. 서로의 다름을 먼저 아는 사이가 오히려 오래 가는 편입니다. 다른 결을 가진 사람 앞에서는 내 방식을 한 번만 설명하시면 되는데, 그 한 번이 다름을 이해로 바꿔 주죠." },
        { type: "sub", text: "일주를 살려 주는 시너지 기운" },
        { type: "p", text: synText },
        { type: "p", text: "일주는 내 사주의 25%입니다. 나머지 75%의 기운과 전체 흐름은 정통 사주 해설에서 이어집니다." }
      ]
    }
  ];
}
const BIAS_HURT = {
  갑: "자기 방식이 옳다고 믿고 끝까지 밀고 나가는 편이라, 그 방식을 무시당했다고 느끼면 말수가 확 줄어듭니다. 서운함을 따지기보다 등을 돌리는 쪽이라, 옆에 있던 사람은 한참 뒤에야 이유를 알게 되죠.",
  을: "겉으로는 웃고 넘기지만, 자기 마음을 알아채 주지 않았을 때 조용히 서운해합니다. 돌려 말한 한마디를 못 알아들었을 때 그 장면이 가장 오래 마음에 남죠.",
  병: "기분이 안 좋으면 표정에 다 드러나는 편입니다. 서운한 일이 있으면 그 자리에서 말하고 싶어 하고, 넘어가 버리면 오히려 '왜 아무도 몰라 주지' 하고 더 서운해하죠.",
  정: "서운한 것을 바로 말하지 않고 혼자 삭힙니다. 그 마음을 알아채 주지 않으면 조용히 마음의 문을 닫고, 그뒤로는 다정함도 천천히 줄어들죠.",
  무: "말로 표현하기보다 자기 자리를 지키는 쪽이라, 무시당했다고 느끼면 그 자리에서 버팁니다. 표현이 없다고 괜찮은 것이 아니고, 한 번 상한 자존심은 오래 가는 편이죠.",
  기: "챙겨 준 것을 당연하게 여기는 말 한마디에 서운해합니다. 서운해도 티를 내지 않고 더 챙기다가, 어느 순간 조용히 손을 놓죠.",
  경: "기준이 분명한 편이라, 약속이 흐려지거나 말과 행동이 다를 때 마음이 식습니다. 서운함을 감정으로 쏟기보다 단호하게 선을 긋고, 그 선은 좀처럼 풀리지 않죠.",
  신: "작은 말투의 변화와 답장의 온도 차이를 바로 알아챕니다. 그때 아무 일도 아니라고 넘기면, 그 장면을 오래 기억하고 조용히 마음을 접죠.",
  임: "깊게 생각하는 편이라 서운함이 한 번 올라오면 오래 머뭅니다. 말하지 않고 물 흐르듯 넘기다가, 어느 날 이유를 길게 늘어놓는 쪽이죠.",
  계: "서운함이 감정으로 밀려오면 스스로도 주체하기 어렵습니다. 그날은 말이 없어지고, 다음 날에야 조심스럽게 이유를 꺼내죠."
};
const BIAS_HURT_EL = {
  목: "마음 한쪽에서는 늘 '나는 이 사람에게 어떤 사람인가'를 재고 있습니다. 그 자리를 가볍게 넘기면 서운함이 자존심으로 바뀌죠.",
  화: "서운함이 생기면 감정이 먼저 뜨거워집니다. 차갑게 넘기면 더 크게 남고, 그 자리에서 한 번 풀어 주면 빨리 잊죠.",
  토: "쉽게 화내지 않는 대신 마음속에 오래 담아 둡니다. '괜찮다'는 말이 진짜 괜찮다는 뜻은 아니죠.",
  금: "서운한 기준이 분명해서, 무엇이 문제였는지 정확히 짚어 주면 오히려 빨리 풀립니다. 두루뭉술한 사과는 통하지 않습니다.",
  수: "겉으로는 조용히 넘기지만 속으로는 몇 번이고 그 장면을 다시 봅니다. 말로 꺼내기 전에 먼저 알아봐 주면 마음이 눅눅해지지 않는 편입니다."
};
const BIAS_MELT = {
  갑: "'그 판단, 너답다. 믿어.' 결정을 인정해 주는 말이 가장 잘 통합니다. 그 말을 하기 전에 이미 하고 있는 일을 한 번 짚어 주시면 더 좋겠죠.",
  을: "'말 안 해도 네 마음 알 것 같아. 근데 듣고 싶어.' 알아챘다는 것과 듣고 싶다는 것을 함께 전해 보시죠. 돌려 말하던 마음이 그때부터 조금씩 풀립니다.",
  병: "'너랑 있으면 진짜 웃겨.' 밝은 기운을 알아봐 주는 말이면 충분합니다. 기분이 가라앉은 날은 해결책보다 함께 있어 주는 쪽이 낫죠.",
  정: "'힘들었지. 이제 말해도 돼.' 서두르지 않고 기다려 주는 태도가 마음을 엽니다. 그날 밤 조용히 옆에 있어 주는 것만으로도 풀리죠.",
  무: "'네가 챙겨 준 거, 다 알고 있어.' 해 준 일을 알아봐 주는 말이 가장 잘 통합니다. 말로 재촉하기보다 함께 조용히 있어 주는 편이 낫죠.",
  기: "'네가 챙겨 줘서 편했어.' 고맙다는 말을 먼저 꺼내 보시죠. 손을 놓으려던 마음이 다시 올라오고, 그다음에는 무엇을 챙겨야 하는지 물어보시면 됩니다.",
  경: "'아까는 내가 말을 흐렸어. 미안해.' 무엇이 문제였는지 정확히 짚는 사과가 통합니다. 잘못을 인정하는 문장 하나면 표정이 바로 풀리죠.",
  신: "'표정이 좀 달라 보여서. 무슨 일 있었어?' 작은 변화를 알아챘다는 말이 통합니다. 다만 캐묻지 말고 한 번만 물어보시는 것이 좋습니다.",
  임: "'요즘 네가 조용해서, 나는 좀 서운했어.' 자기 마음을 먼저 꺼내면, 마음 문을 닫아 두었던 쪽이 조금씩 열립니다.",
  계: "'오늘은 아무것도 묻지 않을게. 옆에 있을게.' 감정이 가라앉을 시간을 주는 태도가 가장 잘 통합니다. 다음 날 다시 물어보면 이유를 차분히 꺼내 주죠."
};
const BIAS_MELT_EL = {
  목: "자존심을 세워 주는 말이 먼저입니다. '너는 그럴 사람이야' 한마디가 서운함을 눕혀 줍니다.",
  화: "표현을 아끼지 않는 태도가 약입니다. 다정한 말을 한 번 더, 크게 해 주시면 그 자리에서 바로 풀어지죠.",
  토: "천천히 곁에 있는 태도가 통합니다. 말보다 같은 시간을 함께 보내 주는 쪽이 오래 가죠.",
  금: "약속을 지키는 모습이 가장 좋은 말입니다. 다음 약속의 시간을 정확히 잡아 주시면 마음이 놓입니다.",
  수: "말로 캐묻지 않고 기다려 주는 태도가 통합니다. 조용한 자리에서 한 번만 다정하게 물어보시면 한결 수월할 겁니다."
};
const MEET_OPEN = [
  "새해 첫 달의 공기는 유난히 맑고 차가웠다. 목도리를 한 번 더 여미고 나서는데 손끝은 시린 대신 머릿속이 오래 잠들지 않은 채 또렷했다. 지나가는 사람들의 숨결이 하얗게 번지고, 해는 낮게 떠서 하루 종일 그림자를 길게 끌고 다녔다. 그날의 나는 이상하게 마음이 가벼웠고, 별일 없을 하루에 괜히 기대를 걸고 있었다.",
  "2월의 바람은 아직 겨울인데 볕은 봄 쪽으로 기울어 있었다. 두꺼운 코트를 입고 나왔다가 낮의 햇살에 목덜미가 따뜻해져서, 나는 잠깐 걸음을 늦추고 하늘을 올려다보았다. 오후의 빛은 아직 힘이 없어 사람들의 얼굴도 흐릿하게 물들었고, 나는 그 흐릿함이 좋았다. 이상하게 오늘은 누군가를 만날 것 같은 예감이 근거도 없이 마음 한쪽에 걸려 있었다.",
  "3월의 공기에는 남은 겨울과 먼저 온 봄이 반쯤 섞여 있었다. 얇아진 겉옷 사이로 바람이 스며들 때마다 어깨가 움츠러들었지만, 발밑에서 올라오는 흙 냄새가 좋아서 한참을 그대로 걸었다. 길가의 나무들은 아직 잎을 감춘 채였는데, 꺾인 가지 끝만 붉어서 곧 무언가 터질 것처럼 보였다. 그날의 나는 유난히 말수가 적고 마음은 조용히 열려 있었다.",
  "4월의 오후는 빛이 길어져 있었다. 이미 진 자리의 꽃잎이 바람에 한 번씩 흩날려서 나는 무심코 발을 멈추었다. 길가에 쌓인 꽃잎은 밟히면 안 될 것 같아 비켜 걸었고, 그 작은 조심이 하루의 속도를 늦춰 주었다. 꽃잎이 어깨에 내려앉는 것도 모른 채 걸었고, 봄이 이렇게 빨리 지나간다는 게 아쉬워서 천천히 숨을 쉬었다.",
  "5월의 볕은 눈을 뜨고 있기 어려울 만큼 밝았다. 햇빛을 피해 그늘로 들어서면 이번엔 바람이 서늘해서, 계절이 아직 자기 자리를 정하지 못한 것 같았다. 사람들의 옷차림도 가지각색이라 스치는 얼굴마다 계절이 조금씩 달랐고, 나는 그 어긋남이 재미있었다. 그날의 나는 이유 없이 웃음이 나고, 별것 아닌 일에도 마음이 조금 들떠 있었다.",
  "6월의 저녁은 해가 지는 데 오래 걸렸다. 장마가 오기 전의 습한 공기가 목덜미에 붙어 있었고, 나는 한 번씩 숨을 크게 들이쉬며 걸었다. 멀리서 개 짖는 소리와 아이들 발소리가 번갈아 들렸고, 그 소리들이 이상하게 다정하게 느껴졌다. 그날의 나는 마음이 조금 느슨해져 있었고, 그 느슨함의 이유는 끝까지 알지 못했다.",
  "7월의 공기는 비를 머금은 채 무거웠다. 우산을 챙길까 망설이다 그냥 들고 나왔는데, 오후의 하늘은 끝내 울지 않고 빛만 낮게 깔려 있었다. 구름 그림자가 여기저기 내려앉을 때마다 길이 한 번씩 어두워졌다가 다시 밝아졌고, 나는 그 반복을 걸으면서 지켜보았다. 그날의 나는 이상하게 여유가 있었고, 일어나지 않은 일을 미리 걱정하지 않기로 마음을 먹었다.",
  "8월의 한낮은 숨이 막힐 만큼 뜨거웠다. 그늘과 그늘 사이를 빠르게 건너가는 동안 등 뒤로 땀이 한 줄씩 흘렀다. 어디선가 물을 뿌리는 소리가 들리고, 마른 땅이 그 물을 빨아들이는 냄새가 잠깐 올라왔다. 그런데도 그날의 나는 유난히 발걸음이 가볍고 마음이 넓어서, 더위조차 그냥 풍경처럼 지나갔다.",
  "9월의 바람은 어느 날 갑자기 방향을 바꾼다. 아침에 입은 옷이 낮에는 덥고 저녁에는 서늘해져서, 나는 하루 종일 계절의 변덕을 몸으로 겪었다. 해가 기울면 공기가 금세 맑아지고, 빛이 바닥에 누운 채로 남아 있는 시간이 길어졌다. 그날의 나는 마음의 정리가 막 끝난 사람처럼 조용했고, 그래서인지 작은 일에도 오래 마음이 머물렀다.",
  "10월의 하늘은 유난히 높고 맑았다. 낮게 깔린 햇빛이 길게 늘어지고, 바람에 섞인 마른 냄새가 코끝을 스쳤다. 발밑에서 바스락거리는 것이 있어서 나는 무심코 한 번씩 내려다보았고, 그 소리가 이상하게 마음을 정리해 주었다. 그날의 나는 마음이 단단해져 있어서, 오래 미뤄 둔 이야기를 꺼낼 수 있을 것 같았다.",
  "11월의 오후는 해가 빨리 진다. 서늘한 공기 속에서 나는 목도리를 턱까지 올리고, 손을 주머니에 넣은 채 걸었다. 골목마다 낮게 깔린 빛이 기름처럼 미끄러졌고, 사람들의 말소리가 공기에 맺혀 또렷하게 들렸다. 낮이 짧아진 만큼 하루가 더 진하게 느껴졌고, 그날의 나는 유난히 차분했다.",
  "12월의 거리는 불빛이 이르게 켜진다. 차가운 공기 속에 사람들의 목소리가 하얗게 번지고, 나는 반짝이는 것들을 스치듯 보며 걸었다. 김을 내뿜는 가게 앞을 지날 때마다 무언가 따뜻한 것이 목을 지나갔고, 그 온기가 이상하게 오래 남았다. 그날의 나는 한 해를 정리하는 사람의 표정이었고, 그런 날일수록 우연은 잘 찾아온다."
];
const MEET_PLACE = {
  목: [
    "약속보다 이른 시간에 도착한 나는, 시간을 죽이려고 골목 끝 작은 서점에 들어갔다. 좁은 통로에 책이 쌓여 있고, 창가 자리로 오후 빛이 길게 내려앉아 있었다. 서가를 따라 손끝으로 책등을 훑는데, 누군가 넘긴 책장 냄새가 낯설지 않아서 나는 그 자리에 잠깐 앉았다. 앉으니 바깥의 소리가 잘 들리지 않아서, 하루의 나머지가 아주 멀어진 것 같았다.",
    "이유 없이 발길이 꺾인 곳은 화분이 늘어선 가게 앞이었다. 물을 막 뿌린 잎이 햇빛을 받아 반짝이고, 안쪽에서 라디오 소리가 새어 나왔다. 잎마다 이름이 적힌 작은 팻말이 꽂혀 있어서 나는 그것들을 하나씩 읽었고, 읽는 동안 어깨에 걸린 무게가 조금 가벼워졌다. 나는 문턱에서 한참을 서 있다가, 결국 안으로 한 발을 들여놓았다."
  ],
  화: [
    "커피를 마시려고 들어간 가게는 생각보다 붐볐다. 창가 테이블이 하나 비어 있어서 얼른 앉았는데, 유리창 너머로 사람들이 바쁘게 지나갔다. 잔이 놓이는 소리와 우유를 데우는 소리가 겹쳤고, 나는 컵을 두 손으로 감싸고 식지 않은 온기를 천천히 느꼈다. 그 온기가 손바닥에서 목까지 올라오는 동안, 마음속의 조급함도 같이 녹았다.",
    "볕이 잘 드는 자리만 골라 걷다가, 작은 카페의 야외 테이블에 앉았다. 옆자리 사람들이 웃는 소리가 바람에 섞여 들렸고, 나는 아무것도 하지 않은 채로 한참을 앉아 있었다. 봉투를 펼쳐 놓은 사람, 커피잔만 만지작거리는 사람, 저마다 자기 하루를 잠깐 내려놓은 얼굴이었다. 바람이 잔을 흔들어서 받침이 한 번 딸그락거렸고, 그런 게 오랜만이라 좋았다."
  ],
  토: [
    "익숙한 길인데도 오늘은 한 블록 일찍 접어들었다. 골목 안쪽에는 오래된 문방구 같은 가게가 있었고, 주인은 계산대에서 졸고 있었다. 유리에 닿은 햇빛 때문에 먼지까지 다 보였고, 나는 아무것도 사지 않고 진열장만 천천히 훑었다. 시간이 잘 흐르지 않는 곳이라 오히려 하루에 남는 것이 많아 보였고, 나는 그 자리에 오래 서 있었다.",
    "지하로 내려가는 계단 끝에 작은 공간이 있었다. 나무 테이블이 몇 개 놓인 조용한 곳이었고, 음악이 아주 작게 깔려 있었다. 창문이 없는 대신 조명이 낮아서, 시간이 흐르는 것이 잘 느껴지지 않았다. 테이블 위에는 누군가 두고 간 동전 몇 개가 놓여 있었다. 나는 가방을 무릎에 올려놓고 의자에 몸을 맡겼고, 등받이가 등에 닿는 느낌이 이상하게 안심이 되었다."
  ],
  금: [
    "서류를 들고 간 곳은 오래된 건물의 이층이었다. 복도 끝 창가에 사람 하나 없이 의자가 놓여 있어서, 나는 거기 앉아 잠깐 숨을 골랐다. 유리창에 비친 내 얼굴이 낯설 만큼 차분해 보였다. 창틀의 먼지가 햇빛에 떠다녔고, 그걸 보는 동안 할 일이 잠깐 잊혔다. 계단에서 들리는 발소리가 가까워졌다 멀어지기를 몇 번, 나는 서류 봉투의 모서리만 만지작거리고 있었다.",
    "정리되지 않은 가방을 고치려고 들어간 수선집에서, 나는 예상보다 오래 머물렀다. 벽에 걸린 시계들이 조금씩 다른 소리로 초를 세고 있었고, 그 소리가 이상하게 마음을 가라앉혔다. 주인은 가죽을 문지르며 아무 말도 하지 않았고, 나는 그 침묵이 편해서 의자에 그대로 앉아 있었다. 손에 든 가방 끈은 손때에 닳아 있었다."
  ],
  수: [
    "비가 그친 직후의 길은 아직 젖어 있었다. 물기 어린 바닥에 불빛이 번지고, 나는 젖은 냄새를 피해 처마 밑으로 걸었다. 발소리만 또렷한 그 몇 분이 이상하게 길게 느껴졌다. 고인 물에 하늘이 거꾸로 담겨 있어서, 나는 그 위로 발을 내딛지 않고 옆으로 돌았다. 처마 끝에서 물이 한 방울씩 떨어져 어깨에 닿았고, 나는 그 자리에 잠깐 멈춰 서서 숨을 골랐다.",
    "버스를 한 정거장 일찍 내렸다. 강 쪽으로 난 산책로에는 사람이 드물었고, 물 위로 바람이 낮게 지나갔다. 멀리서 자전거가 지나가고, 바퀴가 물을 긁는 소리가 잠깐 들렸다. 난간 너머로 보이는 물빛이 회색인지 푸른색인지 애매해서, 나는 한참을 그 색을 정하지 못한 채 서 있었다. 결국 난간에 기대어, 아무 생각도 하지 않으려고 애쓰지 않았다."
  ]
};
const MEET_BEFORE = [
  "그날의 나는 누군가를 기다리는 사람의 마음이 아니었다. 오히려 하루의 중간에서 잠깐 멈춰 선 사람에 가까웠고, 그래서 주변의 것들이 평소보다 또렷하게 보였다. 가방 속에서 접힌 영수증이 손에 잡혔다. 버릴 곳을 못 찾아 며칠째 들고 다니는 것이었고, 그런 것들이 하루를 조금씩 붙잡아 두고 있었다.",
  "나는 시간을 확인하려고 주머니에서 휴대폰을 꺼냈다가, 화면도 켜지 않고 그대로 넣었다. 볼 것이 없다는 걸 아는데도 손이 자꾸 그쪽으로 갔다. 바람이 한 번 지나가고, 나는 목덜미에 닿는 온도를 천천히 확인했다. 그런 사소한 버릇들이 하루를 조금씩 채우고 있었고, 나는 그 채워지는 속도가 마음에 들었다.",
  "잠깐 쉬는 동안, 나는 오늘 아침에 하려던 일을 하나도 떠올리지 못했다. 대신 문득 몇 해 전의 어떤 저녁이 생각났는데, 왜 하필 그 장면이었는지는 알 수 없었다. 기억은 그렇게 엉뚱한 순간에 찾아와서 하루의 순서를 흐트러뜨렸고, 나는 그 흐트러짐을 굳이 바로잡지 않았다."
];
const MEET_ENTER = {
  목: [
    "그때였다. 고개를 든 자리에 {name} 서 있었다. 짙은 초록 니트 위에 무릎까지 오는 코트를 걸쳤고, 손에는 얇은 책 한 권이 들려 있었다. 지나가면서 남은 향은 풀을 꺾은 듯 맑았고, 나는 그 냄새를 알아보고 다시 고개를 들었다. 처음 보는 얼굴인데도 어딘가 오래 전에 본 사람 같았다. 그 사람이 고개를 숙여 인사를 했는데, 그 동작이 유난히 천천히 느껴졌다.",
    "등 뒤에서 들린 발소리가 내 옆에서 멈췄다. 돌아보니 {name} 서 있었다. 소매를 걷어 올린 셔츠에 낡은 가죽 가방, 손목에는 가는 시계 하나. 나뭇잎 같은 담백한 향이 바람을 타고 지나갔고, 나는 그 자리에서 숨을 고르지 못했다. 눈이 마주친 순간, 공기가 한 번 얇아진 것 같았다. 그 사람도 나를 알아본 얼굴은 아니었는데, 시선은 쉽게 떨어지지 않았다."
  ],
  화: [
    "그때 옆에서 온기가 먼저 왔다. 고개를 들자 {name} 서 있었다. 붉은 기가 도는 니트에 검은 코트를 걸치고, 손에는 김이 오르는 컵을 들고 있었다. 지나가며 남은 향은 따뜻한 향료 같았고, 나는 내 손끝이 먼저 달아오르는 것을 느꼈다. 웃는 얼굴을 보기도 전에 마음이 먼저 대답하고 있었다. 그 사람이 컵을 드는 동안에도, 나는 그 손만 보고 있었다.",
    "누군가 웃는 소리에 고개를 들었다. {name} 거기 서 있었다. 밝은 색 셔츠의 목을 풀어 두고, 어깨에는 가벼운 자켓을 걸쳤다. 웃을 때 눈가가 접히는 사람이었고, 은은하게 남는 향이 오래 곁에 머물렀다. 그 밝음이 부담스럽지 않아서, 나는 나도 모르게 표정을 풀고 있었다. 그 사람이 웃음을 마저 짓고 나서야, 나는 내가 숨을 참고 있었다는 걸 알았다."
  ],
  토: [
    "그때 발소리가 가까워지더니 그림자가 내 앞을 지나갔다. 고개를 들자 {name} 서 있었다. 무채색 코트에 목이 넓은 셔츠, 손에는 커다란 가방이 들려 있었다. 걸음이 느리고 무게가 있어서 주변의 공기가 잠깐 그쪽으로 기울었고, 오래된 나무 같은 향이 낮게 남았다. 급하지 않은 사람이라는 것이 걸음에서 먼저 보였고, 나는 그 느림이 부러웠다.",
    "고개를 들자 얼마 떨어진 곳에 {name} 서 있었다. 베이지 니트에 같은 색 코트를 걸치고, 손에는 작은 필통 같은 것이 들려 있었다. 말없이 서 있는데도 자리가 잡히는 사람이었고, 갓 구운 빵 같은 향이 낮게 났다. 나는 그 사람이 어디로 갈지 괜히 궁금해졌다. 왜 궁금한지는 묻지 않기로 했다."
  ],
  금: [
    "그때 정돈된 발소리가 났다. 고개를 들자 {name} 서 있었다. 깔끔하게 다려진 셔츠 위에 각진 코트를 걸쳤고, 손에는 가죽 다이어리 하나가 들려 있었다. 서늘하고 단정한 향이 지나갔고, 나는 나도 모르게 자세를 바로했다. 손에 든 것을 고쳐 잡는 동작까지 정확해서, 보는 쪽도 괜히 단정해졌다. 그 사람이 시계를 한 번 보는 순간까지 또렷하게 기억에 남았다.",
    "고개를 들자 {name} 서 있었다. 검은 니트에 얇은 안경, 손에는 은색 펜이 들려 있었다. 말투를 듣기도 전에 태도가 먼저 느껴지는 사람이었고, 맑고 차가운 향이 오래 기억에 남았다. 눈이 마주쳤을 때 그 사람이 아주 작게 고개를 숙였고, 나는 그 인사를 하루 종일 떠올렸다. 그때 나는 이미 그 사람에게 지고 있었다."
  ],
  수: [
    "그때 공기가 한 번 서늘해졌다. 고개를 들자 {name} 서 있었다. 긴 코트 자락이 한 번 흔들렸고, 안쪽에는 어두운 셔츠를 입고 있었다. 손에는 접힌 우산이 들려 있었고, 물기 섞인 공기 같은 향이 지나갔다. 목소리를 듣기 전에 표정부터 읽히는 사람이었다. 나는 그 표정이 무슨 뜻인지 한참 뒤에야 알았고, 그 한참이 아직 아쉽다.",
    "고개를 들자 {name} 서 있었다. 회색 니트에 목도리를 느슨하게 두르고, 손에는 따뜻한 음료를 들고 있었다. 눈이 마주치면 천천히 웃는 사람이었고, 비 온 뒤 숲 같은 향이 가까이에서 번졌다. 웃는 속도가 느려서, 그 느린 웃음이 오히려 오래 남았다. 나는 그 사람이 웃을 때까지 아무 말도 하지 않고 기다렸다."
  ]
};
const MEET_GAZE = [
  "눈이 마주친 시간은 길지 않았는데, 그 몇 초가 하루의 나머지를 다 눌러 버리는 것 같았다. 나는 시선을 피했다가 다시 들었고, 상대도 같은 속도로 피했다가 돌아왔다. 그 왕복이 대화보다 많은 것을 말하고 있었다. 그날 밤, 나는 그 눈을 떠올리며 잠들었다. 이름도 모르는 사람의 눈이었다.",
  "나는 무슨 말을 해야 할지 몰라 손끝만 만지작거렸다. 그런데 그 침묵이 어색하지 않았고, 오히려 이 사람과는 말을 아껴도 된다는 생각이 먼저 들었다. 그 생각이 들었을 때, 나는 이 장면을 잊지 않겠다고 마음 한쪽에 적어 두었다. 이런 순간은 오래 준비해도 오지 않는다는 걸, 그때 처음 알 것 같았다.",
  "그 얼굴을 알아본 것도 아닌데 어딘가 반가웠다. 설명할 수 없는 반가움은 대개 오래 남는다는 걸, 그때는 아직 몰랐다. 나는 아무 일도 아닌 척 시선을 내렸지만, 귀는 그쪽 소리를 계속 따라가고 있었다. 그날의 반가움은 며칠이 지나도 줄지 않았다. 오히려 하루에 한 번씩 다시 올라왔다."
];
const MEET_END = {
  육합: ['"여기, 조금 비켜도 될까요." 묻는 말에 나는 대답 대신 자리를 조금 옮겼다. 그 사람이 옆에 오자 같은 것을 보는 각도까지 비슷해져서, 대화를 시작하지 않아도 이미 한참 이야기한 기분이었다. 헤어질 때 우리는 서로의 이름을 그제야 물었고, 그 늦음이 어색하지 않았다. 돌아오는 길에 나는 그 이름을 소리 내어 한 번 불러 보았다.'],
  삼합: ['"이거, 재밌어요?" 같은 것을 보고 있는 눈이 나와 똑같아서, 나는 대답 대신 웃었다. 그러자 그 사람도 웃었고, 그 웃음이 신호가 되어 이야기가 길어졌다. 그날 이후 우리는 같은 것을 오래 바라보는 사람이 되었다. 그날의 대화는 지금도 내가 힘들 때 꺼내 보는 장면이다.'],
  충: ['"혹시… 그거, 제가 보고 있던 건데요." 말이 끝나기도 전에 눈이 마주쳤다. 서로 한 발씩 물러서려다, 결국 둘 다 그 자리에 그대로 서 있었다. 그 몇 초가 길었고, 이상하게도 불쾌하지 않았다. 우리는 그날 서로의 이름도 묻지 않았지만, 다음에 마주칠 것이라는 건 둘 다 알고 있었다. 그날 이후로 그 자리를 지나칠 때마다 한 번씩 걸음을 늦춘다.'],
  원진: ['"저, 혹시 어디서…" 끝까지 말하지 못한 질문이 공기 중에 남았다. 그 사람도 같은 말을 꺼내려는 얼굴이었고, 우리는 그렇게 한참을 마주 보고 있었다. 결국 아무 결론도 나지 않았는데, 그 미완성이 오히려 오래 남았다. 돌아오는 길에 나는 그 얼굴만 몇 번이고 다시 떠올렸다. 그 얼굴을 설명할 말을 아직도 찾지 못했다.'],
  형: ['"여기, 잠깐 있어도 돼요?" 묻는 목소리가 낮았다. 나는 대답 대신 옆을 조금 비켜 주었고, 그 사람은 고맙다는 말 대신 아주 작게 웃었다. 서로 예의를 지키느라 말이 짧았지만, 그 짧은 사이에 이상하게 편안한 것이 있었다. 그날 우리는 필요한 말만 하고 헤어졌다. 그런데 그 짧은 시간이 오래 이어진 대화보다 또렷했다.'],
  파: ['"같이 있어도 될까요." 그 말이 끝나기 전에 이미 마음이 대답해 버렸다. 우리는 별것 아닌 이야기를 오래 했고, 그 이야기가 끝났을 때는 이미 해가 기울어 있었다. 헤어지기 직전, 그 사람이 한 번 돌아봤다. 나는 그 돌아봄을 한참 뒤에도 기억하고 있었다. 그 한 번의 돌아봄이 마지막 인사가 될 줄은 그때 몰랐다.'],
  none: ['"혹시 이거, 떨어뜨리셨어요?" 손끝에 닿은 것이 차가웠는데, 얼굴은 이상하게 뜨거웠다. 그 사람은 고맙다고 했고, 나는 괜찮다고 했다. 그날 우리는 각자 다른 방향으로 갔지만, 기억은 같은 자리에 남았다. 한참 뒤에야 나는 그때 미처 묻지 못한 말을 떠올렸다. 그 말은 끝내 하지 못한 채로 남았다.']
};
const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
function meetDayScore(me, bias, y, m, d) {
  const idx = dayIndexFromDate(y, m, d);
  const stem = idx % 10;
  const branch = idx % 12;
  const stemW = { 합: 20, 상생: 12, 같음: 6, 극: -8, 무관: 0 };
  const relW = { 육합: 18, 삼합: 14, 충: -12, 형: -8, 파: -6, 원진: -5 };
  const myNeed = needOf(me);
  const theirNeed = needOf(bias);
  let score = 0;
  score += stemW[stemRelOf(me.dayStem, stem).kind] ?? 0;
  score += Math.round((stemW[stemRelOf(bias.dayStem, stem).kind] ?? 0) * 0.8);
  const relMine = branchRelName(branch, me.dayBranch);
  const relTheirs = branchRelName(branch, bias.dayBranch);
  score += relMine ? relW[relMine] ?? 0 : 0;
  score += Math.round((relTheirs ? relW[relTheirs] ?? 0 : 0) * 0.8);
  for (const el of [STEM_EL[stem], BRANCH_EL[branch]]) {
    if (el === myNeed.primary)
      score += 7;
    else if (el === myNeed.secondary)
      score += 4;
    if (el === theirNeed.primary)
      score += 6;
    else if (el === theirNeed.secondary)
      score += 3;
  }
  score += (idx * 7 + me.dayStem * 3 + bias.dayStem * 5) % 5;
  return score;
}
export function luckyMeetDay(me, bias) {
  const t = kstToday();
  const base = Date.UTC(t.y, t.m - 1, t.d);
  const days = [];
  for (let i = 1;i <= 90; i++) {
    const dt = new Date(base + i * 86400000);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    days.push({ y, m, d, wd: dt.getUTCDay(), score: meetDayScore(me, bias, y, m, d) });
  }
  const isWeekend = (wd) => wd === 0 || wd === 5 || wd === 6;
  const nearestBest = (pool) => {
    if (!pool.length)
      return null;
    const max = Math.max(...pool.map((p) => p.score));
    return pool.find((p) => p.score >= max - 2) ?? pool[0];
  };
  const weekendBest = nearestBest(days.filter((x) => isWeekend(x.wd)));
  const weekdayBest = nearestBest(days.filter((x) => !isWeekend(x.wd)));
  const chosen = weekendBest && weekdayBest ? weekdayBest.score >= weekendBest.score + 12 ? weekdayBest : weekendBest : weekendBest ?? weekdayBest ?? days[0];
  return { y: chosen.y, m: chosen.m, d: chosen.d, wd: chosen.wd };
}
function biasMeetNovel(me, bias, biasName, day) {
  const seed = hashSeed(`${day.y}-${day.m}-${day.d}|${me.pillars.day.ko}|${bias.pillars.day.ko}|${me.pillars.year.ko}`);
  const pick = (arr, shift) => arr[(seed >>> shift) % arr.length];
  const placeEl = needOf(me).primary;
  const enterEl = bias.ohaeng.strongest;
  const rel = branchRelName(me.dayBranch, bias.dayBranch) ?? "none";
  const name = h0(biasName, "이", "가");
  const open = MEET_OPEN[day.m - 1];
  const place = pick(MEET_PLACE[placeEl], 3);
  const before = pick(MEET_BEFORE, 5);
  const enter = pick(MEET_ENTER[enterEl], 7).replace(/\{name\}/g, name);
  const gaze = pick(MEET_GAZE, 9);
  const end = pick(MEET_END[rel] ?? MEET_END.none, 11);
  return [open, place, before, enter, gaze, end];
}
const STAR_PULL = {
  자미: "중심이 있고 어딘가 품위가 있는 사람",
  천기: "머리 회전이 빠르고 계획이 뚜렷한 사람",
  태양: "밝고 시원하게 나서는 사람",
  무곡: "말보다 결과로 보여 주는 사람",
  천동: "함께 있으면 편안하게 웃게 되는 사람",
  염정: "분위기와 열기가 살아 있는 사람",
  천부: "든든하게 모아 두는 사람",
  태음: "섬세하고 조용히 챙겨 주는 사람",
  탐랑: "눈을 끄는 매력과 사교가 있는 사람",
  거문: "말이 잘 통하고 따져 볼 줄 아는 사람",
  천상: "균형을 잡고 조율하는 사람",
  천량: "노련하고 책임감이 강한 사람",
  칠살: "위기에서 앞장서는 사람",
  파군: "낡은 것을 바꾸는 과감한 사람",
  좌보: "옆에서 밀어 주는 사람",
  우필: "뒤에서 받쳐 주는 사람",
  문창: "말과 글이 정갈한 사람",
  문곡: "표현이 좋고 예술 쪽이 살아 있는 사람",
  천괴: "막힌 곳을 뚫어 주는 사람",
  천월: "지친 마음을 달래 주는 사람",
  녹존: "생활이 안정된 사람"
};
function palaceStarNames(p) {
  const names = p.empty ? p.borrowed : p.main;
  return names.length ? names.join(" · ") : "별이 비어 있는 자리";
}
const DAY_STYLE = {
  갑: "곧게 뻗어 나가는 결",
  을: "덩굴처럼 감아 오르는 결",
  병: "밝게 터지는 결",
  정: "은근하게 오래 타는 결",
  무: "산처럼 버티는 결",
  기: "너른 밭처럼 받아 주는 결",
  경: "칼처럼 단단한 결",
  신: "보석처럼 맑고 예민한 결",
  임: "강물처럼 깊게 흐르는 결",
  계: "비처럼 조용히 스며드는 결"
};
function fitVariant(base, tail, variants, max) {
  for (const v of variants) {
    const out = v ? `${base}${v} ${tail}` : `${base}${tail}`;
    if ([...out].length <= max)
      return out;
  }
  return `${base}${tail}`;
}
function palacePullText(p, kind, biasName, bias) {
  const main = p.empty ? p.borrowed : p.main;
  const uniq = (arr) => [...new Set(arr)];
  const pulls = uniq(main.map((n) => STAR_PULL[n]).filter((x) => !!x));
  const place = kind === "bu" ? "부처궁" : "교우궁";
  const open = main.length ? `내 명반의 ${place}에는 ${main.join(" · ")} 자리가 앉아 있습니다.` : `내 명반의 ${place}에는 정해진 별이 없습니다. 대신 한 가지 모양에 매이지 않고, 그때그때 마음이 가는 쪽을 따르는 자리입니다.`;
  const pull = pulls.length ? pulls.slice(0, 2).join(", ") : "";
  const lucky = p.lucky.length ? ` 곁에는 ${p.lucky.join(" · ")} 별이 같이 있어서, 그런 사람 앞에서는 마음이 쉽게 열리죠.` : "";
  const dm = STEMS[bias.dayStem];
  const style = DAY_STYLE[dm] ?? "자기 결을 숨기지 않는 결";
  const el = bias.ohaeng.strongest;
  if (kind === "bu") {
    const first = pull ? `이 자리는 무엇보다 ${pull} 쪽을 먼저 알아보는 곳이라, 그런 결이 눈앞에 나타나면 이유를 따지기 전에 마음이 먼저 움직입니다.` : "그래서 정해진 취향보다 그 순간의 표정과 분위기에 먼저 반응합니다.";
    const base = `${open} ${first}${lucky} ` + `${h0(biasName, "은", "는")} ${style} 쪽이고, ${el} 기운이 가장 또렷한 사람이라, 그 결이 말투와 표정에 그대로 배어 있죠. `;
    const tail = "그래서 여럿 중에 이 사람에게만 시선이 머물고, 이 끌림을 우연이라 하기엔 너무 정확합니다.";
    const out = fitVariant(base, tail, ["같은 말도 다르게 들리고, 같은 표정도 오래 보게 됩니다.", "같은 표정은 유독 오래 보게 됩니다.", ""], 338);
    return [...out].length < 272 ? `${out} 그 자리는 오래 잠들어 있다가 이 사람 앞에서 다시 깨어나죠.` : out;
  }
  const first = pull ? `이 자리는 사람들 사이에서 ${pull} 쪽에 마음을 열고, 한 번 편이 되기로 한 사람은 끝까지 응원하는 곳입니다.` : "그래서 누구를 편으로 정하기까지는 시간이 걸리지만, 한 번 정하면 오래 곁에 남는 자리입니다.";
  const base = `${open} ${first}${lucky} 무대 위에서 그 결을 숨기지 않는 ${h0(biasName, "을", "를")} 볼 때마다 이 자리가 먼저 반응하죠. `;
  const tail = "여럿 중에 하필 이 사람이 눈에 들어온 것도, 내 교우궁이 오래 기다린 모양과 이 사람의 결이 맞아떨어졌기 때문입니다.";
  const out = fitVariant(base, tail, ["같은 장면을 남들보다 오래 붙들고, 잘한 날의 기억을 오래 데워 다음 응원으로 넘깁니다.", "잘한 날의 기억을 오래 데워 다음 응원으로 넘깁니다.", ""], 338);
  return [...out].length < 272 ? `${out} 그 마음은 한 번 열리면 좀처럼 닫히지 않죠.` : out;
}
export function secBias(me, bias, biasName, myJami = null) {
  const score = biasScore(me, bias);
  const need = needOf(bias);
  const myNeed = needOf(me);
  const fillToThem = fillCheck(me, bias, need);
  const fillToMe = fillCheck(bias, me, myNeed);
  const dayAnimal = BRANCH_ANIMAL[bias.dayBranch];
  const dm = STEMS[bias.dayStem];
  const person = PERSONALITY_LINES[dm];
  const tripleEl = bias.ohaeng.strongest;
  const triple = TRIPLE_KEYWORDS[tripleEl];
  const A = {
    id: "bi-six",
    heading: `${biasName} 사용법, 마음과 취향`,
    kicker: "마음을 여는 쪽, 서운해지는 지점",
    blocks: [
      { type: "p", text: `태어난 날의 동물은 ${bias.iljuAnimal}입니다. ${DAY_ANIMAL_SAME_LINE[dayAnimal] ?? ""}` },
      { type: "p", text: `타고난 기질은 ${person.day}` },
      { type: "p", text: `가장 강한 결은 ${tripleEl} 기운, '${triple.kw}'이죠. ${triple.line}` },
      { type: "p", text: `사람을 볼 때도 이쪽을 먼저 봅니다. ${need.primary} 기운이 모자란 사주라 ${NEED_LINE[need.primary].split(" — ")[1] ?? NEED_LINE[need.primary]} 쪽에 마음이 먼저 가고, 그다음으로 ${NEED_LINE[need.secondary].split(" — ")[1] ?? NEED_LINE[need.secondary]} 쪽을 봅니다.` },
      { type: "sub", text: "서운할 때, 마음이 접히는 곳" },
      { type: "p", text: BIAS_HURT[dm] },
      { type: "p", text: BIAS_HURT_EL[tripleEl] },
      { type: "sub", text: "이 말 한마디면 풀리는 순간" },
      { type: "p", text: BIAS_MELT[dm] },
      { type: "p", text: BIAS_MELT_EL[tripleEl] }
    ]
  };
  const likeParts = [];
  if (me.dayStem === bias.dayStem) {
    likeParts.push("태어난 날의 결이 같은 사주라 말의 속도와 반응하는 방식이 닮았습니다. 설명하지 않아도 통하는 순간이 자주 오죠.");
  }
  if (me.ohaeng.strongest === bias.ohaeng.strongest) {
    likeParts.push(`두 사람 모두 ${me.ohaeng.strongest} 기운이 가장 또렷한 편이라, ${TRIPLE_KEYWORDS[me.ohaeng.strongest].kw} 쪽이 비슷합니다. 기분이 상하는 지점도 풀리는 방식도 닮았죠.`);
  }
  if (me.dayMaster.ohaeng === bias.dayMaster.ohaeng && me.dayStem !== bias.dayStem) {
    likeParts.push(`태어난 날의 기운도 같은 쪽이라, 좋아하는 것과 싫어하는 것의 결이 비슷합니다.`);
  }
  const yearRel = branchRelName(me.yearBranch, bias.yearBranch);
  if (yearRel === "육합" || yearRel === "삼합")
    likeParts.push("태어난 띠도 서로 잘 붙는 결이라, 처음 만난 자리에서 어색함이 오래가지 않죠.");
  if (me.dayBranch === bias.dayBranch)
    likeParts.push(`태어난 날의 동물까지 ${bias.iljuAnimal}로 같아서, 좋아하는 것과 지치는 지점이 겹칩니다.`);
  if (!likeParts.length) {
    likeParts.push(`사주 온도가 ${me.ohaeng.temp}°C와 ${bias.ohaeng.temp}°C로 크게 벌어지지 않습니다. 처음 만났을 때 '이 사람 편하다'는 느낌이 먼저 오는 조합이죠.`);
  }
  const EXPR_OF = {
    목: "먼저 나아가며 확인하는 쪽",
    화: "마음이 뜨거워지면 바로 표현하는 쪽",
    토: "천천히 받아들이고 오래 담아 두는 쪽",
    금: "기준을 세우고 정확하게 말하는 쪽",
    수: "오래 생각한 뒤에 꺼내는 쪽"
  };
  const diffParts = [];
  if (score.temp.gap >= 7) {
    diffParts.push(`마음이 뜨거워지는 타이밍이 다릅니다. 온도 차이가 ${score.temp.gap}도라 한 사람은 마음이 먼저 뜨거워지고, 한 사람은 확인한 뒤에 천천히 데워지죠. 연락의 빈도와 고백의 속도가 달라서 조급해지는 지점이 여기입니다.`);
  } else if (me.dayMaster.ohaeng !== bias.dayMaster.ohaeng) {
    diffParts.push(`마음이 움직이는 결이 다릅니다. ${h0(biasName, "은", "는")} ${EXPR_OF[bias.dayMaster.ohaeng]}이고, 나는 ${EXPR_OF[me.dayMaster.ohaeng]}입니다. 같은 일을 겪어도 먼저 반응하는 자리가 달라서, 한쪽이 '왜 저러지' 싶은 순간이 생기죠.`);
  } else {
    diffParts.push("속도도 결도 비슷한 사이라 다툼은 적은 편입니다. 대신 둘 다 먼저 말을 꺼내지 않아서, 마음이 있어도 확인이 늦어지는 것이 이 조합의 다름이죠.");
  }
  if (score.temp.gap >= 3 && score.temp.gap < 7) {
    diffParts.push(`온도 차이는 ${score.temp.gap}도입니다. 한 사람이 먼저 표현하고, 한 사람이 한 박자 늦게 따라오죠. 늦게 오는 쪽은 마음을 정리하는 시간이 필요하다고 보시면 서운함이 줄어듭니다.`);
  }
  if (score.stem.kind === "극") {
    diffParts.push("말하는 방식도 부딪히는 자리가 있습니다. 한 사람은 곧게 말하고, 한 사람은 돌려서 말해서 같은 말도 다르게 들리죠.");
  } else if (score.stem.kind === "무관") {
    diffParts.push("말하는 결이 서로 닮지 않아서, 같은 대화를 해도 받아들이는 지점이 다릅니다.");
  } else if (score.temp.gap < 7) {
    diffParts.push("그래도 말하는 결은 서로 잘 맞물려서, 다툰 뒤에 풀리는 속도는 빠른 편입니다.");
  }
  if (score.ilju.rel === "충" || score.ilju.rel === "원진") {
    diffParts.push("부딪히는 날에는 결론을 내리지 마시고 하루를 두시죠. 하루만 지나면, 아까의 말이 얼마나 날카로웠는지 마음이 먼저 알아챕니다.");
  }
  const fillParts = [];
  if (fillToThem.fills) {
    const el = fillToThem.primary >= 1 ? need.primary : need.secondary;
    fillParts.push(`${h0(biasName, "이", "가")} 목말라 하는 쪽은 ${el} 기운이고, 그 기운은 내가 가진 쪽이라 ${h0(biasName, "이", "가")} 흔들릴 때 내가 먼저 자리를 잡아 주는 편입니다.`);
  }
  if (fillToMe.fills) {
    const el = fillToMe.primary >= 1 ? myNeed.primary : myNeed.secondary;
    fillParts.push(`반대로 내게 부족한 ${el} 기운은 ${biasName} 쪽에 넉넉히 있습니다. 내가 지칠 때 채워 주는 자리가 되죠.`);
  }
  if (!fillParts.length) {
    fillParts.push("서로의 빈자리를 직접 채우는 기운은 많지 않습니다. 대신 두 사람의 강한 기운이 정면으로 부딪히지 않아서, 함께 있을 때 서로의 속도를 흔들지 않는다는 것. 그게 이 관계의 보완입니다.");
  }
  const shPrimary = shineMonths(me, bias, [2027]);
  const shFallback = shPrimary.best.length ? null : shineMonths(me, bias);
  const shMonths = shPrimary.best.length ? shPrimary.best : shFallback?.best ?? [];
  const shYear = shPrimary.best.length ? 2027 : shMonths[0]?.year ?? kstToday().y + 1;
  const shTop = shMonths.filter((m) => m.year === shYear).slice(0, 2);
  const shPick = [...shTop].sort((a, b) => a.month - b.month);
  const shMonthLabel = shPick.map((m) => `${m.month}월`).join(" · ");
  const shNote = shTop[0]?.note ?? "";
  const shWhy = shNote.includes("그 사람의 속마음 자리") && shNote.includes("내 속마음 자리") ? "두 사람의 속마음 자리가 함께 열리는 달이라, 미뤄 둔 마음을 꺼내기에 가장 좋은 때입니다." : shNote.includes("그 사람의 속마음 자리") ? `${biasName}의 속마음 자리가 열리는 달이라, 먼저 다가가면 받아 주기 좋은 때죠.` : shNote.includes("내 속마음 자리") ? "내 속마음 자리가 열리는 달이라, 표현이 평소보다 자연스럽게 나옵니다." : "흐름이 부드럽게 열리는 달이라, 먼저 연락하기 좋은 때입니다.";
  const B = {
    id: "bi-us",
    heading: "두 사람의 케미",
    kicker: "닮은 점, 다른 점, 채워 주는 자리",
    blocks: [
      { type: "bar", label: "설렘 지수", pct: score.spark },
      { type: "bar", label: "속마음 끌림", pct: score.axes.find((a) => a.key === "mind").value },
      { type: "bar", label: "오행 케미", pct: score.axes.find((a) => a.key === "energy").value },
      { type: "bar", label: "기운 보완", pct: fillPercent(me, bias) },
      { type: "sub", text: "닮은 점, 설명하지 않아도 통하는 곳" },
      { type: "p", text: likeParts.join(" ") },
      { type: "sub", text: "다른 점, 속도가 어긋나는 지점" },
      { type: "p", text: diffParts.join(" ") },
      { type: "sub", text: "서로 채워 주는 자리" },
      { type: "p", text: fillParts.join(" ") },
      ...shMonthLabel ? [{ type: "sub", text: `${shYear}년 두 분의 기운이 가장 빛나는 달, ${shMonthLabel}` }, { type: "p", text: shWhy }] : []
    ]
  };
  const meet = luckyMeetDay(me, bias);
  const meetLabel = `${meet.y}년 ${meet.m}월 ${meet.d}일 ${WEEKDAY_KO[meet.wd]}요일`;
  const C = {
    id: "bi-first",
    heading: "첫 만남의 기록",
    kicker: "사주가 정해 준 다음 길일",
    blocks: [
      { type: "sub", text: `${meetLabel}, 두 분이 마주칠 가능성이 가장 높은 날` },
      ...biasMeetNovel(me, bias, biasName, meet).map((text) => ({ type: "p", text }))
    ]
  };
  const gyoPalace = myJami ? myJami.palaces.find((p) => p.name === "교우궁" || p.name === "노복궁") ?? myJami.palaces[7] ?? null : null;
  const buPalace = myJami ? myJami.bucheoPalace : null;
  const D = {
    id: "bi-jami",
    heading: "자미두수로 보는 나의 최애 자리",
    kicker: "내가 끌리는 쪽, 내가 응원하는 쪽",
    blocks: myJami && buPalace && gyoPalace ? [
      { type: "p", text: "태어난 시간으로 세운 내 자리에서, 마음이 먼저 반응하는 두 곳을 읽었습니다. 하나는 본능적으로 끌리는 자리, 다른 하나는 응원하게 되는 자리죠." },
      { type: "kv", label: "부처궁 · 본능적으로 끌리는 자리", value: palaceStarNames(buPalace), text: palacePullText(buPalace, "bu", biasName, bias) },
      { type: "kv", label: "교우궁 · 동경하고 응원하게 되는 자리", value: palaceStarNames(gyoPalace), text: palacePullText(gyoPalace, "gyo", biasName, bias) }
    ] : [
      { type: "p", text: "내 생년월일을 넣을 때 태어난 시간까지 적어 주시면, 자미두수로 보는 내가 끌리는 자리(부처궁과 교우궁)가 열립니다." },
      { type: "p", text: "최애의 태어난 시간은 몰라도 됩니다. 내 시간 하나만 있으면 계산되죠." }
    ]
  };
  return [A, B, C, D];
}
export function secLifetimeOverview(c, jami) {
  const v = wealthVessel(c);
  const ci = careerInfo(c, jami);
  const stars = bucheoStars(jami);
  const guest = stars.map((n) => LT_STAR_GUEST[n]).filter((s) => !!s);
  const score = Math.round((v.vessel + ci.fit) / 2);
  const band = score >= 80 ? { title: "탄탄하게 이어지는 평생", line: "돈의 그릇과 일의 그릇이 함께 단단한 사주입니다. 흐름이 끊기지 않고 이어지는 편이라, 한 번 잡은 리듬을 오래 가져가는 쪽이 유리하죠. 리듬을 지키는 힘이 곧 평생의 힘이죠." } : score >= 65 ? { title: "차곡차곡 쌓이는 평생", line: "돈의 그릇과 일의 그릇이 무난하게 맞물리는 사주입니다. 크게 한 번에 뛰기보다 차곡차곡 쌓을 때 값이 오르는 결이죠. 쌓는 속도가 곧 이 사주의 속도죠." } : score >= 50 ? { title: "흐름을 타면 커지는 평생", line: "돈의 그릇과 일의 그릇 중 한쪽이 먼저 커져야 다른 쪽도 따라오는 사주입니다. 잘되는 쪽을 먼저 키우는 게 순서죠. 순서만 지키면 흐름이 금세 커지죠." } : { title: "자기 속도로 가는 평생", line: "돈의 그릇과 일의 그릇이 아직 자리를 잡는 중인 사주입니다. 남과 견주지 말고 한 가지를 끝내는 쪽이 먼저죠. 끝낸 경험이 다음 그릇을 열죠." };
  const strong = c.ohaeng.strongest;
  const strongWord = ELEM_PLAIN[strong] ?? strong;
  const gapText = c.ohaeng.missing.length ? `비어 있는 기운은 ${c.ohaeng.missing.map((e) => ELEM_PLAIN[e] ?? e).join("과 ")}입니다` : "다섯 기운이 고르게 차 있습니다";
  const soften = (text) => text.replaceAll("하십시오", "시면 좋습니다");
  const asParagraphs = (blocks) => blocks.map((b) => b.type === "p" || b.type === "oneline" ? { type: "p", text: soften(b.text) } : b);
  const personalityBlocks = asParagraphs(secPersonality(c).blocks);
  const traits = secZodiac(c).find((sec) => sec.id === "zi-traits");
  const shineEnd = traits ? traits.blocks.findIndex((b) => b.type === "sub" && b.text.startsWith("과해질 때")) : -1;
  const shineBlocks = traits ? traits.blocks.slice(0, shineEnd > 0 ? shineEnd : traits.blocks.length) : [];
  const wealthBlocks = (secWealth(c)[0]?.blocks ?? []).map((b) => b.type === "score" ? { type: "p", text: soften(`재물 그릇은 '${b.band ?? v.band.title}'에 가깝습니다. ${b.note ?? ""}`) } : b.type === "p" ? { type: "p", text: soften(b.text) } : b);
  const meetBlocks = asParagraphs(secLoveFortune(c, jami).find((sec) => sec.id === "lf-meet")?.blocks ?? []);
  return [
    {
      id: "lt-overview",
      heading: "평생 사주 총평",
      kicker: "한 사람의 평생 흐름",
      blocks: [
        { type: "oneline", text: `평생을 한 줄로 읽으면 '${band.title}'입니다. 돈의 그릇과 일의 그릇이 맞물려 가는 흐름이 당신의 평생이죠.` },
        { type: "sub", text: "타고난 성격" },
        ...personalityBlocks,
        ...shineBlocks,
        { type: "p", text: "이렇게 타고난 결이 평생을 끌고 가는 방식은 돈과 일과 사랑이 맞물리는 자리에서 가장 또렷해지는 편이에요. 성격이 방향을 정하면 돈이 머무는 모양과 일이 빛나는 자리, 곁에 오는 사람의 결까지 그 흐름을 따라오니까요." },
        { type: "p", text: `평생의 밑바탕은 온도 ${c.ohaeng.temp}°C, ${c.ohaeng.label} 사주죠. 가장 강한 기운은 ${strong}, ${strongWord}입니다. ${gapText}. 강한 기운을 일과 돈의 양쪽에 나눠 쓰는 게 평생의 리듬이죠.` },
        { type: "p", text: `돈의 그릇을 보면 '${v.band.title}'에 가깝죠. ${v.band.line} ${CAREER_GATE_LINES[v.gate]}` },
        { type: "p", text: `일의 그릇을 보면 '${ci.band.title}'에 가깝죠. ${ci.band.line} ${tempWorkLine(c.ohaeng.temp)}` },
        { type: "p", text: `사랑에서는 만나는 사람의 결이 평생의 흐름을 바꾸죠. ${v.vessel >= ci.fit ? "돈이 먼저 안정돼야 마음도 안정되는 편이라, 생활의 기반을 먼저 다지는 게 사랑에도 좋습니다." : "일에서 인정받는 시기에 사람과의 관계도 함께 풀리는 편이라, 일과 사랑을 따로 떼어 보지 않는 게 좋습니다."}` },
        jami && guest.length ? { type: "p", text: `배우자 자리에는 ${guest.join(", ")}의 결이 놓여 있죠. 그런 사람이 곁에 오면 결정이 빨라지고, 결정이 빨라지면 평생의 흐름도 앞으로 나아갑니다.` } : { type: "p", text: "태어난 시간을 넣으면 배우자 자리의 별까지 읽을 수 있습니다. 생년월일과 함께 태어난 시간을 넣으면 이 자리가 열리죠." },
        { type: "p", text: "평생의 흐름은 하루아침에 바뀌지 않죠. 돈의 그릇을 키우는 일, 일의 그릇을 넓히는 일, 곁에 두는 사람을 고르는 일이 10년 단위로 쌓이면서 방향이 바뀝니다. 세 가지가 함께 움직일 때 흐름이 가장 크게 열립니다." },
        { type: "p", text: "그러니 이 평생은 남의 속도와 견주며 조급해할 이야기가 아니에요. 타고난 결을 알고 빛나는 강점을 제자리에 쓰는 동안, 흐름은 자기 속도로 단단해지는 편이니까요. 오늘 할 수 있는 작은 한 가지를 정해 두는 것, 그게 첫걸음인 셈이죠." }
      ]
    },
    {
      id: "lt-flow",
      heading: "돈·일·사랑의 흐름",
      kicker: "따로가 아니라 함께 흐릅니다",
      blocks: [
        { type: "p", text: `돈의 그릇과 일의 그릇을 견주면, ${v.vessel >= ci.fit ? "돈이 머무는 힘이 일보다 한 발 앞서 있는 사주죠. 버는 통로를 늘리기보다 들어온 돈을 지키는 습관이 먼저입니다." : "일의 그릇이 돈의 그릇보다 한 발 앞서 있는 사주죠. 실력이 돈으로 바뀌는 데 시간이 걸리니, 통로를 넓히는 쪽이 먼저입니다."}` },
        { type: "p", text: `지금 흐름은 '${ci.moveBand.title}'입니다. ${soften(ci.moveBand.line)} 일이 흔들리는 달에는 사람 사이도 같이 흔들립니다. 그럴 때 다른 한쪽을 붙잡아 두면 흐름이 다시 잡히죠.` },
        { type: "p", text: "사랑에서는 만나는 사람의 씀씀이가 내 돈의 흐름까지 바꿉니다. 돈이 새는 자리는 대개 사람과의 관계에서 생기죠. 빌려주는 돈과 같이 쓰는 돈에 기준을 세우면 사랑도 돈도 함께 지켜집니다." },
        { type: "sub", text: "타고난 재물 그릇" },
        ...wealthBlocks,
        { type: "sub", text: "좋은 인연 만나는 법" },
        ...meetBlocks,
        { type: "p", text: "돈과 일과 사랑은 결국 같은 흐름 위에 있어요. 돈이 머무는 구조를 만들면 마음이 안정되고, 마음이 안정되면 좋은 사람을 알아보는 눈도 맑아지는 편이니까요. 세 가지를 한 번에 바꾸려 하지 말고, 이번 달에는 한 가지만 정해 꾸준히 해 보시면 좋습니다. 흐름은 그렇게 한쪽부터 열리기 시작하는 셈이죠." }
      ]
    }
  ];
}
const LT_STAR_GUEST = {
  자미: "중심을 잡아 주는 사람",
  천기: "다음 수를 미리 그려 주는 사람",
  태양: "어두운 날 먼저 웃어 주는 사람",
  무곡: "말보다 손이 먼저 나가는 사람",
  천동: "무거운 자리에서도 웃음을 건지는 사람",
  염정: "마음이 뜨거워 먼저 달려오는 사람",
  천부: "차곡차곡 모아 두는 사람",
  태음: "말하지 않아도 알아채는 사람",
  탐랑: "어디서든 분위기를 밝히는 사람",
  거문: "말로 길을 정리해 주는 사람",
  천상: "두 사람 사이를 맞춰 주는 사람",
  천량: "한번 세운 약속은 끝까지 지키는 사람",
  칠살: "어려울 때 앞에 서는 사람",
  파군: "낡은 것을 정리하고 새로 시작하는 사람",
  문창: "배울 것을 먼저 찾아 주는 사람",
  문곡: "한마디로 마음을 풀어 주는 사람",
  좌보: "옆에서 밀어 주는 사람",
  우필: "뒤에서 받쳐 주는 사람",
  천괴: "닫힌 문을 뚫어 주는 사람",
  천월: "지친 마음을 회복시켜 주는 사람",
  녹존: "생활을 든든하게 잡아 주는 사람"
};
const LT_GUEST = {
  쥐: {
    tone: "눈치가 빠르고 계산이 밝은 사람",
    work: "일이 꼬였을 때 빠져나갈 길을 가장 먼저 찾아내죠",
    heart: "당신이 말로 다 하지 못한 서운함을 먼저 집어냅니다"
  },
  소: {
    tone: "말수는 적어도 맡은 일을 조용히 끝내는 사람",
    work: "급하게 보이는 일보다 오래 가는 일에서 힘을 쓰죠",
    heart: "다툰 다음 날 먼저 밥을 차려 놓는 쪽입니다"
  },
  호랑이: {
    tone: "결단이 빠르고 앞에 서는 것을 두려워하지 않는 사람",
    work: "미뤄 둔 결정을 대신 끊어 주죠",
    heart: "당신이 망설이는 사이 먼저 손을 내밉니다"
  },
  토끼: {
    tone: "부드럽고 다정해 곁에 있으면 말의 속도가 느려지는 사람",
    work: "사람 사이의 긴장을 풀어 회의를 부드럽게 만들죠",
    heart: "당신이 흥분한 날에도 목소리를 낮춰 받아 줍니다"
  },
  용: {
    tone: "크게 보고 크게 벌이는 사람",
    work: "작게 굴러가던 일을 판으로 키워 내죠",
    heart: "당신이 말한 꿈을 농담으로 넘기지 않습니다"
  },
  뱀: {
    tone: "말이 적고 관찰이 깊은 사람",
    work: "사람의 속을 읽어 협상에서 앞서게 하죠",
    heart: "설명하지 않아도 당신의 기분을 먼저 압니다"
  },
  말: {
    tone: "발이 빠르고 사람을 잘 만나는 사람",
    work: "새로운 자리와 거래처를 열어 오죠",
    heart: "당신을 집 밖으로 끌어내 답답함을 풀어 줍니다"
  },
  양: {
    tone: "공감이 깊고 남의 사정을 오래 기억하는 사람",
    work: "팀의 불만을 대신 들어 주고 정리하죠",
    heart: "당신이 힘들다고 말하기 전에 먼저 물어봅니다"
  },
  원숭이: {
    tone: "재주가 많고 손이 빠른 사람",
    work: "막힌 일을 전혀 다른 방식으로 뚫죠",
    heart: "당신을 웃게 하는 데 진심인 사람입니다"
  },
  닭: {
    tone: "정확하고 약속을 지키는 사람",
    work: "마감과 숫자를 끝까지 챙기죠",
    heart: "당신의 흐트러진 하루를 조용히 정리해 줍니다"
  },
  개: {
    tone: "의리가 있고 한번 정하면 오래 가는 사람",
    work: "어려운 시기에 끝까지 남아 일하죠",
    heart: "당신이 실수한 날에도 편을 바꾸지 않습니다"
  },
  돼지: {
    tone: "베풀 줄 알고 크게 담는 사람",
    work: "사람을 모으고 판을 넓히는 자리에서 강하죠",
    heart: "당신이 준 것보다 더 돌려주는 쪽입니다"
  }
};
const LT_FILL_PERSON = {
  목: "새로 시작하는 사람",
  화: "먼저 말을 걸고 먼저 웃는 사람",
  토: "약속을 지키고 중심을 잡아 주는 사람",
  금: "끝을 맺고 정리해 주는 사람",
  수: "생각이 깊고 흐름을 읽는 사람"
};
const LT_FILL_HELP = {
  목: "당신이 미뤄 둔 시작을 대신 열어 줍니다",
  화: "식어 가는 마음에 다시 불을 붙여 줍니다",
  토: "당신이 흔들리는 날 중심을 잡게 해 줍니다",
  금: "벌여 둔 일을 끝까지 맺게 해 줍니다",
  수: "조급해지는 순간 한 박자 늦춰 주고, 판을 넓게 보게 합니다"
};
const LT_CHEONEUL = {
  0: [1, 7],
  4: [1, 7],
  6: [1, 7],
  1: [0, 8],
  5: [0, 8],
  2: [11, 9],
  3: [11, 9],
  8: [3, 5],
  9: [3, 5],
  7: [2, 6]
};
const LT_TAEGEUK = {
  0: [0, 6],
  1: [0, 6],
  2: [3, 9],
  3: [3, 9],
  4: [4, 10, 1, 7],
  5: [4, 10, 1, 7],
  6: [2, 11],
  7: [2, 11],
  8: [5, 8],
  9: [5, 8]
};
const LT_WOLDEOK_STEM = (monthBranch) => [2, 6, 10].includes(monthBranch) ? 2 : [8, 0, 4].includes(monthBranch) ? 8 : [5, 9, 1].includes(monthBranch) ? 6 : 0;
const LT_CHEONDEOK = {
  2: { stem: 3 },
  3: { branch: 8 },
  4: { stem: 8 },
  5: { stem: 7 },
  6: { branch: 11 },
  7: { stem: 0 },
  8: { stem: 9 },
  9: { branch: 2 },
  10: { stem: 2 },
  11: { stem: 1 },
  0: { branch: 5 },
  1: { stem: 6 }
};
const LT_NOBLE_STAR_TEXT = {
  천을귀인: "어려울 때 먼저 손을 내미는 사람이 나타나는 기운이에요. 혼자 버티는 힘보다 곁에 사람이 모이는 힘이 복으로 붙는 편이라, 힘들 때일수록 혼자 삭이지 말고 한 사람에게만이라도 먼저 말해 두는 쪽이 이 기운을 쓰는 법이거든요.",
  월덕귀인: "주변 사람과 부딪혀도 크게 상하지 않게 완충해 주는 기운이에요. 갈등이 생긴 자리에서 중간을 맞춰 주는 사람이 나타나거나, 내 말이 생각보다 부드럽게 닿는 경우가 많은 편이죠. 다툼이 커지기 전에 한 번만 먼저 양보하면, 그 한 번이 관계를 오래 지키는 셈이에요.",
  천덕귀인: "위기에서 한 번은 숨을 돌릴 틈이 생기는 기운이에요. 일이 꼬인 날에도 결정적인 순간에 도움을 주는 사람이나 우연한 계기가 붙는 편이라, 막힌 자리에서는 무리하게 밀기보다 하루만 기다려 보는 쪽이 이 기운과 잘 맞아요.",
  태극귀인: "시작한 일을 끝까지 이어 붙이는 기운이에요. 한 분야를 오래 파고들수록 깊이가 생기고, 그 깊이를 알아보는 사람이 인연으로 붙는 편이죠. 얕게 여러 개를 벌이기보다 하나를 오래 붙드는 쪽이, 이 기운이 가장 크게 빛나는 길인 셈이에요."
};
const LT_PILLAR_PLACE = {
  year: "태어난 해 자리 — 윗사람과 오래된 인연 쪽에서 먼저 드러나는 편이에요.",
  month: "태어난 달 자리 — 일하는 자리와 사회생활 쪽에서 먼저 드러나는 편이에요.",
  day: "태어난 날 자리 — 가까운 사람과 내 일상 쪽에서 먼저 드러나는 편이에요.",
  hour: "태어난 시간 자리 — 나중에, 조용히 도와주는 사람 쪽에서 드러나는 편이에요."
};
function lifetimeNobleStars(c) {
  const pillars = [
    { key: "year", stem: c.pillars.year.stem, branch: c.pillars.year.branch },
    { key: "month", stem: c.pillars.month.stem, branch: c.pillars.month.branch },
    { key: "day", stem: c.pillars.day.stem, branch: c.pillars.day.branch },
    ...c.pillars.hour ? [{ key: "hour", stem: c.pillars.hour.stem, branch: c.pillars.hour.branch }] : []
  ];
  const monthBranch = c.pillars.month.branch;
  const cheondeok = LT_CHEONDEOK[monthBranch] ?? {};
  const checks = [
    { name: "천을귀인", hit: (p) => (LT_CHEONEUL[c.dayStem] ?? []).includes(p.branch) },
    { name: "월덕귀인", hit: (p) => p.stem === LT_WOLDEOK_STEM(monthBranch) },
    { name: "천덕귀인", hit: (p) => cheondeok.stem != null && p.stem === cheondeok.stem || cheondeok.branch != null && p.branch === cheondeok.branch },
    { name: "태극귀인", hit: (p) => (LT_TAEGEUK[c.dayStem] ?? []).includes(p.branch) }
  ];
  return checks.map((check) => ({ name: check.name, places: pillars.filter(check.hit).map((p) => p.key) })).filter((found) => found.places.length > 0);
}
export function secLifetimeNoble(c) {
  const nobles = partnersByRel(c.dayBranch, ["육합", "삼합"]);
  const meAnimal = BRANCH_ANIMAL[c.dayBranch];
  const gap = c.ohaeng.missing[0] ?? c.ohaeng.weakest;
  const gapFromMissing = c.ohaeng.missing.length > 0;
  const nobleStars = lifetimeNobleStars(c);
  const blocks = [
    { type: "p", text: `평생 곁에 두면 인생이 열리는 사람이 있습니다. 태어난 날의 동물이 ${meAnimal}${particle(meAnimal, "이라", "라")}, 그 동물과 잘 붙는 띠와 같은 방향을 보는 띠가 귀인 자리로 옵니다.` },
    ...nobles.map((n) => {
      const g = LT_GUEST[n.animal];
      return {
        type: "kv",
        label: `${n.animal}띠`,
        value: `${REL_KIND_PLAIN[n.rel] ?? "잘 맞는"} 띠`,
        text: `${g.tone}${particle(g.tone, "이죠", "죠")}. ${g.work}. ${g.heart}.`
      };
    }),
    { type: "sub", text: "사주 안에 타고난 귀인 기운" },
    ...nobleStars.length ? nobleStars.map((found) => ({
      type: "kv",
      label: found.name,
      value: found.places.map((key) => LT_PILLAR_PLACE[key]?.split(" — ")[0] ?? key).join(" · "),
      text: `${LT_NOBLE_STAR_TEXT[found.name] ?? ""} ${found.places.map((key) => `${found.name}은 ${LT_PILLAR_PLACE[key] ?? ""}`).join(" ")}`
    })) : [{ type: "p", text: "사주 안에 이름표가 붙은 귀인 기운은 또렷하게 보이지 않는 편이에요. 그렇다고 사람 복이 없다는 뜻은 아니거든요. 이 사주는 기다리면 오는 귀인보다, 내가 먼저 손을 내밀 때 생기는 인연이 더 단단하게 남는 쪽이니까요." }],
    { type: "sub", text: gapFromMissing ? "비어 있는 기운을 채워 주는 사람" : "가장 얇은 기운을 채워 주는 사람" },
    {
      type: "p",
      text: `이 사주에서 ${gap} 기운이 ${gapFromMissing ? "비어 있습니다" : "가장 얇습니다"}. 그 기운을 타고난 사람은 ${LT_FILL_PERSON[gap] ?? "결이 다른 사람"}이고, 곁에 있으면 ${LT_FILL_HELP[gap] ?? "빈 곳을 채워 줍니다"}.`
    },
    { type: "p", text: "귀인은 술자리보다 일하는 자리에서 만나죠. 같은 일을 하면서 서로의 빈 곳을 채우는 사이가 오래갑니다. 먼저 손을 내미는 쪽이 되어 보시면 좋습니다. 받는 것만 기다리면 좋은 인연도 그냥 지나갑니다." },
    {
      type: "box",
      title: "귀인을 오래 곁에 두는 법",
      lines: [
        "연락은 받는 것보다 먼저 하는 쪽이 오래 갑니다. 안부 한 줄이 관계의 온도를 지킵니다.",
        "고마움은 그 자리에서 말로 하시면 좋습니다. 나중에 하려던 고마움은 대개 잊힙니다.",
        "내 것을 먼저 나누면 상대도 자기 것을 내놓습니다. 귀인은 받기만 하는 사람 곁에 오래 머물지 않습니다."
      ]
    }
  ];
  return [{ id: "lt-noble", heading: "인생을 여는 귀인", kicker: "귀인 띠와 타고난 귀인 기운", blocks }];
}
const LT_BODY_TEMP = {
  "얼음장처럼 차가운": {
    constitution: "몸의 열을 안으로 모아 쓰는 사주입니다. 겉으로는 조용한데 속에 힘을 오래 쌓아 두는 편이죠.",
    signal: "지칠 때는 손발이 먼저 차가워지고, 아침에 몸이 잘 일어나지 않습니다. 잠을 자도 개운하지 않은 날이 이어지면 이미 한계에 가까운 신호입니다.",
    rx: "아침에 따뜻한 물 한 잔으로 시작하고, 자기 전 발끝이 따뜻해질 때까지 10분만 걸으십시오. 낮에 햇빛을 20분 쬐면 밤의 잠이 달라집니다."
  },
  서늘한: {
    constitution: "열을 아껴 쓰는 사주입니다. 화려하게 타오르기보다 오래 가는 쪽이라, 무리하지 않으면 체력이 잘 버티는 편이죠.",
    signal: "지칠 때는 목과 어깨가 굳고 잠이 얕아집니다. 말을 많이 한 날 턱과 목이 뻣뻣해지면 쉬라는 신호입니다.",
    rx: "하루 두 번 목을 뒤로 젖혀 30초씩 늘여 주고, 잠들기 한 시간 전에는 화면을 끄십시오. 찬 음료보다 따뜻한 차가 이 사주에 맞습니다."
  },
  온화한: {
    constitution: "열과 냉이 고르게 섞인 사주입니다. 크게 치우치지 않아 어느 자리에서도 무리 없이 오래 가는 편이죠.",
    signal: "지칠 때는 큰 신호 없이 피곤이 오래 쌓입니다. 푹 쉬어도 개운하지 않은 날이 사흘 이어지면 리듬을 먼저 되돌려야 합니다.",
    rx: "저녁 식사를 잠들기 세 시간 전으로 당기고, 주말에 한 번은 아무 일정 없는 반나절을 비워 두십시오. 고른 사주는 비우는 시간에서 다시 채워집니다."
  },
  따뜻한: {
    constitution: "열이 먼저 올라오는 사주입니다. 마음이 움직이면 몸이 먼저 앞서 나가는 편이죠.",
    signal: "지칠 때는 얼굴이 붉어지고 밤에 잠들기가 어려워집니다. 말이 빨라지고 짜증이 앞서면 몸이 열을 식히라는 신호를 보내는 중입니다.",
    rx: "오후 두 시 이후에는 커피를 끊고, 잠들기 전 미지근한 물로 씻으십시오. 일이 끝나면 10분은 아무것도 하지 않고 앉아 있는 시간을 만드십시오."
  },
  뜨거운: {
    constitution: "열과 속도가 함께 강한 사주입니다. 밀어붙이는 힘이 좋은 대신, 멈추는 법을 따로 배워야 오래 갑니다.",
    signal: "지칠 때는 두통과 입마름, 가슴 두근거림이 먼저 옵니다. 잠은 얕고 꿈은 많아지며, 아침에 일어나도 피로가 남습니다.",
    rx: "하루 한 번 30분은 땀이 살짝 나는 정도로 움직이고, 밤 11시 전에 불을 끄십시오. 일정 사이에 10분의 빈칸을 넣어 두면 하루의 열이 가라앉습니다."
  }
};
const LT_BODY_STRONG = {
  목: "목은 뻗고 버티는 기운이라 몸에서는 어깨와 눈으로 먼저 드러나죠. 일이 몰리면 어깨가 올라가고 밤에는 눈이 뻣뻣해집니다.",
  화: "화는 열과 순환의 기운이라 가슴과 얼굴로 먼저 올라오죠. 긴장하는 날에는 심장이 먼저 뛰고 잠이 얕아집니다.",
  토: "토는 담아내는 기운이라 배와 소화로 먼저 반응하죠. 스트레스를 받으면 속이 답답하고 입맛이 떨어집니다.",
  금: "금은 맺고 가르는 기운이라 코와 목, 피부로 먼저 드러나죠. 건조한 날이나 말이 많은 날 목이 칼칼해집니다.",
  수: "수는 흐르고 내려가는 기운이라 허리와 무릎, 잠으로 먼저 나타나죠. 피곤한 날에는 몸이 붓고 밤에 자주 깹니다."
};
const LT_BODY_WEAK = {
  목: "힘을 뻗는 쪽이 얇아서 오래 걷거나 오래 서 있는 날에 먼저 지칩니다.",
  화: "몸을 덥히는 힘이 적어 손발이 차고, 추운 날 컨디션이 급히 내려갑니다.",
  토: "속을 받쳐 주는 힘이 얇아 밥을 거르면 바로 기운이 빠집니다.",
  금: "경계의 힘이 약해 환절기와 건조한 날에 코와 목이 먼저 아픕니다.",
  수: "쉼을 담아 두는 힘이 적어 잠이 얕고 피로가 잘 풀리지 않습니다."
};
const LT_REL_RX = {
  목: "먼저 시작하고 먼저 밀고 나가는 힘이 강한 사주입니다. 그 힘이 상대에게는 재촉으로 닿기 쉬우니, 대화를 끝낼 때 내가 할 말을 한 문장 남겨 두십시오. 그 여백이 다음 대화를 엽니다.",
  화: "먼저 말하고 먼저 웃는 힘이 강한 사주입니다. 기분이 좋은 날의 말은 밝게 닿지만, 피곤한 날의 같은 말은 날카롭게 닿기 쉽죠. 중요한 이야기는 몸이 쉬어 있는 시간에 꺼내십시오.",
  토: "사람을 챙기고 끝까지 책임지는 힘이 강한 사주입니다. 그 마음이 커질수록 상대는 물어보지 않아도 알아서 해 주리라 기대하게 됩니다. 도움을 주기 전에 한 번은 물어보는 습관이 관계를 오래 지킵니다.",
  금: "정확하게 말하고 기준을 세우는 힘이 강한 사주입니다. 틀린 것을 바로잡는 말은 옳아도 상대에게는 심판처럼 들리기 쉽죠. 사실과 마음을 나누어 말하면 같은 말이 훨씬 부드럽게 닿습니다.",
  수: "흐름을 읽고 상대의 사정을 먼저 헤아리는 힘이 강한 사주입니다. 그 눈이 깊을수록 속을 다 말하지 않고 넘기기 쉬우니, 서운한 것은 하루가 지나기 전에 한 번 꺼내십시오."
};
const LT_MONEY_RX = {
  재성: "돈이 오가는 자리가 가까운 사주입니다. 들어오는 폭도 크지만 나가는 길도 여러 갈래라, 한 달에 한 번 고정으로 나가는 돈을 목록으로 적어 두십시오. 목록에 오르지 않은 지출이 줄어드는 것만으로도 남는 돈이 달라집니다.",
  식상: "만든 것에 값을 붙이는 자리에서 돈이 열리는 사주입니다. 잘하는 일 하나를 골라 다음 달부터 값을 정해 받으십시오. 값을 받은 일은 다음 일의 기준이 됩니다.",
  인성: "배운 것과 사람의 소개로 돈이 열리는 사주입니다. 올해 배운 것 중 하나를 문서나 강의로 정리해 두십시오. 정리된 배움은 소개로 이어지고, 그 소개가 다음 통로가 됩니다.",
  비겁: "내 이름이 걸린 일에서 돈이 커지는 사주입니다. 남이 만든 판에 얹혀 일할 때는 내 몫을 처음부터 숫자로 정해 두십시오. 몫이 분명하면 일이 커져도 마음이 흔들리지 않습니다.",
  관성: "규칙과 자격이 돈이 되는 사주입니다. 지금 가진 자격 중 하나를 올해 안에 한 단계 올려 두십시오. 자격은 값을 부르는 힘이 되고, 흔들리는 시기에 버티게 해 줍니다."
};
export function secLifetimeHealthAndRx(c) {
  const v = wealthVessel(c);
  const body = LT_BODY_TEMP[c.ohaeng.label] ?? LT_BODY_TEMP["온화한"];
  const strong = c.ohaeng.strongest;
  const gap = c.ohaeng.missing[0] ?? c.ohaeng.weakest;
  const gapFromMissing = c.ohaeng.missing.length > 0;
  return [
    {
      id: "lt-health",
      heading: "타고난 체질과 건강",
      kicker: "몸의 신호와 세 가지 처방",
      blocks: [
        { type: "p", text: body.constitution },
        { type: "sub", text: "지칠 때 몸이 보내는 신호" },
        { type: "p", text: body.signal },
        { type: "p", text: `몸에서 가장 먼저 드러나는 것은 ${strong}, ${ELEM_PLAIN[strong] ?? strong}이죠. ${LT_BODY_STRONG[strong] ?? ""}` },
        { type: "p", text: `${gapFromMissing ? "비어 있는" : "가장 얇은"} ${gap} 기운은 몸의 다른 쪽으로 먼저 오죠. ${LT_BODY_WEAK[gap] ?? ""} 그 자리를 미리 챙기면 지치는 날이 줄어듭니다.` },
        { type: "sub", text: "일상과 관계, 돈의 흐름을 바꾸는 3가지 처방" },
        { type: "kv", label: "① 몸의 리듬", value: "지금 체질에 맞는 세 가지", text: body.rx.replaceAll("십시오", "시면 좋습니다") },
        { type: "kv", label: "② 관계의 선", value: "가장 강한 기운을 다루는 법", text: (LT_REL_RX[strong] ?? "").replaceAll("십시오", "시면 좋습니다") },
        { type: "kv", label: "③ 돈의 흐름", value: `${gatePlain(v.gate)} 쪽 통로를 넓히는 법`, text: (LT_MONEY_RX[v.gate] ?? "").replaceAll("십시오", "시면 좋습니다") },
        { type: "p", text: "세 가지는 한 달만 해도 몸과 마음의 순서가 달라집니다. 몸이 실제로 아프면 이 처방보다 진료가 먼저입니다. 사주는 리듬을 보는 눈이지 병을 고치는 도구는 아니죠." }
      ]
    }
  ];
}
const MONTH_ONE_LINE = {
  식신: "만드는 것이 남는 달",
  상관: "말이 세지는 달",
  편재: "돈이 크게 도는 달",
  정재: "성실함이 남는 달",
  편관: "압박이 있지만 실력이 증명되는 달",
  정관: "자리가 잡히는 달",
  편인: "혼자 깊어지는 달",
  정인: "배움과 도움이 오는 달",
  비견: "내 힘으로 서는 달",
  겁재: "경쟁과 비교가 많은 달"
};
const NY_SCORE_BY_SS = { 식신: 8, 정재: 10, 정관: 8, 정인: 7, 편재: 5, 비견: 2, 겁재: -3, 상관: -4, 편관: -6, 편인: -2 };
const LT_MINDSET = {
  목: {
    wealth: "마음가짐으로는 돈을 나무 키우듯 대하는 쪽이 맞아요. 자라는 기운이 중심인 사주라 씨앗을 심고 기다리는 시간에는 강하지만, 수확이 늦어 보이면 다른 밭으로 눈이 옮겨 가기 쉬운 편이거든요. 그래서 한 번 정한 저축과 투자는 계절이 바뀌어도 자리를 옮기지 않는다는 규칙을 먼저 세워 두시면 좋습니다. 급하게 불리는 돈보다 해마다 조금씩 굵어지는 돈이 이 사주의 그릇을 키우는 셈이죠.",
    relation: "마음가짐으로는 사람을 먼저 키워 주는 쪽이 맞아요. 자라는 기운이 중심이라 곁의 사람이 잘되는 모습을 보면 내 마음도 함께 차오르는 편이거든요. 다만 내가 정한 방향으로만 상대를 끌고 가면, 응원이 재촉으로 닿기 쉬운 편이에요. 상대의 속도를 한 박자 기다려 주는 여백을 남겨 두시면 좋습니다. 함께 자라는 관계가 이 사주에서는 가장 오래 가는 인연인 셈이죠.",
    work: "마음가짐으로는 일을 새로 여는 사람으로 임하는 쪽이 맞아요. 자라는 기운이 중심이라 처음 판을 짜고 방향을 잡는 자리에서 힘이 가장 잘 붙는 편이거든요. 다만 시작한 일이 뿌리를 내리기 전에 다음 일을 벌이면, 어느 쪽도 굵어지지 못한 채 마음만 바빠지기 쉬워요. 한 번 시작한 일은 첫 열매를 볼 때까지 붙드는 쪽이 좋습니다. 그 열매가 다음 일의 씨앗이 되는 셈이죠."
  },
  화: {
    wealth: "마음가짐으로는 돈을 온기처럼 다루는 쪽이 맞아요. 따뜻한 기운이 중심인 사주라 기분이 좋은 날에는 지갑이 쉽게 열리고, 사람에게 쓰는 돈에서 행복을 느끼는 편이거든요. 그래서 쓰는 돈을 줄이기보다, 기분이 올라온 날의 결제만 하루 미루는 규칙을 세워 두시면 좋습니다. 온기를 나누는 돈은 남기되 충동의 돈만 식혀 두면, 돈도 마음도 함께 따뜻하게 남는 셈이죠.",
    relation: "마음가짐으로는 먼저 다가가되 온도를 조절하는 쪽이 맞아요. 따뜻한 기운이 중심이라 먼저 웃고 먼저 말을 거는 힘이 관계를 여는 편이거든요. 다만 마음이 뜨거워진 날의 말은 생각보다 세게 닿기 쉬워서, 중요한 이야기는 몸이 쉬어 있는 시간에 꺼내는 쪽이 좋아요. 밝게 여는 힘에 한 박자의 여백이 더해지면, 곁의 사람은 그 온기 곁에 오래 머무는 셈이죠.",
    work: "마음가짐으로는 일을 무대처럼 대하는 쪽이 맞아요. 따뜻한 기운이 중심이라 사람 앞에서 보여 주고 전달하는 자리에서 실력이 가장 잘 드러나는 편이거든요. 다만 박수가 없는 구간에서는 마음이 먼저 식기 쉬우니, 보이지 않는 준비 기간에도 스스로에게 작은 무대를 만들어 주시면 좋습니다. 빛나는 순간은 결국 그 조용한 준비 위에서 열리는 셈이죠."
  },
  토: {
    wealth: "마음가짐으로는 돈을 땅에 묻어 두듯 대하는 쪽이 맞아요. 다지는 기운이 중심인 사주라 한 번 모으기 시작하면 쉽게 흔들리지 않는 편이거든요. 다만 너무 오래 묻어만 두면 돈이 자랄 기회를 놓치기 쉬우니, 지키는 돈과 굴리는 돈의 자리를 처음부터 나눠 두시면 좋습니다. 단단한 바탕 위에 작은 움직임이 더해질 때, 이 사주의 재물은 가장 안정적으로 커지는 셈이죠.",
    relation: "마음가짐으로는 사람을 품어 주는 쪽이 맞아요. 다지는 기운이 중심이라 곁의 사람이 흔들릴 때 중심을 잡아 주는 힘이 있는 편이거든요. 다만 다 받아 주다 보면 정작 내 마음은 맨 마지막 순번이 되기 쉬워서, 도움을 주기 전에 내 하루부터 먼저 챙기는 쪽이 좋아요. 내가 단단할 때 곁의 사람도 안심하고 기대는 법이니까요. 품는 힘과 지키는 선이 함께 있을 때 관계는 오래 가는 셈이죠.",
    work: "마음가짐으로는 일을 맡아 끝까지 책임지는 쪽이 맞아요. 다지는 기운이 중심이라 규칙이 있는 판에서 오래 버티며 신뢰를 쌓는 힘이 강한 편이거든요. 다만 모든 일을 혼자 떠안으면 속도가 느려지고 마음이 무거워지기 쉬우니, 맡을 일과 넘길 일을 처음에 나눠 두시면 좋습니다. 버티는 힘이 방향과 만나면, 이 사주의 일은 시간이 지날수록 값이 오르는 셈이죠."
  },
  금: {
    wealth: "마음가짐으로는 돈을 다듬어 쓰는 쪽이 맞아요. 단단한 기운이 중심인 사주라 기준이 분명해서 새는 돈을 막는 눈이 좋은 편이거든요. 다만 아끼는 데만 마음이 가면 정작 써야 할 자리에서도 손이 굳기 쉬우니, 쓸 돈과 지킬 돈의 기준을 숫자로 정해 두시면 좋습니다. 기준이 있으면 쓸 때는 마음 편히 쓰고 지킬 때는 단호해지는 법이니까요. 그 분명함이 이 사주의 그릇을 키우는 셈이죠.",
    relation: "마음가짐으로는 약속을 지키는 사람으로 임하는 쪽이 맞아요. 단단한 기운이 중심이라 말과 행동이 같은 사람에게 마음이 열리고, 흐트러진 약속에는 마음이 먼저 식는 편이거든요. 다만 기준을 상대에게도 똑같이 들이대면 관계가 심판처럼 느껴지기 쉬우니, 사실과 마음을 나눠 말하는 쪽이 좋아요. 분명함이 부드러움과 만날 때, 곁의 사람은 그 단단함을 믿고 오래 머무는 셈이죠.",
    work: "마음가짐으로는 일을 완성도로 대하는 쪽이 맞아요. 단단한 기운이 중심이라 정리하고 끊어내는 힘이 좋아서, 맡은 일을 깔끔하게 마무리하는 자리에서 인정받는 편이거든요. 다만 완벽해질 때까지 내놓지 않으면 기회가 먼저 지나가기 쉬우니, 여든 점에서 일단 보여 주는 연습을 해 두시면 좋습니다. 다듬는 힘은 내놓은 뒤에도 계속 쓸 수 있는 법이니까요. 그 한 번의 용기가 다음 자리를 여는 셈이죠."
  },
  수: {
    wealth: "마음가짐으로는 돈을 물길처럼 대하는 쪽이 맞아요. 흐르는 기운이 중심인 사주라 돈이 도는 흐름을 읽는 눈이 좋고, 막힌 자리에서는 돌아가는 길을 찾는 편이거든요. 다만 흐름만 따라가면 돈이 손에 머무는 시간이 짧아지기 쉬우니, 들어온 돈의 일부는 흐름에서 떼어 두는 자리를 만들어 두시면 좋습니다. 고여 있는 물이 있어야 가뭄에도 마르지 않는 법이니까요. 머무는 자리가 생길 때 이 사주의 재물은 깊어지는 셈이죠.",
    relation: "마음가짐으로는 상대의 마음을 먼저 읽어 주는 쪽이 맞아요. 흐르는 기운이 중심이라 말하지 않아도 사정을 헤아리는 눈이 깊어서, 곁의 사람은 그 이해 곁에서 마음이 풀리는 편이거든요. 다만 내 속을 다 말하지 않고 넘기면 서운함이 안쪽에 고이기 쉬우니, 작은 마음이라도 하루가 지나기 전에 꺼내 두시면 좋습니다. 읽어 주는 힘과 말해 주는 용기가 만날 때, 관계는 막히지 않고 흐르는 셈이죠.",
    work: "마음가짐으로는 일을 흐름을 타는 사람으로 임하는 쪽이 맞아요. 흐르는 기운이 중심이라 판이 바뀌는 자리에서 적응이 빠르고, 남이 못 본 길을 먼저 읽어 내는 편이거든요. 다만 방향이 자주 바뀌면 쌓인 것이 흩어지기 쉬우니, 한 가지 일은 끝을 볼 때까지 흐름을 붙들어 두시면 좋습니다. 유연함이 꾸준함과 만날 때, 이 사주의 일은 멀리까지 닿는 셈이죠."
  }
};
export function secNewYearFlow(c) {
  const list = c.sewoon.list.map((m) => {
    let q = 62 + (NY_SCORE_BY_SS[m.sipsung] ?? 0);
    if (m.branch === c.dayBranch)
      q += 5;
    if (m.branch === (c.dayBranch + 6) % 12)
      q -= 8;
    if (m.branch === c.yearBranch)
      q += 4;
    q += ((m.year * 12 + m.month) * 7 + c.dayStem * 3) % 7 - 3;
    return { ...m, score: Math.max(45, Math.min(95, q)), relation: branchRelName(m.branch, c.dayBranch) };
  });
  const chrono = (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month);
  const worst = [...list].sort((a, b) => a.score - b.score || chrono(a, b)).slice(0, 2).sort(chrono);
  const best = [...list].sort((a, b) => b.score - a.score || chrono(a, b)).slice(0, 3).sort(chrono);
  const byScoreDesc = [...list].sort((a, b) => b.score - a.score || chrono(a, b));
  const bestFirst = byScoreDesc[0];
  const bestSecond = byScoreDesc[1];
  const worstFirst = [...list].sort((a, b) => a.score - b.score || chrono(a, b))[0];
  const fmt = (m) => `${m.short}`;
  const lastParticle = (arr, withB, withoutB) => {
    const word = arr[arr.length - 1].ko;
    const code = word.charCodeAt(word.length - 1);
    const jong = code >= 44032 && code <= 55203 ? (code - 44032) % 28 : 0;
    return jong !== 0 ? withB : withoutB;
  };
  const ohaengCount = {};
  for (const m of list) {
    ohaengCount[m.stemOhaeng] = (ohaengCount[m.stemOhaeng] ?? 0) + 1;
    ohaengCount[m.branchOhaeng] = (ohaengCount[m.branchOhaeng] ?? 0) + 1;
  }
  const top2 = Object.entries(ohaengCount).sort((a, b) => b[1] - a[1] || S0.indexOf(a[0]) - S0.indexOf(b[0]));
  const topPair = `${top2[0][0]}·${top2[1][0]}`;
  const groups = c.sewoon.groups;
  const groupText = groups.length === 1 ? `이 열두 달은 모두 ${groups[0].from.sajuYear}년의 기운 안에 있습니다. 해가 바뀌지 않으니 달의 흐름만 읽으면 됩니다.` : `이 열두 달은 ${groups.map((g) => `${g.from.sajuYear}년 ${g.count}달`).join(" → ")}로 해의 기운이 한 번 바뀌는데, ${groups[1].from.label}부터 판의 기운이 달라지는 편입니다. 그 앞뒤 두 달은 결정을 나눠 두는 편이 좋습니다. 해의 기운이 바뀌는 자리인 만큼, 결정을 나누는 쪽이 마음이 놓이죠.`;
  const hwa = c.ohaeng.count.화 ?? 0;
  const hwaText = hwa >= 2 ? `${topPair.includes("화") ? "이미 뜨거운 온도에 불이 더해지는 달" : "온도를 식히는 수·금의 달"}이 섞여 있습니다` : hwa === 0 ? "비어 있던 불의 온기가 들어오는 달이 섞여 있습니다. 사람을 만나고 몸을 움직이기 좋습니다" : "다섯 기운이 고르게 도는 구간이라, 리듬만 잡으면 어느 달이든 쓸 수 있습니다";
  const cautionLine = (m) => m.branch === (c.dayBranch + 6) % 12 ? "속마음 자리와 부딪히는 달입니다. 말다툼과 계약 변경은 천천히 하는 편이 좋습니다." : m.sipsung === "편관" ? "압박이 커지는 달입니다. 몸의 신호를 먼저 확인하고, 무리한 약속은 줄이시면 좋습니다." : m.sipsung === "상관" ? "말이 세지는 달입니다. 맞는 말도 한 번 더 부드럽게 하시면 좋습니다." : m.sipsung === "겁재" ? "사람과 돈이 얽히는 달입니다. 보증과 대여는 피하시면 좋습니다." : "에너지가 안쪽으로 도는 달입니다. 새 일을 벌이기보다 정리와 점검에 쓰시면 좋습니다.";
  const moneyMonths = list.filter((m) => ["정재", "편재"].includes(m.sipsung));
  const leakMonths = list.filter((m) => ["상관", "겁재", "편인"].includes(m.sipsung));
  const hapMonths = list.filter((m) => m.relation === "육합" || m.relation === "삼합");
  const clashMonths = list.filter((m) => m.relation != null && ["충", "형", "파", "원진"].includes(m.relation));
  const prevShift = shiftMonth(bestFirst.year, bestFirst.month, -1);
  const prevBestLabel = `${prevShift.year}년 ${prevShift.month}월`;
  return [
    {
      id: "ny-open",
      heading: "앞으로 열두 달 흐름",
      kicker: `${c.sewoon.fromLabel} – ${c.sewoon.toLabel}`,
      blocks: [
        { type: "p", text: `오늘(${c.sewoon.basis.label})을 기준으로 이번 달부터 열두 달, ${c.sewoon.fromLabel}에서 ${c.sewoon.toLabel}까지의 그 달 기운을 세웠습니다. 한 해를 미리 박아 둔 표가 아닙니다. 오늘 문을 연 사람의 오늘부터 이어지는 열두 달입니다.` },
        { type: "p", text: `${groupText} 당신에게 이 기간에 가장 많이 들어오는 기운은 ${topPair}이죠. 사주 온도는 ${c.ohaeng.temp}°C인데, ${hwaText}.` },
        { type: "kv", label: "가장 좋은 달", value: best.map(fmt).join(", ") },
        { type: "kv", label: "힘을 빼야 할 달", value: worst.map(fmt).join(", ") },
        { type: "kv", label: "기준일", value: `${c.sewoon.basis.label} 오늘 기준` },
        { type: "p", text: `가장 좋은 달은 ${bestFirst.label}이죠. 미뤄 둔 결정, 더 미루지 않는 편이 좋습니다. 반대로 ${worstFirst.label}에는 새 일을 벌이기보다 정리하는 달로 쓰시는 편이 좋습니다. 그쪽이 이득이죠.` }
      ]
    },
    {
      id: "ny-months",
      heading: "달마다 다른 기운",
      kicker: `${c.sewoon.fromLabel} – ${c.sewoon.toLabel}. 연·월이 바뀌는 자리를 보시면 좋습니다`,
      blocks: [{ type: "li", items: list.map((m) => `${m.label} · ${MONTH_ONE_LINE[m.sipsung] ?? "흐름을 정리하는 달"}`) }]
    },
    {
      id: "ny-caution",
      heading: "마음과 기운이 새기 쉬운 두 달",
      kicker: "기운을 안으로 모을 달",
      blocks: [
        { type: "p", text: '이 달들은 "안 좋은 달"이 아닙니다. 에너지가 새기 쉬운 달일 뿐입니다. 큰 결제와 큰 말, 큰 결심만 미뤄 두시면 좋습니다.' },
        { type: "li", items: worst.map((m) => `${m.label} · ${cautionLine(m)}`) }
      ]
    },
    ...secDaewoon(c).filter((sec) => sec.id === "dw-shift"),
    {
      id: "ny-points",
      heading: "재물 · 관계 · 일 사용법",
      kicker: "열두 달을 쓰는 마음가짐",
      blocks: [
        { type: "sub", text: "재물" },
        { type: "p", text: `${moneyMonths.length ? `이 열두 달 중 재물이 도는 달은 ${moneyMonths.map(fmt).join(", ")}. 미뤄 둔 정산과 청구는 이 달로 모으시면 좋죠.` : "재성이 크게 들어오는 달이 적습니다. 벌이보다 새는 곳을 막는 쪽이 이득입니다."} ${leakMonths.length ? `반대로 ${leakMonths.map(fmt).join(", ")}${lastParticle(leakMonths, "은", "는")} 새는 달이니, 큰 결제는 다음 달로 미루시면 좋습니다.` : "큰 지출이 몰리는 달은 없습니다."} ${(c.ohaeng.count.금 ?? 0) >= 2 ? "금이 강한 사주라 지출 결단이 빠릅니다. 감정이 올라온 날의 결제만 피하시면 좋습니다." : "구독과 고정비를 한 번 정리하면 체감이 큰 편이죠."}` },
        { type: "p", text: LT_MINDSET[c.dayMaster.ohaeng].wealth },
        { type: "sub", text: "관계" },
        { type: "p", text: [hapMonths.length ? `속마음 자리와 잘 붙는 달, ${hapMonths.map(fmt).join(", ")}. 이 달에는 먼저 연락하시면 좋습니다.` : "속마음 자리와 맞물리는 달이 적습니다. 관계는 운보다 내가 여는 자리에서 생깁니다.", clashMonths.length ? `${clashMonths.map(fmt).join(", ")}${lastParticle(clashMonths, "은", "는")} 말이 세지고 부딪히기 쉬운 달이니, 확인과 통보는 피하시면 좋습니다.` : "크게 부딪히는 달은 없습니다.", hwa === 0 ? "화가 비어 있는 사주라, 이 기간에는 사람의 온기가 절실해지죠." : ""].filter(Boolean).join(" ") },
        { type: "p", text: LT_MINDSET[c.dayMaster.ohaeng].relation },
        { type: "sub", text: "일" },
        { type: "p", text: `제안·지원·발표는 ${bestFirst.label}에 배치하시면 좋습니다. 그 앞 달인 ${prevBestLabel}에 서류와 실적을 정리해 두면 수월합니다. ${bestSecond.label}도 같은 결이죠. 두 달 중 하나를 고르시면 되죠. 좋은 달에 나서고 조용한 달에 닫는 게 이 열두 달의 리듬입니다. ${worstFirst.label}에는 새 일을 벌이지 말고 지난 일을 닫으시는 편이 좋습니다.` },
        { type: "p", text: LT_MINDSET[c.dayMaster.ohaeng].work }
      ]
    }
  ];
}
function firstScore(sections) {
  for (const s of sections) {
    for (const b of s.blocks) {
      if (b.type === "score")
        return { label: b.label, score: b.score, caption: b.band ?? b.note ?? null };
    }
  }
  return null;
}
export function buildWebSections(id, me, opts) {
  const partner = opts.partner ?? null;
  const partnerName = opts.partnerName ?? "상대";
  const myJami = opts.myJami;
  const partnerJami = opts.partnerJami;
  const xn = secWonguk(me, "내 사주팔자");
  switch (id) {
    case "saju":
      return {
        title: `${me.dayMaster.ko}일간 · ${me.iljuAnimal}`,
        subtitle: `${me.summary} — ${me.ohaeng.label} ${me.ohaeng.temp}°C 사주`,
        summary: null,
        sections: [secPersonality(me), secWealthVessel(me), secJob(me), secLove(me, myJami), secSajuBalance(me), secSajuPeople(me), secSajuGuard(me), secSajuDaily(me)]
      };
    case "lifetime":
      return {
        title: "평생 종합 리포트",
        subtitle: "평생의 그릇과 귀인, 몸의 결, 지금 달려야 할 10년까지",
        summary: "",
        sections: [xn, ...secLifetimeOverview(me, myJami), ...secLifetimeNoble(me), ...secLifetimeHealthAndRx(me), ...secJamiTrio(myJami), ...secNewYearFlow(me), ...secLifetimeDaewoon(me)]
      };
    case "daewoon":
      return {
        title: "10년 대운 풀이",
        subtitle: "",
        summary: "인생의 사계절과 황금기를 짚어주는 10년 타이밍 지도",
        sections: [...secDaewoon(me)]
      };
    case "compat":
      if (!partner)
        return { title: "1:1 사주 궁합", subtitle: "", summary: null, sections: [] };
      return {
        title: "1:1 사주 궁합",
        subtitle: `${me.pillars.day.ko} · ${me.dii}띠 × ${partnerName} ${partner.pillars.day.ko} · ${partner.dii}띠`,
        summary: null,
        sections: secCompat(me, partner, partnerName, myJami, partnerJami, opts.partnerRelation ?? "none")
      };
    case "bias": {
      if (!partner)
        return { title: "최애궁합", subtitle: "", summary: null, sections: [] };
      const bs = biasScore(me, partner);
      return {
        title: "최애궁합",
        subtitle: `${bs.band.title} · ${bs.band.short}`,
        summary: null,
        sections: secBias(me, partner, partnerName, myJami)
      };
    }
    case "love":
      return { title: "연애운 · 사랑운", subtitle: `${me.pillars.day.ko}일간 · ${me.dii}띠의 사랑 지도`, summary: null, sections: secLoveFortune(me, myJami) };
    case "reunion": {
      const rs = reunionScore(me, myJami, partner, partnerJami);
      return {
        title: "재회운",
        subtitle: partner ? rs.band.title : "내 사주로 먼저 보는 재회 흐름",
        summary: null,
        sections: secReunion(me, myJami, partner, partnerName, partnerJami)
      };
    }
    case "wealth":
      return { title: "재물운", subtitle: `${me.dayMaster.ko}일간 · ${me.iljuAnimal}`, summary: null, sections: secWealth(me) };
    case "career":
      return { title: "직업 · 이직운", subtitle: `${me.dayMaster.ko}일간 · ${me.iljuAnimal}`, summary: null, sections: secCareer(me, myJami) };
    case "jami":
      return { title: "자미두수 심층", subtitle: myJami ? "열두 자리를 별로 읽는 심층 풀이" : "태어난 시간을 넣으면 열두 자리가 열립니다", summary: null, sections: secJamiDeep(me, myJami) };
    case "zodiac":
      return { title: "12띠 × 일주동물", subtitle: "두 기운이 빚어낸 진짜 나", summary: null, sections: secZodiac(me) };
    default:
      return { title: "", subtitle: "", summary: null, sections: [] };
  }
}

export { firstScore };
const BR_YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const SAMHAP_GROUPS_NY = [[2, 6, 10], [8, 0, 4], [5, 9, 1], [11, 3, 7]];
const BR_CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
const BR_WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
const BR_PA = [[0, 9], [1, 4], [2, 11], [3, 6], [5, 8], [7, 10]];
const pairIn = (pairs, a, b) => pairs.some(([x, y]) => x === a && y === b || x === b && y === a);
function branchRelation(a, b) {
  if (a === b)
    return null;
  if (pairIn(BR_YUKHAP, a, b))
    return "육합";
  if (SAMHAP_GROUPS_NY.some((g) => g.includes(a) && g.includes(b)))
    return "삼합";
  if (pairIn(BR_CHUNG, a, b))
    return "충";
  const hyeong = (x, y) => [2, 5, 8].includes(x) && [2, 5, 8].includes(y) || [1, 10, 7].includes(x) && [1, 10, 7].includes(y) || pairIn([[0, 3]], x, y);
  if (hyeong(a, b))
    return "형";
  if (pairIn(BR_WONJIN, a, b))
    return "원진";
  if (pairIn(BR_PA, a, b))
    return "파";
  return null;
}
const STEM_ELEMENT = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];
const pad2Ny = (n) => String(n).padStart(2, "0");
const sec = (heading, lines, items = []) => ({
  heading,
  lines: lines.map((text) => ({ text, kind: "body" })),
  items
});
const NEW_YEAR_MONTHS = [11, 12, 1, 2];
const stripGender = (s) => s.replace(/ · (남|여)(?= ·|$)/, "");
const STEM_HAN_NY = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const BRANCH_HAN_NY = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BRANCH_ELEMENT_NY = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"];
const MONTH_STEM_BASE_NY = [2, 4, 6, 8, 0];
const ELEM_ORDER_NY = ["목", "화", "토", "금", "수"];
const DAY_MASTER_NY = {
  갑: { keyword: "곧게 자라는 큰 나무", charm: "한번 마음먹으면 끝까지 가는 단단함 덕분에, 곁에 있는 사람이 마음을 놓고 기댑니다." },
  을: { keyword: "바람을 타고 오르는 덩굴", charm: "어디서든 살아남는 유연함이 있어서, 함께 있는 사람이 이상하게 편안해집니다." },
  병: { keyword: "한낮의 태양", charm: "어두운 자리도 밝히는 사람이라, 당신이 들어서면 방의 온도까지 올라갑니다." },
  정: { keyword: "어둠을 견디는 촛불", charm: "한 사람에게 깊게 빛나는 집중력이, 가까운 관계를 오래 데웁니다." },
  무: { keyword: "움직이지 않는 산", charm: "흔들리지 않는 사람이라, 당신이 버티는 동안 옆 사람이 자라납니다." },
  기: { keyword: "곡식을 키우는 밭", charm: "챙기는 사람이라, 곁에 있으면 생활이 조용히 정돈됩니다." },
  경: { keyword: "담금질을 기다리는 원석", charm: "결단이 빠른 사람이라, 위기에서 제일 먼저 몸이 움직입니다." },
  신: { keyword: "깎여야 빛나는 보석", charm: "취향이 분명한 사람이라, 그 기준이 공간과 사람을 세련되게 만듭니다." },
  임: { keyword: "넓게 흐르는 큰 물", charm: "큰 그림을 보는 사람이라, 함께 이야기하면 시야가 넓어집니다." },
  계: { keyword: "조용히 스며드는 이슬비", charm: "섬세한 감각의 사람이라, 말하지 않아도 분위기를 먼저 읽습니다." }
};
function tempWordNy(temp) {
  return temp <= 13 ? "얼음장처럼 차가운" : temp <= 19 ? "서늘한" : temp <= 25.5 ? "온화한" : temp <= 31 ? "따뜻한" : "뜨거운";
}
function monthOneLineNy(sipsung) {
  const table = {
    식신: "편안하게 결과가 나오는 달",
    상관: "말과 재주가 빛나지만 마찰도 있는 달",
    편재: "돈이 크게 도는 달",
    정재: "성실함이 남는 달",
    편관: "압박이 있지만 실력이 증명되는 달",
    정관: "자리가 잡히는 달",
    편인: "혼자 깊어지는 달",
    정인: "배움과 도움이 오는 달",
    비견: "내 힘으로 서는 달",
    겁재: "경쟁과 비교가 많은 달"
  };
  return table[sipsung] ?? "흐름을 정리하는 달";
}
function monthPillarNy(year, month) {
  const order = month === 1 ? 11 : month - 2;
  const sajuYear = month === 1 ? year - 1 : year;
  const yearStem = ((sajuYear - 4) % 10 + 10) % 10;
  const stem = ((MONTH_STEM_BASE_NY[yearStem % 5] ?? 0) + order) % 10;
  const branch = (2 + order) % 12;
  return {
    year,
    month,
    short: `${String(year).slice(-2)}.${pad2Ny(month)}`,
    label: `${year}년 ${month}월`,
    ko: `${STEMS[stem]}${BRANCHES[branch]}`,
    han: `${STEM_HAN_NY[stem]}${BRANCH_HAN_NY[branch]}`,
    stem,
    branch,
    stemOhaeng: STEM_ELEMENT[stem],
    branchOhaeng: BRANCH_ELEMENT_NY[branch],
    sajuYear
  };
}
function shiftMonthNy(year, month, delta) {
  const a = year * 12 + (month - 1) + delta;
  return { year: Math.floor(a / 12), month: a % 12 + 1 };
}
export function newYearRange(y, m) {
  const season = NEW_YEAR_MONTHS.includes(m);
  const targetYear = season ? m >= 11 ? y + 1 : y : y;
  const count = season ? (targetYear - y) * 12 + (12 - m) + 1 : 12;
  return { season, targetYear, count };
}
function buildNewYearDetail(chart) {
  const t = kstToday();
  const range = newYearRange(t.y, t.m);
  const basisLabel = `${t.y}년 ${t.m}월`;
  const SCORE_BY_SIPSUNG = {
    식신: 8,
    정재: 10,
    정관: 8,
    정인: 7,
    편재: 5,
    비견: 2,
    겁재: -3,
    상관: -4,
    편관: -6,
    편인: -2
  };
  const list = [];
  for (let u = 0;u < range.count; u++) {
    const { year, month } = shiftMonthNy(t.y, t.m, u);
    const base = monthPillarNy(year, month);
    const sipsung = sipsungOf(chart.dayStem, base.stem);
    let q = 62 + (SCORE_BY_SIPSUNG[sipsung] ?? 0);
    if (base.branch === chart.dayBranch)
      q += 5;
    if (base.branch === (chart.dayBranch + 6) % 12)
      q -= 8;
    if (base.branch === chart.pillars.year.branch)
      q += 4;
    q += ((year * 12 + month) * 7 + chart.dayStem * 3) % 7 - 3;
    list.push({ ...base, sipsung, relation: branchRelation(base.branch, chart.dayBranch), score: Math.max(45, Math.min(95, q)) });
  }
  const first = list[0];
  const last = list[list.length - 1];
  const mainYear = range.season ? range.targetYear : list[1].year;
  const displayLabel = (m) => m.year === mainYear ? `${m.month}월` : `${m.year}년 ${m.month}월`;
  const fromLabel = displayLabel(first);
  const toLabel = last.year !== first.year ? `${last.year}년 ${last.month}월` : displayLabel(last);
  const chrono = (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month);
  const worst = [...list].sort((a, b) => a.score - b.score || chrono(a, b)).slice(0, 2).sort(chrono);
  const best = [...list].sort((a, b) => b.score - a.score || chrono(a, b)).slice(0, 3).sort(chrono);
  const bestByScore = [...list].sort((a, b) => b.score - a.score || chrono(a, b));
  const worstByScore = [...list].sort((a, b) => a.score - b.score || chrono(a, b));
  const bestFirst = bestByScore[0];
  const worstFirst = worstByScore[0];
  const thirdScore = bestByScore[2].score;
  const fmt = (m) => displayLabel(m);
  const moneyMonths = list.filter((m) => ["정재", "편재"].includes(m.sipsung));
  const leakMonths = list.filter((m) => ["상관", "겁재", "편인"].includes(m.sipsung));
  const hapMonths = list.filter((m) => m.relation === "육합" || m.relation === "삼합");
  const clashMonths = list.filter((m) => m.relation != null && ["충", "형", "파", "원진"].includes(m.relation));
  const studyMonths = list.filter((m) => ["정인", "편인"].includes(m.sipsung));
  const workMonths = list.filter((m) => ["정관", "편관"].includes(m.sipsung));
  const prevOfBest = shiftMonthNy(bestFirst.year, bestFirst.month, -1);
  const bestIsFirst = bestFirst.year === first.year && bestFirst.month === first.month;
  const ohaengCount = {};
  for (const m of list) {
    ohaengCount[m.stemOhaeng] = (ohaengCount[m.stemOhaeng] ?? 0) + 1;
    ohaengCount[m.branchOhaeng] = (ohaengCount[m.branchOhaeng] ?? 0) + 1;
  }
  const top2 = Object.entries(ohaengCount).sort((a, b) => b[1] - a[1] || ELEM_ORDER_NY.indexOf(a[0]) - ELEM_ORDER_NY.indexOf(b[0]));
  const dayStemChar = STEMS[chart.dayStem];
  const dayMaster = DAY_MASTER_NY[dayStemChar] ?? { keyword: "", charm: "" };
  const topElem = top2[0][0];
  const elemWord = {
    목: "쑥쑥 자라는 기운",
    화: "활활 타오르는 기운",
    토: "차곡차곡 다지는 기운",
    금: "단단하게 벼리는 기운",
    수: "유연하게 흐르는 기운"
  };
  const METAPHOR_BY_DAYSTEM = {
    갑: {
      목: "곧게 자라던 나무에 봄비가 내리는 해입니다.",
      화: "큰 나무 아래 등불이 켜지는 해입니다.",
      토: "큰 나무가 단단한 땅에 뿌리를 내리는 해입니다.",
      금: "큰 나무가 가지치기를 거쳐 더 곧게 자라는 해입니다.",
      수: "큰 나무가 시냇물을 만나 더 깊게 뿌리를 내리는 해입니다."
    },
    을: {
      목: "덩굴이 기댈 나무를 만나 위로 뻗는 해입니다.",
      화: "덩굴 끝에 작은 꽃불이 피어나는 해입니다.",
      토: "덩굴이 마당 한가운데 자리를 잡는 해입니다.",
      금: "덩굴이 가위를 만나 모양을 다듬는 해입니다.",
      수: "덩굴이 빗물을 먹고 잎을 넓히는 해입니다."
    },
    병: {
      목: "태양 아래 새싹이 하루가 다르게 자라는 해입니다.",
      화: "태양이 구름을 뚫고 한낮처럼 빛나는 해입니다.",
      토: "태양이 마른 땅을 데워 씨앗이 트는 해입니다.",
      금: "태양이 거울처럼 빛을 되돌려 주는 해입니다.",
      수: "태양이 호수 위에 금빛 길을 내는 해입니다."
    },
    정: {
      목: "촛불 곁에 새순이 돋아 방이 환해지는 해입니다.",
      화: "촛불이 두 개가 되어 방이 한결 밝아지는 해입니다.",
      토: "촛불 아래 탁자가 단단히 놓이는 해입니다.",
      금: "촛불이 보석에 닿아 반짝이는 해입니다.",
      수: "촛불이 물결에 비쳐 잔잔히 퍼지는 해입니다."
    },
    무: {
      목: "산에 나무가 자라 풍경이 완성되는 해입니다.",
      화: "산 정상에 해가 떠서 길이 보이는 해입니다.",
      토: "산이 더 단단해져 흔들리지 않는 해입니다.",
      금: "산에서 원석이 나와 빛을 보기 시작하는 해입니다.",
      수: "산에서 샘물이 흘러내려 골짜기가 살아나는 해입니다."
    },
    기: {
      목: "밭에 씨앗이 돋아 초록이 번지는 해입니다.",
      화: "밭에 햇살이 들어 곡식이 익어가는 해입니다.",
      토: "밭이 고르게 갈려 심을 준비가 되는 해입니다.",
      금: "밭에서 거둔 곡식을 자루에 담는 해입니다.",
      수: "밭에 단비가 내려 흙이 촉촉해지는 해입니다."
    },
    경: {
      목: "원석 곁에 싹이 돋아 단단함이 부드러워지는 해입니다.",
      화: "원석이 불에 달궈져 빛을 품기 시작하는 해입니다.",
      토: "원석이 땅에 박혀 흔들리지 않는 해입니다.",
      금: "원석이 깎여 보석이 되기 시작하는 해입니다.",
      수: "원석이 물에 씻겨 본빛을 드러내는 해입니다."
    },
    신: {
      목: "보석 옆에 작은 나무가 자라 반짝임이 더해지는 해입니다.",
      화: "보석이 불빛을 받아 반짝이는 해입니다.",
      토: "보석이 상자에 단정히 놓이는 해입니다.",
      금: "보석이 세공을 만나 더 선명해지는 해입니다.",
      수: "보석이 물 위에 떠서 빛을 나누는 해입니다."
    },
    임: {
      목: "큰 물가에 나무가 자라 강이 풍성해지는 해입니다.",
      화: "큰 물 위에 햇살이 비쳐 반짝이는 해입니다.",
      토: "큰 물이 땅을 만나 논밭을 적시는 해입니다.",
      금: "큰 물이 바위를 만나 방향을 바꾸는 해입니다.",
      수: "큰 물이 바다로 흘러 더 넓어지는 해입니다."
    },
    계: {
      목: "이슬비가 내려 마른 싹이 살아나는 해입니다.",
      화: "이슬비 뒤에 무지개가 뜨는 해입니다.",
      토: "이슬비가 흙을 적셔 씨앗이 트는 해입니다.",
      금: "이슬비가 보석을 씻어 빛나게 하는 해입니다.",
      수: "이슬비가 시냇물이 되어 흘러가는 해입니다."
    }
  };
  const metaphor = METAPHOR_BY_DAYSTEM[dayStemChar]?.[topElem] ?? `올해는 ${elemWord[topElem]}이 가장 많이 들어오는 해입니다.`;
  const paceWord = chart.temperature >= 31 ? "올해는 유난히 움직임이 많고 빠른 해입니다." : chart.temperature >= 25.5 ? "올해는 할 일이 꾸준히 들어오는 바쁜 해입니다." : chart.temperature >= 19 ? "올해는 무리 없이 흘러가는 무난한 해입니다." : "올해는 조용히 흘러가는 차분한 해입니다.";
  const openLines = [
    `${paceWord} 원래 ${dayMaster.keyword}처럼 사는 사람이라, 이 해의 기운이 등을 밀어 주면 미뤄 둔 일에 손이 먼저 갑니다. 이 기간 가운데 문이 가장 넓게 열리는 달은 ${displayLabel(bestFirst)}이고, 망설이던 결정이 있다면 그달에 꺼내 보시죠. 기다리던 답은 대개 이 무렵에 옵니다.`,
    [
      "올해는 사람과의 거리에서 운이 갈리는 해입니다. 혼자 다 해내려는 마음을 조금만 내려놓으면, 곁에 있던 사람의 손이 생각보다 따뜻하다는 것을 알게 되실 겁니다.",
      "같은 일도 둘이 하면 속도가 달라지고 기분까지 달라지니, 고마운 마음은 미루지 말고 그 자리에서 전하는 편이 좋겠습니다.",
      "그렇게 쌓인 작은 다정함은 연말에 든든한 힘으로 돌아옵니다."
    ].join(" "),
    [
      "올해의 관건은 속도가 아니라 리듬입니다. 남과 비교하며 서두르는 날에는 내 걸음부터 잃기 쉬우니,",
      "마음이 급해질수록 큰 결정은 하루만 미뤄 두시는 편이 좋습니다. 조급함을 내려놓은 만큼 이 해는 당신 편으로 흘러갈 겁니다."
    ].join(" ")
  ];
  const openKv = [
    { label: "가장 좋은 달", value: best.map(fmt).join(", ") },
    { label: "힘을 빼야 할 달", value: worst.map(fmt).join(", ") }
  ];
  const LOW_MONTH_ACTIONS = [
    "새 일을 벌이기보다 정리와 복습에 쓰기 좋은 달입니다. 지금 있는 것을 다져 두면 다음 달의 문이 한결 가볍게 열립니다.",
    "미뤄 둔 마무리를 하나씩 닫아 두시는 편이 좋겠습니다. 빈칸을 채워 둔 만큼 다음 달에 쓸 힘이 남습니다.",
    "계획을 새로 세우기보다 하루의 순서를 다잡는 쪽이 낫습니다. 작은 정리 하나가 그달의 여유가 되고, 그 여유가 다음 흐름을 데워 줍니다.",
    "밖으로 나서기보다 집과 마음부터 정리해 보시는 것도 방법입니다. 비워 둔 자리만큼 다음에 들어올 것이 잘 보입니다.",
    "무언가를 더하기보다 빼는 쪽에 힘을 써 보시죠. 내려놓은 만큼 몸이 가벼워지고, 가벼워진 몸이 다음 달을 앞당깁니다."
  ];
  const LOW_MONTH_CAUTIONS = [
    "에너지가 안쪽으로 도는 달이라, 사람 만나는 약속은 조금 줄이셔도 괜찮습니다. 쉬는 시간을 먼저 달력에 넣어 두는 편이 마음이 덜 지치는 길입니다.",
    "기운이 조용히 가라앉는 달입니다. 무리한 약속 대신 몸이 원하는 대로 쉬어 주면, 다음 달에 쓸 힘이 남습니다.",
    "마음이 쉽게 지치는 달이니 큰 결정은 다음 달로 넘기시는 편이 좋습니다. 이번 달은 가벼운 일부터 처리하는 쪽이 한결 수월할 겁니다.",
    "속도가 잘 나지 않는 달입니다. 남과 비교하지 말고 내 걸음으로 가시면 되고, 늦게 도착해도 그 자리에 있으면 충분합니다.",
    "생각이 많아지는 달입니다. 머릿속을 글로 옮겨 적어 두면 같은 생각을 두 번 하지 않아도 됩니다."
  ];
  const lowIdx = (m) => (m.year * 12 + m.month) % LOW_MONTH_ACTIONS.length;
  const fiveAreas = [
    {
      sub: "애정·대인운",
      lines: [
        hapMonths.length ? `마음이 맞는 사람과 가까워지기 좋은 달이 있습니다. ${hapMonths.map(fmt).join(", ")}에는 먼저 연락해 보시죠. 짧은 안부 하나가 오래 닫혀 있던 대화를 다시 엽니다.` : "올해는 운이 문을 열어 주기보다 당신이 먼저 다가가야 열리는 해입니다. 먼저 안부를 묻는 사람이 결국 관계를 만듭니다.",
        `새로운 사람을 만나고 싶다면 ${displayLabel(bestFirst)}쯤 모임이나 소개 자리에 나가 보시는 편이 좋겠습니다. 거창한 자리보다 가벼운 자리에서 말이 잘 트입니다.`,
        clashMonths.length ? `짝이 있는 분은 ${clashMonths.map(fmt).join(", ")}에는 확인하고 통보하는 말을 아껴 두시죠. 서운한 일은 그날 바로 풀려 하지 말고 하루 자고 꺼내면, 같은 말도 훨씬 부드럽게 건네집니다.` : "짝이 있는 분은 서운한 것을 그날 가볍게 꺼내시면 됩니다. 하루만 넘겨도 같은 말이 훨씬 무겁게 들립니다.",
        "오래 못 본 사람에게는 안부 한 줄이면 충분합니다. 가벼운 인사 하나가 몇 해 닫혀 있던 대화를 다시 데웁니다.",
        chart.counts.화 === 0 ? "올해는 사람의 온기가 유난히 그리운 해입니다. 가까운 사람과 밥 한 끼 나눠 먹는 것만으로도 마음의 빈자리가 채워집니다." : "혼자 끙끙대는 시간이 길어질수록 마음은 더 무거워집니다. 무거워지기 전에 가까운 사람에게 먼저 말을 꺼내 보시는 쪽이 마음을 덜 다치는 길입니다.",
        "한 달에 한 번, 안부를 전할 사람을 달력에 적어 두시면 좋습니다. 관계는 큰 이벤트보다 작은 안부에서 자라고, 그 안부가 연말에 사람으로 돌아옵니다."
      ]
    },
    {
      sub: "재물운",
      lines: [
        moneyMonths.length ? `돈이 잘 도는 달은 ${moneyMonths.map(fmt).join(", ")}입니다. 받지 못한 돈이나 미뤄 둔 정산이 있다면 이 달에 챙기시죠. 흐름이 열릴 때 손을 대면 같은 일도 수월해집니다.` : "돈이 크게 들어오는 달이 적은 해입니다. 벌이를 늘리는 쪽보다 새는 곳을 막는 쪽이 남는 장사입니다.",
        leakMonths.length ? `반대로 ${leakMonths.map(fmt).join(", ")}에는 돈이 새기 쉽습니다. 큰 결제는 한 번 자고 결정하시죠. 밤에 누른 결제 버튼은 아침에 후회로 돌아옵니다.` : "크게 새는 달은 없지만, 감정이 올라온 날의 결제만은 피하시죠. 기분이 만든 지출은 기분이 가라앉으면 후회로 남습니다.",
        `큰 결제와 계약은 ${displayLabel(bestFirst)}에, 정리는 ${displayLabel(worstFirst)}로 잡으시는 방향이 더 낫습니다. 버는 달에 벌고 조용한 달에 다잡는 것, 그것이 올해 돈의 리듬입니다.`,
        chart.counts.금 >= 2 ? "지출 결단이 빠른 편입니다. 사고 싶은 것이 생기면 장바구니에 하루만 담아 두시죠. 다음 날에도 원하면 사시면 되고, 잊었다면 그 돈은 이미 당신 것입니다." : "구독과 고정비를 한 번 정리하면 체감이 큽니다. 쓰지 않는 구독 하나를 끊는 것만으로도 한 달이 가벼워집니다.",
        "돈이 들어오는 달에는 들어온 만큼 일부를 따로 떼어 두시면 좋겠습니다. 통장을 나누는 일은 돈을 모으는 기술이라기보다, 새는 길을 미리 막아 두는 습관입니다.",
        "올해 재물의 핵심은 버는 속도가 아니라 지키는 습관입니다. 작은 습관 하나가 연말의 차이를 만들고, 그 차이가 내년의 여유가 됩니다."
      ]
    },
    {
      sub: "직장·일운",
      lines: [
        bestIsFirst ? `제안, 지원, 발표처럼 앞에 나서는 일은 ${displayLabel(bestFirst)}에 배치하시기를 권합니다. 이번 달이 시작부터 좋은 달이니, 서류와 실적은 지금 정리해 두시죠.` : `제안, 지원, 발표처럼 앞에 나서는 일은 ${displayLabel(bestFirst)}에 배치하시기를 권합니다. 그 앞 달인 ${displayLabel(prevOfBest)}에 서류와 실적을 정리해 두면, 그달에는 말에만 힘을 쓰면 됩니다.`,
        `${displayLabel(bestByScore[1])}도 같은 결입니다. 두 달 가운데 손이 가는 쪽을 고르시면 됩니다.`,
        workMonths.length ? `일과 관련된 움직임이 커지는 달이 있습니다. ${workMonths.map(fmt).join(", ")}에는 맡은 일을 끝까지 밀어붙여 보시죠. 중간에 손을 떼면 그달의 기운이 아깝습니다.` : "일에서 큰 변화가 몰리는 달은 적습니다. 대신 지금 하는 일을 깊게 다지는 데 힘을 쏟기 좋은 해입니다.",
        clashMonths.length ? `${clashMonths.map(fmt).join(", ")}에는 보고와 전달이 꼬이기 쉽습니다. 중요한 이야기는 말보다 글로 정리해 전하시는 쪽이 낫습니다. 글로 남긴 말은 나중에 누구도 뒤집지 못합니다.` : "동료나 상사와 크게 부딪히는 달은 없습니다. 평소처럼 대하면 무난히 지나갑니다.",
        `이직이나 새로 시작하는 이야기는 ${displayLabel(bestFirst)}쯤이 좋겠습니다. 그 전에는 조용히 준비만 해 두시면 됩니다. 준비한 사람의 말은 상대도 다르게 듣습니다.`,
        "아침 10분, 오늘 할 일 세 가지만 적어 두시면 하루가 흔들리지 않습니다. 올해 일운은 거창한 계획보다 그 작은 루틴에서 올라옵니다."
      ]
    },
    {
      sub: "학업·시험운",
      lines: [
        studyMonths.length ? `배움이 잘 붙는 달이 있습니다. ${studyMonths.map(fmt).join(", ")}에는 시험이나 면접 준비, 새로운 배움을 시작해 보시죠. 책을 펴기 좋은 달에는 같은 시간도 더 오래 남습니다.` : "배움이 몰아치는 달은 적습니다. 대신 꾸준히 앉는 사람이 붙는 해이니, 매일 조금씩이 답입니다.",
        `시험이나 면접 날짜를 고를 수 있다면 ${displayLabel(bestFirst)} 쪽으로 잡으시면 됩니다. 준비한 만큼 결과가 따라오는 달입니다.`,
        `집중이 안 되는 달에는 양을 줄이고 복습으로 돌리시죠. ${displayLabel(worstFirst)}에는 새 진도보다 지금까지 한 것을 다지는 편이 훨씬 남습니다.`,
        "공부는 짧게, 자주 하는 쪽이 낫습니다. 30분 집중하고 10분 쉬는 것을 세 번만 해도 하루 분량이 됩니다.",
        "배운 것을 누군가에게 설명하듯 정리해 보시는 것도 방법입니다. 입 밖으로 꺼낸 지식은 외운 것보다 오래 남습니다.",
        "올해는 잘하는 것보다 꾸준히 하는 것이 점수가 되는 해입니다. 하루 빠졌다고 포기하지 마시고 다음 날 다시 앉으시죠. 다시 앉는 습관이 결국 이 해의 성적입니다."
      ]
    },
    {
      sub: "건강·컨디션운",
      lines: [
        chart.temperature >= 31 ? "바쁠수록 잠을 줄이기 쉬운 해입니다. 잠을 줄인 날은 다음 날 몸이 먼저 말을 합니다." : chart.temperature >= 25.5 ? "할 일이 꾸준히 들어오는 해입니다. 체력이 받쳐 줘야 일이 따라오니, 컨디션을 먼저 챙기시죠." : chart.temperature >= 19 ? "무리 없이 흘러가는 해입니다. 다만 무기력해지기 쉬우니, 몸을 조금씩 움직여 주시면 좋습니다." : "조용히 흘러가는 해입니다. 겉으로 티가 나지 않아도 피로는 쌓이니, 쉬는 날을 일부러 달력에 넣어 두시죠.",
        `몸을 먼저 챙겨야 하는 달은 ${worst.map(fmt).join(", ")}입니다. 이 달에는 무리한 약속을 줄이고 잠자는 시간부터 지키시면 됩니다.`,
        "가벼운 걷기나 스트레칭을 하루 20분 넣어 보시죠. 거창한 운동보다 매일 하는 작은 움직임이 컨디션을 지킵니다.",
        "계절이 바뀌는 달에는 컨디션이 흔들리기 쉽습니다. 물을 자주 마시고 햇빛을 쐬는 것만으로도 절반은 해결됩니다.",
        "마음이 무거울 때는 생각을 글로 옮겨 보시는 편이 좋습니다. 종이에 적어 둔 걱정은 머릿속에 있을 때보다 작습니다.",
        "올해 건강은 잘 버티는 것보다 잘 회복하는 것에서 갈립니다. 잘 쉬는 것도 실력이고, 그 실력이 다음 달의 체력을 만듭니다."
      ]
    }
  ];
  const monthTheme = (m) => ["정재", "편재"].includes(m.sipsung) ? "money" : ["정관", "편관"].includes(m.sipsung) ? "work" : ["정인", "편인"].includes(m.sipsung) ? "study" : ["식신", "상관"].includes(m.sipsung) ? "express" : "people";
  const monthSeasonTip = {
    1: "새해 첫 달이라, 거창한 계획보다 이번 달 지킬 약속 하나를 정해 두시면 좋겠습니다. 그 하나가 한 해의 출발점이 됩니다.",
    2: "겨울의 끝자락이니, 미뤄 둔 정리와 마무리를 해 두면 봄이 한결 가볍게 열립니다.",
    3: "새로 시작하는 일이 많은 달이라, 욕심내지 말고 하나씩 끝내는 쪽으로 가시죠.",
    4: "날이 풀리는 시기라, 몸을 움직이면 마음도 같이 풀리고 겨우내 굳어 있던 계획이 다시 손에 잡힙니다.",
    5: "모임이 많아지는 달이니, 사람 만나는 일정에는 체력을 조금 남겨 두시는 편이 좋습니다. 그 여유가 자리를 더 즐겁게 만듭니다.",
    6: "상반기를 돌아보기 좋은 달이라, 잘한 일 세 가지만 적어 보시죠. 그 한 장이 하반기의 속도를 정합니다.",
    7: "더위에 지치기 쉬운 달이니, 물을 자주 마시고 잠자는 시간을 지키는 것만으로도 여름을 무사히 넘깁니다.",
    8: "휴가와 쉼이 필요한 달이라, 아무것도 하지 않는 하루를 일정에 넣어 두시는 것도 방법입니다. 비운 하루가 남은 달을 채웁니다.",
    9: "선선해지며 마음이 정리되는 시기라, 하반기 목표를 한 번 다시 적어 보시면 좋겠습니다.",
    10: "결실의 시기이니, 올해 해낸 일을 스스로에게 칭찬해 주시죠. 남이 알아주지 않아도, 당신은 그 일을 해냈습니다.",
    11: "연말이 다가오는 달이라, 미뤄 둔 약속과 정산은 미리 챙기시는 쪽이 한결 수월합니다. 12월이 그만큼 편해집니다.",
    12: "한 해를 닫는 달이라, 고마웠던 사람들에게 먼저 연락해 보시죠. 연말의 인사 한 줄이 다음 해의 문을 엽니다."
  };
  const monthDetail = (m) => {
    const theme = monthTheme(m);
    const isBest = m.short === bestFirst.short;
    const isTopTier = m.score >= thirdScore;
    const rank = bestByScore.findIndex((b) => b.short === m.short);
    const isWorst = m.short === worstFirst.short;
    const bandPhrase = m.score >= 85 ? "기운이 크게 트이는" : m.score >= 75 ? "기운이 잘 붙는" : isTopTier ? "이 기간 가운데 기운이 잘 붙는" : m.score >= 60 ? "잔잔하게 흐르는" : "속도를 조금 줄이고 쉬어 가야 하는";
    const flowWord = m.score >= 85 ? "크게 트이는" : m.score >= 75 || isTopTier ? "잘 붙는" : m.score >= 60 ? "잔잔한" : "한 걸음 쉬어 가는";
    const themePhrase = {
      money: "돈과 관련된 움직임이 커지는",
      work: "일과 관련된 움직임이 커지는",
      study: "배움과 관련된 움직임이 커지는",
      express: "말과 표현이 빛나는",
      people: "사람들과의 관계가 활발해지는"
    }[theme];
    const rankAdvice = isTopTier || m.score >= 75 ? rank === 0 ? " 미뤄 둔 일이 있다면 이번 달에 꺼내 보시죠." : rank === 1 ? " 새로 벌이기보다 하던 일을 끝내는 쪽으로 가시면 훨씬 수월합니다." : " 끝내야 할 일이 있다면 이 달이 적기입니다." : "";
    const frame = (m.year * 12 + m.month) % 4;
    const energy = isBest ? `올해 가장 좋은 달입니다. ${themePhrase} 달이고, 이 기간 가운데 기운이 가장 잘 모이는 때라 문이 가장 넓게 열립니다.${rankAdvice}` : m.score >= 60 && !isTopTier ? frame === 0 ? `${bandPhrase} 달이자 ${themePhrase} 달입니다. 크게 벌이기보다 하던 일을 다지면, 다음 달이 한결 수월해집니다.` : frame === 1 ? `${themePhrase} 달입니다. 흐름이 ${flowWord} 쪽이라, 일상을 차근차근 쌓는 데 쓰시면 좋겠습니다.` : frame === 2 ? `이달은 ${themePhrase} 흐름이 들어옵니다. ${bandPhrase} 달이라 급할 이유가 없고, 해야 할 일을 순서대로 두시면 됩니다.` : `${themePhrase} 달입니다. 흔들리지 않는 흐름이라 급하게 정할 일이 없으니, 생활의 순서를 하나씩 고르시죠.` : m.score < 60 ? frame === 0 ? `${bandPhrase} 달인 데다 ${themePhrase} 기운까지 겹쳐, 안쪽을 돌보며 지나가기 좋습니다.${rankAdvice}` : frame === 1 ? `${themePhrase} 달이지만 흐름이 ${flowWord} 쪽이라, 무리하지 않고 지나가시죠.${rankAdvice}` : frame === 2 ? `이달은 ${bandPhrase} 달입니다. ${themePhrase} 흐름은 있되 힘이 약하니, 지키는 쪽에 무게를 두시면 좋습니다.${rankAdvice}` : `${themePhrase} 달이지만 ${flowWord} 흐름이라, 크게 기대하지 않는 편이 낫습니다. 작은 것부터 정리하며 지나가시죠.${rankAdvice}` : frame === 0 ? `${bandPhrase} 달에 ${themePhrase} 달이라, 하던 일을 밀어붙이면 손에 잡히는 것이 생깁니다.${rankAdvice}` : frame === 1 ? `${themePhrase} 달입니다. 흐름이 ${flowWord} 쪽이라, 미뤄 둔 일을 꺼내기 좋습니다.${rankAdvice}` : frame === 2 ? `이달은 ${themePhrase} 달에 ${bandPhrase} 때라, 앞에 나서는 일에 힘이 실립니다.${rankAdvice}` : `${themePhrase} 달에 기운까지 받쳐 주니, 이달에 시작한 일은 다음 달까지 이어집니다.${rankAdvice}`;
    const action = m.score < 60 ? LOW_MONTH_ACTIONS[lowIdx(m)] : {
      money: "들어올 돈이 있다면 먼저 챙기시죠. 정산과 청구, 저축 점검은 이 달에 몰아서 하시는 편이 좋습니다.",
      work: "제안, 지원, 발표처럼 앞에 나서는 일은 이 달로 잡으시는 편이 좋습니다. 준비는 그 전 달에 끝내 두시죠.",
      study: "시험이나 면접 준비, 새로운 배움은 이 달에 시작하면 힘이 덜 듭니다.",
      express: "생각만 하던 것을 밖으로 꺼내기 좋은 달입니다. 글도 말도 작품도, 이 달에는 남에게 보여 주시죠.",
      people: "관계가 일보다 먼저 풀리는 달입니다. 먼저 연락하고, 고마운 사람에게 밥 한 끼 사시죠."
    }[theme];
    const caution = isWorst ? "올해 가장 힘을 빼야 하는 달입니다. 지갑과 입을 조금만 닫아 두고, 큰일은 다음 달로 넘기시는 편이 좋겠습니다." : m.branch === (chart.dayBranch + 6) % 12 ? "마음이 맞는 사람과도 말이 부딪히기 쉬운 달입니다. 확인하고 통보하는 말은 한 번 더 곱씹어 꺼내시는 쪽이 낫습니다." : m.sipsung === "겁재" ? "사람과 돈이 얽히기 쉬운 달이니, 보증과 대여, 함께하는 돈거래는 피하시는 편이 낫습니다." : m.sipsung === "상관" ? "말이 세지기 쉬운 달입니다. 맞는 말도 부드럽게 전하면, 같은 말이 훨씬 잘 들어갑니다." : m.sipsung === "편관" ? "압박이 커지기 쉬운 달입니다. 몸이 보내는 신호를 먼저 확인하고, 무리한 약속은 줄이시죠." : m.sipsung === "편재" ? "돈이 크게 돌지만 나갈 곳도 많습니다. 큰 결제는 한 번 자고 결정하시는 편이 낫습니다." : LOW_MONTH_CAUTIONS[(lowIdx(m) + 2) % LOW_MONTH_CAUTIONS.length];
    return [energy, action, caution, monthSeasonTip[m.month] ?? ""].filter(Boolean);
  };
  return {
    summary: "지금부터 이어지는 달들 가운데 어느 달에 문이 열리고 어느 달에 힘을 빼야 하는지 담았습니다.",
    basisLabel,
    fromLabel,
    toLabel,
    wonyoukOneLine: [
      `${chart.temperature.toFixed(1)}°C · ${tempWordNy(chart.temperature)} 사주`,
      `${chart.yearAnimal}띠 × ${chart.iljuAnimalText}`,
      `${chart.monthTermKo} 이후`
    ],
    wonyoukQuote: `일간은 ${dayStemChar}(${STEM_HAN_NY[chart.dayStem]}) — ${dayMaster.keyword}. ${dayMaster.charm}`,
    metaphor,
    openLines,
    openKv,
    monthsSub: `${fromLabel} – ${toLabel}. 점수가 높을수록 기운이 잘 붙는 달입니다.`,
    months: list.map((m) => ({
      short: m.short,
      label: displayLabel(m),
      ko: m.ko,
      sipsung: m.sipsung,
      score: m.score,
      oneLine: monthOneLineNy(m.sipsung),
      detail: monthDetail(m)
    })),
    fiveAreas
  };
}
function buildNewYearReport(c) {
  const t = kstToday();
  const range = newYearRange(t.y, t.m);
  const detail = buildNewYearDetail({
    dayStem: c.dayStem,
    dayBranch: c.dayBranch,
    pillars: c.pillars,
    temperature: c.ohaeng.temp,
    counts: c.ohaeng.count,
    yearAnimal: c.dii,
    iljuAnimalText: c.iljuAnimal,
    monthTermKo: c.monthTerm.ko
  });
  const title = range.season ? `${range.targetYear} 신년 운세` : "일년 운세";
  const subtitle = `${STEMS[c.dayStem]}일간 · ${c.dii}띠 — ${detail.fromLabel} – ${detail.toLabel}`;
  return {
    title,
    subtitle,
    summary: detail.summary,
    sections: [
      {
        id: "ny-open",
        heading: `앞으로 ${detail.months.length}개월의 문`,
        kicker: "TWELVE",
        blocks: [
          { type: "p", text: detail.metaphor },
          { type: "p", text: detail.openLines[0] },
          { type: "p", text: detail.openLines[1] },
          ...detail.openKv.map((kv) => ({ type: "kv", label: kv.label, value: kv.value })),
          { type: "p", text: detail.openLines[2] }
        ]
      },
      {
        id: "ny-months",
        heading: `월별 흐름 ${detail.months.length}개`,
        kicker: "MONTHLY",
        blocks: [
          { type: "sub", text: detail.monthsSub },
          ...detail.months.map((m) => ({ type: "bar", label: m.label, pct: m.score, note: `${m.score}점 · ${m.oneLine}` })),
          ...detail.months.flatMap((m) => [{ type: "sub", text: `${m.label} — ${m.score}점 · ${m.oneLine}` }, ...m.detail.map((text) => ({ type: "p", text }))])
        ]
      },
      {
        id: "ny-five",
        heading: "다섯 가지 올해 운세",
        kicker: "FIVE",
        blocks: detail.fiveAreas.flatMap((a) => [{ type: "sub", text: a.sub }, ...a.lines.map((text) => ({ type: "p", text }))])
      }
    ]
  };
}

export { buildNewYearReport };
