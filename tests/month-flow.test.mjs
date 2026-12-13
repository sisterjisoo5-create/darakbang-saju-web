// 오늘 기준 월별 흐름 — 연애 · 재회 · 직업 · 재물 네 리포트 공통 회귀 테스트.
//
// 앱 정본 구조 (2026-12-11~12 개편):
//   · 연애 — 인연 막대 7달(이번 달 + 앞 6개월) + 가장 활짝 열리는 달·낮은 달 안내
//   · 재회 — 월별 목록 없이 다시 이어지기 쉬운 달·피할 달·이번 달 문단 3개
//   · 직업 — 달마다의 일 목록 7줄(이번 달부터) + 제안/미룰 달 요약 3칸
//   · 재물 — 돈 흐름 목록 7줄(26년 11월 꼴) + 들어오는 달·지킬 달 마무리
import test from 'node:test';
import assert from 'node:assert/strict';

import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';
import { monthPillar, addMonths } from '../src/engine/month-pillar.js';
import { monthWindow, FLOW_WINDOW, composeMonthText } from '../src/content/month-flow.js';
import { reunionFlow, careerFlow, wealthFlow } from '../src/content/month-flow.js';
import { loveMonthTiming } from '../src/content/love-months.js';

const ME = { calendar: 'solar', year: 1991, month: 5, day: 7, hour: 18, minute: 22, gender: 'female', leap: false };
const chart = computeChart(ME);
const partner = computeChart({ calendar: 'solar', year: 1990, month: 3, day: 12, hour: 9, minute: 0, gender: 'male', leap: false });
const NOW = new Date('2026-11-22T12:00:00Z');

/**
 * 리포트에서 월별 흐름을 꺼낸다 — 앱 정본은 리포트마다 모양이 다르다.
 *   · love    — lf-when 막대 7달 + lf-meet 가장 활짝 열리는 달 안내
 *   · reunion — rj-when 문단 3개(이어지기 쉬운 달·피할 달·이번 달)
 *   · career  — cr-move 목록 7줄 "2026년 11월 · 토·수 기운이 스며드는 달이라, …"
 *   · wealth  — wt-tide 목록 7줄 "26년 11월 · …달이라 …"
 */
function flowOf(productId, now = NOW) {
  const report = buildReport(productId, chart, { now, partner });
  if (productId === 'love') {
    const when = report.sections.find((s) => s.id === 'lf-when');
    const meet = report.sections.find((s) => s.id === 'lf-meet');
    if (!when || !meet) return null;
    const bars = when.blocks.filter((b) => b.t === 'bar').map((b) => b.v[0]);
    return { sec: when, meet, bars, blocks: when.blocks, items: bars.map((b) => b.note) };
  }
  if (productId === 'reunion') {
    const sec = report.sections.find((s) => s.id === 'rj-when');
    const action = report.sections.find((s) => s.id === 'rj-action');
    if (!sec || !action) return null;
    const paras = sec.blocks.filter((b) => b.t === 'p').map((b) => b.v);
    const best = (paras[0].match(/(\d{4}년 \d{1,2}월)/) || [])[1];
    const worst = (paras[1].match(/(\d{4}년 \d{1,2}월)/) || [])[1];
    return { sec, action, paras, best, worst, blocks: sec.blocks, items: paras };
  }
  const secId = productId === 'career' ? 'cr-move' : 'wt-tide';
  const sec = report.sections.find((s) => s.id === secId);
  if (!sec) return null;
  const list = sec.blocks.find((b) => b.t === 'li' && b.v.length === 7);
  if (!list) return null;
  return { sec, items: list.v, blocks: sec.blocks };
}

const DOMAINS = [
  { pid: 'love', words: ['인연'], count: 7 },
  { pid: 'reunion', words: ['연락', '재회'], count: 3 },
  { pid: 'career', words: ['자리', '면접', '이직', '제안', '업무', '회사'], count: 7 },
  { pid: 'wealth', words: ['돈', '결제', '계약', '지출', '정산'], count: 7 },
];

