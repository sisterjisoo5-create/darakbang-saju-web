// 최애궁합 — 상품 정의 · 6글자(생시 모름) 계산 · 점수 · 4장 구성 · 무료 맛보기 검증
// 2026-12-11~12 앱 정본 개편: 여섯 글자·TOP 3 장은 사라지고
// 사용법(bi-six) → 케미(bi-us) → 첫 만남의 기록(bi-first) → 자미두수 최애 자리(bi-jami)
// 4카드 구조다. 아래 단언은 그 실제 출력 구조를 본다.
// 실행: npm test

import test from 'node:test';
import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';
import {
  biasReading, biasBandOf, synergyMonths, josa, partnerNeeds, roleOf, idealIlju, myFit, firstMeeting,
  SEASON_OHAENG, SEASON_ORDER, PLACE_DIRECTION,
} from '../src/engine/bias.js';
import { branchRelation, stemRelation } from '../src/engine/compat.js';
import { PRODUCTS, productById } from '../src/config/products.js';
import { OHAENG, STEMS, BRANCHES } from '../src/engine/constants.js';

function eq(actual, expected, msg = '') {
  if (!Object.is(actual, expected)) throw new Error(`${msg} | 기대 ${JSON.stringify(expected)} · 실제 ${JSON.stringify(actual)}`);
}
function ok(cond, msg = '') {
  if (!cond) throw new Error(msg || '조건 불충분');
}
function chartOf(input) {
  const c = computeChart(input);
  eq(c.ok, true, (c.errors || []).join(', '));
  return c;
}

const ME = { calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, gender: 'female' };
/** 연예인 기본값 — 생시를 모르는 6글자 */
const BIAS_UNKNOWN = { calendar: 'solar', year: 1997, month: 3, day: 30, timeUnknown: true, gender: 'male' };
const BIAS_OTHER = { calendar: 'solar', year: 2004, month: 8, day: 31, timeUnknown: true, gender: 'female' };

function blockText(b) {
  const parts = [];
  if (b.t === 'lead' && b.head) parts.push(b.head);
  if (b.title) parts.push(b.title);
  if (b.sub) parts.push(b.sub);
  if (b.label) parts.push(b.label);
  if (b.note) parts.push(b.note);
  if (b.t === 'table') parts.push((b.head || []).join(' '), (b.rows || []).flat().join(' '));
  if (Array.isArray(b.items)) {
    parts.push(b.items.map((it) => (typeof it === 'string' ? it : [it.label, it.value, it.text, it.extra, it.note].filter(Boolean).join(' '))).join(' '));
  }
  if (b.v != null) parts.push(typeof b.v === 'string' ? b.v : JSON.stringify(b.v));
  return parts.join(' ');
}
function reportText(r) {
  return r.sections.map((s) => `${s.heading} ${s.blocks.map(blockText).join(' ')}`).join(' ');
}

test('최애궁합 상품 — 운명의 짝 자리를 대신하고 설명 문구가 정확하다', () => {
  const p = productById('bias');
  ok(p, 'bias 상품이 없다');
  eq(p.name, '최애궁합');
  eq(p.price, 990);
  eq(p.beads, 1);
  eq(p.hook.join(' '), '최애의 여섯 글자로 읽는 우리의 첫만남부터 덕질 설렘읽기', '카드 문구는 한 덩어리 세 줄');
  eq(p.desc, undefined, '카드 문구는 hook 세 줄로만 — desc 없이');
  eq(p.char, 'horse', '말 캐릭터 유지');
  eq(p.requireBias, true);
  eq(p.badge, 'NEW!');
  // 앱 정본 4카드에는 점수 카드가 없어 '점수는 무료' 배지는 쓰지 않는다 (2026-12-13 3단계)
  eq(p.freeTag, '일부는 무료');
  ok(!p.features.some((f) => f.includes('TOP 3')), '삭제된 TOP 3가 상품 설명에 남아 있다');
  eq(PRODUCTS.length, 12, '상품은 열두 종');
  ok(!PRODUCTS.some((x) => x.name === '운명의 짝'), '운명의 짝이 남아 있다');
  ok(!productById('destiny'), 'destiny 상품이 남아 있다');
});

