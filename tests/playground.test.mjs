// 다락방 무료 놀이터 — 매력살 · 연애 흑역사 진단서 · 찐심·밀당 판독기
import test from 'node:test';
import assert from 'node:assert/strict';

import { computeChart } from '../src/engine/saju.js';
import { charmReading, loveChart, readSignal } from '../src/engine/playground.js';
import { LOVE_CHART_VARIANTS } from '../src/content/playground.js';

/* 검증 케이스 (tests/engine.test.mjs 와 같은 명식)
   1992-10-15 07:33 여 → 임신 · 경술 · 갑자 · 무진
   1997-06-17 08:00 남 → 정축 · 병오 · 경인 · 경진 */
const ME = { calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, timeUnknown: false, gender: 'female', leap: false };
const OTHER = { calendar: 'solar', year: 1997, month: 6, day: 17, hour: 8, minute: 0, timeUnknown: false, gender: 'male', leap: false };

const me = computeChart(ME);
const other = computeChart(OTHER);

test('매력살 — 갑자일 · 신자진 원국은 화개가 시지에 앉는다', () => {
  const r = charmReading(me);
  assert.equal(r.count, 1);
  assert.equal(r.foundKeys[0], 'hwagae');
  assert.equal(r.items.find((i) => i.key === 'hwagae').where[0].key, 'hour');
  /* 신자진 → 화개 진(辰). 시주 무진의 지지가 진 */
  assert.equal(r.items.find((i) => i.key === 'hwagae').where[0].branch, '진');
  assert.equal(r.score, 50);
});

test('매력살 — 정축년 · 경인일 원국은 도화(월지)·화개(년지)·천을귀인(년지)', () => {
  const r = charmReading(other);
  const keys = r.foundKeys.sort();
  assert.deepEqual(keys, ['cheoneul', 'dohwa', 'hwagae']);
  const dohwa = r.items.find((i) => i.key === 'dohwa');
  assert.deepEqual(dohwa.where.map((w) => w.key), ['month']);
  /* 인오술 → 도화 묘, 사유축 → 도화 오. 월지가 오(午) */
  assert.equal(dohwa.where[0].branch, '오');
  /* 경금 일간의 천을귀인은 축·미 — 년지 축 */
  const cheoneul = r.items.find((i) => i.key === 'cheoneul');
  assert.deepEqual(cheoneul.where.map((w) => w.branch), ['축']);
  /* 자니의 우선순위 1위는 도화 */
  assert.equal(r.top.key, 'dohwa');
});

test('매력살 — 없는 살도 이유와 함께 문장이 남는다', () => {
  const r = charmReading(me);
  const hong = r.items.find((i) => i.key === 'hongyeom');
  assert.equal(hong.found, false);
  assert.ok(hong.none.length > 10);
  assert.ok(r.points.length >= 2);
  assert.ok(r.headline.includes('매력살'));
});

test('매력살 — 명식이 없으면 null', () => {
  assert.equal(charmReading(null), null);
  assert.equal(charmReading({ ok: false }), null);
});

test('연애 흑역사 진단서 — 상황별 진단명 풀 8종, 증상 3줄·절대 금지·처방이 모두 있다', () => {
  for (const sit of ['flirting', 'fight']) {
    assert.equal(LOVE_CHART_VARIANTS[sit].length, 8, sit);
    for (const v of LOVE_CHART_VARIANTS[sit]) {
      assert.ok(v.diagnosis.length > 2, v.diagnosis);
      assert.equal(v.symptoms.length, 3, v.diagnosis);
      assert.ok(v.forbidden.length > 10 && v.prescription.length > 10, v.diagnosis);
    }
  }
});

test('연애 흑역사 진단서 — 같은 날·같은 상황·같은 사주면 같은 진단서, 차트 No.는 한국 날짜', () => {
  const now = new Date('2026-12-13T10:00:00+09:00');
  const a = loveChart({ situation: 'flirting', myChart: me, now });
  const b = loveChart({ situation: 'flirting', myChart: me, now });
  assert.deepEqual(a, b);
  assert.equal(a.chartNo, '2026-12-13');
  assert.equal(a.symptoms.length, 3);
  assert.equal(a.cheatKey, null, '상대 생년월일이 없으면 치트키 없음');
  /* UTC로는 전날이어도 한국 날짜로 찍힌다 */
  const kst = loveChart({ situation: 'flirting', myChart: me, now: new Date('2026-12-12T16:30:00Z') });
  assert.equal(kst.chartNo, '2026-12-13');
});

