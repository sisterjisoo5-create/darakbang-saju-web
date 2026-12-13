// 월별 표의 문구가 한 가지로 도배되지 않는지 — 2026-11-22 시연 님 지적 회귀 테스트.
//
//   재회운 「다시 이어지는 시기」 표의 '마음의 결' 열이 12달 내내 같은 문구로 찍혔다.
//   원인: 문구가 아니라 문구의 존재 여부(`DAE_LOVE[십성] ? 'A' : 'B'`)를 물어 늘 참이 된 것.
//   여기서는 ① 재회운 표가 달마다 다른 결을 내는지, ② 모든 리포트의 문구 열이 상수로 떨어지지 않는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';
import { reunionMonthNote } from '../src/content/month-notes.js';
import { reunionFlow } from '../src/content/month-flow.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const extraJs = readFileSync(new URL('../src/content/report-extra.js', import.meta.url), 'utf8');

const ME = { calendar: 'solar', year: 1991, month: 5, day: 7, hour: 18, minute: 22, gender: 'female', leap: false };
const PARTNER = { calendar: 'solar', year: 1990, month: 3, day: 12, hour: 9, minute: 0, gender: 'male', leap: false };
const BIAS = { calendar: 'solar', year: 1997, month: 7, day: 30, hour: 12, minute: 0, gender: 'male', leap: false };

const chart = computeChart(ME);
const partner = computeChart(PARTNER);
const bias = computeChart(BIAS);
const NOW = new Date('2026-11-22T12:00:00Z');

/** 마음이 물러지는 달 / 말이 세지는 달 — 재회운 위 문단이 쓰는 기준 */
const SOFT = ['정인', '편인', '식신'];
const SHARP = ['상관', '겁재', '편관'];

const products = ['saju', 'newyear', 'love', 'reunion', 'jami', 'career', 'wealth', 'daewoon', 'lifetime', 'compat', 'bias', 'zodiac-ilju'];
const extras = { partner, bias, biasName: '차은우', now: NOW };

/** 재회운 시기 장 — 앱 정본은 월별 목록 없이 세 문단으로 시기를 짚는다 */
function reunionWhen(now = NOW) {
  const report = buildReport('reunion', chart, { ...extras, now });
  const sec = report.sections.find((s) => s.id === 'rj-when');
  const action = report.sections.find((s) => s.id === 'rj-action');
  const paras = sec ? sec.blocks.filter((b) => b.t === 'p').map((b) => b.v) : [];
  return {
    report, sec, action, paras,
    best: paras[0] && (paras[0].match(/(\d{4}년 \d{1,2}월)/) || [])[1],
    worst: paras[1] && (paras[1].match(/(\d{4}년 \d{1,2}월)/) || [])[1],
  };
}

function tablesOf(productId) {
  const report = buildReport(productId, chart, extras);
  const out = [];
  for (const sec of report.sections || []) {
    for (const b of sec.blocks || []) {
      if (b.t === 'table' && Array.isArray(b.rows)) out.push({ sec, table: b });
    }
  }
  return out;
}

test('재회운 — 시기 문단이 기준 달마다 다른 결로 바뀐다', () => {
  // 앱 정본에는 12달 표·목록이 없다. 대신 기준 달을 바꿔 가며
  // 이어지기 쉬운 달·피할 달·이번 달 결이 한 문구로 도배되지 않는지 본다.
  const { sec, paras, best, worst } = reunionWhen();
  assert.ok(sec, '연락이 통하는 문 섹션');
  assert.equal(paras.length, 3, '시기 문단 3개');
  assert.ok(paras.every((x) => x && x.length >= 20), `빈 문단 없음 ${paras}`);
  assert.ok(!paras.some((x) => x.includes('관계의 문이 움직임') || /undefined|NaN/.test(x)), '예전 기본값·빈칸 없음');
  assert.equal(best, '2026년 11월', '이어지기 쉬운 달');
  assert.equal(worst, '2027년 7월', '피할 달');
  assert.notEqual(best, worst, '좋은 달과 피할 달이 같다');

  const thisMonthKinds = new Set();
  const bestMonths = new Set();
  const worstMonths = new Set();
  for (let m = 1; m <= 12; m += 1) {
    const r = reunionWhen(new Date(Date.UTC(2027, m - 1, 15, 3, 0))); // 서울 2027년 m월 15일 정오
    assert.equal(r.paras.length, 3, `2027년 ${m}월 시기 문단`);
    assert.ok(r.best && r.worst && r.best !== r.worst, `2027년 ${m}월 좋은 달·피할 달`);
    assert.ok(!r.paras.some((x) => /undefined|NaN|관계의 문이 움직임/.test(x)), `2027년 ${m}월 빈 문구`);
    // 이번 달 결의 종류만 뽑는다 (조용한 때·말이 세지는 때·연락이 닿는 때·바로 그 달·피하라고 한 달)
    const kind = (r.paras[2].match(/은 (.+?)입니다|은 (.+?) 때입니다|바로 그 달|피하라고 한 그 달/) || [])[0];
    thisMonthKinds.add(kind || r.paras[2].slice(0, 24));
    bestMonths.add(r.best);
    worstMonths.add(r.worst);
  }
  assert.ok(thisMonthKinds.size >= 4, `이번 달 결이 ${thisMonthKinds.size}가지뿐 — ${[...thisMonthKinds].join(' / ')}`);
  assert.ok(bestMonths.size >= 3, `이어지기 쉬운 달이 ${bestMonths.size}가지뿐`);
  assert.ok(worstMonths.size >= 2, `피할 달이 ${worstMonths.size}가지뿐`);
});

