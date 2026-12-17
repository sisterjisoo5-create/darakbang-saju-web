import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');

test('생년월일 폼 — 저장 기록 없으면 빈 칸으로 시작한다 (오늘 날짜 미리 채움 없음)', () => {
  assert.ok(main.includes("year: '', month: '', day: '', hour: '', minute: ''"));
  assert.ok(!main.includes('const p = profile || defaultBirthInput();'));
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