test('최애 생시 모름 — 시주 없이 여섯 글자로 계산된다', () => {
  const c = chartOf(BIAS_UNKNOWN);
  eq(c.pillars.hour, null);
  eq(c.charCount, 6);
  eq(c.input.timeUnknown, true);
  ok(c.summary.split('·').length === 3, `요약 ${c.summary}`);
  ok(c.dayMaster && c.dii && c.ohaeng, '일간·띠·오행이 없다');

  const me = chartOf(ME);
  const r = biasReading(me, c);
  ok(r.score >= 0 && r.score <= 100, `점수 ${r.score}`);
  ok(r.ilju.title && r.band.title, '읽기 문장 없음');
});

test('최애궁합 점수 — 결정론적이고 최애가 다르면 값도 달라진다', () => {
  const me = chartOf(ME);
  const a = chartOf(BIAS_UNKNOWN);
  const b = chartOf(BIAS_OTHER);
  const r1 = biasReading(me, a);
  const r2 = biasReading(me, a);
  eq(r1.score, r2.score, '같은 입력 = 같은 점수');
  const r3 = biasReading(me, b);
  ok(r1.score !== r3.score, '최애가 다르면 점수도 달라야 한다');
  eq(r1.band, biasBandOf(r1.score));
  ok(r1.axes.length === 5 && r1.axes.every((x) => x.value >= 0 && x.value <= 100));
});

test('최애궁합 리포트 — 4장이 사용법 → 케미 → 첫 만남의 기록 → 자미두수 최애 자리 순서로 놓인다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const r = buildReport('bias', me, { bias, biasName: '차은우', now: new Date('2026-11-18T09:00:00+09:00') });
  ok(r && r.sections.length === 4, `섹션 ${r && r.sections.length}`);
  eq(r.sections.map((s) => s.id).join(','), 'bi-six,bi-us,bi-first,bi-jami');
  eq(r.sections.map((s) => s.heading).join(' | '),
    '차은우 사용법, 마음과 취향 | 두 사람의 케미 | 첫 만남의 기록 | 자미두수로 보는 내가 끌리는 최애 자리');
  eq(r.sections.map((s) => s.blocks.length).join(','), '10,12,7,2', '장별 블록 수');
  // 첫 카드만 맛보기 2블록, 두 번째 카드부터 0블록 (잠금 정책)
  eq(r.sections.map((s) => s.freeBlocks).join(','), '2,0,0,0', '미결제 공개 블록');

  const text = reportText(r);
  const nameHits = (text.match(/차은우/g) || []).length;
  ok(nameHits >= 5, `이름 노출 ${nameHits}회`);
  ok(text.includes('2027'), '2027 달·날짜 표기');
  ok(!/undefined|NaN|\[object/.test(text), '빈칸·자리표시자 없음');
  // 사라진 옛 장(TOP 3·여섯 글자)은 본문에 남지 않는다
  ok(!text.includes('TOP 3') && !text.includes('여섯 글자') && !text.includes('찰떡'), '옛 TOP 3·여섯 글자 문구가 남아 있다');

  // 1장 사용법 — 일주 동물·강한 기운·서운한 지점·풀리는 말
  const first = r.sections[0].blocks.map(blockText).join(' ');
  ok(first.includes('하얀 양'), '1장에 일주 동물이 없다');
  ok(first.includes('토 기운'), '1장에 가장 강한 기운이 없다');
  eq(r.sections[0].blocks.filter((b) => b.t === 'sub').map((b) => b.v).join(','),
    '서운할 때, 마음이 접히는 곳,이 말 한마디면 풀리는 순간', '1장 소제목');
  eq(r.sections[0].blocks.filter((b) => b.t === 'p').length, 8, '1장 문단 수');
  ok(!r.sections[0].blocks.some((b) => b.t === 'kv'), '1장에 옛 여섯 글자 kv가 남아 있다');

  // 2장 케미 — 막대 4개 + 닮은 점·다른 점·채워 주는 자리·빛나는 달
  const us = r.sections[1].blocks;
  eq(us.filter((b) => b.t === 'bar').map((b) => b.v[0].label).join(','),
    '설렘 지수,속마음 끌림,오행 케미,기운 보완', '2장 케미 막대');
  eq(us.filter((b) => b.t === 'sub').map((b) => b.v).join(' | '),
    '닮은 점, 설명하지 않아도 통하는 곳 | 다른 점, 속도가 어긋나는 지점 | 서로 채워 주는 자리 | 2027년 두 분의 기운이 가장 빛나는 달, 3월 · 8월',
    '2장 소제목');
  ok(us.map(blockText).join(' ').includes('온도 차이는 3.9도'), '2장에 온도 차이가 없다');
  ok(!us.map(blockText).join(' ').includes('숨 고를 달'), '앱에 없는 숨 고를 달이 있다');

  // 3장 첫 만남의 기록 — 날짜 소제목 + 서사 문단 6개
  const firstSec = r.sections[2];
  eq(firstSec.blocks[0].t, 'sub', '3장 첫 블록은 날짜 소제목');
  eq(firstSec.blocks[0].v, '2027년 1월 17일 일요일, 두 분이 마주칠 가능성이 가장 높은 날', '3장 날짜');
  eq(firstSec.blocks.filter((b) => b.t === 'p').length, 6, '3장 서사 문단 수');
  ok(firstSec.blocks.map(blockText).join(' ').includes('차은우가 서 있었다'), '3장에 만남 장면이 없다');

  // 4장 자미두수 — 내 자미두수가 없으면 게이트 안내 2문단
  const jamiSec = r.sections[3].blocks.map(blockText).join(' ');
  ok(jamiSec.includes('부처궁과 교우궁'), '4장에 끌리는 자리 안내가 없다');
  ok(jamiSec.includes('최애의 태어난 시간은 몰라도 됩니다'), '4장 게이트 안내');
});