test('월 창 — 네 리포트가 같은 뼈대(지난 3개월 + 이번 달 + 앞 6개월)를 쓴다', () => {
  assert.deepEqual(FLOW_WINDOW, { past: 3, future: 6 });
  const w = monthWindow(chart, { now: NOW });
  assert.equal(w.count, 10);
  assert.equal(w.basis.label, '2026년 11월');
  assert.equal(w.fromLabel, '2026년 8월');
  assert.equal(w.toLabel, '2027년 5월');
  assert.deepEqual(w.months.map((m) => m.phase), ['past', 'past', 'past', 'now', 'future', 'future', 'future', 'future', 'future', 'future']);
  for (const m of w.months) {
    const p = monthPillar(m.year, m.month);
    assert.equal(m.ko, p.ko, `${m.label} 월건`);
    assert.equal(m.head.includes(`${m.ohaengPair} 기운`), true, `${m.label} 오행 기운 문장`);
    assert.ok(m.sipsung && m.relLine, `${m.label} 십성·관계 문구`);
  }
});

test('네 리포트 — 월별 흐름이 모두 있고, 달마다 문장이 다르다', () => {
  for (const d of DOMAINS) {
    const f = flowOf(d.pid);
    assert.ok(f, `${d.pid} 월별 흐름 블록`);
    if (d.pid === 'love') {
      // 연애운은 막대 7달만 — 이번 달부터 앞 6개월, 지난 달은 뺀다
      assert.equal(f.bars.length, d.count, `love 그래프 ${d.count}달`);
      const months = Array.from({ length: d.count }, (_, i) => addMonths(2026, 11, i));
      f.bars.forEach((bar, i) => {
        const { month: m } = months[i];
        const expected = i === 0 ? `${m}월 · 이번 달` : `${m}월`;
        assert.equal(bar.label, expected, `love ${m}월 막대 머리`);
        assert.ok(bar.value >= 0 && bar.value <= 100, `love ${m}월 막대 값 ${bar.value}`);
        assert.ok(bar.note, `love ${m}월 막대 결`);
      });
      assert.ok(new Set(f.bars.map((x) => x.note)).size >= 5, `love 그래프 결 ${new Set(f.bars.map((x) => x.note)).size}가지`);
      // 가장 활짝 열리는 달은 다음 장(lf-meet) 첫 문단, 낮은 달은 막대 장 마지막 문단
      assert.ok(f.meet.blocks.some((b) => b.t === 'p' && /가장 활짝 열리는 달은 2027년 2월입니다/.test(b.v)), 'love 가장 좋은 달 안내');
      assert.ok(f.blocks.some((b) => b.t === 'p' && /2027년 4월은 막대가 낮은 달입니다/.test(b.v)), 'love 가장 낮은 달 안내');
      assert.ok(f.bars.some((x) => x.note.includes('인연')), 'love 리포트 언어');
      continue;
    }
    if (d.pid === 'reunion') {
      // 재회운은 월별 목록 없이 세 문단으로 시기를 짚는다
      assert.equal(f.paras.length, 4, 'reunion 시기 문단 4개(두 사람의 달 포함)');
      assert.equal(f.best, '2026년 11월', '다시 이어지기 쉬운 달');
      assert.equal(f.worst, '2027년 7월', '피할 달');
      assert.ok(f.paras[2].includes('이번 달이 바로 그 달입니다'), `이번 달 안내 — ${f.paras[2]}`);
      assert.equal(new Set(f.paras).size, 4, 'reunion 문단이 서로 달라야 한다');
      assert.ok(f.paras.some((x) => d.words.some((w) => x.includes(w))), 'reunion 리포트 언어');
      assert.ok(!f.paras.some((x) => /undefined|NaN|관계의 문이 움직임/.test(x)), 'reunion 빈 문구·옛 상수 없음');
      continue;
    }
    // 직업·재물 — 이번 달부터 7줄 목록
    assert.equal(f.items.length, d.count, `${d.pid} ${d.count}달`);
    const months = Array.from({ length: d.count }, (_, i) => addMonths(2026, 11, i));
    f.items.forEach((text, i) => {
      const { year: y, month: m } = months[i];
      const head = d.pid === 'career' ? `${y}년 ${m}월 · ` : `${String(y).slice(2)}년 ${m}월 · `;
      assert.ok(text.startsWith(head), `${d.pid} ${y}년 ${m}월 머리 「${text.slice(0, 24)}」`);
    });
    // 달 이름 말고 '풀이' 자체가 서로 달라야 한다
    const bodies = f.items.map((x) => x.split(' · ').slice(1).join(' · '));
    assert.ok(new Set(bodies).size >= 5, `${d.pid} 풀이 ${new Set(bodies).size}가지`);
    assert.ok(f.items.some((x) => d.words.some((w) => x.includes(w))), `${d.pid} 리포트 언어`);
    assert.ok(!f.items.some((x) => /undefined|NaN|관계의 문이 움직임/.test(x)), `${d.pid} 빈 문구·옛 상수 없음`);
  }
});

