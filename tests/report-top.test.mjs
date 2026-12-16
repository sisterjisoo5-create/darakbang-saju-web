// 리포트 상세 상단 앱 UI 동기화 + 2027 신년 운세 최종 수정 — 2026-12-13 시연 님 지시
// 정본: choeaetalk 앱 리포트 상세 헤더(원형 이미지+제목+부제), 신년 첫 배너(내 사주팔자),
//       NewYearReportView 월별 세로 막대 그래프.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeChart } from '../src/engine/saju.js';
import { buildReport } from '../src/content/report.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

const NOW = new Date('2026-12-13T15:00:00+09:00');
const chart = computeChart({ calendar: 'solar', year: 1991, month: 5, day: 7, hour: 18, minute: 0, gender: 'female' });

test('리포트 상단 — 옛 요소(알약 배지·이미지 저장·무료 공개 박스·도입 문구·MYEONG 헤더)가 없다', () => {
  const view = mainJs.slice(mainJs.indexOf('const unlocked = isUnlocked(product.id);'), mainJs.indexOf('function myView'));
  assert.ok(!view.includes('result-head__meta'), '상단 알약 배지 줄 삭제');
  assert.ok(!view.includes('chip chip--ok'), '무료 공개·열람 중 칩 삭제');
  assert.ok(!view.includes('data-action="save-image"'), '이미지 저장 버튼 삭제');
  assert.ok(!view.includes('SAVE_HINT'), '저장 안내 문구 삭제');
  assert.ok(!view.includes('전체 열람 · 결제·구슬 차감 없음'), '무료 공개 자니 박스 삭제');
  assert.ok(!view.includes('report.summary}</p>'), '카드 위 도입 설명 문구 삭제');
  assert.ok(!view.includes('MYEONG'), 'MYEONG 카드 헤더 삭제');
  // 놀이터 저장 기능은 그대로
  assert.ok(mainJs.includes('data-action="play-save-image" data-kind="receipt"'), '돈 구멍 영수증 저장 유지');
});

test('리포트 헤더 — 앱 정본 부제 규칙(생년월일 6종·궁합 관계명·나머지 리포트 부제)', () => {
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function sajupaljaCardHTML'));
  assert.ok(head.includes("['saju', 'newyear', 'compat', 'love', 'career', 'wealth']"), '생년월일 부제 6종');
  assert.ok(head.includes("product.id === 'saju' ? '정통 사주 해설'"), '정통 사주 제목');
  assert.ok(head.includes("product.id === 'compat' ? '1:1 사주 궁합'"), '궁합 제목');
  assert.ok(head.includes('COMPAT_RELATIONS.find'), '궁합 부제는 선택한 관계명');
  assert.ok(head.includes('profileSubtitle(state.chart)'), '생년월일 부제');
  assert.ok(head.includes('report.subtitle'), '나머지는 리포트 부제');
  const sub = mainJs.slice(mainJs.indexOf('function profileSubtitle'), mainJs.indexOf('function reportHeaderHTML'));
  assert.ok(sub.includes('(${cal}) ${gender} · ${date}'), '(양) 여 · YYYY.MM.DD 형식');
});

test('사주팔자 카드 — 제목·구분선·일주 프로필·4기둥 표, 신년·평생·정통(열람 시)에만', () => {
  const card = mainJs.slice(mainJs.indexOf('function sajupaljaCardHTML'), mainJs.indexOf('function productView'));
  assert.ok(card.includes('내 사주팔자'), '카드 제목');
  assert.ok(card.includes('rp-saju__rule'), '구분선');
  assert.ok(card.includes('띠 × '), '○○띠 × 색 동물');
  assert.ok(card.includes('mingTableHTML(chart)'), '4기둥 표');
  const view = mainJs.slice(mainJs.indexOf('function productView'), mainJs.indexOf('function myView'));
  assert.ok(view.includes("sec.id === 'wonyouk' || sec.id === 'wonguk'"), '신년·평생 원국 장을 카드로 교체');
  assert.ok(view.includes("product.id === 'saju' && unlocked"), '정통 사주는 열람 시 카드');
  assert.match(css, /\.rp-saju__disc \{ width: 96px; height: 96px; \}/);
});