test('연애 흑역사 진단서 — 상대 생년월일이 있으면 년지 띠 맞춤 치트키가 붙는다', () => {
  const now = new Date('2026-12-13T10:00:00+09:00');
  /* other = 1997 정축년 → 소띠 (일지는 인=호랑이라 일지 기준이면 호랑이띠가 된다) */
  assert.equal(other.pillars.year.animal, '소');
  const r = loveChart({ situation: 'fight', myChart: me, partnerChart: other, now });
  assert.ok(r.cheatKey.startsWith('소띠 맞춤 치트키 — 소띠는 '), r.cheatKey);
  const flirt = loveChart({ situation: 'flirting', myChart: me, partnerChart: other, now });
  assert.ok(flirt.cheatKey.includes('가벼운 농담'), flirt.cheatKey);
});

test('연애 흑역사 진단서 — 생년월일이 없어도(guest) 뽑히고, 상황·날짜가 바뀌면 시드가 바뀐다', () => {
  const now = new Date('2026-12-13T10:00:00+09:00');
  const guest = loveChart({ situation: 'flirting', now });
  assert.ok(guest.diagnosis && guest.symptoms.length === 3);
  assert.equal(guest.cheatKey, null);
  /* 진단명은 언제나 해당 상황 풀 안에서만 나온다 */
  for (const sit of ['flirting', 'fight']) {
    const pool = LOVE_CHART_VARIANTS[sit].map((v) => v.diagnosis);
    for (let d = 1; d <= 28; d += 1) {
      const r = loveChart({ situation: sit, myChart: me, now: new Date(`2026-12-${String(d).padStart(2, '0')}T10:00:00+09:00`) });
      assert.ok(pool.includes(r.diagnosis), `${sit} ${d}일 ${r.diagnosis}`);
    }
  }
});

test('찐심 판독 — 카톡 스타일이 전부 뜨거우면 찐 호감 쪽, 전부 차가우면 맘 뜬 거 쪽', () => {
  const hot = readSignal({ style: { speed: 'fast', length: 'long', emoji: 'many' } });
  const cold = readSignal({ style: { speed: 'slow', length: 'short', emoji: 'none' } });
  assert.ok(hot.score > cold.score);
  assert.equal(hot.verdict.key, 'hot');
  assert.equal(cold.verdict.key, 'cold');
  assert.equal(hot.expression, null);
  assert.equal(hot.missingPartner, true);
});

test('찐심 판독 — 상대 일주가 원래 맘을 어떻게 표현하는지 일간·일지·띠로 읽는다', () => {
  const r = readSignal({
    partner: other,
    myChart: me,
    style: { speed: 'mid', length: 'mid', emoji: 'some' },
  });
  assert.ok(r.expression);
  assert.equal(r.expression.iljuKo, '경인');
  assert.equal(r.expression.stem, '경');
  assert.ok(r.expression.title.length > 2);
  assert.ok(r.expression.branchLine.includes('호랑이'));
  assert.ok(r.evidence.some((e) => e.includes('일간 경')));
  assert.ok(r.evidence.some((e) => e.includes('일지 인')));
  assert.ok(r.partnerBirthLabel.includes('1997'));
  assert.equal(r.missingMe, false);
});

test('찐심 판독 — 같은 입력이면 같은 점수', () => {
  const opts = { partner: other, myChart: me, style: { speed: 'fast', length: 'long', emoji: 'many' }, text: '오늘 뭐 해? ㅋㅋ' };
  assert.equal(readSignal(opts).score, readSignal(opts).score);
});

test('찐심 판독 — 단답·미루는 말은 온도를 낮춘다', () => {
  const base = readSignal({ style: { speed: 'fast', length: 'mid', emoji: 'some' } });
  const short = readSignal({ style: { speed: 'fast', length: 'mid', emoji: 'some' }, text: 'ㅇㅇ' });
  const busy = readSignal({ style: { speed: 'fast', length: 'mid', emoji: 'some' }, text: '나 지금 바빠서 나중에' });
  assert.ok(short.score < base.score);
  assert.ok(busy.score < base.score);
});

