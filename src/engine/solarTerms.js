// 24절기 (한국 만세력의 월 경계) — 검증된 라이브러리(lunar-javascript)의 절기 시각을 사용한다.
// 라이브러리 절기 시각은 베이징 시간(UTC+8) 벽시계라, 한국 표준시 벽시계로 바꿔 쓴다.
//   · 한국 표준시 오프셋은 시대별로 다르다 — 1912년 이전·1954~1961년 UTC+8:30,
//     1987·1988년 서머타임 UTC+10, 그 외 UTC+9 (다락방 앱과 같은 기준).
//   · 변환한 값도 '한국 표준시 벽시계'이므로 비교는 Date.UTC 로 만든 동일 기준 ms 로 한다.
//     절기 경계 비교에는 출생 벽시계(표준시)를 그대로 쓰고, 진태양시 보정은 일주·시주에만 쓴다.

import LunarJs from 'lunar-javascript';

const { Lunar } = LunarJs;

const ZH_NAMES = [
  '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种',
  '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
];

/** 한자 → { ko, type, branch } */
const TERM_META = {
  小寒: { ko: '소한', type: '절', branch: 1 },
  立春: { ko: '입춘', type: '절', branch: 2 },
  惊蛰: { ko: '경칩', type: '절', branch: 3 },
  清明: { ko: '청명', type: '절', branch: 4 },
  立夏: { ko: '입하', type: '절', branch: 5 },
  芒种: { ko: '망종', type: '절', branch: 6 },
  小暑: { ko: '소서', type: '절', branch: 7 },
  立秋: { ko: '입추', type: '절', branch: 8 },
  白露: { ko: '백로', type: '절', branch: 9 },
  寒露: { ko: '한로', type: '절', branch: 10 },
  立冬: { ko: '입동', type: '절', branch: 11 },
  大雪: { ko: '대설', type: '절', branch: 0 },
  大寒: { ko: '대한', type: '중기' },
  雨水: { ko: '우수', type: '중기' },
  春分: { ko: '춘분', type: '중기' },
  谷雨: { ko: '곡우', type: '중기' },
  小满: { ko: '소만', type: '중기' },
  夏至: { ko: '하지', type: '중기' },
  大暑: { ko: '대서', type: '중기' },
  处暑: { ko: '처서', type: '중기' },
  秋分: { ko: '추분', type: '중기' },
  霜降: { ko: '상강', type: '중기' },
  小雪: { ko: '소설', type: '중기' },
  冬至: { ko: '동지', type: '중기' },
};

const cache = new Map();

function wallMs(y, m, d, h, mi, s) {
  return Date.UTC(y, m - 1, d, h, mi, s || 0);
}

/**
 * 그 날짜의 한국 표준시 오프셋(분) — 베이징 시간과의 차이를 구할 때 쓴다.
 * 1987·1988 서머타임(UTC+10), 1912년 이전·1954.3.21~1961.8.9 UTC+8:30, 그 외 UTC+9.
 */
export function koreaOffsetMinutes(y, m, d) {
  const a = y * 10000 + m * 100 + d;
  if ((a >= 19870510 && a <= 19871011) || (a >= 19880508 && a <= 19881009)) return 600; // 서머타임 UTC+10
  if (a < 19120101) return 510; // UTC+8:30
  if (a >= 19540321 && a < 19610810) return 510; // UTC+8:30
  return 540; // UTC+9
}

/** 해당 연도 전후 3년치 절기를 합쳐 정렬해 돌려준다. */
export function termsForYear(year) {
  if (cache.has(year)) return cache.get(year);
  const map = new Map();
  for (const y of [year - 1, year, year + 1]) {
    const lunar = Lunar.fromYmd(y, 6, 1);
    const table = lunar.getJieQiTable();
    for (const zh of ZH_NAMES) {
      const solar = table[zh];
      if (!solar || typeof solar.getYear !== 'function') continue;
      // 베이징 벽시계 → 한국 벽시계. 예: 2026 입춘 베이징 04:02 → 한국 05:02.
      const beijingMs = wallMs(solar.getYear(), solar.getMonth(), solar.getDay(), solar.getHour(), solar.getMinute(), solar.getSecond());
      const ms = beijingMs + (koreaOffsetMinutes(solar.getYear(), solar.getMonth(), solar.getDay()) - 480) * 60000;
      const kst = new Date(ms);
      const meta = TERM_META[zh];
      const key = `${meta.ko}-${ms}`;
      if (!map.has(key)) {
        map.set(key, {
          zh,
          ko: meta.ko,
          type: meta.type,
          branch: meta.branch,
          ms,
          y: kst.getUTCFullYear(),
          m: kst.getUTCMonth() + 1,
          d: kst.getUTCDate(),
          h: kst.getUTCHours(),
          mi: kst.getUTCMinutes(),
        });
      }
    }
  }
  const list = [...map.values()].sort((a, b) => a.ms - b.ms);
  cache.set(year, list);
  return list;
}

/** birth(ms) 이전의 가장 가까운 절(節) — 월 경계 */
export function lastJieBefore(ms, year) {
  const list = termsForYear(year).filter((t) => t.type === '절' && t.ms <= ms);
  return list.length ? list[list.length - 1] : null;
}

export function nextJieAfter(ms, year) {
  const list = termsForYear(year).filter((t) => t.type === '절' && t.ms > ms);
  return list.length ? list[0] : null;
}

export function termByName(name, year) {
  const list = termsForYear(year).filter((t) => t.ko === name);
  if (!list.length) return null;
  // 생일 연도에 가장 가까운 것을 고른다
  const target = wallMs(year, 7, 1, 0, 0, 0);
  return list.reduce((best, t) => (Math.abs(t.ms - target) < Math.abs(best.ms - target) ? t : best), list[0]);
}

export function formatTermDate(t) {
  if (!t) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${t.y}.${pad(t.m)}.${pad(t.d)} ${pad(t.h)}:${pad(t.mi)}`;
}
