// 결제(열람)일 기준 앞으로 열두 달 — 신년·월별 운세 · 평생 종합 리포트 회귀 테스트.
//
// 2026-11-22 시연 님 지시: "결제 기준 1년으로 하세요. 연 중에 결제한 사람들 배아파서 클레임 들어오겠어요ㅜㅜ"
//   → 2027년 2월~이듬해 1월로 박혀 있던 「월별 흐름 12개」를, 열람한 달부터 열한 달 뒤까지로 바꾼다.
//   · 2026년 11월 열람 → 26.11 ~ 27.10
//   · 2027년 5월 열람  → 27.05 ~ 28.04
import test from 'node:test';
import assert from 'node:assert/strict';

import { computeChart, rollingMonths } from '../src/engine/saju.js';
import { monthPillar, addMonths } from '../src/engine/month-pillar.js';
import { buildReport } from '../src/content/report.js';

const ME = { calendar: 'solar', year: 1991, month: 5, day: 7, hour: 18, minute: 22, gender: 'female', leap: false };
const chart = computeChart(ME);
/** 서울 2026-11-22 21:00 */
const NOW = new Date('2026-11-22T12:00:00Z');
/** 서울 2027-05-15 09:00 */
const MAY = new Date('2027-05-15T00:00:00Z');

const eq = (a, b, msg) => assert.equal(a, b, msg);
const ok = (v, msg) => assert.ok(v, msg);

function sectionsOf(productId, now) {
  const report = buildReport(productId, chart, { now });
  const monthSec = report.sections.find((s) => s.id === 'ny-months');
  const openSec = report.sections.find((s) => s.id === 'ny-open');
  const bar = monthSec.blocks.find((b) => b.t === 'bar');
  const table = monthSec.blocks.find((b) => b.t === 'table');
  const boxes = monthSec.blocks.filter((b) => b.t === 'box');
  const kv = openSec.blocks.find((b) => b.t === 'kv');
  return { report, monthSec, openSec, bar, table, boxes, kv };
}

function blockText(sec) {
  return sec.blocks
    .map((b) => {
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
      if (typeof b.v === 'string') parts.push(b.v);
      else if (Array.isArray(b.v)) {
        parts.push(b.v.map((x) => (typeof x === 'string' ? x : Array.isArray(x) ? x.join(' ') : `${x.label || ''} ${x.note || ''}`)).join(' '));
      }
      return parts.join(' ');
    })
    .join(' ');
}

test('열두 달 창 — 결제일이 속한 달부터 연속 12개월 (2026-11 → 26.11~27.10)', () => {
  const sw = rollingMonths(chart.dayStem, { now: NOW });
  eq(sw.count, 12);
  eq(sw.basis.label, '2026년 11월');
  eq(sw.fromLabel, '2026년 11월');
  eq(sw.toLabel, '2027년 10월');
  eq(sw.list.map((m) => m.short).join(' '), '26.11 26.12 27.01 27.02 27.03 27.04 27.05 27.06 27.07 27.08 27.09 27.10');

  // 달마다 월건은 절기 기준 엔진과 같아야 한다 (1월은 전년도 술년의 축월)
  for (const m of sw.list) {
    const p = monthPillar(m.year, m.month);
    eq(m.ko, p.ko, `${m.label} 월건`);
    eq(m.label, `${m.year}년 ${m.month}월`, `${m.short} 이름`);
    ok(m.sipsung, `${m.label} 십성`);
    ok(m.sewoonKo && m.sewoonHan, `${m.label} 세운`);
  }
  // 연도가 넘어가는 1월은 창 안에서 한 번만, 그 달만 yearTurn
  eq(sw.list.filter((m) => m.yearTurn).map((m) => m.short).join(','), '27.01');
});

test('열두 달 창 — 2027년 5월 열람이면 27.05 ~ 28.04', () => {
  const sw = rollingMonths(chart.dayStem, { now: MAY });
  eq(sw.basis.label, '2027년 5월');
  eq(sw.fromShort, '27.05');
  eq(sw.toLabel, '2028년 4월');
  eq(sw.list.length, 12);
  eq(sw.list[11].short, '28.04');
  eq(sw.list[0].ko, monthPillar(2027, 5).ko);
});