/* ── 3) 풍경 심리테스트 (HTP 배치) ───────────────────────── */

import { readScenery } from '../src/engine/playground.js';

test('풍경 — 스티커가 두 개 미만이면 결과가 없다', () => {
  assert.equal(readScenery([]), null);
  assert.equal(readScenery([{ key: 'house', x: 30, y: 70, size: 'mid' }]), null);
});

test('풍경 — 가장 크게 놓은 요소와 자리를 읽는다', () => {
  const r = readScenery([
    { key: 'house', x: 30, y: 70, size: 'mid' },
    { key: 'tree', x: 50, y: 50, size: 'big' },
    { key: 'person', x: 70, y: 72, size: 'small' },
  ]);
  assert.equal(r.largest.key, 'tree');
  assert.equal(r.positionKey, 'center');
  assert.ok(r.headline.includes('나무'));
  assert.ok(r.positionLine.includes('한가운데'));
  /* 집·나무·사람이 한 점에 모이지도, 완전히 흩어지지도 않았다 (거리 판정) */
  assert.equal(r.distanceKey, 'mid');
  assert.equal(r.readings.length, 3);
  assert.equal(r.readings[0].key, 'tree');
});

test('풍경 — 구석에 큰 요소를 두면 휴식 필요도가 올라간다', () => {
  const center = readScenery([
    { key: 'house', x: 50, y: 52, size: 'big' },
    { key: 'tree', x: 60, y: 60, size: 'mid' },
  ]);
  const corner = readScenery([
    { key: 'house', x: 12, y: 14, size: 'big' },
    { key: 'tree', x: 22, y: 24, size: 'mid' },
  ]);
  assert.equal(corner.positionKey, 'corner');
  assert.ok(corner.rest.value > center.rest.value);
  assert.ok(corner.social.value < center.social.value);
});

test('풍경 — 울타리·해·달·구름·꽃의 의미와 사람을 비운 자리를 함께 읽는다', () => {
  const r = readScenery([
    { key: 'house', x: 40, y: 70, size: 'mid' },
    { key: 'tree', x: 60, y: 68, size: 'mid' },
    { key: 'fence', x: 50, y: 88, size: 'mid' },
    { key: 'moon', x: 16, y: 14, size: 'big' },
    { key: 'cloud', x: 50, y: 12, size: 'small' },
    { key: 'flower', x: 82, y: 80, size: 'small' },
  ]);
  assert.equal(r.presence.length, 4); /* 울타리 · 달 · 구름 · 꽃 */
  assert.ok(r.presence.some((p) => p.includes('울타리')));
  assert.ok(r.missing.some((m) => m.includes('사람')));
  assert.ok(r.rest.value >= 55);
  assert.ok(r.shareText.includes('@3f.zanie'));
  assert.ok(r.shareText.includes('휴식 필요도'));
});

test('풍경 — 같은 배치면 언제나 같은 판독', () => {
  const placed = [
    { key: 'person', x: 50, y: 40, size: 'big' },
    { key: 'sun', x: 84, y: 14, size: 'mid' },
  ];
  assert.equal(readScenery(placed).shareText, readScenery(placed).shareText);
  assert.equal(readScenery(placed).social.value, readScenery(placed).social.value);
});

/* ── 4) 사주 '돈 새는 구멍' 영수증 ───────────────────────── */

import { moneyLeak } from '../src/engine/playground.js';
import { MONEY_HOLES, MONEY_GRADES, MONEY_BASE_AMOUNT } from '../src/content/playground.js';

const TODAY = new Date('2026-11-26T10:00:00+09:00');
const receipt = moneyLeak(me, { now: TODAY });

