// 최애궁합 입력 동선·상단 카드·세로 그래프 — 2026-12-13 시연 님 지시
// 진입 시 항상 나 + 최애 입력/확인 화면 먼저, 최애궁합 보기를 눌러야 결과.
// 결과 상단에는 나 × 최애 2칸 비교 카드(최애 사주팔자 배너 생략) +
// 헤더 오른쪽 최애 정보 바꾸기 버튼, 케미 막대는 앱 ChemBars 세로 막대 그래프.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';
import { splitLockedSection } from '../src/content/lock-policy.js';
import { productById } from '../src/config/products.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

const ME = { calendar: 'solar', year: 2001, month: 5, day: 18, hour: 12, minute: 0, timeUnknown: true, gender: 'female' };
const BIAS = { calendar: 'solar', year: 1997, month: 3, day: 30, hour: 12, minute: 0, timeUnknown: true, gender: 'male' };

test('최애궁합 진입 — 저장된 최애가 있어도 나 + 최애 입력 화면을 먼저 보여 준다', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(
    view.includes("product.id === 'bias' && (state.biasStep !== 'result' || !state.chart || !state.biasChart)"),
    '결과 단계가 아니면 입력 화면',
  );
  assert.ok(view.includes('return biasInputView(product);'), '최애궁합 입력 화면 반환');
  // 입력 화면 검사가 내 생년월일 없음 안내보다 앞에 있어, 내 정보가 없어도 같은 화면에서 함께 입력한다
  assert.ok(view.indexOf('biasInputView(product)') < view.indexOf('먼저 내 생년월일시가 필요해요'), '내 정보 없음도 최애 입력 화면에서');
  assert.ok(mainJs.includes("if (routeKey === 'product/bias') state.biasStep = 'input';"), '진입 시 입력 단계로 초기화');
  assert.ok(mainJs.includes("biasStep: 'input'"), '첫 진입도 입력 단계');
  assert.ok(!mainJs.includes('biasEdit'), '옛 편집 플래그 제거');
});

test('최애궁합 입력 화면 — 내 생년월일 불러오기 + 최애 이름·생년월일, 관계 선택 없음', () => {
  const input = mainJs.slice(mainJs.indexOf('function biasInputView'), mainJs.indexOf('/* ── 리포트 상세 상단'));
  assert.ok(input.includes('state.data.profile || defaultBirthInput()'), '내 생년월일 불러오기');
  assert.ok(input.includes('state.data.bias'), '저장된 최애 불러오기');
  assert.ok(input.includes("birthRowsHTML(me, { prefix: 'me' })"), '내 입력 칸(수정 가능)');
  assert.ok(input.includes("birthRowsHTML(bias, { prefix: 'bias'"), '최애 입력 칸');
  assert.ok(input.includes('name="biasName"'), '최애 이름(호칭) 입력칸');
  assert.ok(input.includes('최애 이름 (호칭)'), '최애 이름 라벨');
  assert.ok(input.includes('data-form="bias"'), '최애 전용 폼');
  assert.ok(input.includes('최애궁합 보기 →'), '최애궁합 보기 버튼');
  assert.ok(!input.includes('어떤 사이인가요?'), '관계 선택 제외');
  assert.ok(!input.includes('COMPAT_RELATIONS'), '관계 선택 제외');
  // 입력 화면 머리말의 '일부는 무료' 칩은 2026-12-15 시연 님 지시로 삭제
  assert.equal(productById('bias').freeTag, '일부는 무료');
  assert.ok(!input.includes('일부는 무료'), '일부는 무료 칩 없음');
  assert.ok(input.includes('<span class="chip chip--accent">최애궁합</span></div>'), '머리말은 상품 이름 칩 하나');
  // 제출하면 나와 최애를 저장하고 결과 단계로 넘어간다 — 최애는 궁합 상대와 별도 저장칸
  const submit = mainJs.slice(mainJs.indexOf('function handleBiasSubmit'), mainJs.indexOf('function handleReunionSubmit'));
  assert.ok(submit.includes('state.data.profile = me;'), '내 생년월일 저장');
  assert.ok(submit.includes('state.data.bias = { name, profile };'), '최애 전용 저장칸에 저장');
  assert.ok(!submit.includes('state.data.partner'), '궁합 상대 저장칸은 건드리지 않는다');
  assert.ok(submit.includes("state.biasStep = 'result';"), '최애궁합 보기 후 결과');
  assert.ok(mainJs.includes("form.dataset.form === 'bias') handleBiasSubmit(form)"), '폼 제출 연결');
  // 양/음·성별 세그와 시간 모름 토글이 최애 칸에서도 동작한다
  assert.ok(mainJs.includes("'biasCalendar', 'biasGender'"), '최애 세그 연결');
  assert.ok(mainJs.includes("t.name === 'biasTimeUnknown'"), '최애 시간 모름 토글');
});