test('열두 달 창 — 기기 시간대와 무관하게 서울 날짜로 시작한다 (10/31 16:00Z = 11/1 01:00 KST)', () => {
  const sw = rollingMonths(chart.dayStem, { now: new Date('2026-10-31T16:00:00Z') });
  eq(sw.basis.label, '2026년 11월', 'UTC 로는 10월이지만 서울은 이미 11월');
  eq(sw.fromShort, '26.11');
  // 12월에 열람하면 12월부터 다음 해 11월까지
  const dec = rollingMonths(chart.dayStem, { now: new Date('2026-12-15T03:00:00Z') });
  eq(dec.fromShort, '26.12');
  eq(dec.toLabel, '2027년 11월');
});

test('열두 달 창 — 세운이 바뀌는 지점을 묶어 준다 (11월 열람: 병오 3달 → 정미 9달)', () => {
  const sw = rollingMonths(chart.dayStem, { now: NOW });
  eq(sw.groups.map((g) => `${g.ko}(${g.han}) ${g.count}달`).join(' / '), '병오(丙午) 3달 / 정미(丁未) 9달');
  eq(sw.groups[0].from.short, '26.11');
  eq(sw.groups[0].to.short, '27.01');
  eq(sw.groups[1].from.short, '27.02');
  eq(sw.groups[1].to.short, '27.10');
});

test('신년 리포트 — 월별 흐름 12개가 결제일 기준 창을 쓴다', () => {
  const { report, monthSec, openSec, bar, boxes, kv } = sectionsOf('newyear', NOW);
  eq(report.title, '2027 신년 운세', '2026년 11월 열람 — 시즌 이름');
  ok(report.subtitle.includes('2026년 11월 – 2027년 10월'), `부제 ${report.subtitle}`);
  eq(report.summary, '지금부터 열두 달, 어느 달에 문이 열리고 어느 달에 힘을 빼야 하는지 담았어요.', `요약 ${report.summary}`);

  eq(openSec.heading, '앞으로 열두 달의 문');
  // 올해 총운 — 비유 인용문 + 3문단 + 좋은 달·힘을 빼야 할 달 2칸 (결제일·기준일·온도 설명 없음)
  eq(openSec.blocks[0].t, 'q', '맨 위는 비유 한 줄');
  ok(openSec.blocks[0].v.length > 5, '비유 문장');
  const sub = monthSec.blocks.find((b) => b.t === 'sub');
  eq(sub.v, '2026년 11월 – 2027년 10월. 점수가 높을수록 기운이 잘 붙는 달이에요.', `소제목 ${sub.v}`);

  // 막대 12개 — 좁은 폭에서도 깨지지 않는 연.월 이름, 메모(월건·십성) 없음
  eq(bar.v.length, 12);
  eq(bar.v.map((x) => x.label).join(' '), '26.11 26.12 27.01 27.02 27.03 27.04 27.05 27.06 27.07 27.08 27.09 27.10');
  for (const b of bar.v) {
    ok(!b.label.includes('월') && b.label.length === 5, `막대 이름 ${b.label}`);
    ok(!b.note, `막대 메모 없음 ${b.label}`);
    ok(b.value >= 45 && b.value <= 95, `${b.label} 온도 ${b.value}`);
  }

  // 달마다 4줄 풀이 카드 12개 — 제목은 "2026년 11월 — 69점" 꼴, 월건·십성 표 없음
  eq(boxes.length, 12);
  eq(boxes.map((b) => b.title.split(' — ')[0]).join(' '), '2026년 11월 2026년 12월 2027년 1월 2027년 2월 2027년 3월 2027년 4월 2027년 5월 2027년 6월 2027년 7월 2027년 8월 2027년 9월 2027년 10월');
  for (const box of boxes) {
    eq(box.v.length, 4, `${box.title} 4줄`);
    for (const line of box.v) ok(line && !/undefined|NaN/.test(line), `${box.title} 빈 줄`);
    ok(/ — \d+점$/.test(box.title), `카드 제목 ${box.title}`);
  }
  ok(!monthSec.blocks.some((b) => b.t === 'table'), '월건·십성 표 없음');

  // 좋은 달·힘을 빼야 할 달 2칸 — "2026년 12월"처럼만 적고 기준일 칸 없음
  eq(kv.v.length, 2);
  eq(kv.v.map(([k]) => k).join(','), '가장 좋은 달,힘을 빼야 할 달');
  const labels = new Set(rollingMonths(chart.dayStem, { now: NOW }).list.map((m) => m.label));
  for (const [, value] of kv.v) {
    for (const label of value.split(', ')) ok(labels.has(label), `창 밖 달 ${label}`);
  }
  ok(!kv.v.some(([, value]) => value.includes('결제')), '기준일 칸 없음');

  // 2027년 하드코딩이 남아 있지 않다
  const text = openSec.blocks.concat(monthSec.blocks).map((b) => (typeof b.v === 'string' ? b.v : '')).join(' ');
  ok(!text.includes('2027 정미년'), '옛 제목이 없다');
  ok(!text.includes('2027년은'), '옛 세운 문장이 없다');
  ok(!/2028|2029/.test(text), '창 밖 연도가 없다');
});

