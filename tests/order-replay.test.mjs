// 내 다락방 [다시 보기] · 리포트 상단 앱 정본 헤더(원형 캐릭터+제목+부제) 고정 검사
// 실제 화면·레이아웃은 scripts/check-report-bar.py 가 375·390px 브라우저로 확인하고,
// 여기서는 마크업·문구·예외 처리 계약이 깨지지 않는지 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { replayProductId, replayHref, REPLAY_LABEL } from '../src/lib/order-replay.js';
import { SAVE_LABEL, SAVE_HINT } from '../src/lib/report-image.js';
import { PRODUCTS } from '../src/config/products.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

const order = (productId) => ({ id: 'p1', txId: 'TX1', productId, name: '연애운', amount: 990, at: '2026-11-22T10:00:00.000Z' });

test('다시 보기 — 리포트 주문은 그 상품 화면으로 돌아간다', () => {
  for (const p of PRODUCTS) {
    assert.equal(replayProductId(order(p.id)), p.id, `${p.name} 주문`);
    assert.equal(replayHref(order(p.id)), `#/product/${p.id}`);
  }
  assert.equal(REPLAY_LABEL, '다시 보기');
});

test('다시 보기 — 구슬 충전·옛 주문·사라진 상품은 버튼을 달지 않는다', () => {
  assert.equal(replayProductId(order('beads')), '', '구슬 충전은 리포트가 아니다');
  assert.equal(replayProductId({ id: 'old', amount: 990 }), '', 'productId 가 없는 옛 주문');
  assert.equal(replayProductId(order('gone-product')), '', '상품 목록에 없는 id');
  assert.equal(replayProductId(order('')), '');
  assert.equal(replayProductId(null), '');
  assert.equal(replayProductId(undefined), '');
  assert.equal(replayHref(order('beads')), '');
});

test('다시 보기 — 내 다락방 주문 줄에만, 템플릿 주소를 그대로 쓴다', () => {
  assert.ok(mainJs.includes("import { REPLAY_LABEL, replayProductId } from './lib/order-replay.js';"));
  const row = mainJs.slice(mainJs.indexOf('class="order-row"'), mainJs.indexOf('class="order-row"') + 700);
  assert.ok(row.includes('${replay ?'), '리포트 주문일 때만 버튼');
  assert.ok(row.includes('class="btn btn--ghost order-row__replay"'), '주문 줄 버튼 클래스');
  assert.ok(row.includes('href="#/product/${replay}"'), '상품 리포트 주소');
  assert.ok(row.includes('${REPLAY_LABEL}'), '문구는 상수에서');
});

test('리포트 상단 — 옛 알약 배지·이미지 저장 버튼·무료 공개 자니 박스는 사라지고 앱 헤더만 남는다', () => {
  assert.ok(!mainJs.includes('무료 결과로'), '무료 결과로 버튼·문구가 남지 않는다');
  assert.ok(!mainJs.includes('class="report-bar"'), '옛 상단 액션 바 삭제');
  assert.ok(!mainJs.includes('data-action="save-image"'), '리포트 상단 이미지 저장 버튼 삭제 (2026-12-13)');
  assert.ok(!mainJs.includes('✓ 무료 공개'), '무료 공개 알약 배지 삭제');
  assert.ok(!mainJs.includes('전체 열람 · 결제·구슬 차감 없음'), '무료 공개 자니 박스 삭제');
  // 저장 라이브러리 상수는 놀이터 등 다른 화면 저장 기능과 함께 그대로 둔다
  assert.equal(SAVE_LABEL, '이미지 저장');
  assert.equal(SAVE_HINT, '저장해 두면 브라우저를 바꿔도 사라지지 않아요');
  const head = mainJs.slice(mainJs.indexOf('function reportHeaderHTML'), mainJs.indexOf('function reportHeaderHTML') + 1600);
  assert.match(head, /class="rp-head\$\{product\.id === 'compat' \|\| product\.id === 'bias' \|\| product\.id === 'reunion' \? ' rp-head--compat' : ''\}\$\{product\.id === 'bias' \? ' rp-head--bias' : ''\}" data-capture-skip/, '앱 정본 헤더(궁합·최애궁합·재회운 전용 클래스)');
  assert.ok(head.includes('rp-head__badge'), '원형 띠 캐릭터');
  assert.ok(head.indexOf('data-action="open-pay"') > 0, '잠금 상태에서는 결제 버튼 유지');
  assert.ok(head.includes('data-action="edit-bias"'), '최애 정보 바꾸기 동선 유지');
});

test('리포트 상단 — 헤더가 좁은 화면에서도 넘치지 않고 하단 버튼은 플로팅이 아니다', () => {
  assert.match(css, /\.rp-head \{ display: flex; align-items: center;/);
  assert.match(css, /\.rp-head__badge \{[^}]*border-radius: 50%;/);
  assert.match(css, /@media \(max-width: 560px\) \{[\s\S]*?\.rp-head \{ gap: 12px; flex-wrap: wrap; \}/);
  assert.match(css, /\.report-actions \{ display: flex; justify-content: center;/);
  assert.ok(!/\.report-actions \{[^}]*position: sticky/.test(css), '하단 내 다락방 버튼 플로팅 제거');
});

test('내 다락방 주문 줄 — 두 줄 배치로 주문번호가 길어도 넘치지 않는다', () => {
  assert.match(css, /\.order-row \{ display: flex; flex-direction: column;/);
  assert.match(css, /\.order-row__top \{ display: flex; align-items: baseline; justify-content: space-between;/);
  assert.match(css, /\.order-row__bottom \{ display: flex; align-items: center; justify-content: space-between;/);
  assert.match(css, /\.order-row__meta \{[^}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.order-row__amount \{ white-space: nowrap;/);
  assert.match(css, /\.order-row__replay \{ flex: 0 0 auto;/);
});