test('네 리포트 — 같은 달이라도 리포트마다 다른 이야기를 한다', () => {
  // 같은 7달(2026년 11월~2027년 5월)을 보는 연애 막대 결·직업 줄·재물 줄을 견준다
  const love = flowOf('love');
  const career = flowOf('career');
  const wealth = flowOf('wealth');
  const months = Array.from({ length: 7 }, (_, i) => addMonths(2026, 11, i));
  months.forEach(({ year: y, month: m }, i) => {
    const bodies = new Set([
      love.bars[i].note,
      career.items[i].split(' · ').slice(1).join(' · '),
      wealth.items[i].split(' · ').slice(1).join(' · '),
    ]);
    assert.equal(bodies.size, 3, `${y}년 ${m}월 세 리포트 문장이 서로 달라야 한다`);
  });
  // 재회운의 이어지기 쉬운 달(2026년 11월) 문단도 같은 달 직업·재물 줄과 다르다
  const reunion = flowOf('reunion');
  assert.equal(reunion.best, '2026년 11월');
  assert.ok(!career.items[0].includes(reunion.paras[0]) && !wealth.items[0].includes(reunion.paras[0]),
    'reunion 2026년 11월 문단이 직업·재물 줄과 겹친다');
});

test('네 리포트 — 기준일이 바뀌면 창도 따라 움직인다', () => {
  const other = new Date('2027-03-02T03:00:00Z'); // 서울 3월 2일 12시
  const love = flowOf('love', other);
  assert.equal(love.bars[0].label, '3월 · 이번 달', `love 시작 달 ${love.bars[0].label}`);
  assert.equal(love.bars[6].label, '9월', `love 끝 달 ${love.bars[6].label}`);
  assert.ok(love.meet.blocks.some((b) => b.t === 'p' && /가장 활짝 열리는 달은 2027년 3월입니다/.test(b.v)), 'love 좋은 달도 이동');

  const career = flowOf('career', other);
  assert.ok(career.items[0].startsWith('2027년 3월'), `career 시작 달 ${career.items[0].slice(0, 12)}`);
  assert.ok(career.items[6].startsWith('2027년 9월'), `career 끝 달 ${career.items[6].slice(0, 12)}`);

  const wealth = flowOf('wealth', other);
  assert.ok(wealth.items[0].startsWith('27년 3월'), `wealth 시작 달 ${wealth.items[0].slice(0, 12)}`);
  assert.ok(wealth.items[6].startsWith('27년 9월'), `wealth 끝 달 ${wealth.items[6].slice(0, 12)}`);

  // 재회운은 목록이 없지만 짚어 주는 달이 기준일을 따라 움직인다
  const reunion = flowOf('reunion', other);
  assert.equal(reunion.best, '2027년 5월', 'reunion 이어지기 쉬운 달 이동');
  assert.equal(reunion.worst, '2027년 7월', 'reunion 피할 달');
  assert.ok(reunion.paras[2].includes('이번 달(2027년 3월)'), `reunion 이번 달 안내 — ${reunion.paras[2]}`);
});

test('네 리포트 — 요약(가장 좋은 달·조심할 달)은 지난 달을 권하지 않는다', () => {
  const flows = { love: loveMonthTiming(chart, { now: NOW }) };
  flows.reunion = reunionFlow(chart, { now: NOW });
  flows.career = careerFlow(chart, { now: NOW });
  flows.wealth = wealthFlow(chart, { now: NOW });
  for (const [name, f] of Object.entries(flows)) {
    assert.ok(f.best, `${name} 가장 좋은 달`);
    assert.ok(f.worst, `${name} 조심할 달`);
    assert.notEqual(f.best.phase, 'past', `${name} best ${f.best.label}`);
    assert.notEqual(f.worst.phase, 'past', `${name} worst ${f.worst.label}`);
  }
});

