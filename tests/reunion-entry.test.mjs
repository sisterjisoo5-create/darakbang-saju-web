// 재회운 입력 동선·상단 카드·도넛 게이지 — 2026-12-13 시연 님 지시
// 진입 시 항상 나 + 상대 입력/확인 화면 먼저, 재회운 보기를 눌러야 결과.
// 결과 상단에는 나 × 상대 2칸 비교 카드 + 헤더 오른쪽 상대 변경 버튼 1개,
// 첫 카드(rj-temp)는 도넛 게이지 + 설명 본문 + 온도 바 3개, 제목 6개 명사형.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';
import { productById } from '../src/config/products.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

const ME = { calendar: 'solar', year: 2001, month: 5, day: 18, hour: 12, minute: 0, timeUnknown: true, gender: 'female' };
const PARTNER = { calendar: 'solar', year: 1993, month: 7, day: 16, hour: 12, minute: 0, timeUnknown: true, gender: 'male' };

test('재회운 진입 — 저장된 상대가 있어도 나 + 상대 입력 화면을 먼저 보여 준다', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(
    view.includes("product.id === 'reunion' && (state.reunionStep !== 'result' || !state.chart || !state.partnerChart)"),
    '결과 단계가 아니면 입력 화면',
  );
  assert.ok(view.includes('return reunionInputView(product);'), '재회운 입력 화면 반환');
  assert.ok(view.indexOf('reunionInputView(product)') < view.indexOf('먼저 내 생년월일시가 필요해요'), '내 정보 없음도 재회운 입력 화면에서');
  assert.ok(mainJs.includes("if (routeKey === 'product/reunion') state.reunionStep = 'input';"), '진입 시 입력 단계로 초기화');
  assert.ok(mainJs.includes("reunionStep: 'input'"), '첫 진입도 입력 단계');
});

test('재회운 입력 화면 — 내 생년월일 불러오기 + 상대 생년월일, 관계 선택 없음', () => {
  const input = mainJs.slice(mainJs.indexOf('function reunionInputView'), mainJs.indexOf('/* 최애궁합 결과 상단'));
  assert.ok(input.includes('state.data.profile || defaultBirthInput()'), '내 생년월일 불러오기');
  assert.ok(input.includes('state.data.partner ||'), '저장된 상대 불러오기(궁합 공유)');
  assert.ok(input.includes("birthRowsHTML(me, { prefix: 'me' })"), '내 입력 칸(수정 가능)');
  assert.ok(input.includes("birthRowsHTML(partner, { prefix: 'partner'"), '상대 입력 칸');
  assert.ok(input.includes('data-form="reunion"'), '재회운 전용 폼');
  assert.ok(input.includes('재회운 보기 →'), '재회운 보기 버튼');
  assert.ok(!input.includes('어떤 사이인가요?'), '관계 선택 제외');
  // 입력 화면 머리말의 '일부는 무료' 칩은 2026-12-15 시연 님 지시로 삭제
  assert.equal(productById('reunion').freeTag, '일부는 무료');
  assert.ok(!input.includes('일부는 무료'), '일부는 무료 칩 없음');
  assert.ok(input.includes('<span class="chip chip--accent">재회운</span></div>'), '머리말은 상품 이름 칩 하나');
  const submit = mainJs.slice(mainJs.indexOf('function handleReunionSubmit'), mainJs.indexOf("document.addEventListener('submit'"));
  assert.ok(submit.includes('state.data.profile = me;'), '내 생년월일 저장');
  assert.ok(submit.includes('state.data.partner = partner;'), '상대 저장(궁합 공유 유지)');
  assert.ok(submit.includes("state.reunionStep = 'result';"), '재회운 보기 후 결과');
  assert.ok(mainJs.includes("form.dataset.form === 'reunion') handleReunionSubmit(form)"), '폼 제출 연결');
});

test('재회운 결과 상단 — 나 × 상대 2칸 비교 카드 + 상대 변경 버튼 1개', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(view.includes("product.id === 'reunion' ? compatCompareHTML() : ''"), '2칸 비교 카드');
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes('data-action="reunion-change-partner">상대 변경</button>'), '헤더 상대 변경 버튼');
  assert.equal((mainJs.match(/reunion-change-partner/g) || []).length, 2, '버튼 1개 + 액션 핸들러 1개');
  assert.ok(mainJs.includes("if (a === 'reunion-change-partner')"), '상대 변경 액션');
});

test('재회운 제목 6개 명사형 + 첫 카드 도넛 게이지 데이터', () => {
  const report = buildReport('reunion', computeChart(ME), { partner: computeChart(PARTNER), now: new Date() });
  assert.deepEqual(
    report.sections.map((s) => s.heading),
    ['남아 있는 온도', '이별이 쌓인 순간', '그 사람의 지금 속마음', '연락 닿는 타이밍', '먼저 연락 vs 기다림', '재회 vs 정리의 기준'],
  );
  const temp = report.sections[0];
  const score = temp.blocks.find((b) => b.t === 'score');
  assert.ok(score && score.value >= 30 && score.value <= 95, '재회 온도 점수');
  const bars = temp.blocks.filter((b) => b.t === 'bar').map((b) => b.v[0].label);
  assert.deepEqual(bars, ['그리움', '인연의 끈', '이어질 시기'], '온도 바 3개');
  // 렌더러 — 왼쪽 도넛 + 아래 라벨, 오른쪽 설명 본문만(밴드명 중복 제목 없음)
  const gauge = mainJs.slice(mainJs.indexOf('function reunionTempHTML'), mainJs.indexOf('function renderBlocks'));
  assert.ok(gauge.includes('score-ring'), '도넛형 원형 게이지');
  assert.ok(gauge.includes('reunion-temp__label">재회 온도</p>'), '도넛 아래 재회 온도 라벨');
  assert.ok(!gauge.includes('scoreBlock.label'), '밴드명 중복 제목 삭제');
  assert.ok(css.includes('.reunion-temp__gauge'), '게이지 CSS');
  assert.ok(mainJs.includes("sec.id === 'rj-temp' && product && product.id === 'reunion'"), 'rj-temp 렌더 분기');
});

test('재회운 게이트 — 상대 없으면 결과 없음(상대 필수 유지)', () => {
  const r = buildReport('reunion', computeChart(ME), { partner: null });
  assert.ok(r.needPartner, '상대 없으면 재회운 결과 없음');
});
