// 최애궁합 — 상품 정의 · 6글자(생시 모름) 계산 · 점수 · 4장 구성 · 무료 맛보기 검증
// 2026-12-08 앱 미러링: 구 웹의 설렘 요약 박스(4줄)·커플룩·데이트는 앱에 없어서
// 걷어내고, 앱 4장(여섯 글자·TOP 3·첫 만남·연애 궁합) 구조로 단언을 바꿨다.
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
  if (b.v == null) return '';
  return typeof b.v === 'string' ? b.v : JSON.stringify(b.v);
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
  eq(p.freeTag, '점수는 무료');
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

test('최애궁합 리포트 — 4장이 여섯 글자 → TOP 3 → 첫 만남 → 연애 궁합 순서로 놓인다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const r = buildReport('bias', me, { bias, biasName: '차은우', now: new Date('2026-11-18T09:00:00+09:00') });
  ok(r && r.sections.length === 4, `섹션 ${r && r.sections.length}`);
  eq(r.sections.map((s) => s.id).join(','), 'bi-six,bi-top3,bi-first,bi-us');

  const heads = [
    ['여섯 글자'],
    ['찰떡인 일주 TOP 3'],
    ['우리의 첫 만남은'],
    ['그래서 나랑 연애하면'],
  ];
  heads.forEach((parts, i) => parts.forEach((h) => ok(r.sections[i].heading.includes(h), `${i + 1}번 제목 → ${r.sections[i].heading}`)));

  for (const sec of r.sections) {
    ok(sec.blocks.length >= (sec.id === 'bi-first' ? 4 : sec.id === 'bi-six' ? 6 : 7), `${sec.id} 블록 부족(${sec.blocks.length})`);
    eq(sec.freeBlocks, 0, `${sec.id} 미결제 공개 블록`);
  }
  const text = reportText(r);
  const nameHits = (text.match(/차은우/g) || []).length;
  ok(nameHits >= 5, `이름 노출 ${nameHits}회`);
  ok(text.includes('2026') && text.includes('2027'), '2026~2027 달 표기');

  // 1장 — 여섯 글자 kv + 성격 다섯 줄(온도·역할군 포함)
  const first = r.sections[0].blocks.map(blockText).join(' ');
  ok(first.includes('여섯 글자'), '1장에 여섯 글자 요약이 없다');
  ok(first.includes('사주 온도'), '1장에 사주 온도가 없다');
  const sixKv = r.sections[0].blocks.find((b) => b.t === 'kv');
  ok(sixKv, '1장 여섯 글자 kv가 없다');
  eq(sixKv.v[0][0], '여섯 글자', '1장 kv 라벨');
  eq(sixKv.v[0][1], '정축 · 계묘 · 신미', '1장 여섯 글자 값');
  eq(r.sections[0].blocks.filter((b) => b.t === 'p').length, 5, '1장 성격 다섯 줄');

  // 3장 — 계절·장소·시간이 한 줄 요약 + 문단 네 개로
  const firstSec = r.sections[2].blocks.map(blockText).join(' ');
  ok(firstSec.includes('계절은 봄'), '3장 계절이 없다');
  ok(firstSec.includes('장소는 동쪽'), '3장 장소가 없다');
  ok(firstSec.includes('시간은 오전 11시'), '3장 시간이 없다');

  // 4장 — 점수·오행 케미 표·엇박자·빛나는 달·다가가는 법
  const us = r.sections[3].blocks;
  ok(us.some((b) => b.t === 'score'), '4장에 궁합 점수가 없다');
  ok(us.map(blockText).join(' ').includes('조심할 엇박자'), '4장에 엇박자가 없다');
  ok(us.map(blockText).join(' ').includes('둘이 빛나는 달'), '4장에 빛나는 달이 없다');
  ok(us.map(blockText).join(' ').includes('이렇게 다가가세요'), '4장에 다가가는 법이 없다');
  ok(!us.map(blockText).join(' ').includes('숨 고를 달'), '앱에 없는 숨 고를 달이 있다');
  const shine = us.filter((b) => b.t === 'kv');
  eq(shine.length, 3, '빛나는 달 3개');
  eq(shine.map((b) => b.v[0][0]).join(','), '2027년 8월,2027년 3월,2027년 6월', '빛나는 달 순서');
  ok(shine[0].v[0][1].includes('81점') && shine[1].v[0][1].includes('77점') && shine[2].v[0][1].includes('75점'), '빛나는 달 점수');
});

test('최애궁합 리포트 — 맨 위 요약 카드 없이 1장 여섯 글자부터 열린다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const r = buildReport('bias', me, { bias, biasName: '차은우' });
  eq(r.preview, undefined, '상단 맛보기 카드 데이터가 남아 있다');
  eq(r.sections[0].id, 'bi-six', '첫 장은 여섯 글자');
  eq(r.sections[0].heading, '차은우의 여섯 글자', '첫 카드 제목은 최애의 여섯 글자');
  eq(r.summary, null, '앱과 같이 요약 없음');
  const score = r.sections[3].blocks.find((b) => b.t === 'score');
  ok(score && score.value >= 0 && score.value <= 100, '4장 점수 블록에 궁합 점수가 있다');
});