test('재회운 — 이어지기 쉬운 달·피할 달 문단과 행동 장이 어긋나지 않는다', () => {
  const { paras, best, worst, action } = reunionWhen();
  assert.ok(action, '먼저 연락할까 섹션');
  const actionText = action.blocks.filter((b) => b.t === 'p').map((b) => b.v).join(' ');
  assert.ok(actionText.includes(`${best}을 눈여겨보십시오`), `행동 장 좋은 달 — ${actionText}`);
  assert.ok(actionText.includes(`${worst}만은 피하십시오`), `행동 장 피할 달 — ${actionText}`);
  // 기준 달(2026년 11월)이 곧 이어지기 쉬운 달이라 이번 달 문단이 그렇게 말한다
  assert.ok(paras[2].includes('이번 달이 바로 그 달입니다'), `이번 달 문단 — ${paras[2]}`);
  // 기준 달이 피할 달이면 이번 달 문단도 피하라고 말한다
  const inWorst = reunionWhen(new Date(Date.UTC(2027, 6, 15, 3, 0))); // 서울 2027년 7월
  assert.equal(inWorst.worst, '2027년 7월');
  assert.ok(inWorst.paras[2].includes('피하라고 한 그 달'), `피할 달 이번 달 문단 — ${inWorst.paras[2]}`);
});

test('reunionMonthNote — 십성·일지 관계로 결이 갈린다', () => {
  const months = chart.sewoon.list;
  const notes = months.map((m) => reunionMonthNote(m, chart));
  assert.equal(notes.filter(Boolean).length, 12);
  assert.ok(new Set(notes).size >= 8, `${new Set(notes).size}가지`);

  // 정인·편인·식신 → 마음이 물러지는 결
  for (const m of months.filter((x) => SOFT.includes(x.sipsung))) {
    assert.match(reunionMonthNote(m, chart), /답이 오는|생각나는|말 트는/, `${m.monthLabel} ${m.sipsung}`);
  }
  // 상관·겁재·편관 → 말이 세지는 결
  for (const m of months.filter((x) => SHARP.includes(x.sipsung))) {
    assert.match(reunionMonthNote(m, chart), /칼이 되는|자존심|재촉하면/, `${m.monthLabel} ${m.sipsung}`);
  }
  // 일지와 충·형·파·원진인 중립 십성 달은 관계 문구를 쓴다
  const hard = months.find((m) => !SOFT.includes(m.sipsung) && !SHARP.includes(m.sipsung) &&
    ['충', '형', '파', '원진'].includes(require_relation(m, chart)));
  if (hard) assert.match(reunionMonthNote(hard, chart), /부딪히는|다투는|어긋나는|서운한/, `${hard.monthLabel}`);
});

/** 테스트 안에서만 쓰는 지지 관계 계산 (엔진과 같은 표를 쓴다) */
function require_relation(month, c) {
  // branchRelation 은 지지 '이름'으로 비교한다
  const names = '자축인묘진사오미신유술해';
  const ko = names[month.branch];
  const dayKo = c.pillars.day.branchKo;
  const pairs = {
    충: [['자', '오'], ['축', '미'], ['인', '신'], ['묘', '유'], ['진', '술'], ['사', '해']],
    육합: [['자', '축'], ['인', '해'], ['묘', '술'], ['진', '유'], ['사', '신'], ['오', '미']],
    파: [['자', '유'], ['축', '진'], ['인', '해'], ['묘', '오'], ['사', '신'], ['미', '술']],
    형: [['인', '사'], ['사', '신'], ['신', '인'], ['축', '술'], ['술', '미'], ['미', '축'], ['자', '묘'], ['묘', '자']],
    원진: [['자', '미'], ['축', '오'], ['인', '유'], ['묘', '신'], ['진', '해'], ['사', '술']],
  };
  for (const [kind, list] of Object.entries(pairs)) {
    if (list.some(([a, b]) => (a === ko && b === dayKo) || (a === dayKo && b === ko))) return kind;
  }
  const samhap = [['신', '자', '진'], ['해', '묘', '미'], ['인', '오', '술'], ['사', '유', '축']];
  if (samhap.some((g) => g.includes(ko) && g.includes(dayKo) && ko !== dayKo)) return '삼합';
  return null;
}

