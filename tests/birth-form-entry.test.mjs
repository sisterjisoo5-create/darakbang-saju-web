import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');

test('생년월일 폼 — 저장 기록 없으면 빈 칸으로 시작한다 (오늘 날짜 미리 채움 없음)', () => {
  assert.ok(main.includes("year: '', month: '', day: '', hour: '', minute: ''"));
  assert.ok(!main.includes('defaultBirthInput'), '오늘 날짜 미리 채움 없음');
});

test('생년월일 폼 — 네이티브 검증 말풍선에 제출이 막히지 않는다', () => {
  assert.ok(main.includes('<form class="birth-card" novalidate'));
});

test('생년월일 폼 — 시간을 비우면 몰라요와 같게 처리한다', () => {
  assert.ok(main.includes("fd.get('hour') === ''"));
  assert.ok(main.includes('태어난 시간은 몰라도 돼요'));
});

test('생년월일 폼 — 빈 칸이면 칸을 짚어 안내한다', () => {
  assert.ok(main.includes('를 입력해 주세요.'));
});

test('모바일 입력 화면 — 제출 버튼이 아래에 붙어 따라온다', () => {
  assert.ok(css.includes('.input-page .birth-card button[type="submit"]'));
  assert.ok(css.includes('position: sticky; bottom: 10px'));
});

test('궁합·최애궁합·재회운 폼 — 저장값 있으면 채우고 없으면 빈 칸 (혼합 방식)', () => {
  // 내 정보: 세 폼 모두 저장값 우선, 없으면 빈 칸 (오늘 날짜 아님)
  assert.equal((main.match(/state\.data\.profile \|\| emptyBirthInput\(\)/g) || []).length, 3);
  // 상대: 궁합·재회운 저장값 우선, 없으면 빈 칸 (가짜 날짜 1997.6.17 아님)
  assert.equal((main.match(/state\.data\.partner \|\| emptyBirthInput\('male'\)/g) || []).length, 2);
  assert.ok(!main.includes('year: 1997, month: 6, day: 17'), '상대 가짜 날짜 미리 채움 없음');
  // 최애: 저장값 우선, 없으면 빈 칸 + 시간 모름 기본 (가짜 날짜 1995.1.1 아님)
  assert.ok(main.includes("(saved && saved.profile) || emptyBirthInput('male', true)"));
  assert.ok(!main.includes('year: 1995, month: 1, day: 1'), '최애 가짜 날짜 미리 채움 없음');
  // 상대 단독 폼(궁합·재회운 폴백)도 같은 방식
  assert.ok(main.includes("const p = partner || emptyBirthInput('male');"));
});

test('궁합·최애궁합·재회운 폼 — 네이티브 검증에 막히지 않고 빈 칸을 짚어 준다', () => {
  for (const f of ['partner', 'compat', 'reunion', 'bias']) {
    assert.ok(main.includes(`<form class="birth-card" novalidate data-form="${f}"`), `${f} novalidate`);
  }
  assert.ok(main.includes("focusEmptyBirthFields(form, [['me', '내'], ['partner', '상대방']])"));
  assert.ok(main.includes("focusEmptyBirthFields(form, [['me', '내'], ['bias', '최애']])"));
  // 시간 비우면 몰라요와 같게, 분 비우면 00분 (두 사람 폼도 메인 폼과 동일)
  assert.ok(main.includes("const timeUnknown = !!get('timeUnknown') || get('hour') === ''"));
});

test('찐심 판독기 폼 — 이전 상대 있으면 채우고 없으면 빈 칸 (혼합 방식)', () => {
  assert.ok(main.includes("(input && input.partnerProfile) || emptyBirthInput('male', true)"));
  assert.ok(!main.includes('year: 1997, month: 1, day: 1'), '상대 가짜 날짜 1997.1.1 미리 채움 없음');
  assert.ok(main.includes('<form class="birth-card play-form" novalidate data-form="play-signal"'), 'novalidate');
  assert.ok(main.includes("focusEmptyBirthFields(form, [['', '상대방']])"), '빈 칸 짚어 안내');
  assert.ok(main.includes('form[data-form="play-signal"]'), '칸 자동 이동 대상');
});