test('최애궁합 결과 상단 — 나 × 최애 2칸 비교 카드, 최애 사주팔자 배너 없음', () => {
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(view.includes("product.id === 'bias' ? biasCompareHTML() : ''"), '비교 카드 연결');
  assert.ok(view.indexOf('reportHeaderHTML(product, report, unlocked)') < view.indexOf('biasCompareHTML()'), '헤더 바로 아래 비교 카드');
  const card = mainJs.slice(mainJs.indexOf('function biasCompareHTML'), mainJs.indexOf('function zodiacBannerHTML'));
  assert.ok(card.includes("compatCompareTileHTML('나', state.chart)"), '나 칸');
  assert.ok(card.includes('compatCompareTileHTML(name, state.biasChart)'), '최애 이름 칸');
  assert.ok(card.includes("|| '최애'"), '이름 없으면 최애 라벨');
  // 앱의 최애 사주팔자 배너(사진+4기둥)는 웹에서 생략
  assert.ok(!mainJs.includes('의 사주팔자'), '최애 사주팔자 배너 없음');
  assert.ok(!mainJs.includes('BiasProfileTop'), '최애 프로필 배너 없음');
  // 비교 타일 구성은 궁합과 같은 앱 CompatCompareBox(오행 테두리·글로우 포함)
  const tile = mainJs.slice(mainJs.indexOf('function compatCompareTileHTML'), mainJs.indexOf('function compatCompareHTML'));
  for (const token of ['compat-tile__label', 'compat-tile__badge', 'compat-tile__meta', 'compat-tile__date', 'compat-tile__animal', 'compat-tile__line', 'box-shadow: 0 0 0 5px ${ring}, 0 0 30px 4px ${ring}59']) {
    assert.ok(tile.includes(token), `비교 카드 ${token}`);
  }
  // 최애 정보 바꾸기 버튼은 헤더 오른쪽 한 개, 누르면 입력 화면으로
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes('data-action="edit-bias">최애 정보 바꾸기</button>'), '헤더 최애 정보 바꾸기 버튼');
  assert.equal((mainJs.match(/data-action="edit-bias"/g) || []).length, 1, '최애 정보 바꾸기 버튼 1개');
  const action = mainJs.slice(mainJs.indexOf("a === 'edit-bias'"), mainJs.indexOf("a === 'clear-all'"));
  assert.ok(action.includes("state.biasStep = 'input';"), '입력 화면으로 복귀');
});

test('최애궁합 헤더 — 모바일에서도 최애 정보 바꾸기가 같은 행 오른쪽 끝', () => {
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes("product.id === 'compat' || product.id === 'bias' || product.id === 'reunion' ? ' rp-head--compat' : ''"), '줄바꿈 없는 헤더 클래스 공유');
  assert.ok(head.includes("product.id === 'bias' ? ' rp-head--bias' : ''"), '최애 헤더 전용 클래스');
  const mobile = css.slice(css.indexOf('@media (max-width: 560px)'));
  assert.match(mobile, /\.rp-head--compat \{ gap: 10px; flex-wrap: nowrap; \}/);
  assert.match(mobile, /\.rp-head--bias \.rp-head__actions \{ flex-direction: column; align-items: flex-end;/);
});

test('두 사람의 케미 — 앱 ChemBars 세로 막대 그래프(네 축, 총점 없음), 다른 리포트 무영향', () => {
  assert.ok(mainJs.includes("sec.id === 'bi-us' && product && product.id === 'bias'"), '최애 케미 섹션 전용');
  assert.ok(mainJs.includes("chemVBarHTML(null, run, '두 사람의 케미 그래프')"), '총점 없이 네 축만');
  assert.match(css, /\.chem-vbar__fill \{[^}]*background: var\(--gold\)/);
  const r = buildReport('bias', computeChart(ME), { bias: computeChart(BIAS), biasName: '차은우', now: new Date('2026-12-13T15:00:00+09:00') });
  assert.deepEqual(r.sections.map((s) => s.heading), [
    '차은우 사용법, 마음과 취향', '두 사람의 케미', '첫 만남의 기록', '자미두수로 보는 나의 최애 자리',
  ], '4카드 구성 유지');
  const sec = r.sections.find((x) => x.id === 'bi-us');
  const bars = sec.blocks.filter((b) => b.t === 'bar').map((b) => b.v[0]);
  assert.deepEqual(bars.map((b) => [b.label, b.value]), [
    ['설렘 지수', 72], ['속마음 끌림', 70], ['오행 케미', 97], ['기운 보완', 62],
  ], '케미 네 축 점수 유지');
  assert.ok(!JSON.stringify(r).includes('undefined') && !JSON.stringify(r).includes('NaN'), 'undefined·NaN 없음');
});

test('결제 게이트 경계 유지 — 입력은 결제 전, 미결제 본문 잠금 범위 불변', () => {
  const p = productById('bias');
  assert.equal(p.price, 990);
  assert.equal(p.beads, 1);
  assert.equal(p.requireBias, true);
  const r = buildReport('bias', computeChart(ME), { bias: computeChart(BIAS), biasName: '차은우', now: new Date('2026-12-13T15:00:00+09:00') });
  // 첫 카드 맛보기 2블록, 두 번째 카드부터 0블록 — 케미 막대도 잠금 뒤에 그대로
  assert.equal(splitLockedSection(r.sections[0], 0).visible.length, 2);
  for (let i = 1; i < r.sections.length; i += 1) {
    assert.equal(splitLockedSection(r.sections[i], i).visible.length, 0, `${i}번 카드 미결제 0블록`);
  }
});