test('최애궁합 리포트 — 맨 위 요약 카드 없이 1장 사용법부터 열린다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const r = buildReport('bias', me, { bias, biasName: '차은우', now: new Date('2026-11-18T09:00:00+09:00') });
  eq(r.preview, undefined, '상단 맛보기 카드 데이터가 남아 있다');
  eq(r.sections[0].id, 'bi-six', '첫 장은 사용법');
  eq(r.sections[0].heading, '차은우 사용법, 마음과 취향', '첫 카드 제목');
  eq(r.summary, null, '앱과 같이 요약 없음');
  // 궁합 판정은 부제에 실리고, 본문에는 점수 블록이 따로 없다
  const reading = biasReading(me, bias);
  eq(r.subtitle, `${reading.band.title} · ${reading.band.short}`, '부제 판정');
  ok(!r.sections.flatMap((s) => s.blocks).some((b) => b.t === 'score'), '본문에 점수 블록이 남아 있다');
});

test('두 사람의 케미 — 막대 4개와 채워 주는 자리가 최애마다 달라진다', () => {
  // 옛 오행 케미 표(다섯 오행 × 메모)는 앱 개편으로 사라졌다.
  // 대신 케미 막대 4개와 '서로 채워 주는 자리' 문단이 그 자리를 대신한다.
  const me = chartOf(ME);
  const usOf = (bias) => buildReport('bias', me, { bias, biasName: '차은우', now: new Date('2026-11-18T09:00:00+09:00') }).sections[1];
  const us = usOf(chartOf(BIAS_UNKNOWN));
  const bars = us.blocks.filter((b) => b.t === 'bar').map((b) => b.v[0]);
  eq(bars.map((x) => x.label).join(','), '설렘 지수,속마음 끌림,오행 케미,기운 보완');
  eq(bars.map((x) => x.value).join(','), '62,55,88,70', '케미 막대 값');
  for (const bar of bars) ok(bar.value >= 0 && bar.value <= 100, `${bar.label} ${bar.value}`);
  const fillIdx = us.blocks.findIndex((b) => b.t === 'sub' && b.v === '서로 채워 주는 자리');
  ok(fillIdx >= 0, '채워 주는 자리 소제목이 없다');
  const fill = us.blocks[fillIdx + 1].v;
  ok(fill.includes('목 기운') && fill.includes('화 기운'), `채워 주는 기운 — ${fill}`);
  ok(!JSON.stringify(us.blocks).includes('undefined'), '빈 칸 없음');
  ok(!us.blocks.some((b) => b.t === 'table'), '옛 오행 케미 표가 남아 있다');

  // 같은 두 사주 = 같은 케미, 다른 최애를 여럿 넣으면 막대도 갈린다
  eq(JSON.stringify(usOf(chartOf(BIAS_UNKNOWN)).blocks.filter((b) => b.t === 'bar')),
    JSON.stringify(us.blocks.filter((b) => b.t === 'bar')), '같은 두 사주면 같은 막대');
  const barSets = new Set();
  const fillTexts = new Set();
  for (let y = 1988; y <= 1999; y += 1) {
    for (const [m, d] of [[2, 11], [6, 23], [10, 7]]) {
      const sec = usOf(chartOf({ calendar: 'solar', year: y, month: m, day: d, timeUnknown: true, gender: 'male' }));
      ok(!JSON.stringify(sec.blocks).includes('undefined'), '빈 문구 없음');
      barSets.add(sec.blocks.filter((b) => b.t === 'bar').map((b) => b.v[0].value).join(','));
      const i = sec.blocks.findIndex((b) => b.t === 'sub' && b.v === '서로 채워 주는 자리');
      fillTexts.add(sec.blocks[i + 1].v);
    }
  }
  ok(barSets.size >= 4, `케미 막대 종류가 너무 적다 (${barSets.size}가지)`);
  ok(fillTexts.size >= 2, `채워 주는 자리 문구가 한 가지뿐 (${fillTexts.size}가지)`);
});