test('모든 리포트 — 월별 줄의 결이 상수 하나로 떨어지지 않는다', () => {
  // 앱 정본 월별 모양: 직업·재물 목록 7줄, 평생 월별 흐름 12줄, 연애 막대 결 7개.
  // 재회운은 목록이 없어 위 테스트에서 기준 달을 바꿔 가며 결을 본다.
  const lists = [
    { pid: 'career', count: 7, need: 5 },
    { pid: 'wealth', count: 7, need: 5 },
    { pid: 'lifetime', count: 12, need: 8 },
  ];
  const checked = [];
  for (const { pid, count, need } of lists) {
    const report = buildReport(pid, chart, extras);
    const list = report.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.t === 'li' && b.v.length === count && b.v.every((x) => x.includes(' · ')));
    assert.ok(list, `${pid} 월별 흐름 ${count}줄`);
    const notes = list.v.map((x) => x.split(' · ').slice(1).join(' · '));
    assert.ok(notes.every((n) => n && n.length >= 4), `${pid} 빈 결 없음`);
    assert.ok(!notes.some((n) => n.includes('관계의 문이 움직임') || /undefined|NaN/.test(n)), `${pid} 예전 기본값·빈칸 없음`);
    const uniq = new Set(notes);
    checked.push(`${pid}: ${uniq.size}가지`);
    assert.ok(uniq.size >= need, `${pid} 월별 결이 ${uniq.size}가지뿐 (${[...uniq].join(' / ')})`);
  }
  // 연애운 막대 결도 한 가지로 도배되지 않는다
  const love = buildReport('love', chart, extras);
  const notes = love.sections.find((s) => s.id === 'lf-when').blocks
    .filter((b) => b.t === 'bar').map((b) => b.v[0].note);
  assert.equal(notes.length, 7, '연애 막대 7달');
  assert.ok(new Set(notes).size >= 5, `연애 막대 결 ${new Set(notes).size}가지`);
  checked.push(`love: ${new Set(notes).size}가지`);
  // 남은 표가 있으면 마지막 열이, 자미두수 목록이면 풀이가 상수 하나로 떨어지지 않는다
  for (const pid of ['daewoon', 'lifetime']) {
    for (const { sec, table } of tablesOf(pid)) {
      const col = table.rows.map((r) => r[r.length - 1]);
      assert.ok(new Set(col).size >= 3, `${pid}/${sec.id} 표 마지막 열 ${new Set(col).size}가지`);
    }
    const report = buildReport(pid, chart, extras);
    for (const sec of report.sections) {
      for (const b of sec.blocks) {
        if (b.t !== 'jami' || !b.items || b.items.length < 3) continue;
        const texts = b.items.map((it) => it.text);
        assert.ok(new Set(texts).size >= 3, `${pid}/${sec.id} 자미두수 풀이 ${new Set(texts).size}가지`);
      }
    }
  }
  assert.ok(checked.length >= 4, `검사한 월별 목록 ${checked.length}개\n${checked.join('\n')}`);
});

test('모든 리포트 — 월별 표의 달 칸이 비지 않고 12달이 모두 있다', () => {
  for (const pid of products) {
    for (const { table } of tablesOf(pid)) {
      if (table.head[0] !== '월') continue;
      assert.ok(table.rows.length >= 10, `${pid} 월별 표 ${table.rows.length}행`);
      for (const row of table.rows) {
        assert.ok(row[0] && row[1] && row[2], `${pid} 빈 칸 ${row}`);
      }
    }
  }
});

test('재회운 표 원인 — 문구가 아니라 존재 여부를 묻던 코드가 남아 있지 않다', () => {
  assert.ok(!extraJs.includes("DAE_LOVE[m.sipsung] ? '관계의 문이 움직임'"), '예전 상수 매핑이 사라졌다');
  assert.ok(!mainJs.includes('관계의 문이 움직임'), '화면 코드에도 남지 않았다');
  assert.ok(extraJs.includes('reunionMonthNote(m, chart)'), '표가 달별 문구 함수를 쓴다');
});