test('돈 새는 구멍 — 항목 4개, 비율 합계 100%, 1순위가 제일 크다', () => {
  assert.equal(receipt.holes.length, 4);
  assert.equal(receipt.holes.reduce((a, h) => a + h.percent, 0), 100);
  assert.ok(receipt.holes.every((h) => h.percent >= 9), `모든 항목 9% 이상 ${receipt.holes.map((h) => h.percent)}`);
  assert.ok(receipt.holes.every((h, i) => i === 0 || receipt.holes[i - 1].percent >= h.percent), '큰 항목부터');
  assert.equal(receipt.top.key, receipt.holes[0].key);
  assert.equal(receipt.total, 100);
  /* 금액은 기준액(월 100만 원) × 비율 */
  for (const h of receipt.holes) {
    assert.equal(h.amount, Math.round((MONEY_BASE_AMOUNT * h.percent) / 100));
  }
});

test('돈 새는 구멍 — 여섯 항목 중에서 골라 쓰고, 문장은 모두 쉬운 말로 있다', () => {
  const keys = new Set(Object.keys(MONEY_HOLES));
  assert.equal(keys.size, 6);
  for (const h of receipt.holes) {
    assert.ok(keys.has(h.key));
    assert.ok(h.name.length > 3 && h.line.length > 20, h.key);
    assert.ok(h.fix.length > 10 && h.roast.length > 10, h.key);
    /* 고객 화면에는 명리 용어를 쓰지 않는다 */
    assert.ok(!/재성|관성|비겁|식상|인성|편관|정관|편재|정재/.test(h.name + h.line + h.fix), `명리 용어 없음: ${h.name}`);
  }
});

test('돈 새는 구멍 — 사주가 다르면 1순위도 달라진다', () => {
  const other2 = moneyLeak(other, { now: TODAY });
  assert.notEqual(receipt.top.key, other2.top.key);
  assert.notEqual(receipt.shareText, other2.shareText);
});

test('돈 새는 구멍 — 누수 지수·탕진 경보 등급이 31~96 · 1~5단계 안에 있다', () => {
  for (const chart of [me, other]) {
    const r = moneyLeak(chart, { now: TODAY });
    assert.ok(r.leak.index >= 31 && r.leak.index <= 96, `지수 ${r.leak.index}`);
    assert.ok(r.leak.step >= 1 && r.leak.step <= 5);
    assert.equal(MONEY_GRADES[r.leak.step].label, r.leak.label);
    assert.ok(r.leak.headline.length > 10, '등급 한 줄');
  }
});

test('돈 새는 구멍 — 같은 명식이면 같은 영수증 (번호·날짜 포함)', () => {
  const a = moneyLeak(me, { now: TODAY });
  const b = moneyLeak(me, { now: TODAY });
  assert.equal(a.shareText, b.shareText);
  assert.equal(a.no, b.no);
  assert.match(a.no, /^3F-\d{4}$/);
  assert.equal(a.shortDate, '2026.11.26');
  /* 날짜가 바뀌면 영수증 날짜만 바뀐다 */
  const c = moneyLeak(me, { now: new Date('2026-11-27T10:00:00+09:00') });
  assert.equal(c.shortDate, '2026.11.27');
  assert.equal(c.top.key, a.top.key);
});

test('돈 새는 구멍 — X 공유 문구에 1순위·비율·태그·280자 제한', () => {
  assert.ok(receipt.shareText.includes(receipt.top.name));
  assert.ok(receipt.shareText.includes(`${receipt.top.percent}%`));
  assert.ok(receipt.shareText.includes('@3F_Zanie'));
  assert.ok(receipt.shareText.includes('#돈새는구멍'));
  assert.ok(receipt.shareText.length <= 280, `280자 이하 ${receipt.shareText.length}`);
  assert.ok(receipt.instaText.includes('@3f.zanie'));
});

test('돈 새는 구멍 — 명식이 없으면 null', () => {
  assert.equal(moneyLeak(null), null);
  assert.equal(moneyLeak({ ok: false }), null);
});

test('돈 새는 구멍 — 시간을 모르는 명식도 계산된다', () => {
  const unknown = computeChart({ ...ME, timeUnknown: true });
  const r = moneyLeak(unknown, { now: TODAY });
  assert.equal(r.hasChart, true);
  assert.equal(r.holes.length, 4);
  assert.ok(r.holes.reduce((a, h) => a + h.percent, 0) === 100);
});