test('최애의 필요 기운 — 비어 있는 오행이 먼저, 다 있으면 가장 얇은 오행', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const need = partnerNeeds(bias);
  ok(OHAENG.includes(need.primary) && OHAENG.includes(need.secondary));
  ok(need.primary !== need.secondary, '두 기운은 서로 다르다');
  if (bias.ohaeng.missing.length) {
    ok(bias.ohaeng.missing.includes(need.primary), '비어 있는 오행을 먼저 고른다');
    eq(need.primaryFrom, 'missing');
  } else {
    eq(need.primaryFrom, 'weak');
    const min = Math.min(...OHAENG.map((o) => bias.ohaeng.count[o] || 0));
    eq(bias.ohaeng.count[need.primary] || 0, min, '가장 얇은 오행을 고른다');
  }
  const fit = myFit(me, bias, need);
  ok(fit.primary >= 0 && fit.secondary >= 0);
  ok(typeof fit.fills === 'boolean' && typeof fit.balance === 'boolean');
});

test('최애의 역할 — 십성 묶음에서 가장 많은 쪽을 고른다', () => {
  const bias = chartOf(BIAS_UNKNOWN);
  const role = roleOf(bias);
  ok(['표현', '책임', '벌이', '품음', '동료'].includes(role.group), role.group);
  ok(role.members.length === 2, '묶음은 십성 두 개');
  ok(role.count >= 1, `개수 ${role.count}`);
  ok(role.line.length > 10, '역할 설명');
});

test('찰떡 일주 TOP 3 — 60일주에서 결정론적으로 셋을 고르고 일간이 겹치지 않는다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const a = idealIlju(bias, me);
  const b = idealIlju(bias, me);
  eq(a.top.map((x) => x.ilju).join(','), b.top.map((x) => x.ilju).join(','), '같은 입력 = 같은 TOP 3');
  eq(a.top.length, 3);
  eq(new Set(a.top.map((x) => x.stem)).size, 3, '일간은 서로 다르다');
  eq(new Set(a.top.map((x) => x.branch)).size, 3, '일지는 서로 다르다');
  for (const row of a.top) {
    ok(!row.ilju.includes(bias.pillars.day.ko), '최애와 같은 일주는 넣지 않는다');
    ok(row.score >= 60, `${row.ilju} 점수 ${row.score}`);
    ok(row.han.length === 2, '한자 표기');
  }
  ok(a.list.length === 59, `후보 ${a.list.length} — 최애 일주 하나를 뺀 59개`);
  ok(a.list.every((row, i) => i === 0 || a.list[i - 1].score >= row.score), '점수 내림차순');
  // 내 일주 자리
  ok(a.mine && a.mine.ilju === me.pillars.day.ko);
  if (!a.mine.sameAsBias) ok(a.mine.rank >= 1 && a.mine.rank <= 59, `내 순위 ${a.mine.rank}`);
});

