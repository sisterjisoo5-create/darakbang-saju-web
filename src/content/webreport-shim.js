// 다락방 앱 server/src/webreport.ts 가 기대하는 엔진 인터페이스를
// 다락방 웹사이트 엔진으로 채우는 심(shim).
// 앱 webreport.ts 는 천간·지지를 한국어 한 글자 문자열 배열로 쓰고,
// kstToday()·sipsungOf()를 쓴다. computeDaewoon/lunarToSolar/solarToLunar는
// 앱의 toWebChart/computeWebJami 전용이라 웹 경로에서는 쓰지 않는다
// (웹은 이미 계산된 chart/jami를 어댑터로 넘긴다). 호출되면 바로 터뜨린다.

import { STEMS as WEB_STEMS, BRANCHES as WEB_BRANCHES } from '../engine/constants.js';
import { sipsungOf, dayIndexFromDate, computeChart } from '../engine/saju.js';
import { lunarToSolar as lunarToSolarKo, solarToLunar as solarToLunarKo } from '../engine/lunarKo.js';
import { seoulNow } from '../engine/clock.js';

/** 천간 한 글자 배열 — 앱 STEMS[stem] === '갑' */
export const STEMS = WEB_STEMS.map((s) => s.ko);
/** 지지 한 글자 배열 — 앱 BRANCHES[branch] === '자' */
export const BRANCHES = WEB_BRANCHES.map((b) => b.ko);

export { sipsungOf, dayIndexFromDate };

/** 기준일 오버라이드 — buildReport가 extras.now(결제·열람 시점)를 넘기면
    그 날짜를 '오늘'로 쓴다. 없으면 실제 오늘. 앱은 항상 실제 오늘을 쓰지만,
    웹은 기존처럼 호출자가 준 now를 따른다 (테스트·덤프의 고정 날짜 포함). */
let kstOverride = null;
export function setKstToday(date) {
  kstOverride = date ? new Date(date) : null;
}

/** 서울 기준 오늘 { y, m, d, key } — 앱 kstToday()와 같은 모양 */
export function kstToday() {
  const t = seoulNow(kstOverride || new Date());
  const pad2 = (n) => String(n).padStart(2, '0');
  return { y: t.year, m: t.month, d: t.day, key: `${t.year}-${pad2(t.month)}-${pad2(t.day)}` };
}

export function computeDaewoon() {
  throw new Error('webreport-shim: computeDaewoon은 웹 경로에서 쓰지 않습니다 (chart.daewoon을 그대로 씁니다).');
}
export function lunarToSolar(y, m, d, leap = false) {
  return lunarToSolarKo(y, m, d, leap);
}
export function solarToLunar(y, m, d) {
  return solarToLunarKo(y, m, d);
}

/** 자미두수 기준 — 앱 engine.ts jamiBirthBasis와 동일 (2026-12-16 통일).
    진태양시 보정 시각 23시 이후는 다음 날 음력(야자시), 윤달은 다음 달로 센다. */
export function jamiBirthBasis(input) {
  const chart = computeChart({
    calendar: input.calendar || 'solar',
    year: input.year, month: input.month, day: input.day,
    hour: input.hour ?? 12, minute: input.minute ?? 0,
    timeUnknown: !!input.timeUnknown, gender: input.gender || 'female', leap: !!input.leap,
  });
  if (!chart.ok) return { lunar: null, monthStep: 0, lunarYear: input.year, hourBranch: 0 };
  const c = chart.corrected;
  const eff = new Date(Date.UTC(c.y, c.m - 1, c.d) + (c.h >= 23 ? 86400000 : 0));
  const lunar = solarToLunarKo(eff.getUTCFullYear(), eff.getUTCMonth() + 1, eff.getUTCDate());
  const rawStep = lunar ? lunar.m - 1 + (lunar.leap ? 1 : 0) : 0;
  return {
    lunar,
    monthStep: ((rawStep % 12) + 12) % 12,
    lunarYear: lunar ? lunar.y + (rawStep >= 12 ? 1 : 0) : input.year,
    hourBranch: Math.floor(((c.h + 1) % 24) / 2),
  };
}