test('신년 리포트 — 2027년 5월에 열람하면 27.05 ~ 28.04가 나온다', () => {
  const { report, bar, boxes } = sectionsOf('newyear', MAY);
  ok(report.subtitle.includes('2027년 5월 – 2028년 4월'), `부제 ${report.subtitle}`);
  eq(bar.v[0].label, '27.05');
  eq(bar.v[11].label, '28.04');
  eq(boxes.length, 12);
  eq(boxes[0].title.split(' — ')[0], '2027년 5월');
  eq(boxes[11].title.split(' — ')[0], '2028년 4월');
});

test('평생 종합 리포트 — 같은 월별 흐름 12개를 한 권 안에 담는다', () => {
  // 앱 정본에서는 월별 흐름이 그래프·박스·점수 없이 한 줄 결 목록 12줄이다
  // ("2026년 11월 · 만드는 것이 남는 달")
  const { report } = sectionsOf('lifetime', NOW);
  const monthSec = report.sections.find((s) => s.id === 'ny-months');
  assert.ok(monthSec, '월별 흐름 섹션');
  const list = monthSec.blocks.find((b) => b.t === 'li');
  assert.ok(list, '월별 흐름 12줄');
  eq(list.v.length, 12);
  eq(list.v[0].slice(0, 9), '2026년 11월');
  eq(list.v[11].slice(0, 9), '2027년 10월');
  const labels = rollingMonths(chart.dayStem, { now: NOW }).list.map((m) => m.label);
  list.v.forEach((text, i) => {
    assert.match(text, /^\d{4}년 \d{1,2}월 · .+달$/, `월별 줄 「${text}」`);
    ok(text.startsWith(`${labels[i]} · `), `${labels[i]} 줄 순서 — ${text}`);
    ok(!/undefined|NaN/.test(text), `월별 줄 빈칸 — ${text}`);
  });
  const bodies = list.v.map((x) => x.split(' · ')[1]);
  assert.ok(new Set(bodies).size >= 8, `월별 결 ${new Set(bodies).size}가지`);
  const ids = report.sections.map((s) => s.id);
  ok(ids.includes('ny-open') && ids.includes('ny-months'), `섹션 ${ids.join(',')}`);
  // 열두 달 문 요약 3칸 — 가장 좋은 달·힘을 빼야 할 달·기준일, 모두 창 안
  const openSec = report.sections.find((s) => s.id === 'ny-open');
  const kvs = openSec.blocks.filter((b) => b.t === 'kv');
  assert.deepEqual(kvs.map((b) => b.v[0][0]), ['가장 좋은 달', '힘을 빼야 할 달', '기준일']);
  const shorts = new Set(rollingMonths(chart.dayStem, { now: NOW }).list.map((m) => m.short));
  for (const b of kvs.slice(0, 2)) {
    for (const short of b.v[0][1].split(', ')) ok(shorts.has(short), `창 밖 달 ${short}`);
  }
  eq(kvs[2].v[0][1], '2026년 11월 오늘 기준', '기준일 칸');
  // 주의할 달 2곳도 창 안의 달이다
  const caution = report.sections.find((s) => s.id === 'ny-caution');
  const cautionList = caution.blocks.find((b) => b.t === 'li');
  eq(cautionList.v.length, 2, '주의할 달 2곳');
  for (const text of cautionList.v) {
    const label = text.split(' · ')[0];
    ok(labels.includes(label), `주의할 달 창 밖 — ${label}`);
  }
  // '다섯 가지 올해 운세' 대신 앱 구성 '재물 · 관계 · 일' 3분야가 들어간다
  const points = report.sections.find((s) => s.id === 'ny-points');
  assert.ok(points, '재물 · 관계 · 일 섹션');
  assert.deepEqual(points.blocks.filter((b) => b.t === 'sub').map((b) => b.v), ['재물', '관계', '일']);
  const text = blockText(points);
  ok(text.length > 100, '재물 · 관계 · 일 문단이 있다');
  ok(!text.includes('2027년은') && !text.includes('2027 정미년'), '해를 박은 옛 문장이 없다');
});