test('찰떡 일주 TOP 3 — 필요한 오행을 가진 일주가 위로 올라온다', () => {
  const bias = chartOf({ calendar: 'solar', year: 1993, month: 12, day: 4, timeUnknown: true, gender: 'male' });
  const need = partnerNeeds(bias);
  const ideal = idealIlju(bias, null);
  const top3 = ideal.top;
  const fills = top3.filter((row) => row.match.stem || row.match.branch).length;
  ok(fills >= 2, `TOP 3 중 필요 오행을 채우는 일주 ${fills}개`);
  ok(top3.some((row) => row.stemOhaeng === need.primary || row.branchOhaeng === need.primary), '가장 필요한 오행을 가진 일주가 들어 있다');
});

test('찰떡 일주 TOP 3 — 내 일주가 들어가도 리포트에는 TOP 3 박스 대신 케미 막대로 드러난다', () => {
  const me = chartOf(ME);
  let found = null;
  for (let y = 1988; y <= 2002 && !found; y += 1) {
    for (const [m, d] of [[1, 9], [3, 21], [5, 14], [7, 2], [9, 18], [11, 30]]) {
      const bias = chartOf({ calendar: 'solar', year: y, month: m, day: d, timeUnknown: true, gender: 'male' });
      const ideal = idealIlju(bias, me);
      if (ideal.mine.inTop) { found = { bias, ideal }; break; }
    }
  }
  ok(found, '내 일주가 TOP 3에 드는 최애를 찾지 못했다');
  ok(found.ideal.mine.rank >= 1 && found.ideal.mine.rank <= 3, `내 순위 ${found.ideal.mine.rank}`);
  const r = buildReport('bias', me, { bias: found.bias, biasName: '차은우', now: new Date('2026-11-18T09:00:00+09:00') });
  eq(r.sections.map((s) => s.id).join(','), 'bi-six,bi-us,bi-first,bi-jami', '새 4카드 구성');
  const text = reportText(r);
  ok(!text.includes('내 일주는?') && !text.includes('전체 59개') && !text.includes('TOP 3'), '옛 TOP 3 박스가 남아 있다');
  ok(!r.sections.flatMap((s) => s.blocks).some((b) => b.t === 'box'), '박스 블록이 남아 있다');
  // 잘 맞는 조합은 케미 막대가 높게 나온다 (설렘·오행 케미 97)
  const bars = r.sections[1].blocks.filter((b) => b.t === 'bar').map((b) => b.v[0]);
  eq(bars.length, 4, '케미 막대 4개');
  ok(bars[0].value >= 90 && bars[2].value >= 90, `잘 맞는 조합 막대 ${bars.map((b) => b.value)}`);
});

test('우리의 첫 만남 — 계절·장소·시간이 두 사주로 결정되고, 다른 최애면 장면도 달라진다', () => {
  const me = chartOf(ME);
  const a = chartOf(BIAS_UNKNOWN);
  const b = chartOf(BIAS_OTHER);
  const f1 = firstMeeting(me, a);
  const f2 = firstMeeting(me, a);
  eq(JSON.stringify(f1), JSON.stringify(f2), '같은 두 사주 = 같은 장면');
  ok(SEASON_ORDER.includes(f1.season.key), `계절 ${f1.season.key}`);
  eq(SEASON_OHAENG[f1.season.key], f1.season.ohaeng, '계절과 오행이 짝을 이룬다');
  ok(OHAENG.includes(f1.place.ohaeng), `장소 오행 ${f1.place.ohaeng}`);
  eq(PLACE_DIRECTION[f1.place.ohaeng], f1.place.direction, '오행과 방위가 짝을 이룬다');
  ok(f1.hour.branch >= 0 && f1.hour.branch < 12, `시진 ${f1.hour.branch}`);
  ok(f1.place.variant === 0 || f1.place.variant === 1, '장소 문구는 두 가지 중 하나');
  ok(f1.hour.variant === 0 || f1.hour.variant === 1, '첫마디는 두 가지 중 하나');
  const f3 = firstMeeting(me, b);
  ok(
    f1.season.key !== f3.season.key || f1.place.ohaeng !== f3.place.ohaeng || f1.hour.branch !== f3.hour.branch,
    '최애가 다르면 계절·장소·시간 중 하나는 달라진다',
  );
  // 첫 만남은 늦은 오후~밤에 열린다 — 새벽 1~5시 시진(축·인)은 고르지 않는다
  for (const bias of [a, b, chartOf({ calendar: 'solar', year: 1990, month: 9, day: 5, timeUnknown: true, gender: 'female' })]) {
    const f = firstMeeting(me, bias);
    ok(![1, 2].includes(f.hour.branch), `새벽 시진이 뽑혔다 — ${f.hour.ko}`);
  }
});

