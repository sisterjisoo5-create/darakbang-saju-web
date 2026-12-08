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

test('재회운 — 마음의 결이 12달 내내 같은 문구로 도배되지 않는다', () => {
  const report = buildReport('reunion', chart, extras);
  const sec = report.sections.find((s) => s.id === 'rj-when');
  assert.ok(sec, '다시 이어지는 시기 섹션');
  // 앱 구조에서는 월별 표가 걷어지고 월별 흐름이 li 목록 12줄이 되었다
  const list = sec.blocks.find((b) => b.t === 'li' && b.v.length === 12);
  assert.ok(list, '월별 흐름 12줄');
  const notes = list.v.map((t) => t.split(' 기운 — ')[1]);
  assert.ok(notes.every((n) => n && n.length >= 4), `빈 칸 없음 ${notes}`);
  assert.ok(!notes.some((n) => n.includes('관계의 문이 움직임')), '예전 기본값이 남아 있지 않다');
  const uniq = new Set(notes);
  assert.ok(uniq.size >= 8, `달마다 다른 결 ${uniq.size}가지 — ${[...uniq].join(' / ')}`);
});

test('재회운 — 마음이 물러지는 달·말이 세지는 달 문단과 표가 어긋나지 않는다', () => {
  const report = buildReport('reunion', chart, extras);
  const sec = report.sections.find((s) => s.id === 'rj-when');
  const list = sec.blocks.find((b) => b.t === 'li' && b.v.length === 12);
  assert.ok(list, '월별 흐름 12줄');
  // 마무리 문단이 이름 부른 두 달(먼저 안부를 / 한 걸음 물러나세요)과
  // 그 달의 월별 줄 조언이 서로 모순되지 않아야 한다
  const closing = sec.blocks.filter((b) => b.t === 'p').map((b) => b.v).join(' ');
  const firstMatch = closing.match(/(\d{4}년 \d{1,2}월)에는 먼저 안부를/);
  const backMatch = closing.match(/(\d{4}년 \d{1,2}월)에는 한 걸음 물러나세요/);
  assert.ok(firstMatch && backMatch, `마무리 문단 ${closing}`);
  const byMonth = Object.fromEntries(list.v.map((t) => [t.slice(0, t.indexOf(' · ')), t]));
  const firstLine = byMonth[firstMatch[1]];
  const backLine = byMonth[backMatch[1]];
  assert.ok(firstLine && !/연락을 끊은 채로|기대는 접어/.test(firstLine), `${firstMatch[1]} 먼저 안부 달인데 물러나는 줄 — ${firstLine}`);
  assert.ok(backLine && !/안부가 답으로 돌아오기|예전 대화가 떠오르는/.test(backLine), `${backMatch[1]} 물러나는 달인데 연락 줄 — ${backLine}`);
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
  // 2026-12-08 앱 미러링으로 월별 표가 걷어지고 월별 흐름이 li 목록이 되었다.
  // 표의 '문구 열' 대신 li 목록의 결(— 뒤 한 줄)이 달마다 달라지는지 본다.
  // 십성·일지 관계로 결이 갈리는 것은 reunionMonthNote 단위 테스트에서 본다.
  const lists = [
    { pid: 'reunion', count: 12, need: 8 },
    { pid: 'career', count: 7, need: 5 },
    { pid: 'wealth', count: 7, need: 5 },
    { pid: 'lifetime', count: 12, need: 8 },
  ];
  const checked = [];
  for (const { pid, count, need } of lists) {
    const report = buildReport(pid, chart, extras);
    const list = report.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.t === 'li' && b.v.length === count && b.v.every((x) => x.includes(' — ')));
    assert.ok(list, `${pid} 월별 흐름 ${count}줄`);
    const notes = list.v.map((t) => t.split(' — ').slice(1).join(' — '));
    assert.ok(notes.every((n) => n && n.length >= 4), `${pid} 빈 결 없음`);
    assert.ok(!notes.some((n) => n.includes('관계의 문이 움직임')), `${pid} 예전 기본값 없음`);
    const uniq = new Set(notes);
    checked.push(`${pid}: ${uniq.size}가지`);
    assert.ok(uniq.size >= need, `${pid} 월별 결이 ${uniq.size}가지뿐 (${[...uniq].join(' / ')})`);
  }
  // 남은 표(대운 표 3종)도 마지막 열이 상수 하나로 떨어지지 않는다
  for (const pid of ['daewoon', 'lifetime']) {
    for (const { sec, table } of tablesOf(pid)) {
      const col = table.rows.map((r) => r[r.length - 1]);
      assert.ok(new Set(col).size >= 3, `${pid}/${sec.id} 표 마지막 열 ${new Set(col).size}가지`);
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
