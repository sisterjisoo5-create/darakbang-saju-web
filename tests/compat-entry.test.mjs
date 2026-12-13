// 1:1 사주 궁합 입력 동선·상대 표시 — 2026-12-13 시연 님 지시
// 진입 시 항상 입력/확인 화면 먼저, 궁합 보기를 눌러야 결과.
// 결과 상단에는 나 × 상대 2칸 비교 카드 + 헤더 오른쪽 상대 변경 버튼 1개,
// 궁합 점수는 앱 ChemBars 세로 막대 그래프(네 축 + 궁합 점수).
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
  const input = mainJs.slice(mainJs.indexOf('function compatInputView'), mainJs.indexOf('function compatCompareTileHTML'));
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

test('궁합 결과 상단 — 관계 선택 박스·나×상대 텍스트 줄 삭제, 2칸 비교 카드 + 상대 변경 1개', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  // 결과 화면의 어떤 사이인가요? 박스와 관계 버튼은 없다(관계는 입력 화면에서 선택)
  assert.ok(!view.includes('어떤 사이인가요?'), '결과 화면 관계 선택 박스 삭제');
  assert.ok(!mainJs.includes('data-action="compat-relation"'), '결과 화면 관계 버튼 삭제');
  // 상대 변경 버튼은 헤더 오른쪽 한 개만
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes('data-action="compat-change-partner">상대 변경</button>'), '헤더 상대 변경 버튼');
  assert.ok(head.includes('COMPAT_RELATIONS.find'), '관계명 부제 유지');
  assert.ok(!head.includes('rp-head__pair'), '나×상대 텍스트 줄 삭제');
  assert.equal((mainJs.match(/data-action="compat-change-partner"/g) || []).length, 1, '상대 변경 버튼 1개');
  assert.ok(!css.includes('rp-head__pair'), '텍스트 줄 스타일 삭제');
  // 헤더 바로 아래 나 × 상대 2칸 비교 카드(앱 CompatCompareBox 구성)
  assert.ok(view.includes("product.id === 'compat' ? compatCompareHTML() : ''"), '비교 카드 연결');
  const tile = mainJs.slice(mainJs.indexOf('function compatCompareTileHTML'), mainJs.indexOf('최애궁합 — 최애 정보 입력'));
  for (const token of ['compat-tile__label', 'compat-tile__badge', 'zodiacImage(dayZ.key)', 'compat-tile__meta', 'compat-tile__date', 'compat-tile__animal', 'compat-tile__line', 'dayZ.iljuLine', "compatCompareTileHTML('나', state.chart)", "compatCompareTileHTML('상대', state.partnerChart)"]) {
    assert.ok(tile.includes(token), `비교 카드 ${token}`);
  }
  assert.match(css, /\.compat-compare \{ display: grid; grid-template-columns: 1fr 1fr;/);
  // 상대 변경을 누르면 입력 화면으로 돌아간다
  const action = mainJs.slice(mainJs.indexOf("a === 'compat-change-partner'"), mainJs.indexOf("a === 'play-seg'"));
  assert.ok(action.includes("state.compatStep = 'input';"), '입력 화면으로 복귀');
});

test('궁합 점수 — 앱 ChemBars 세로 막대 그래프(네 축 + 궁합 점수 5칸)', () => {
  assert.ok(mainJs.includes('function chemVBarHTML'), '세로 막대 렌더러');
  assert.ok(mainJs.includes("sec.id === 'cp-score' && product && product.id === 'compat'"), '궁합 점수 섹션 전용');
  assert.ok(mainJs.includes("items.push({ label: '궁합 점수'"), '총점 라벨은 앱 정본 궁합 점수');
  assert.match(css, /\.chem-vbar__fill \{[^}]*background: var\(--gold\)/);
  const me = computeChart({ calendar: 'solar', year: 2001, month: 5, day: 18, hour: 12, minute: 0, timeUnknown: true, gender: 'female' });
  const partner = computeChart({ calendar: 'solar', year: 1993, month: 7, day: 16, hour: 12, minute: 0, timeUnknown: true, gender: 'male' });
  const r = buildReport('compat', me, { partner, relation: 'lover', now: new Date('2026-12-13T15:00:00+09:00') });
  const sec = r.sections.find((x) => x.id === 'cp-score');
  const bars = sec.blocks.filter((b) => b.t === 'bar').map((b) => b.v[0]);
  assert.deepEqual(bars.map((b) => [b.label, b.value]), [
    ['생활 가치관', 67], ['속마음 끌림', 69], ['기운 보완', 97], ['갈등 소통', 63],
  ], '네 축 점수 유지');
});