test('첫 만남 리포트 — 날짜 소제목과 서사 문단으로 카드가 채워진다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const r = buildReport('bias', me, { bias, biasName: '차은우', now: new Date('2026-11-18T09:00:00+09:00') });
  const sec = r.sections[2];
  eq(sec.id, 'bi-first');
  eq(sec.heading, '첫 만남의 기록');
  const dateSub = sec.blocks[0];
  eq(dateSub.t, 'sub', '첫 블록은 날짜 소제목');
  const m = dateSub.v.match(/^(\d{4})년 (\d{1,2})월 (\d{1,2})일 (일|월|화|수|목|금|토)요일, 두 분이 마주칠 가능성이 가장 높은 날$/);
  ok(m, `날짜 소제목 형식 — ${dateSub.v}`);
  // 요일 표기가 실제 달력과 맞는다
  const weekday = '일월화수목금토'[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()];
  eq(m[4], weekday, '요일 표기');
  const paras = sec.blocks.filter((b) => b.t === 'p');
  eq(paras.length, 6, '서사 문단 6개');
  ok(paras.every((b) => b.v.length > 50), '문단이 너무 짧다');
  const all = sec.blocks.map(blockText).join(' ');
  ok(all.includes('차은우'), '상대 이름이 장면에 없다');
  ok(!/undefined|NaN/.test(all), '빈 문구 없음');
  ok(!sec.blocks.some((b) => b.t === 'table' || b.t === 'oneline'), '첫 만남 장에는 표·한 줄 요약을 두지 않는다');
  // 기준일이 바뀌면 만날 날짜도 따라 움직인다
  const later = buildReport('bias', me, { bias, biasName: '차은우', now: new Date('2027-03-02T12:00:00+09:00') });
  ok(later.sections[2].blocks[0].v.startsWith('2027년 3월'), `기준일 이동 — ${later.sections[2].blocks[0].v}`);
});

// 구 웹의 설렘 요약 박스·다가가는 법·엇박자 목록은 앱 개편으로 사라졌다.
// 대신 케미 막대 4개·빛나는 달 2개·사용법의 풀리는 말·다른 점 문단이
// 같은 자리를 채운다 — 아래 네 테스트는 그 새 구조를 본다.
const BIAS_NOW = new Date('2026-11-18T09:00:00+09:00');
const usBlocks = (me, bias, name = '차은우') => buildReport('bias', me, { bias, biasName: name, now: BIAS_NOW }).sections[1].blocks;
const sixBlocks = (me, bias, name = '차은우') => buildReport('bias', me, { bias, biasName: name, now: BIAS_NOW }).sections[0].blocks;

test('두 사람의 케미 — 설렘·속마음·오행·기운 보완 막대 4개가 0~100 안에 있다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const bars = usBlocks(me, bias).filter((b) => b.t === 'bar').map((b) => b.v[0]);
  eq(bars.length, 4, '막대 4개');
  eq(bars.map((x) => x.label).join(','), '설렘 지수,속마음 끌림,오행 케미,기운 보완');
  for (const bar of bars) ok(bar.value >= 0 && bar.value <= 100, `${bar.label} ${bar.value}`);
  // 앞 세 막대는 궁합 엔진 축 값과 같다
  const reading = biasReading(me, bias);
  eq(bars[0].value, reading.spark, '설렘 지수');
  eq(bars[1].value, reading.axes.find((x) => x.key === 'mind').value, '속마음 끌림');
  eq(bars[2].value, reading.axes.find((x) => x.key === 'energy').value, '오행 케미');
});