test('네 리포트 — 요약과 기준 안내가 화면 블록으로 들어간다', () => {
  // 연애 — 막대 장 도입 문단 + 가장 활짝 열리는 달(다음 장)·낮은 달 안내
  const love = flowOf('love');
  assert.ok(love.blocks[0].t === 'p' && love.blocks[0].v.includes('이번 달부터의 인연 흐름입니다'), 'love 기준 안내');
  assert.ok(love.meet.blocks.some((b) => b.t === 'p' && /가장 활짝 열리는 달은 \d{4}년 \d{1,2}월입니다/.test(b.v)), 'love 가장 좋은 달 안내');
  assert.ok(love.blocks.some((b) => b.t === 'p' && /은 막대가 낮은 달입니다/.test(b.v)), 'love 가장 낮은 달 안내');

  // 재회 — 시기 장의 두 달을 행동 장이 그대로 이어받는다
  const reunion = flowOf('reunion');
  const actionText = reunion.action.blocks.map((b) => b.v).join(' ');
  // 상대 반영 시 행동 장은 좋은 달을 '더 나은 때'로, 피할 달은 시기 장에서 짚는다
  assert.ok(actionText.includes(reunion.best), 'reunion 행동 장 좋은 달 일치');

  // 직업 — 소제목 창 + 기준 안내 + 요약 3칸(좋은 달·미룰 달·속마음 자리)
  const career = flowOf('career');
  const sub = career.blocks.find((b) => b.t === 'sub' && b.v.includes('2026년 11월') && b.v.includes('2027년 5월'));
  assert.ok(sub, 'career 소제목 (2026년 11월 ~ 2027년 5월)');
  const intro = career.blocks.find((b) => b.t === 'p' && b.v.includes('오늘 26년 11월을 기준으로'));
  assert.ok(intro, 'career 기준일 안내');
  const kv = career.blocks.filter((b) => b.t === 'kv');
  assert.equal(kv.length, 3, 'career 요약 3칸');
  assert.deepEqual(kv.map((b) => b.v[0][0]), ['제안이 붙는 달', '큰 결정을 미룰 달', '내 속마음 자리']);
  assert.ok(kv[0].v[0][1].includes('월') && kv[1].v[0][1].includes('월'), 'career 좋은 달·미룰 달');
  assert.equal(kv[2].v[0][1], '소', 'career 속마음 자리');

  // 재물 — 도입 문단의 기준·일곱 달 안내 + 마무리 문단의 들어오는 달·지킬 달
  const wealth = flowOf('wealth');
  assert.ok(wealth.blocks[0].t === 'p' && wealth.blocks[0].v.includes('오늘 26년 11월을 기준으로')
    && wealth.blocks[0].v.includes('일곱 달'), 'wealth 기준 안내');
  const closing = wealth.blocks[wealth.blocks.length - 1];
  assert.ok(closing.t === 'p' && closing.v.includes('26년 12월') && closing.v.includes('27년 4월'),
    `wealth 마무리 달 안내 — ${closing.v}`);
  // 마무리에서 짚은 두 달은 목록 창 안에 있다
  assert.ok(wealth.items.some((x) => x.startsWith('26년 12월')) && wealth.items.some((x) => x.startsWith('27년 4월')),
    'wealth 마무리 달이 창 밖에 있다');
});

test('모든 달 문장 — 연·월·월건·오행·관계·할 일이 한 줄에 다 있다', () => {
  const m = monthWindow(chart, { now: NOW }).months[5]; // 2027년 1월 · 신축월
  const text = composeMonthText({ ...m, relLine: '월지가 내 일지와 육합을 이루고 있어서,' }, '금·수 기운이 도는 달이에요.', '미뤄 둔 일을 정리하세요.');
  assert.equal(text, `2027년 1월 · 신축월 · 금·토 기운 — 금·수 기운이 도는 달이에요. 월지가 내 일지와 육합을 이루고 있어서, 미뤄 둔 일을 정리하세요.`);
});