test('재회운 게이트 유지 — 상대 없으면 결과 없음, 진입 시 나 + 상대 입력 화면 먼저', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(view.includes('product.requirePartner && !state.partnerChart'), '상대 필수 게이트 유지');
  assert.ok(
    view.includes("product.id === 'reunion' && (state.reunionStep !== 'result' || !state.chart || !state.partnerChart)"),
    '결과 단계가 아니면 입력 화면',
  );
  assert.ok(view.includes('return reunionInputView(product);'), '재회운 입력 화면 반환');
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

test('궁합 헤더 상대 변경 버튼 — 모바일에서도 같은 행 오른쪽 끝(줄바꿈 없음)', () => {
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes("product.id === 'compat' || product.id === 'bias' || product.id === 'reunion' ? ' rp-head--compat' : ''"), '궁합·최애궁합·재회운 헤더 전용 클래스');
  // 다른 리포트 헤더의 모바일 줄바꿈 규칙은 그대로 두고 궁합만 덮는다
  assert.match(css, /\.rp-head--compat \{ flex-wrap: nowrap; \}/);
  assert.match(css, /\.rp-head--compat \.rp-head__text \{ flex: 1 1 auto; \}/);
  assert.match(css, /\.rp-head--compat \.rp-head__actions \{ flex: none; margin-left: auto; flex-wrap: nowrap; justify-content: flex-end; \}/);
  const mobile = css.slice(css.indexOf('@media (max-width: 560px)'));
  assert.match(mobile, /\.rp-head--compat \{ gap: 10px; flex-wrap: nowrap; \}/);
  assert.match(mobile, /\.rp-head--compat \.rp-head__actions \{ flex: none; margin-left: auto; justify-content: flex-end; \}/);
});

test('나×상대 메달 오행 테두리 — 앱 ELEM_COLORS_VIVID 일간 오행색 5px + 글로우', () => {
  assert.ok(
    mainJs.includes("const COMPAT_ELEM_RING = { 목: '#4FA873', 화: '#E2603F', 토: '#D9A93B', 금: '#D7DEE8', 수: '#4E83D9' };"),
    '앱 정본 오행색 표 그대로',
  );
  const tile = mainJs.slice(mainJs.indexOf('function compatCompareTileHTML'), mainJs.indexOf('function compatCompareHTML'));
  assert.ok(tile.includes('COMPAT_ELEM_RING[chart.dayMaster && chart.dayMaster.ohaeng]'), '일간 오행으로 판정');
  assert.ok(tile.includes("|| '#E9CD8F'"), '앱과 같은 금빛 폴백');
  assert.ok(
    tile.includes('box-shadow: 0 0 0 5px ${ring}, 0 0 30px 4px ${ring}59'),
    '바깥 5px 테두리 + 같은 색 빛 번짐',
  );
  // 기준 쌍: 나 신금(금 #D7DEE8) / 상대 무토(토 #D9A93B)
  const me = computeChart({ calendar: 'solar', year: 2001, month: 5, day: 18, hour: 12, minute: 0, timeUnknown: true, gender: 'female' });
  const partner = computeChart({ calendar: 'solar', year: 1993, month: 7, day: 16, hour: 12, minute: 0, timeUnknown: true, gender: 'male' });
  assert.equal(me.dayMaster.ohaeng, '금');
  assert.equal(partner.dayMaster.ohaeng, '토');
});