test('두 사람의 케미 — 기운이 가장 빛나는 달 2개가 시너지 상위 달 안에 있다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const syn = synergyMonths(me, bias, undefined, BIAS_NOW);
  const blocks = usBlocks(me, bias);
  const sub = blocks.find((b) => b.t === 'sub' && b.v.includes('빛나는 달'));
  ok(sub, '빛나는 달 소제목이 없다');
  eq(sub.v, '2027년 두 분의 기운이 가장 빛나는 달, 3월 · 8월', '빛나는 달 2개');
  // 표시된 두 달은 시너지 상위 3달 안에 든다
  const bestLabels = syn.best.map((m) => m.label);
  ok(bestLabels.includes('2027년 3월') && bestLabels.includes('2027년 8월'), `시너지 상위 ${bestLabels}`);
  const after = blocks[blocks.indexOf(sub) + 1];
  ok(after && after.t === 'p' && after.v.length > 10, '빛나는 달 설명 문단이 없다');
  const text = blocks.map(blockText).join(' ');
  ok(!text.includes('숨 고를 달'), '앱에 없는 숨 고를 달이 있다');
  ok(!blocks.some((b) => b.t === 'kv'), '옛 빛나는 달 kv가 남아 있다');
});

test('사용법 — 이 말 한마디면 풀리는 순간 뒤에 문단 2개가 있다', () => {
  const me = chartOf(ME);
  const blocks = sixBlocks(me, chartOf(BIAS_UNKNOWN));
  const sub = blocks.findIndex((b) => b.t === 'sub' && b.v === '이 말 한마디면 풀리는 순간');
  ok(sub >= 0, '풀리는 말 소제목이 없다');
  const after = blocks.slice(sub + 1);
  eq(after.length, 2, '풀리는 말 뒤 문단 2개');
  ok(after.every((b) => b.t === 'p' && b.v.length > 20), '풀리는 말 문단이 너무 짧다');
  ok(after[0].v.includes('무슨 일 있었어'), '건넬 말 한마디가 없다');
  ok(!blocks.some((b) => b.t === 'li' || b.t === 'oneline'), '옛 다가가는 법 목록·마무리 한 줄이 남아 있다');
});

test('케미·사용법 — 다른 점과 서운한 지점 문단이 서로 다르고 빈칸이 없다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const us = usBlocks(me, bias);
  const diffIdx = us.findIndex((b) => b.t === 'sub' && b.v === '다른 점, 속도가 어긋나는 지점');
  ok(diffIdx >= 0, '다른 점 소제목이 없다');
  const diff = us[diffIdx + 1];
  ok(diff && diff.t === 'p' && diff.v.length > 50, '다른 점 문단이 너무 짧다');
  ok(diff.v.includes('온도 차이는 3.9도'), '온도 차이 설명이 없다');

  const six = sixBlocks(me, bias);
  const hurtIdx = six.findIndex((b) => b.t === 'sub' && b.v === '서운할 때, 마음이 접히는 곳');
  ok(hurtIdx >= 0, '서운한 지점 소제목이 없다');
  const hurt = six.slice(hurtIdx + 1, hurtIdx + 3);
  eq(hurt.length, 2, '서운한 지점 문단 2개');
  const texts = [diff.v, ...hurt.map((b) => b.v)];
  eq(new Set(texts).size, 3, '엇박자 문단 3개가 서로 달라야 한다');
  ok(texts.every((x) => x.length > 20), '문단이 너무 짧다');
  ok(!texts.some((x) => x.includes('undefined')), '빈 문구 없음');
});

test('톤 — 덕질·카메라·팬 프레임은 없고 최애는 자미두수 장 제목·안내에만 나온다', () => {
  const me = chartOf(ME);
  for (const bias of [chartOf(BIAS_UNKNOWN), chartOf(BIAS_OTHER)]) {
    for (const name of ['차은우', '장원영', '공유']) {
      const r = buildReport('bias', me, { bias, biasName: name, now: BIAS_NOW });
      const text = reportText(r);
      for (const w of ['덕질', '무대', '카메라 앞', '최애 프레임']) {
        ok(!text.includes(w), `'${w}'가 리포트에 남아 있다 (${name})`);
      }
      ok(!/팬(?!츠)/.test(text), `'팬'이 남아 있다 (${name})`);
      // '최애'는 앱 정본의 자미두수 장 제목과 게이트 안내 두 곳에만 쓴다
      eq((text.match(/최애/g) || []).length, 2, `'최애' 노출 횟수 (${name})`);
      ok(r.sections[3].heading.includes('최애 자리'), '자미두수 장 제목');
      ok(r.sections[3].blocks.map(blockText).join(' ').includes('최애의 태어난 시간은 몰라도 됩니다'), '게이트 안내');
      ok(!r.sections.slice(0, 3).map((s) => `${s.heading} ${s.blocks.map(blockText).join(' ')}`).join(' ').includes('최애'),
        `앞 세 장에 최애 프레임이 남아 있다 (${name})`);
    }
  }
});