test('연애 궁합 — 오행 케미 표는 다섯 오행 × 메모, 메모가 한 가지로 도배되지 않는다', () => {
  // 구 웹의 커플룩(소재·하의·컬러 시밀러 룩)은 앱에 없다. 앱 4장의 오행 케미 표가
  // 그 자리를 대신한다 — 다섯 오행마다 "나 · 그 사람" 개수와 메모가 들어간다.
  const me = chartOf(ME);
  const tableOf = (bias) => buildReport('bias', me, { bias, biasName: '차은우' })
    .sections[3].blocks.find((b) => b.t === 'table');
  const table = tableOf(chartOf(BIAS_UNKNOWN));
  eq(table.head.join(','), '오행,나 · 그 사람,메모');
  eq(table.rows.length, 5, '다섯 오행');
  eq(table.rows.map((r) => r[0]).join(','), '목,화,토,금,수');
  for (const row of table.rows) ok(/^\d+개 · \d+개$/.test(row[1]), `개수 표기 — ${row[1]}`);
  const memos = new Set(table.rows.map((r) => r[2]));
  ok(memos.size >= 2, `메모가 한 가지뿐 — ${[...memos]}`);
  ok(!table.rows.some((r) => r.some((x) => x.includes('undefined'))), '빈 칸 없음');

  // 같은 두 사주 = 같은 표, 다른 최애를 여럿 넣으면 표도 갈린다
  eq(JSON.stringify(tableOf(chartOf(BIAS_UNKNOWN)).rows), JSON.stringify(table.rows), '같은 두 사주면 같은 표');
  const tables = new Set();
  for (let y = 1988; y <= 1999; y += 1) {
    for (const [m, d] of [[2, 11], [6, 23], [10, 7]]) {
      const t = tableOf(chartOf({ calendar: 'solar', year: y, month: m, day: d, timeUnknown: true, gender: 'male' }));
      ok(!JSON.stringify(t.rows).includes('undefined'), '빈 문구 없음');
      tables.add(JSON.stringify(t.rows));
    }
  }
  ok(tables.size >= 4, `케미 표 종류가 너무 적다 (${tables.size}가지)`);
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

test('찰떡 일주 TOP 3 — 내 일주가 들어가면 「내 일주는?」 박스가 순위를 보여 준다', () => {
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
  const r = buildReport('bias', me, { bias: found.bias, biasName: '차은우' });
  const box = r.sections[1].blocks.find((b) => b.t === 'box');
  ok(box, 'TOP 3 장에 내 일주 박스가 없다');
  eq(box.title, '내 일주는?', '박스 제목');
  ok(box.v[0].includes(`내 일주 ${found.ideal.mine.ilju}`), '내 일주 이름');
  ok(box.v[0].includes('전체 59개 일주 중'), '59개 중 순위');
  ok(found.ideal.mine.rank >= 1 && found.ideal.mine.rank <= 3, `내 순위 ${found.ideal.mine.rank}`);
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

test('첫 만남 리포트 — 계절·장소·시간이 카드 안에 한글로 들어간다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const r = buildReport('bias', me, { bias, biasName: '차은우' });
  const fm = firstMeeting(me, bias);
  const sec = r.sections[2];
  const scene = sec.blocks.find((b) => b.t === 'oneline');
  ok(scene, '첫 만남 한 줄 장면이 없다');
  ok(scene.v[0].length > 10, '장면이 너무 짧다');
  const all = sec.blocks.map(blockText).join(' ');
  ok(all.includes(fm.season.key), '계절 표기');
  ok(all.includes(fm.place.direction), '방위 표기');
  ok(/오전|오후|새벽|저녁|밤/.test(all), '시간대 표기');
  ok(all.includes('기운'), '그날의 기운 표기');
  ok(!sec.blocks.some((b) => b.t === 'table'), '첫 만남 장에는 표를 두지 않는다');
});

// 구 웹의 설렘 요약 박스(내 앞에서만 보이는 모습·듣고 싶은 말·데이트 3곳)는 앱에 없다.
// 앱 4장은 대신 설렘 막대 3개·빛나는 달 3개·다가가는 법 2줄 + 마무리 한 줄로
// 같은 자리를 채운다 — 아래 네 테스트는 그 앱 구조를 본다.
const usBlocks = (me, bias, name = '차은우') => buildReport('bias', me, { bias, biasName: name }).sections[3].blocks;

test('연애 궁합 — 설렘·끌림·오행 케미 막대 3개가 0~100 안에 있다', () => {
  const me = chartOf(ME);
  const bars = usBlocks(me, chartOf(BIAS_UNKNOWN)).filter((b) => b.t === 'bar').map((b) => b.v[0]);
  eq(bars.length, 3, '막대 3개');
  eq(bars.map((x) => x.label).join(','), '설렘 지수,속마음 끌림,오행 케미');
  for (const bar of bars) ok(bar.value >= 0 && bar.value <= 100, `${bar.label} ${bar.value}`);
});

test('연애 궁합 — 둘이 빛나는 달 3개가 시너지 상위 3달과 같다', () => {
  const me = chartOf(ME);
  const bias = chartOf(BIAS_UNKNOWN);
  const syn = synergyMonths(me, bias, undefined, new Date('2026-11-18T09:00:00+09:00'));
  const kvs = usBlocks(me, bias).filter((b) => b.t === 'kv');
  eq(kvs.length, 3, '빛나는 달 3개');
  syn.best.forEach((m, i) => {
    ok(kvs[i].v[0][0].includes(m.label), `${i + 1}위 달 ${kvs[i].v[0][0]} vs ${m.label}`);
    ok(kvs[i].v[0][1].includes(`${m.score}점`), `${i + 1}위 점수`);
  });
  const text = usBlocks(me, bias).map(blockText).join(' ');
  ok(!text.includes('숨 고를 달'), '앱에 없는 숨 고를 달이 있다');
});

test('연애 궁합 — 이렇게 다가가세요 2줄 + 마무리 한 줄이 있다', () => {
  const me = chartOf(ME);
  const blocks = usBlocks(me, chartOf(BIAS_UNKNOWN));
  const sub = blocks.findIndex((b) => b.t === 'sub' && b.v === '이렇게 다가가세요');
  ok(sub >= 0, '다가가는 법 소제목이 없다');
  const lis = blocks.slice(sub + 1).filter((b) => b.t === 'li');
  eq(lis.length, 1, '다가가는 법 목록');
  eq(lis[0].v.length, 2, '다가가는 법 2줄');
  ok(lis[0].v.every((x) => x.length > 10), '다가가는 법 줄이 너무 짧다');
  const closing = blocks.find((b) => b.t === 'oneline');
  ok(closing && closing.v[0].length > 20, '마무리 한 줄이 없다');
});

test('연애 궁합 — 조심할 엇박자 3줄이 서로 다르고 빈칸이 없다', () => {
  const me = chartOf(ME);
  const blocks = usBlocks(me, chartOf(BIAS_UNKNOWN));
  const sub = blocks.findIndex((b) => b.t === 'sub' && b.v === '조심할 엇박자');
  ok(sub >= 0, '엇박자 소제목이 없다');
  // 앱 li 1개가 웹 li 블록 3개로 풀리므로 다음 소제목 전까지 모은다
  const after = blocks.slice(sub + 1);
  const end = after.findIndex((b) => b.t === 'sub');
  const lis = (end >= 0 ? after.slice(0, end) : after).filter((b) => b.t === 'li');
  eq(lis.length, 3, '엇박자 3줄');
  const texts = lis.map((b) => b.v[0]);
  eq(new Set(texts).size, 3, '엇박자 3줄이 서로 달라야 한다');
  ok(texts.every((x) => x.length > 20), '엇박자 줄이 너무 짧다');
  ok(!texts.some((x) => x.includes('undefined')), '빈 문구 없음');
});

test('톤 — 리포트 안에 팬·덕질·무대·카메라·최애 프레임이 없다', () => {
  const me = chartOf(ME);
  for (const bias of [chartOf(BIAS_UNKNOWN), chartOf(BIAS_OTHER)]) {
    for (const name of ['차은우', '장원영', '공유']) {
      const text = reportText(buildReport('bias', me, { bias, biasName: name }));
      for (const w of ['덕질', '무대', '카메라 앞', '최애 프레임', '최애']) {
        ok(!text.includes(w), `'${w}'가 리포트에 남아 있다 (${name})`);
      }
      ok(!/팬(?!츠)/.test(text), `'팬'이 남아 있다 (${name})`);
    }
  }
});

test('최애 생시를 알면 여덟 글자로도 계산된다', () => {
  const me = chartOf(ME);
  const bias = chartOf({ calendar: 'solar', year: 1997, month: 3, day: 30, hour: 9, minute: 0, timeUnknown: false, gender: 'male' });
  ok(bias.pillars.hour, '시주가 있어야 한다');
  eq(bias.charCount, 8);
  const r = buildReport('bias', me, { bias, biasName: '차은우' });
  // 앱은 생시가 있어도 kv 라벨을 '여섯 글자'로 쓰고 값에 네 기둥 여덟 글자를 담는다
  // ('여덟' 문구는 앱에 없다 — webreport.ts 전수 검색 0건)
  const sixKv = r.sections[0].blocks.find((b) => b.t === 'kv');
  eq(sixKv.v[0][0], '여섯 글자', '앱 표기는 여섯 글자 그대로');
  eq(sixKv.v[0][1].split(' · ').length, 4, '네 기둥 여덟 글자');
  ok(sixKv.v[0][1].includes(bias.pillars.hour.ko), '시주 글자가 들어간다');
  eq(r.sections[0].heading, '차은우의 여섯 글자');
  ok(reportText(r).includes(bias.pillars.day.ko), '시주가 있어도 일주는 그대로 읽는다');
  ok(!reportText(r).includes('여덟'), '앱에 없는 여덟 문구가 없다');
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
