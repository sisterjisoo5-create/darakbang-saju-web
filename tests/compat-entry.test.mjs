// 1:1 사주 궁합 입력 동선·상대 표시 — 2026-12-13 시연 님 지시
// 진입 시 항상 입력/확인 화면 먼저, 궁합 보기를 눌러야 결과.
// 결과 상단에는 나(YYYY.MM.DD) × 상대(YYYY.MM.DD · 성별) + 상대 변경 버튼.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

test('궁합 진입 — 저장된 상대가 있어도 입력/확인 화면을 먼저 보여 준다', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(
    view.includes("product.id === 'compat' && (state.compatStep !== 'result' || !state.chart || !state.partnerChart)"),
    '결과 단계가 아니면 입력 화면',
  );
  assert.ok(view.includes('return compatInputView(product);'), '궁합 입력 화면 반환');
  // 입력 화면 검사가 내 생년월일 없음 안내보다 앞에 있어, 내 정보가 없어도 같은 화면에서 함께 입력한다
  assert.ok(view.indexOf('compatInputView(product)') < view.indexOf('먼저 내 생년월일시가 필요해요'), '내 정보 없음도 궁합 입력 화면에서');
  // 화면 진입이 바뀔 때만 입력 단계로 되돌린다(관계 변경 재렌더에서는 결과 유지)
  assert.ok(mainJs.includes("if (routeKey === 'product/compat') state.compatStep = 'input';"), '진입 시 입력 단계로 초기화');
  assert.ok(mainJs.includes("compatStep: 'input'"), '첫 진입도 입력 단계');
});

test('궁합 입력 화면 — 내 생년월일 불러오기(수정 가능) + 상대 + 관계 5종 + 궁합 보기', () => {
  const input = mainJs.slice(mainJs.indexOf('function compatInputView'), mainJs.indexOf('function compatPairLabel'));
  assert.ok(input.includes('state.data.profile || defaultBirthInput()'), '내 생년월일 불러오기');
  assert.ok(input.includes('state.data.partner ||'), '저장된 상대 불러오기');
  assert.ok(input.includes("birthRowsHTML(me, { prefix: 'me' })"), '내 입력 칸(수정 가능)');
  assert.ok(input.includes("birthRowsHTML(partner, { prefix: 'partner'"), '상대 입력 칸');
  assert.ok(input.includes('data-form="compat"'), '궁합 전용 폼');
  assert.ok(input.includes('궁합 보기 →'), '궁합 보기 버튼');
  assert.ok(input.includes('COMPAT_RELATIONS.map'), '관계 선택');
  for (const label of ['선택 안 함', '연인·썸', '친구', '가족', '직장·동료']) {
    assert.ok(mainJs.includes(`label: '${label}'`), `관계 ${label}`);
  }
  // 제출하면 두 사람 모두 저장하고 결과 단계로 넘어간다
  const submit = mainJs.slice(mainJs.indexOf('function handleCompatSubmit'), mainJs.indexOf('function handlePartnerSubmit'));
  assert.ok(submit.includes('state.data.profile = me;'), '내 생년월일 저장');
  assert.ok(submit.includes('state.data.partner = partner;'), '상대 저장(재회운 공유 유지)');
  assert.ok(submit.includes("state.compatStep = 'result';"), '궁합 보기 후 결과');
  assert.ok(mainJs.includes("form.dataset.form === 'compat') handleCompatSubmit(form)"), '폼 제출 연결');
});

test('궁합 결과 상단 — 나 × 상대 생년월일 표시 + 상대 변경 버튼, 관계명 부제 유지', () => {
  const pair = mainJs.slice(mainJs.indexOf('function compatPairLabel'), mainJs.indexOf('최애궁합 — 최애 정보 입력'));
  assert.ok(pair.includes('나(${me}) × 상대(${partner})'), '나(날짜) × 상대(날짜 · 성별) 형식');
  assert.ok(pair.includes("'남성' : '여성'"), '상대 성별 표시');
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes('rp-head__pair'), '제목 아래 상대 표시 줄');
  assert.ok(head.includes('COMPAT_RELATIONS.find'), '관계명 부제 유지');
  assert.ok(head.includes('data-action="compat-change-partner">상대 변경</button>'), '상단 상대 변경 버튼');
  assert.match(css, /\.rp-head__text p\.rp-head__pair \{/);
  // 상대 변경을 누르면 입력 화면으로 돌아간다
  assert.ok(mainJs.includes("a === 'compat-change-partner'"), '상대 변경 액션');
  const action = mainJs.slice(mainJs.indexOf("a === 'compat-change-partner'"), mainJs.indexOf("a === 'compat-relation'"));
  assert.ok(action.includes("state.compatStep = 'input';"), '입력 화면으로 복귀');
  // 관계 선택 줄 옆에도 상대 변경 버튼
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok((view.match(/compat-change-partner/g) || []).length >= 1, '관계 선택 옆 상대 변경');
});

test('재회운 게이트 무변경 — 상대 없으면 입력 폼만, 관계 선택 숨김 유지', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(view.includes('product.requirePartner && !state.partnerChart'), '상대 필수 게이트 유지');
  assert.ok(view.includes("{ hideRelation: true, submitLabel: '재회운 보기 →' }"), '재회운 폼 그대로');
  const r = buildReport('reunion', computeChart({ calendar: 'solar', year: 2001, month: 5, day: 18, hour: 12, minute: 0, timeUnknown: true, gender: 'female' }), { partner: null });
  assert.ok(r.needPartner, '상대 없으면 재회운 결과 없음');
});

test('기준 쌍 총점 74점 유지 — 나 2001.05.18 여 시간모름 / 상대 1993.07.16 남 시간모름, 연인·썸', () => {
  const me = computeChart({ calendar: 'solar', year: 2001, month: 5, day: 18, hour: 12, minute: 0, timeUnknown: true, gender: 'female' });
  const partner = computeChart({ calendar: 'solar', year: 1993, month: 7, day: 16, hour: 12, minute: 0, timeUnknown: true, gender: 'male' });
  const r = buildReport('compat', me, { partner, relation: 'lover', now: new Date('2026-12-13T15:00:00+09:00') });
  const score = r.sections.flatMap((s) => s.blocks).find((b) => b.t === 'score');
  assert.equal(score.value, 74);
  assert.ok(!JSON.stringify(r).includes('undefined') && !JSON.stringify(r).includes('NaN'), 'undefined·NaN 없음');
});