test('최애 생시를 알면 여덟 글자로도 계산되고 케미 막대에 반영된다', () => {
  const me = chartOf(ME);
  const bias = chartOf({ calendar: 'solar', year: 1997, month: 3, day: 30, hour: 9, minute: 0, timeUnknown: false, gender: 'male' });
  ok(bias.pillars.hour, '시주가 있어야 한다');
  eq(bias.charCount, 8);
  eq(bias.pillars.hour.ko, '임진', '시주 글자');
  const r = buildReport('bias', me, { bias, biasName: '차은우', now: BIAS_NOW });
  eq(r.sections.map((s) => s.id).join(','), 'bi-six,bi-us,bi-first,bi-jami', '생시가 있어도 4카드 구성은 같다');
  eq(r.sections[0].heading, '차은우 사용법, 마음과 취향');
  // 시주까지 넣으면 오행이 달라져 케미 막대 값이 바뀐다 (62→66, 88→92, 70→74)
  const bars = r.sections[1].blocks.filter((b) => b.t === 'bar').map((b) => b.v[0].value);
  eq(bars.join(','), '66,55,92,74', '생시 반영 케미 막대');
  ok(reportText(r).includes('하얀 양'), '시주가 있어도 일주 동물은 그대로 읽는다');
  ok(!reportText(r).includes('여덟') && !reportText(r).includes('여섯 글자'), '앱에 없는 글자 수 문구가 있다');
});

test('최애 정보가 없으면 리포트 대신 입력이 필요하다고 알린다', () => {
  const me = chartOf(ME);
  const r = buildReport('bias', me, {});
  eq(r.needBias, true);
  eq(r.sections.length, 0);
});

test('시너지 — 오늘 이후 열세 달의 점수가 모두 범위 안이고 1위가 가장 빛나는 달', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const syn = synergyMonths(me, bias, undefined, new Date('2026-12-08T09:00:00+09:00'));
  eq(syn.months.length, 13);
  ok(syn.months.every((m) => m.score >= 45 && m.score <= 96), '점수 범위');
  eq(syn.peak, syn.best[0]);
  ok(syn.best[0].score >= syn.best[1].score && syn.best[1].score >= syn.best[2].score);
  const labels = syn.months.map((m) => m.label);
  ok(labels.includes('2026년 12월') && labels.includes('2027년 12월'), '2026·2027 라벨');
  ok(new Set(labels).size === 13, '달 라벨 중복');
});

test('합충 표 — 진술 충 · 오미 육합 · 을경 일간 합을 잡아낸다', () => {
  eq(branchRelation('진', '술'), '충');
  eq(branchRelation('오', '미'), '육합');
  eq(branchRelation('자', '축'), '육합');
  eq(branchRelation('사', '해'), '충');
  eq(branchRelation('미', '술'), '형');
  const names = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  eq(stemRelation(names.indexOf('을'), names.indexOf('경')).kind, '합');
  eq(stemRelation(names.indexOf('갑'), names.indexOf('기')).kind, '합');
  eq(stemRelation(names.indexOf('무'), names.indexOf('계')).kind, '합');
  eq(stemRelation(names.indexOf('병'), names.indexOf('신')).kind, '합');
  eq(stemRelation(names.indexOf('정'), names.indexOf('계')).kind, '충');
  eq(stemRelation(names.indexOf('갑'), names.indexOf('경')).kind, '충');
});

test('이름 조사 — 받침에 따라 와/과가 갈린다', () => {
  eq(josa('차은우', '과', '와'), '차은우와');
  eq(josa('장원영', '과', '와'), '장원영과');
  eq(josa('아이유', '과', '와'), '아이유와');
});

test('60일주 후보 — 일간·일지 조합이 60갑자와 같다', () => {
  const bias = chartOf(BIAS_UNKNOWN);
  const ideal = idealIlju(bias, null);
  for (const row of ideal.list.concat(ideal.top)) {
    eq(row.stemKo, STEMS[row.stem].ko);
    eq(row.branchKo, BRANCHES[row.branch].ko);
    eq(row.ilju, `${STEMS[row.stem].ko}${BRANCHES[row.branch].ko}`);
  }
});