test('하단 내 다락방 버튼 — 플로팅(sticky) 제거, 페이지 맨 아래', () => {
  assert.match(css, /\.report-actions \{ display: flex; justify-content: center; gap: 9px; margin-top: 20px; \}/);
  assert.ok(!/\.report-actions \{[^}]*sticky/.test(css));
});

test('신년 운세 — 섹션 제목은 실제 개월 수(12월 열람 13개월) / 다섯 가지 올해 운세만', () => {
  const r = buildReport('newyear', chart, { now: NOW });
  const open = r.sections.find((s) => s.id === 'ny-open');
  const five = r.sections.find((s) => s.id === 'ny-five');
  assert.equal(open.heading, '앞으로 13개월의 문');
  assert.equal(five.heading, '다섯 가지 올해 운세');
  // 다섯 가지 본문 섹션 자체는 앱 정본대로 유지 (5분야 소제목)
  assert.deepEqual(
    five.blocks.filter((b) => b.t === 'sub').map((b) => b.v),
    ['애정·대인운', '재물운', '직장·일운', '학업·시험운', '건강·컨디션운'],
  );
  // 평생 종합의 같은 id 섹션은 배너 7 제목(앞으로 열두 달 흐름)을 쓴다
  const life = buildReport('lifetime', chart, { now: NOW });
  assert.equal(life.sections.find((s) => s.id === 'ny-open').heading, '앞으로 열두 달 흐름');
  assert.equal(life.sections.find((s) => s.id === 'ny-months').heading, '달마다 다른 기운');
  assert.equal(life.sections.find((s) => s.id === 'ny-caution').heading, '마음과 기운이 새기 쉬운 두 달');
  assert.equal(life.sections.find((s) => s.id === 'ny-points').heading, '재물 · 관계 · 일 사용법');
  assert.ok(life.sections.some((s) => s.id === 'dw-shift' && s.heading === '대운이 바뀔 때 오는 신호와 대처법'), '평생에 대운 전환 배너');
  // 평생 종합 사주팔자 카드에 오행 온도 바 그래프가 열람 상태에서만 붙는다
  assert.ok(mainJs.includes("sec.id === 'wonguk' && unlocked"), '평생 오행 온도 열람 게이트');
  assert.ok(mainJs.includes('${tempScaleHTML(chart)}') && mainJs.includes('${ohaengBarsHTML(chart)}'), '오행 온도 바 구성');
});

test('신년 월별 흐름 — 세로 막대 그래프(12월 열람 13칸·점수·85점 골드 ★·월 라벨), 상세 풀이 유지', () => {
  const r = buildReport('newyear', chart, { now: NOW });
  const months = r.sections.find((s) => s.id === 'ny-months');
  const bars = months.blocks.filter((b) => b.t === 'bar');
  assert.equal(bars.length, 13, '막대 데이터 13개 (2026-12~2027-12)');
  assert.equal(months.blocks.filter((b) => b.t === 'sub').length, 14, '월별 부제 1 + 달별 상세 풀이 13개');
  // 렌더러: 가로 막대를 세로 그래프 하나로 묶는다
  assert.ok(mainJs.includes('function monthVBarHTML'), '세로 막대 렌더러');
  assert.ok(mainJs.includes("sec.id !== 'ny-months'"), '신년 월별 흐름에만 적용');
  assert.ok(mainJs.includes('★${it.score}'), '85점 이상 ★점수');
  assert.ok(mainJs.includes('it.hot = score >= 85') || mainJs.includes('hot: score >= 85'), '85점 기준');
  assert.match(css, /\.vbar__fill \{[^}]*background: #2563eb;/, '기본 블루 막대');
  assert.match(css, /\.vbar__fill\.is-hot \{ background: var\(--gold\); \}/, '85점 이상 골드 막대');
  assert.match(css, /\.vbar__score\.is-hot \{ color: var\(--gold\); \}/, '85점 이상 골드 점수');
  assert.match(css, /\.vbar__plot \{[^}]*height: 144px;/, '앱 h-36 그래프 높이');
});