test('다섯 가지 올해 운세 — 5분야 × 6줄, 달 이름이 모두 창 안에 있다', () => {
  const { report } = sectionsOf('newyear', NOW);
  const five = report.sections.find((s) => s.id === 'ny-five');
  eq(five.heading, '다섯 가지 올해 운세');
  const subs = five.blocks.filter((b) => b.t === 'sub').map((b) => b.v);
  assert.deepEqual(subs, ['애정·대인운', '재물운', '직장·일운', '학업·시험운', '건강·컨디션운']);
  eq(five.blocks.filter((b) => b.t === 'p').length, 30);
  const body = blockText(five);
  const labels = new Set(rollingMonths(chart.dayStem, { now: NOW }).list.map((m) => m.label));
  for (const label of body.match(/\d{4}년 \d{1,2}월/g) || []) ok(labels.has(label), `창 밖 달 ${label}`);
  ok(!/undefined|NaN|\[object/.test(body), '자리표시자 없음');
  ok(!report.sections.some((s) => s.id === 'ny-points'), '옛 3분야 섹션 없음');
});

test('신년 운세 — 본문·월별 풀이에 명리 용어 0건 (원국 블록 제외)', () => {
  const { report } = sectionsOf('newyear', NOW);
  const text = report.sections
    .filter((s) => ['ny-open', 'ny-months', 'ny-caution', 'ny-five'].includes(s.id))
    .flatMap((s) => s.blocks)
    .map((b) => [b.title, b.v].flat().filter((x) => typeof x === 'string').join(' '))
    .join(' ');
  ok(!/월건|편관|상관|정재|정관|편재|편인|정인|식신|비견|겁재|십성|일지|세운|결제일|기준일|°C/.test(text), '명리·시스템 용어 없음');
  ok(!/\d\d\.\d\d\(/.test(text), '월건 괄호 표기 없음');
  ok(!text.includes('사주 온도'), '온도 설명 없음');
});

test('재회운 — 시기 문단이 결제일부터 열두 달 창 안에서 짚는다', () => {
  // 앱 정본에는 월별 표·목록이 없다. 대신 이어지기 쉬운 달·피할 달·이번 달
  // 세 문단이 결제일이 속한 달부터 열두 달 창 안의 달을 짚는지 본다.
  const report = buildReport('reunion', chart, { now: NOW });
  const sec = report.sections.find((s) => s.id === 'rj-when');
  assert.ok(sec, '연락이 통하는 문 섹션');
  const paras = sec.blocks.filter((b) => b.t === 'p').map((b) => b.v);
  eq(paras.length, 3, '시기 문단 3개');
  ok(!sec.blocks.some((b) => b.t === 'li' || b.t === 'table'), '옛 월별 목록·표가 남아 있다');
  const sw = rollingMonths(chart.dayStem, { now: NOW });
  const labels = sw.list.map((m) => m.label);
  const best = (paras[0].match(/(\d{4}년 \d{1,2}월)/) || [])[1];
  const worst = (paras[1].match(/(\d{4}년 \d{1,2}월)/) || [])[1];
  eq(best, '2026년 11월', '이어지기 쉬운 달은 결제일이 속한 달');
  ok(labels.includes(best), `좋은 달 창 안 — ${best}`);
  ok(labels.includes(worst), `피할 달 창 안 — ${worst}`);
  ok(paras[2].includes('이번 달이 바로 그 달입니다'), `이번 달 문단 — ${paras[2]}`);
  // 기준일이 바뀌면 짚는 달도 창을 따라 움직인다
  const later = buildReport('reunion', chart, { now: MAY });
  const laterParas = later.sections.find((s) => s.id === 'rj-when').blocks.filter((b) => b.t === 'p').map((b) => b.v);
  const laterLabels = rollingMonths(chart.dayStem, { now: MAY }).list.map((m) => m.label);
  const laterBest = (laterParas[0].match(/(\d{4}년 \d{1,2}월)/) || [])[1];
  const laterWorst = (laterParas[1].match(/(\d{4}년 \d{1,2}월)/) || [])[1];
  ok(laterLabels.includes(laterBest), `이동한 좋은 달 창 안 — ${laterBest}`);
  ok(laterLabels.includes(laterWorst), `이동한 피할 달 창 안 — ${laterWorst}`);
});
